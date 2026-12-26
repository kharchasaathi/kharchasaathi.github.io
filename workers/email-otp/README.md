# KharchaSaathi Cloudflare Email OTP Worker

## 25 December 2026 · Private staging checkpoint

A separate staging Worker now has `DB` connected only to the isolated target named in the Wrangler template. The default and preview addresses are disabled. No mail, live identity, scheduled job or public route is configured. The template still omits the database ID intentionally. Supply the verified isolated ID privately only during an approved rollout.

The two D1 targets each matched the two tables and the expiry index in `schema.sql` and returned `ok` for `PRAGMA quick_check`. The earlier target was read only. A quick check does not establish a full integrity or recovery result. Treat the deployment notes below as prerequisites, not evidence that the reviewed module or live delivery has been enabled.

The Worker refuses workers.dev and preview hosts before consulting bindings. It accepts up to 4,096 bytes of UTF-8 JSON per request and requires an object, a string email for send and verify, a six-character numeric string for verification and at least 32 bytes for the OTP secret. Exercise `npm test` before any release.

This review ports #103 onto the current authentication, trial and currency code. The browser has a blank approved origin. Email and WhatsApp registration stay closed, and existing sign-in remains available. Firebase stays on Spark. No new project is needed for local checks.

## Boundaries

The existing D1 database was identified in the console. Its table definitions, rows, constraints, integrity and retention have not been independently verified. The configuration contains placeholder IDs, no active cron, no route, no public preview and no production database binding. Do not connect an old database, rotate identities, run cleanup or send messages as part of a test. Use `npm test` in this folder with in-memory SQLite and stubbed providers.

## Proposed same-origin routes

- `POST /api/email-otp/send` requests a signup code for the normalized email.
- `POST /api/email-otp/verify` takes the address and six-digit code. Its one-time proof stays in memory.
- `POST /api/email-otp/claim` requires the proof and the current Firebase ID token. The browser reloads the exact account and verifies its email status before initializing the profile and trial through existing Rules.

Only a separately reviewed HTTPS origin matching the site may be entered in `js/email-otp-config.js`. Verify DNS and the route before enabling it. The short paths from #103 remain available to isolated Worker tests. Do not expose a second hostname. No raw identity data is needed in issues or logs.

## Security behavior

- Six-digit random code with a five-minute expiry and one-time verification.
- Store the code as an HMAC digest in D1. Enforce a 60-second cooldown, 3 sends per email per hour, 20 requests per IP per hour and 5 failed attempts.
- Claim validates Firebase ID token signature, issuer, audience and expiry, then uses a dedicated service-account OAuth token to set only Firebase Auth `emailVerified=true`.
- Never copies custom claims from a caller-supplied ID token.
- Strict exact-origin CORS; no OTP or credentials in logs.
- Brevo REST transactional Email API v3 is used. A Brevo SMTP key is not an API v3 key.

## Required Worker secrets and variables

Configure these in the **Staging Worker** only; never commit their values:

Secrets:
- `BREVO_API_KEY`: dedicated Brevo API v3 key with transactional email permission only.
- `EMAIL_FROM`: exact sender address verified in Brevo.
- `OTP_HASH_SECRET`: independently generated random secret of at least 32 bytes.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: service-account JSON for the dedicated test Firebase project only, with minimum Identity Toolkit permissions. Its project ID must match the expected Firebase project. Never reuse the admin lease identity.

Non-secret variables:
- `FIREBASE_PROJECT_ID`: dedicated staging Firebase project ID, not `kharchasaathi-main`.
- `ALLOWED_ORIGIN`: staging web origin. Do not use the production origin during staging.

## Remote testing decision

Run local tests first. If provider delivery needs an isolated target, review the project, lowest available permissions, sender, exact origin, billing and empty database inventory. Obtain approval before provisioning or configuring anything. Never use JioMart. Independently confirm the D1 schema and retention behavior on a safe copy. Test cleanup only on an isolated copy.

Test provider delivery, expiration, cooldown, leading zeros, retry, replay, changed address, Firebase UID and the full signup journey. Keep the proof in memory only. Test on the combined current security and #103 code, preserving account recovery on ambiguous failures. Never log codes, signup proofs, addresses or secrets.

## Challenge lifecycle

The cleanup handler has no scheduled trigger in this draft. Review retention, budget, recovery and the target before approving one. It deletes only challenges whose `expires_at` is in the past and rate-limit rows older than 24 hours. Unexpired challenges are never removed by cleanup. Retention is limited to OTP metadata; no plaintext OTP is stored.

## Production gate

Production requires an explicitly approved and independently checked D1 target, production Worker environment, dedicated least-privilege production service account, verified sender/origin, secret configuration, passing behavioral tests, and explicit owner approval. This PR must not deploy or alter production resources.

## 2026-12-19 isolated verification update

The browser keeps a one-time signup proof in memory after verification and supplies it
with the authenticated claim. A replacement challenge invalidates the previous proof.
A conditional database write reserves the exact generation before the Auth update.
A transient provider failure permits another attempt only by the same UID. A successful
claim cannot be replayed. The Worker checks current Firebase account status and email
before updating verification. Never log or persist the proof in browser storage.

Run the tests with Node 22.13+ or 24. The SQLite tests use an in-memory database and the
checked-in schema. Existing D1 tables and cloud accounts have not been modified. Keep
the endpoint unconfigured pending review of identity, sender, rate limits, database,
and recovery for a network interruption after account creation. Resolve the shared
firebase.js changes against the protected bootstrap in PR #124 before integration.
