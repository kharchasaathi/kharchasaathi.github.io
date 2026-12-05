# KHARCHASAATHI — OTP AUTHENTICATION DESIGN
Last updated: 2026-12-05
Status: **INTERIM MVP CHANNEL DECISION APPROVED; PROVIDER SETUP / PRODUCTION DELIVERY NOT APPROVED**
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io

## 1. Approved interim MVP decision

- **Primary phone verification:** Meta WhatsApp Business Platform / Cloud API Authentication template, subject to Meta onboarding, user opt-in and template approval.
- **Email ownership/recovery:** Firebase Authentication email verification action link and password-reset email action link.
- **SMS / MSG91:** deferred. Do not dispatch SMS, enable MSG91 fallback, add wallet funds, enable auto-recharge or run paid SMS tests until the user separately approves provider readiness and budget.
- **No parallel channel blast:** never send WhatsApp, SMS and email OTP at the same time.
- **Ordinary login:** no OTP on every login for an already verified account.
- **First-time signup / first-time Google account:** verify email ownership as applicable and phone ownership before protected business access.
- **Phone change / risk-based recovery:** require a fresh purpose-bound phone challenge.

**Terminology:** Firebase Auth email verification is a clickable action link, not a six-digit email OTP. Numeric email OTP is not part of the selected MVP. If requested later, it needs a separate server-side design, mail provider selection, pricing and abuse-control review.

This is a cost-conscious initial route, not a claim that WhatsApp is always cheapest or available in every country. Future provider routing must be based on current country-specific cost, coverage, consent, reliability and compliance.

## 2. Existing user and trial safety

- Preserve existing Firebase UIDs and all user data.
- Use authenticated Firebase provider-linking flows; never merge accounts solely because email strings match.
- Keep Email/Password and Google Sign-In.
- Do not require OTP on routine login for a previously verified user.
- Preserve the existing 14-day trial implementation. The 7-day trial is a Phase 09 target only; audit existing users and obtain separate approval before changing trial duration or eligibility.
- Do not let client-side writes self-assert trusted phone verification, Admin roles or subscription entitlements.

## 3. Signup and login flow

### Email / Password
1. User enters email and password.
2. Validate inputs and password policy.
3. Create/resume the Firebase account without changing an existing UID.
4. Send Firebase email verification action link.
5. Start phone verification through the trusted WhatsApp broker.
6. Keep protected business routes gated until required email and phone verification are server-trusted.
7. Provide safe resume/recovery for interrupted onboarding; avoid orphan accounts.

### Google
1. Use the existing Firebase Google provider.
2. Trust verified email only when Firebase/provider state confirms it.
3. First-time account completes phone verification before protected business access.
4. Existing verified users sign in without routine OTP.
5. Link providers only through authenticated Firebase provider-linking.

### Recovery
- Default password reset: Firebase email reset link.
- Phone re-verification only for phone changes or a separately designed risk-based sensitive recovery flow.
- Use generic user-facing errors where needed to reduce account enumeration.

## 4. WhatsApp provider requirements

Before any real delivery:
- Set up the appropriate Meta Business Portfolio / WhatsApp Business Account and sender phone number.
- Confirm the business/portfolio and phone-number eligibility required by Meta's current onboarding flow.
- Create and obtain approval for an Authentication message template.
- Collect and record user opt-in/consent.
- Configure the Cloud API endpoint and access token only in managed server-side secret storage.
- Verify delivery status and billing from provider evidence.
- Test only after user approves any paid message or billing impact.

Do not confuse WhatsApp Business Platform with the ordinary WhatsApp Business mobile app. WhatsApp onboarding is separate from India SMS DLT registration.

## 5. SMS / MSG91 deferred policy

SMS is not active in the MVP until separately approved.

