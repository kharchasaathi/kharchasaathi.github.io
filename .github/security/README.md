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
