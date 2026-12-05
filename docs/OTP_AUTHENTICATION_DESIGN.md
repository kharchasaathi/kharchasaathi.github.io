# KHARCHASAATHI — AUTHENTICATION & OTP DESIGN

Status: DESIGN APPROVED FOR IMPLEMENTATION PLANNING; PROVIDER/PRODUCTION CONFIGURATION NOT APPROVED
Date: 2026-12-05
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io

## 1. Product decision

Build a low-friction, secure authentication experience without replacing existing Firebase accounts or changing existing user UIDs.

Authentication entry points:
- Continue with Email
- Continue with Google

Ordinary sign-in must not require a new OTP on every login. New accounts must prove control of their email (Firebase email action link for Email/Password; Google verified-email claim for Google Sign-In) and verify a mobile number before using protected business features.

The user must never be forced to choose an OTP delivery channel before the first attempt. A trusted server-side OTP broker chooses the lowest-cost eligible channel using current country-specific provider pricing, provider availability, delivery health, consent and regulatory eligibility. WhatsApp is not automatically assumed to be cheaper than SMS in every country or every Meta pricing category.

## 2. Email/Password signup

1. User enters email and password (with confirmation).
2. Validate password strength and email format.
3. Verify phone number through the OTP broker before granting business access.
4. Create or complete the Firebase Email/Password account without changing an existing UID.
5. Send Firebase email verification action link.
6. Keep account in a restricted onboarding state until both email and phone are verified.
7. Create/continue the existing user profile under the same Firebase UID; do not overwrite existing business data or subscription/trial fields.

Implementation may create the Firebase account before phone verification where needed for Firebase flow compatibility, but the account must remain gated from protected business routes until server-trusted phone verification is complete. Avoid creating orphan accounts; provide safe resume/recovery behavior.

## 3. Google signup/sign-in

1. Use the existing Firebase Google provider via the supported popup/redirect flow.
2. Treat Google email as verified only when Firebase/provider data confirms it.
3. First-time accounts must verify a phone number before protected business access.
4. Existing Google users with a verified phone must not be asked for OTP on every login.
5. Preserve the Firebase UID and all existing Firestore data.
6. If the same email already has an Email/Password account, use an authenticated account-linking flow. Never link accounts based only on matching email text or client-supplied claims.
7. Do not require a separate password for Google-only accounts. Offer password setup/linking later as an explicit account-security action.

## 4. Sign-in and recovery

- Email/Password sign-in: email + password; no routine OTP.
- Google sign-in: Google authentication; no routine OTP for a previously verified account.
- Forgot Password: Firebase password-reset email action link by default; do not add SMS cost to every reset.
- Additional phone verification may be required for risk-based recovery or sensitive account changes, after a separate abuse/risk policy is implemented.
- Use generic user-facing responses where necessary to avoid account/email enumeration.
- Provide resend verification and recovery guidance without exposing account existence.

## 5. Searchable international phone input

The phone-number control is mandatory on signup and phone-change flows.

Requirements:
- Search all ISO 3166-1 country/territory entries supported by the maintained phone metadata library.
- Search by country/territory name, common alias, ISO alpha-2 code, and calling code (e.g. India, IN, +91).
- Show flag (decorative), country name and calling code; keep accessible text labels.
- Default to browser locale region only when available; otherwise default to India. User can always change it. Do not silently infer or lock a country from IP location.
- Validate national number using maintained libphonenumber metadata, not regex alone.
- Normalize and store phone in E.164 format; separately retain ISO country code and calling code as metadata.
- Handle shared calling codes (e.g. +1) by country/territory metadata; a calling code alone does not uniquely identify a country.
- Show a clear unsupported-country message if no approved provider can deliver there. Do not claim worldwide OTP coverage just because the selector lists a country.
- Ensure keyboard search, screen-reader labels, mobile viewport usability and paste/autofill support.
- Never overwrite a previously verified number without a fresh verification.

## 6. OTP delivery broker

The client must call a trusted backend endpoint; provider credentials and OTP secrets must never be shipped to browser JavaScript.

Channel decision:
1. Determine destination country and the currently approved/available routes.
2. Check WhatsApp opt-in/eligibility and approved Authentication template availability.
3. Compare current per-message cost, country coverage, expected delivery health, throughput and fallback readiness.
4. Select the lowest-cost eligible route that meets the configured reliability policy.
5. If provider reports a hard failure or the delivery timeout policy expires, offer/trigger the next eligible channel using the same short-lived challenge where safe.
6. If no route is eligible, explain the issue and provide a manual alternate-channel action. Do not repeatedly send to every channel.

Initial provider candidates:
- India SMS: 2Factor and Fast2SMS (compare current contracted rate, DLT requirements, delivery receipts, failed-message billing and support).
- International SMS: Twilio or another verified country-coverage provider.
- WhatsApp: Meta-approved Business Solution Provider / Cloud API route, after template and opt-in compliance.
- Email ownership: Firebase Auth email verification; a transactional email provider is not needed for the initial Firebase action-link flow unless later requirements justify it.

