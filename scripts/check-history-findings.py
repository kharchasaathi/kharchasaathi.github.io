"""Print redacted metadata only. Reject any detection outside the reviewed commits."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

def check(rows, status, reviewed):
    if not isinstance(rows, list) or status != (1 if rows else 0):
        raise ValueError("Scan failed or report disagrees with scanner exit status")
    if len(reviewed) != 20 or len(set(reviewed)) != len(reviewed) or any(
        not re.fullmatch(r"[a-f0-9]{40}:[^:\n]+:(?:private-key|gcp-api-key):[0-9]+", s)
        for s in reviewed
    ):
        raise ValueError("Review record changed. Re-check immutable commits before proceeding.")
    observed = Counter()
    for row in rows:
        fp = f'{row["Commit"]}:{row["File"]}:{row["RuleID"]}:{row["StartLine"]}'
        if row.get("Fingerprint") != fp:
            raise ValueError("Unexpected scanner fingerprint")
        observed[fp] += 1
        print("Reviewed" if fp in reviewed else "NEW", json.dumps(fp))
    if observed - Counter(reviewed):
        raise ValueError("Unreviewed or duplicate detections require investigation")
    print(f"All-ref history scan: {len(rows)} detections, none outside reviewed metadata.")

if __name__ == "__main__":
    report, status, policy = sys.argv[1:]
    check(json.loads(Path(report).read_text()), int(status), Path(policy).read_text().splitlines())
