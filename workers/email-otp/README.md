# KharchaSaathi Cloudflare Email OTP Worker

This Worker provides numeric email OTP without Firebase Cloud Functions, so the Firebase project can remain on the Spark plan. This pull request prepares the Worker; it does not deploy it or change live signup behavior.

## Launch-first deployment boundary

Local tests use in-memory SQLite and mocked provider calls. No separate cloud staging project is required for these tests. Keep the public URL blank and both unconfigured signup channels unavailable. Existing login remains separate. WhatsApp requires a later provider and backend review. Never enable SMS as a fallback.

The historical database named `kharchasaathi-email-otp-prod` (ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`) has unverified integrity, data and schema. Its identifier was removed from executable configuration to prevent accidental writes or scheduled cleanup. Keep the ID in this historical record only. No deployment, migration, reset, binding, cron activation or real email dispatch is authorized by this draft.

## Routes

- `POST /send` JSON: `{"email":"user@example.com"}`
- `POST /verify` JSON: `{"email":"user@example.com","otp":"012345"}`
- `POST /claim` with a fresh Firebase ID token and the in-memory claimProof returned by /verify

## Security behavior

- Six-digit cryptographically generated code; five-minute expiry; one-time verification.
- HMAC digest only in D1; 60-second resend cooldown; 3 sends/email/hour; 20 requests/IP/hour; 5 failed attempts.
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
- `FIREBASE_SERVICE_ACCOUNT_JSON`: service-account JSON for the dedicated staging Firebase project only, with minimum Identity Toolkit permissions.

Non-secret variables:
- `FIREBASE_PROJECT_ID`: dedicated staging Firebase project ID, not `kharchasaathi-main`.
- `ALLOWED_ORIGIN`: staging web origin. Do not use the production origin during staging.

## Remote testing decision

Run local tests first. If provider delivery needs an isolated target, review the project, lowest available permissions, sender, exact origin, billing and empty database inventory. Obtain approval before provisioning or configuring anything. Never use JioMart. Independently confirm the D1 schema and retention behavior on a safe copy. The schedule in the template is inert until a deployment is approved and configured.

Test provider delivery, expiration, cooldown, leading zeros, retry, replay, changed address, Firebase UID and the full signup journey. Keep the proof in memory only. Test on the combined #124 and #103 code, preserving account recovery on ambiguous failures. Never log codes, signup proofs, addresses or secrets.

## Challenge lifecycle

A scheduled Worker cleanup runs every 15 minutes. It deletes only challenges whose `expires_at` is in the past and rate-limit rows older than 24 hours. Unexpired challenges are never removed by cleanup. Retention is limited to OTP metadata; no plaintext OTP is stored.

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
