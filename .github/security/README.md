# History scan decisions

Reviewed 2026-12-19 against the redacted output of jobs 155598175731 and 155606097913.
Owner for re-review is the repository maintainer. Review again before any change to
the list, scanner version or Firebase project, and at Phase 01 release review.

The 18 gcp-api-key locations are historical Firebase Web configuration entries.
The two private-key locations build temporary test fixtures from generated
Web Crypto keys. The review identifies the exact commit, path, rule and line.
No secret values or general path, pattern or detector exceptions are stored.
The decision expires with the specific historical occurrence. A new commit
carrying even the same line must pass review separately.

The workflow still scans all refs and prints every redacted fingerprint. It fails
on scanner faults, malformed output, unexpected duplicates or a new finding.
It then independently runs the scanner with only these exact reviewed fingerprints.
Keep this file and any changes to the review list under code review.
Google Cloud key application/API restrictions remain a separate live check.

## 25 December 2026 · one additional historical test occurrence

[The scanner](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51725514721)
reported the previous 20 locations plus one new private-key finding. [Lines 162–171](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/76a99b7e11d0c5bbb0db0a737e0aea1ff6dfdae5/workers/email-otp/test/worker.test.mjs#L162-L171)
create a new test key pair in memory and build a PEM envelope around the exported test bytes.
The detected line is the envelope header. There is no embedded key material.
The review adds only that immutable commit, path, rule and line. The full list
now contains 18 web configuration locations and three generated test fixtures.
No path or detection rule is exempt. Maintainer review is still required.