Provider selection is NOT final until official current pricing, destination coverage, taxes, DLT/headers/templates, minimum fees, delivery tests and a signed-off budget are recorded. Previous quoted prices are estimates only and must be rechecked before purchase.

## 7. OTP security policy

- Generate cryptographically secure random OTPs on the server.
- Store only a keyed hash/HMAC or equivalent protected verifier; never store/log plaintext OTP.
- Five-minute expiry (initial proposal); single-use; atomic consume.
- Bind challenge to normalized phone, purpose, user/session/onboarding context and request ID.
- Prevent replay, concurrent double-use and cross-purpose reuse.
- Resend cooldown and configurable attempt/request limits per phone, account, IP/device and destination.
- Progressive cooldown, abuse signals and CAPTCHA only when risk warrants.
- Generic rate-limit message: “You've reached today's verification limit. Please try again later.”
- Do not reveal exact thresholds to unauthenticated attackers.
- Use idempotency keys for provider dispatch and verification completion.
- Redact phone/email/OTP and provider response secrets from logs.
- Store provider secrets only in managed server-side secrets.
- Persist a verified-phone state through trusted backend / server-validated writes; client-side Firestore writes must not be able to self-assert phoneVerified=true.

Proposed initial tuning (must be load/abuse tested before production):
- OTP lifetime: 5 minutes.
- Resend cooldown: 60 seconds.
- Verification attempts: 5 per challenge.
- Resends: 3 per rolling day per phone as a starting ceiling.
- Overall daily quotas: configurable and risk-based across phone, account, IP and provider.
These are starting controls, not immutable universal limits.

## 8. Backend and Firebase integration

- Audit current Firebase Authentication, Firestore Rules, deployed project identity, authorized domains, App Check and server deployment capability before implementation.
- Choose Cloud Functions or a secured Cloudflare Worker only after verifying the current deployment model, service-account trust, Firebase Admin SDK/custom-token needs, secret storage and monitoring.
- Cloudflare Workers are an execution/broker layer, not an SMS gateway.
- Backend must verify provider callbacks/signatures and OTP state.
- For Firebase Custom Auth, mint custom tokens only from a trusted server after successful OTP verification and only for the intended UID.
- Account linking must use Firebase's authenticated provider-linking flow.
- Do not change production Firestore Rules, Firebase providers, credentials, secrets, billing or payment configuration without explicit user approval.
- Do not alter current trial/subscription logic in this authentication change. The source currently creates a 14-day trial in ensureUserDoc(); Phase 09 must separately reconcile the target 7-day trial.

## 9. Existing source audit (main at baseline b601379f8553e4c53878778b24e8795ec395b582)

Inspected:
- login.html: Email/Password login only; no visible Google button and no Forgot Password link.
- signup.html: direct Email/Password signup through fsSignUp; no phone field or Google signup UI.
- js/firebase.js: Firebase compat SDK; fsSignUp creates account, ensures user doc, sends email verification. Auth state handler routes unverified users to verify-email.html. Existing ensureUserDoc currently sets a 14-day trial for newly created user docs.
- reset-password.html: Firebase reset email flow exists.
- verify-email.html: email resend and verification refresh flow exists.
- firestore.rules: repository file scopes users/{uid}/descendants to matching authenticated UID and denies all other paths. This does NOT prove currently deployed Console rules or server Admin authorization.
- firebase.json: Firebase Hosting serves the repository root; Firestore Rules file configured.
- package.json: existing Firestore Rules emulator test script; no Firebase Functions package/deployment found in the inspected root package.
- No Google sign-in implementation or country phone-input library was found in the inspected login/signup source.

## 10. Delivery plan and gates

A. Phase 01 prerequisites:
- Confirm exact Firebase project ID in Console matches the production app.
- Verify deployed Firestore Rules and Auth settings.
- Verify UID isolation, Admin authorization and trusted backend options.
- Confirm authorized domains and App Check plan.

B. Phase 08 implementation:
- Add accessible Login/Signup/Google UI and searchable country selector.
- Add server-side OTP broker and provider adapters.
- Add challenge persistence, hashing, expiry, atomic single-use, rate limiting and audit-safe logging.
- Add Firebase account linking and phone verification gates.
- Add automated tests for routing, country normalization, OTP lifecycle, abuse limits and UID preservation.

C. Validation:
- Existing email/password login and reset regression.
- Google new/existing account flows.
- Existing account linking without UID change.
- All-country selector search and shared calling-code cases.
- Provider delivery/fallback and failure billing checks.
- OTP expiry, replay, wrong code, attempt limit, cooldown and daily quota.
- Two-account isolation and cannot self-assert verified phone.
- Android mobile and desktop visual tests.

