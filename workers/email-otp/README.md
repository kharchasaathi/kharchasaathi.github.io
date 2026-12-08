# KharchaSaathi Cloudflare Email OTP Worker

This Worker is the Spark-plan alternative to Firebase Cloud Functions for numeric email OTP. It is **not deployed** by this repository change. Create the Cloudflare D1 database and configure secrets in the Cloudflare dashboard before deployment.

## Routes
- `POST /send` JSON: `{"email":"user@example.com"}`
- `POST /verify` JSON: `{"email":"user@example.com","otp":"012345"}`
- `POST /claim` with `Authorization: Bearer <Firebase ID token>`

## Security behavior
- Six-digit cryptographically generated code; five-minute expiry; one-time verification.
- HMAC digest only in D1; 60-second resend cooldown; 3 sends/email/hour; 20 requests/IP/hour; 5 failed attempts.
- Claim validates Firebase ID token signature, issuer, audience and expiry, then uses a service-account OAuth token to set `emailVerified=true`.
- Strict exact-origin CORS; no OTP or credentials in logs.
- Brevo REST transactional API is used because Workers do not provide Node SMTP sockets. The Brevo SMTP key is **not** an API key.

## Cloudflare setup (manual account-owner steps)
1. Create a D1 database named `kharchasaathi-email-otp`.
2. Apply `schema.sql` with `wrangler d1 execute kharchasaathi-email-otp --remote --file=schema.sql`.
3. Put the returned database ID in `wrangler.toml`.
4. Set Worker secrets with Wrangler or the dashboard:
   - `BREVO_API_KEY`: create a dedicated Brevo API v3 key (do not reuse the SMTP key).
   - `EMAIL_FROM`: exact verified sender address in Brevo.
   - `OTP_HASH_SECRET`: independently generated random secret, 32+ bytes.
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: service account JSON for project `kharchasaathi-main`, with only the minimum Identity Toolkit permissions needed to update users. Keep it in Cloudflare secrets, never Git.
5. Set non-secret variables `FIREBASE_PROJECT_ID=kharchasaathi-main` and `ALLOWED_ORIGIN=https://kharchasaathi.in`.
6. Deploy with `npx wrangler deploy`. Do not add any secrets to GitHub.
7. Test only controlled mailboxes: send, verify, expired/replay/wrong code, resend/rate limits, then signup and claim. Check Brevo delivery events and Cloudflare logs (without logging PII).
8. Only after Worker is deployed, update the signup frontend to call these endpoints. Until then, the existing Firebase callable functions remain the current frontend integration and will not work on Spark for deployed Functions.

## Important
- Do not set Firebase Auth emailVerified from the browser. Only the Worker claim endpoint may do it after checking the verified challenge and Firebase ID token.
- Protect the service-account private key as a high-impact secret; ideally create a dedicated service account with narrowly scoped Identity Toolkit permissions.
- Configure D1 TTL cleanup (scheduled Worker) after initial verification; do not delete active challenges.
- Cloudflare Workers Free has documented daily request/CPU limits. D1 has separate limits; monitor usage before public launch.
- This PR does not deploy, create billing resources, configure DNS, alter Firebase, or change production signup behavior.
