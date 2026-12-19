# KharchaSaathi Cloudflare Email OTP Worker

This Worker provides numeric email OTP without Firebase Cloud Functions, so the Firebase project can remain on the Spark plan. This pull request prepares the Worker; it does not deploy it or change live signup behavior.

## Current deployment boundary

- Deploy and test in an isolated **Staging** environment first.
- The existing D1 resource is named `kharchasaathi-email-otp-prod` and has ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`. The historical name does **not** authorize production use. Treat this database as staging/test-only until a separate production database is provisioned and explicitly approved.
- The staging Worker must use a dedicated staging Firebase project and service account. Never point this Worker at `kharchasaathi-main` or use its service-account credentials during staging.
- Do not deploy to production, change production signup, create/upgrade paid resources, or change Firebase settings as part of this PR.

## Routes

- `POST /send` JSON: `{"email":"user@example.com"}`
- `POST /verify` JSON: `{"email":"user@example.com","otp":"012345"}`
- `POST /claim` with `Authorization: Bearer <Firebase ID token>`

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

## Staging setup and deployment

1. Confirm the existing D1 database ID above in Cloudflare. Do not create a second database in this task and do not connect this database to production.
2. Confirm that the existing D1 database contains only the OTP tables and staging/test records. Do not reset or delete any rows.
3. Apply the idempotent schema to the existing database:
   `npx wrangler d1 execute kharchasaathi-email-otp-prod --remote --file=workers/email-otp/schema.sql`
4. Configure the Staging Worker secrets and variables listed above. Do not place secret values in GitHub Actions or repository files.
5. Deploy only with the explicit staging environment after reviewing the target account, D1 binding, Firebase project and allowed origin:
   `npx wrangler deploy --env staging`
6. Set the resulting staging Worker URL in the staging site's `js/email-otp-config.js`. Never commit a production Worker URL in this PR.
7. Test controlled mailboxes only: send, wrong code, expiry, replay, resend cooldown, per-email/IP limits, concurrent verification, Firebase claim, and the complete staging signup flow. Verify Brevo delivery events and Cloudflare logs without exposing PII.

## Challenge lifecycle

A scheduled Worker cleanup runs every 15 minutes. It deletes only challenges whose `expires_at` is in the past and rate-limit rows older than 24 hours. Unexpired challenges are never removed by cleanup. Retention is limited to OTP metadata; no plaintext OTP is stored.

## Production gate

Production requires a separate production D1 database, production Worker environment, dedicated least-privilege production service account, verified sender/origin, secret configuration, passing behavioral tests, and explicit owner approval. This PR must not deploy or alter production resources.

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
