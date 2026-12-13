# KHARCHASAATHI — Email OTP + WhatsApp OTP Authentication

> **Architecture authority:** Read `docs/FIXED_INFRASTRUCTURE_AND_STAGING_DECISIONS.md` first. The owner-confirmed Email OTP implementation target is Cloudflare Worker + Cloudflare D1 + Brevo Email API v3. This decision supersedes older references in this document to Brevo SMTP, Firebase Secret Manager or Firebase Functions as the Email OTP delivery runtime. Do not silently revert to those paths.

Last updated: 2026-12-13

## Fixed Email OTP provider responsibilities

- Cloudflare Worker is the server-side OTP API and trusted Firebase integration layer.
- Cloudflare D1 stores only OTP challenge metadata and rate-limit counters; D1 does not send email.
- Brevo transactional Email API v3 sends the numeric Email OTP. Use the Brevo API key as a Cloudflare Worker secret; do not substitute SMTP unless the owner explicitly approves a design change.
- Keep the OTP HMAC secret and Brevo API key in the correct Worker environment's secrets. GitHub repository secrets do not automatically become Cloudflare Worker secrets.
- Staging Worker and D1 bindings must be isolated from production. Verify the existing D1 database `kharchasaathi-email-otp-prod` before reuse; its name is not proof that it is safe as a staging database.
- Firebase Auth remains the identity system. Worker-side Firebase token verification and trusted claim updates must be server-side; clients cannot self-assert verification claims.
- R2 is unrelated to OTP challenge storage/delivery. Firebase Storage and Firebase Cloud Functions are not part of this selected Email OTP delivery architecture.

## Approved signup choices

Signup presents two mutually exclusive verification routes:

1. **WhatsApp OTP (mobile verification):** direct Meta WhatsApp Business Platform Cloud API using an approved Authentication template. No Firebase Phone Authentication is used. WhatsApp delivery failure does not trigger SMS.
2. **Numeric Email OTP (email verification alternative):** six-digit code delivered through Brevo transactional Email API v3 via Cloudflare Worker.

The user chooses one route during signup; the two routes are alternatives, not a two-step requirement. WhatsApp verification sets the trusted `phoneVerified` claim and allows the account to proceed without a second Firebase email action link. Numeric Email OTP marks Firebase `emailVerified=true`. Ordinary sign-in for an already verified account does not require another OTP.

## Email OTP security rules

- Application generates a cryptographically random six-digit code.
- HMAC-SHA256 digest only is stored; raw OTP is never written to D1, Firestore or logs.
- Five-minute expiry, one-time use, five failed-attempt limit.
- 60-second resend cooldown; maximum three sends per email per hour.
- Maximum twenty sends per network IP per hour.
- Successful claim is bound to the newly created Firebase UID and marks Firebase Auth `emailVerified=true`.
- It does not set `phoneVerified`.
- The WhatsApp route does not mark the email address as verified; the auth guard accepts the trusted `phoneVerified` claim as the alternative signup proof.
- Worker must validate Firebase token signature, issuer, audience and expiry before any trusted claim mutation. Never copy arbitrary caller-provided custom claims.

## WhatsApp OTP

- Provider: direct Meta WhatsApp Cloud API.
- Server generates a six-digit code and stores only an HMAC-SHA256 digest.
- Five-minute expiry, one-time use, five-attempt limit, 45-second resend cooldown.
- Maximum five sends per phone per hour and twenty requests per network IP per hour.
- Verified phone number is claimed against one Firebase UID using a private HMAC-keyed registry and server-issued custom claims.
- No automatic MSG91/SMS fallback; no SMS DLT setup or wallet top-up is required for this WhatsApp route.
- Requires a Meta Business Portfolio/WABA, a verified business phone number, approved Authentication template, opt-in, appropriate permissions and server-side token.
- Meta Cloud API template delivery is billable by destination/category under the current Meta rate card; verify the account's live rate card before activation.

Official Meta references:
- WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview
- Authentication template reference: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-hsm/
- Message template creation/reference: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/

## Firebase Authentication and trial preservation

- Firebase Email/Password remains the account credential.
- Firebase Phone Authentication is deliberately not used because the project previously rejected its Blaze/SMS cost path.
- Google sign-in remains separate and unchanged by these signup OTP choices.
- Existing 14-day customer trial initialization remains unchanged. The seven-day SaaS target is not silently applied.
- OTP verification does not alter historical business data, customer Khata, Daily Ledger, financial calculations or existing UIDs.

## Required Cloudflare Worker secrets

Email OTP:
- `BREVO_API_KEY` — Brevo transactional Email API v3 key.
- `OTP_HASH_SECRET` — high-entropy random secret, at least 32 bytes.
- Sender identity — verified KharchaSaathi sender/domain configured in the Worker environment.

WhatsApp OTP:
- `OTP_HASH_SECRET` — same OTP HMAC secret, never reuse provider credentials.
- `META_WA_PHONE_NUMBER_ID`
- `META_WA_ACCESS_TOKEN`
- `META_WA_TEMPLATE_NAME`
- `META_WA_LANGUAGE`
- `META_GRAPH_API_VERSION`

Configure secrets only in the intended KharchaSaathi staging Worker environment. Do not paste values into chat, screenshots, GitHub source or browser code. A GitHub Actions secret is not automatically a Worker secret.

## Not yet complete

- Confirm the selected D1 database contains only intended OTP schema/test data and bind a staging-only D1 database/environment after isolation is proven.
- Cloudflare Worker deployment, environment bindings and Worker secrets must be verified; a repository commit is not a deployed Worker.
- Brevo sender/domain verification and API delivery tests remain owner/setup tasks.
- Meta Business/WABA/phone/template approval and token configuration are owner/setup tasks.
- Real delivery tests have not been performed; no production credentials, messages, billing or deployment are implied.
- Firebase App Check is not yet enforced. Register and verify the actual web app, then stage App Check enforcement before public launch.
- Staging email inbox/spam tests, WhatsApp recipient delivery, abuse/rate-limit tests, signup/login/password-reset regression and provider billing reconciliation remain required.