Earlier owner-provided screenshot/confirmation indicated MSG91 e-KYC completion and a ₹50 wallet balance. This is historical user-provided evidence only. It does **not** establish:
- MSG91 SMS channel activation;
- DLT Principal Entity registration;
- sender ID/header approval;
- OTP content-template approval;
- API credential readiness;
- successful SMS delivery;
- correct message deductions or billing.

If SMS is reconsidered, verify the current provider dashboard and applicable Indian DLT requirements. Do not add funds or enable auto-recharge without explicit approval.

## 6. OTP security requirements

- Cryptographically secure server-side random OTP.
- Six numeric digits if required by the provider template.
- Store only a keyed HMAC/hash verifier; never store plaintext OTP.
- Five-minute expiry (initial policy).
- Single-use, atomic consume and replay prevention.
- Bind to normalized E.164 phone, purpose, UID/session/onboarding context and request ID.
- Attempt limits, resend cooldown, idempotency and server-side rate limiting.
- Redact OTP, credentials and unnecessary personal data from logs.
- Verify provider callback signatures.
- Keep secrets out of client bundles, GitHub and chat.
- A verified-phone state must be written only by trusted server-side logic.

## 7. Abuse and spend protection

Monitor privacy-minimized counters for allowed, blocked, challenged, dispatched, failed, delivered, verified and expired requests.

Apply layered controls across:
- phone;
- account;
- IP;
- device/session;
- destination country;
- provider/global traffic.

A blocked-request spike is an alert signal, not automatic proof of attack. Establish a normal baseline, inspect ratios and distribution, and use staged responses:
1. Observe.
2. Alert.
3. Targeted CAPTCHA/additional friction.
4. Scoped rate protection.
5. Emergency paid-dispatch pause only for credible spend threats.
6. Audited recovery/re-enable.

Do not block all users behind shared carrier NATs based on IP alone. Do not impose a fixed production daily spend ceiling without measured traffic and explicit approval. Count retries and any future fallback across all channels against one global cost ledger. Emergency paid-dispatch pause must not disable normal login for already verified users.

## 8. Existing PR #98 — review gate

- PR: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/98
- Branch: `feature/phase01-whatsapp-sms-otp`
- Last verified head: `6ef6055dbd2d7067f1b3d774e5c65a03744ba593`
- At the 2026-12-05 audit it was open, non-draft and mergeable.
- Business Modules Validation #47519612129: PASS.
- Firestore Security Rules #47519612179: PASS.
- These CI runs apply to the exact head SHA and do not prove real provider delivery.
- PR #98 contains Meta WhatsApp primary plus MSG91 SMS fallback. The SMS fallback conflicts with this interim decision. Align it to a safe default-off/deferred state before merge; retain reusable SMS code only if it cannot dispatch unexpectedly and does not add unsafe complexity.
- Review existing signup, login, password reset, Google Sign-In, phone-claim and trial behavior before any code change.

## 9. Current readiness

| Item | Status |
|---|---|
| Interim channel decision | APPROVED — design only |
| WhatsApp Cloud API setup / approved template / opt-in | NOT_TESTED |
| WhatsApp credentials in secure secret store | NOT_CONFIGURED |
| Firebase email verification / reset links | Existing flow requires regression verification |
| MSG91 e-KYC | Owner-reported screenshot evidence only |
| MSG91 SMS / DLT / header / template / API | NOT_TESTED |
| SMS fallback | DEFERRED / MUST NOT DISPATCH |
| Real WhatsApp delivery | NOT_TESTED |
| Provider billing reconciliation | NOT_TESTED |
| Distributed abuse simulation | NOT_TESTED |
| Production provider activation | NOT_APPROVED |

## 10. Release gates

- No paid provider test without explicit approval.
- No provider secrets in source code or chat.
- No production Firebase Rules/Auth/settings changes without exact proposal and explicit approval.
- No merge of PR #98 until SMS fallback aligns with this decision and regressions pass.
- No OTP delivery claim until a real, approved provider delivery test and billing reconciliation pass.
- No Phase 08 completion until every exit criterion in the master roadmap is evidence-backed.