D. Release gates:
- No production credentials/provider keys configured until user approves selected provider and budget.
- No production Auth settings/Firestore Rules changed without explicit approval.
- No OTP feature marked complete until real delivery tests and server-side abuse tests pass.
- No merge/deploy claim until CI, PR, deployment and live behavior are verified.

## 11. Current status

- Architecture: documented.
- Searchable all-country phone input requirement: accepted for implementation.
- Provider choice: pending fresh official pricing and delivery evaluation.
- OTP backend: not implemented.
- Country selector UI: not implemented.
- Google Sign-In UI/linking: not implemented.
- Production Firebase settings: unchanged.
- Credentials/secrets: not configured.
- End-to-end OTP delivery: NOT TESTED.


## 12. Abuse detection: blocked-request anomaly first (no fixed ₹500 default)

Product decision from 2026-12-05: do NOT use a low fixed daily rupee cap (such as ₹500) as the primary abuse trigger. A spend cap that is too low can interrupt legitimate onboarding. The primary early-warning signal should be unusual growth and patterns in denied/blocked OTP requests, combined with delivery and billing telemetry.

### 12.1 Signals and baseline
- Record privacy-minimized counters for OTP requests: allowed, denied, challenged, provider-dispatched, provider-failed, delivered (when receipts exist), verified and expired.
- Record a normalized block reason code (e.g. cooldown, per-phone velocity, account velocity, IP/device risk, country/provider eligibility, global anomaly policy); do not log OTP values or unnecessary personal data.
- Build rolling baselines by hour/day and compare current blocked-request volume/rate with the same time windows and recent normal traffic. Account for legitimate signup campaigns, seasonality and growth.
- Detect both absolute spikes and abnormal ratios (blocked / total requests), plus concentration and distribution across phone numbers, accounts, IP ranges, devices, countries and provider routes.
- A distributed attack may spread across many numbers, accounts, IPs and devices. Per-phone limits or a single-IP limit alone are insufficient.

### 12.2 Graduated response
1. **Observe:** collect counters and establish a baseline; do not block users merely because the overall count is high.
2. **Alert:** when blocked-request volume/rate deviates materially from the learned baseline or multiple independent risk signals rise, notify Admin with time window, dimensions and reason breakdown.
3. **Targeted friction:** apply CAPTCHA/attestation or stronger checks only to suspicious request cohorts; use progressive cooldowns for the affected phone/account/device. Do not globally block all genuine users based on one aggregate spike.
4. **Route protection:** pause retries/fallback for suspicious cohorts; ensure WhatsApp-to-SMS fallback does not multiply sends or bypass the same challenge budget.
5. **Emergency containment:** if evidence indicates provider spend is actively at risk, Admin may pause new OTP dispatch globally or by provider/country. Existing verified users' ordinary email/password and Google login must continue to work. Provide a safe retry path after the incident.
6. **Recovery:** require an auditable Admin review to restore paused routes; retain incident metrics and provider billing reconciliation.

### 12.3 Spend protection without a blunt user-facing cap
- Keep a configurable backend/provider emergency spend ceiling as a last-resort safety fuse, not the normal abuse classifier. Do not hard-code ₹500 or any other production amount without measured traffic, provider billing semantics and explicit owner approval.
- Use provider account-level spend/volume alerts and caps where available, plus internal rolling cost forecasts and a dispatch kill switch.
- Count every billable attempt, retry and fallback across all channels/providers against the same incident-level spend accounting. Confirm from provider invoices whether failed, timed-out or undelivered requests are billable.
- Before any global kill switch activates, alert Admin when possible; if the approved emergency ceiling is reached, stop paid dispatch rather than silently incurring uncontrolled cost. Existing verified users' normal sign-in remains available.
- Admin dashboard should show blocked-request trend, allowed-to-blocked ratio, top reason codes, affected dimensions, provider dispatches, estimated/actual billable cost, fallback count and kill-switch state.

### 12.4 False-positive safeguards and privacy
- A shared carrier NAT, office, school or public Wi-Fi IP must not by itself trigger a broad block. Combine signals and scope controls narrowly.
- Device fingerprints and IP reputation are risk signals, not identity proof; minimize retention and avoid invasive collection.
- Do not reveal exact thresholds or internal detection rules to unauthenticated users.
- Keep user-facing messages actionable and generic; do not expose whether another account or phone number exists.
- Alert thresholds and anomaly multipliers must be calibrated from observed legitimate traffic and abuse simulations before production. They are not fixed until measured.
- Test distributed-abuse simulations across many numbers/accounts/IPs/devices, false-positive cases (shared IP and signup spikes), provider retries, billing reconciliation, kill-switch behavior and normal login continuity.

**Acceptance principle:** a rise in blocked requests is an investigation/alert signal, not automatic proof of attack. Escalate only when corroborated by pattern, risk and/or provider-cost evidence. No arbitrary rupee threshold may be used to routinely reject genuine users.
