> **Owner-confirmed implementation decision (2026-12-13):** Email OTP must use Cloudflare Worker + Cloudflare D1 (challenge/rate-limit metadata only) + Brevo transactional Email API v3 (email delivery). D1 does not send email. R2 is unrelated to OTP and is reserved for private application file storage. This supersedes the older SMTP/Firebase Secret Manager delivery notes below. See `docs/FIXED_INFRASTRUCTURE_AND_STAGING_DECISIONS.md` for the complete authoritative architecture and staging isolation rules.

# KHARCHASAATHI — Email OTP + WhatsApp OTP Authentication

Last updated: 2026-12-07

## Approved signup choices

Signup presents two mutually exclusive verification routes:

1. **WhatsApp OTP (mobile verification):** direct Meta WhatsApp Business Platform Cloud API using an approved Authentication template. No Firebase Phone Authentication is used. WhatsApp delivery failure does not trigger SMS.
2. **Numeric Email OTP (email verification alternative):** six-digit code delivered through Brevo SMTP. Firebase's standard email action link is not represented as an OTP.

The user chooses one route during signup; the two routes are alternatives, not a two-step requirement. WhatsApp verification sets the trusted `phoneVerified` claim and allows the account to proceed without a second Firebase email action link. Numeric Email OTP marks Firebase `emailVerified=true`. Ordinary sign-in for an already verified account does not require another OTP.

## Email OTP

- Provider: Brevo SMTP relay.
- Application generates a cryptographically random six-digit code.
- HMAC-SHA256 digest only is stored; raw OTP is never written to Firestore.
- Five-minute expiry, one-time use, five failed-attempt limit.
- 60-second resend cooldown; maximum three sends per email per hour.
- Maximum twenty sends per network IP per hour.
- Successful claim is bound to the newly created Firebase UID and marks Firebase Auth `emailVerified=true`.
- It does not set `phoneVerified`.
- The WhatsApp route does not mark the email address as verified; the auth guard accepts the trusted `phoneVerified` claim as the alternative signup proof.
- SMTP credentials and HMAC secret are stored in Firebase Secret Manager only.

Brevo's published Free plan currently includes 300 email sends per day, including transactional emails; daily quota is not a guaranteed delivery SLA. Review the live plan before public rollout:
https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan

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

## Required secrets

Email OTP:
- `OTP_HASH_SECRET` — high-entropy random secret, at least 32 bytes.
- `EMAIL_SMTP_HOST` — Brevo SMTP relay host.
- `EMAIL_SMTP_PORT` — 587 (STARTTLS) or 465 (TLS).
- `EMAIL_SMTP_USER` — Brevo SMTP login.
- `EMAIL_SMTP_PASS` — dedicated Brevo SMTP key, not the Brevo API key.
- `EMAIL_FROM` — verified sender on the authenticated KharchaSaathi domain.

WhatsApp OTP:
- `OTP_HASH_SECRET` — same OTP HMAC secret, never reuse provider credentials.
- `META_WA_PHONE_NUMBER_ID`
- `META_WA_ACCESS_TOKEN`
- `META_WA_TEMPLATE_NAME`
- `META_WA_LANGUAGE`
- `META_GRAPH_API_VERSION`

Configure secrets only in the intended KharchaSaathi staging project's Secret Manager. Do not paste values into chat, screenshots, GitHub or browser code.

## Not yet complete

- Brevo account/sender-domain verification and SMTP secret configuration are owner actions.
- Meta Business/WABA/phone/template approval and token configuration are owner actions.
- Real delivery tests have not been performed; no production credentials, messages, billing or deployment were changed.
- Firebase App Check is not yet enforced. Register and verify the actual web app, then stage App Check enforcement before public launch.
- Staging Functions deployment, email inbox/spam tests, WhatsApp recipient delivery, abuse/rate-limit tests, signup/login/password-reset regression and provider billing reconciliation remain required.
