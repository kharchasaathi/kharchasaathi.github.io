"""No keys or scan content. Confirm only reviewed, unique, exact occurrences pass."""
import contextlib
import io
from pathlib import Path
import runpy
import unittest

base = Path(__file__).resolve().parents[1]
check = runpy.run_path(str(base / "scripts/check-history-findings.py"))["check"]
reviewed = (base / ".github/security/reviewed-history.txt").read_text().splitlines()

def detection(fingerprint):
    commit, path, kind, line = fingerprint.split(":")
    return dict(Commit=commit, File=path, RuleID=kind, StartLine=int(line), Fingerprint=fingerprint)

class Review(unittest.TestCase):
    def test_reviewed(self):
        with contextlib.redirect_stdout(io.StringIO()):
            check([detection(s) for s in reviewed], 1, reviewed)

    def test_changed_metadata_and_duplicates(self):
        example = next(s for s in reviewed if s.startswith("76a99b7e"))
        row = detection(example)
        for change in [example.rsplit(":", 1)[0]+":170", "0"*40+example[40:],
                       example.replace("worker.test.mjs","other.mjs"), example.replace("private-key","gcp-api-key")]:
            with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
                check([detection(change)], 1, reviewed)
        with self.assertRaises(ValueError), contextlib.redirect_stdout(io.StringIO()):
            check([row, row], 1, reviewed)

    def test_report_integrity(self):
        row = detection(reviewed[0])
        for entries, status, policy in [([row], 0, reviewed), ([], 2, reviewed), ([], 0, reviewed[:-1]),
                ([dict(row, Fingerprint="wrong")], 1, reviewed), ([], 0, reviewed[:-1]+reviewed[:1])]:
            with self.assertRaises(ValueError):
                check(entries, status, policy)

if __name__ == "__main__":
    unittest.main()
