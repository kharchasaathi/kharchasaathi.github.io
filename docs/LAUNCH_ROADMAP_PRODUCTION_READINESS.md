# KHARCHASAATHI — MASTER DEVELOPMENT WORKFLOW
Last updated: 2026-12-05
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Website: https://kharchasaathi.in
Default branch: main

> Single source of truth for the development plan. This document defines scope and exit criteria; it is not itself proof that implementation is complete. Live GitHub, Firebase Console, CI, deployment and test evidence take precedence over historical notes.

## 1. Main Objective

Continue the existing KharchaSaathi project. Do not rebuild from scratch. Preserve the existing GitHub repository, website, Firebase backend, Firestore data model, business modules, financial calculations, authentication, UI and prior development.

Develop through Phase 00–11. Each phase records scope, tasks, dependencies, completion criteria, validation, GitHub evidence, deployment status and remaining work. A phase is COMPLETED only when its defined exit criteria are evidence-backed. Independent tasks may proceed while another task is blocked, but a later phase must not be represented as completed prematurely.

Final goal: a secure, reliable, English-only, global-ready, multi-currency, configurable-tax, multi-user Business Management SaaS, with an Android application and Google Play release.

## 2. Existing Project Details

- Project: KharchaSaathi
- Repository: `kharchasaathi/kharchasaathi.github.io`
- GitHub: https://github.com/kharchasaathi/kharchasaathi.github.io
- Default branch: `main`
- Website / primary web app: https://kharchasaathi.in
- Frontend: HTML, CSS, JavaScript
- Backend: Firebase Authentication + Cloud Firestore
- Hosting: GitHub Pages and Firebase Hosting workflows are both present; verify their current role and deployment output on each cycle.
- Product: Business Management / Mini ERP / SaaS

### Current verified GitHub baseline (2026-12-05)

- Main SHA: `f8687b091c5612801ea21a0f7234c31fd0a613e9`
- PR #93 merged: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/93
- PR #93 merge SHA: `f8687b091c5612801ea21a0f7234c31fd0a613e9`
- Business Modules Validation run #47490668833: PASS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490668833
- Firebase Hosting run #47490700367: PASS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490700367
- GitHub Pages run #47490699621: PASS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490699621
- Live website opened successfully on 2026-12-05: https://kharchasaathi.in
- Main branch protection was reported `protected: false` at audit time.
- Open PRs observed: #92 (OTP design documentation), #91 (older Phase 00/security baseline documentation). Re-check and reconcile before closing/merging; do not assume their current state.
- PR #88 remains historical completed work; it is not the current main SHA.

Always fetch the latest main SHA, branches, PRs, Actions, logs and deployment status before each new work cycle. Never treat this baseline as permanently current.

## 3. Existing Modules — Preserve

- Business Dashboard
- Business Profile
- Product Categories
- Stock Management
- FIFO Purchase Batches
- Sales Management
- Credit Sales & Collections
- Customer Credit Khata Book
- Mobile Repair / Service Management
- Daily Ledger
- Income & Expenses
- Withdrawals
- Opening & Closing Balance
- Profit Calculations
- Existing GST Calculations
- Universal Finance Bar
- Accounting Audit
- Firebase Cloud Synchronization
- Login / Signup / Password Reset
- PWA Support
- Financial Overview
- Business Data Reset

Daily Ledger and Customer Credit Khata Book must remain separate modules, with separate navigation, records and safety behavior. Do not remove existing modules or rewrite financial history.

### Existing work to preserve — do not rebuild

- PR #45: Credit synchronization / idempotency work.
- PR #54: Khata navigation/UI.
- PR #55: Payment history and Print/PDF improvements.
- PR #56: Khata data safety and validation.
- PR #57: Credit payment ledger posting.
- PR #58: Global reset protection and usage estimate.
- PR #59: Dedicated Khata backup/reset and usage estimate.
- PR #69–#77: Financial Overview and related UI/financial work.
- PR #87: Daily Ledger archive safety.
- PR #88: Partial credit installment reconciliation by posting date.

Verify current code and regression behavior; do not assume a prior PR proves current production behavior.

## 4. Master Phase Workflow

### PHASE 00 — PROJECT AUDIT & BASELINE
Priority: P0; start every new work cycle.

Tasks:
1. Verify latest main SHA, active branches, open/merged PRs and changed files.
2. Inspect latest GitHub Actions, failed jobs and logs.
3. Verify Firebase Hosting and GitHub Pages deployment jobs independently.
4. Open the live website and record whether it responds; distinguish page availability from full feature verification.
5. Inventory existing modules, frontend, Firebase project/configuration, data paths and tests.
6. Review previous roadmap, continuation notes, reset safety notes and prior development.
7. Record existing bugs, blockers, deployment differences and outstanding approvals.
8. Maintain baseline tracker and exact evidence URLs.

Documents to maintain:
- `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` (this master workflow)
- `docs/NEW_CHAT_CONTINUATION_PROMPT.md`
- `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`
- `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md`
- `docs/RESET_DATA_SAFETY.md` (retain and consult for reset/backup work)

**Phase 00 status at 2026-12-05: COMPLETED for the recorded baseline cycle.** Evidence: main SHA `f8687b091c5612801ea21a0f7234c31fd0a613e9`, PR #93 merged, Business Modules Validation PASS, Firebase Hosting PASS, GitHub Pages PASS and live website opened. This is a dated baseline, not a claim that all app features were manually tested. Re-run Phase 00 at the start of every future work cycle.

### PHASE 01 — FIREBASE SECURITY & BACKEND FOUNDATION
Priority: P0 — public launch blocker. No public global launch until exit criteria pass.

#### A. Firebase Authentication audit
- Email / Password.
- Google Sign-In.
- Mobile number verification flow.
- Password reset.
- Session handling and sign-out.
- Account linking and duplicate-provider behavior.
- Account deletion.
- UID preservation and account/data ownership.
- Authorized domains and email templates.
- Password policy, sign-up quota, SMS region policy and fraud prevention settings.

#### B. Current Firebase Console evidence recorded 2026-12-05
- Firestore → Rules screenshot showed authenticated UID-scoped access under `/users/{userId}/{document=**}`, with a default-deny catch-all. Screenshot did **not** show public `allow read, write: if true`. Repository Rules are also UID-scoped. This is a screenshot observation; verify project identity, deployed version and current Rules again before any production change.
- App Check → APIs screenshot: Cloud Firestore and Authentication both displayed Monitoring, 0% verified and 100% unverified requests at the time of capture. This is not Enforcement.
- App Check → Apps screenshot: two Web Apps (`KharchaSaathi Web` and `kharchasaathi-web`) showed Register actions and no attestation provider. Match each app's Firebase App ID against repository config before registering. Do not enforce until the correct app(s) are registered, tested and verified.
- Authentication → Sign-in method: Email/Password and Google both Enabled. Phone provider was not shown as enabled. SMS MFA panel indicated upgrade required; SMS MFA is separate from the planned first-time phone verification flow.
- Authentication → Users: 12 test accounts were visible. Owner confirmed these are test-only accounts and may be deleted; no real production user data is tied to them. Do not delete automatically; perform cleanup only after verifying the target Firebase project and obtaining an explicit cleanup action/confirmation.
- Authentication → Settings → User account linking: “Link accounts that use the same email” was selected. Account linking must still use a secure authenticated provider-linking flow; do not merge accounts solely by matching an untrusted email string.
- Authorized domains screenshot showed `localhost`, `kharchasaathi-main.firebaseapp.com`, `kharchasaathi-main.web.app`, and `kharchasaathi.in`. These cover the observed development, Firebase and primary web domains. `www.kharchasaathi.in` is not currently required and must not be added without a real need.
- Product architecture is both a website at `https://kharchasaathi.in` and an Android app. Both should use the same Firebase backend and account identity. The Android app does not require a `www` web domain; configure Android OAuth/app identity separately when building the app.
- Password policy, User actions, Blocking functions, User activity logging, Sign-up quota, SMS region policy, Fraud Defense details, Storage, API key restrictions and live deployed backend endpoints remain to be inspected.

#### C. Firestore Rules and UID isolation
- Confirm deployed Rules in Firebase Console and compare with repository `firestore.rules`.
- Test `users/{uid}`, `users/{uid}/data/{key}`, settings, ledger, ledgerPostings, Customer Khata records, subscription records and any user-specific Storage paths actually used by code.
- Unauthenticated reads/writes must fail.
- User A must not read/write User B's data.
- Test nested paths, queries/list behavior and account switching.
- The earlier repository audit found that the owner can write the complete own `users/{uid}` tree, including root entitlement fields such as `plan`, `trialStartedAt`, `trialEndsAt`, and `subscriptionActive`. This is a HIGH priority authorization gap. Client writes must not create or modify trusted subscription/trial/payment/admin fields.
- Inventory all legitimate fields and all client write paths before drafting restrictive Rules. Do not guess a schema or break existing user data.

#### D. Admin and trusted backend
- Server-trusted Admin authorization, preferably Firebase custom claims assigned only by trusted Admin SDK code.
- Enforce Admin permissions in backend and Rules; never rely on hidden UI or client-side role flags.
- Admin-only operations, user management, quota management and audit logs.
- Server-side validation for trusted operations and subscription entitlements.
- Identify Cloud Functions, Cloudflare Workers or other API endpoints and verify permissions/secrets. A Worker can broker requests; it is not an SMS gateway.

#### E. App Check, API and application security
- Register correct Firebase Web App(s) with an appropriate attestation provider.
- Keep App Check in Monitoring until verified legitimate traffic is attested; then enable Enforcement in a controlled, reversible rollout.
- Verify Google API key restrictions, authorized origins/domains and OAuth configuration.
- Audit XSS, unsafe `innerHTML`, injection, old localStorage admin-password patterns and client-trusted fields.
- Audit Storage Rules if Firebase Storage is used.
- Keep secrets out of source code and browser bundles; use managed server-side secrets.
- Verify session handling, token validation, account deletion and error handling.

#### F. Security validation
- Unauthenticated read/write denial.
- User A/User B isolation.
- Nested path and query isolation.
- Protected entitlement/admin field tampering denial.
- Invalid/expired token handling.
- Server-verified Admin authorization.
- App Check valid/invalid token behavior.
- Storage access isolation if Storage is used.
- Test only with isolated test accounts/data.

**Mandatory approval gate:** before changing production Firestore Rules, Firebase settings, credentials, secrets, IAM permissions, provider configuration or deleting test accounts, show the exact proposed change, risks and test evidence and obtain explicit user approval. Never press Publish/deploy on the owner's behalf without that approval.

**Exit criteria:** deployed Rules verified; no public access; UID isolation and unauthenticated denial pass; server-trusted Admin authorization passes; subscription/trial fields protected; App Check configured and safely enforced; API/Storage/backend security audited; tests and deployment evidence recorded.

### PHASE 02 — FINANCIAL & CUSTOMER KHATA INTEGRITY
Priority: P0 — real business data safety.

Preserve PR #45, #54–#57 and #88; do not rebuild.

A. Customer Khata:
- Customer creation, duplicate handling, search, opening balance, historical entries, multiple product lines, credit entries, edit/correction workflow.
- Cash/UPI, partial/full/multiple payments, FIFO allocation, payment history, idempotency and pending reminders.
- Page-wise statements, opening/closing balances, Print/PDF.

B. Sales integration:
- Cash/credit sale, Khata synchronization, collection synchronization, duplicate sale prevention, partial/full settlement and historical sale handling.

C. Daily Ledger:
- Sales profit, investment return, tax collection, partial collection posting, actual posting date, idempotency, failed-write recovery, retries and duplicate prevention.

D. Reconciliation:
- Reconcile Sales, Khata, Collections and Daily Ledger totals.
- Preserve sale-time tax snapshots when tax settings later change.
- Do not recalculate historical transactions using current tax settings.
- Do not silently modify closed historical ledger records.

E. Regression:
- Stock/FIFO, Sales, Services, Expenses, Withdrawals, Profit, Tax, Daily Ledger and Reset modules.

**Exit:** all financial totals reconcile; partial/full/duplicate/retry/failure tests pass; no silent loss or duplicate posting; historical data safe.

### PHASE 03 — ADMIN DASHBOARD & STORAGE MANAGEMENT
Priority: P0/P1.

- Secure Admin login/authorization.
- User list, account status and user-specific usage report.
- Last usage measurement, Firestore document-size estimate and storage breakdown.
- Admin-assigned per-user quota, remaining capacity and warnings.
- 75%, 90%, 100% thresholds.
- Safe write blocking or upgrade flow at quota limit.
- Trusted backend enforcement; UI-only quota is not enforcement.
- Separate per-user estimates from project-wide Firestore billing/usage. Do not present estimates as actual billing meters.

**Exit:** Admin authorization, reports, quota assignment, server-side enforcement and warnings pass.

### PHASE 04 — BACKUP, RESTORE & DISASTER RECOVERY
Priority: P1.

Preserve PR #58, #59 and #87.
- Khata JSON backup, schema validation, restore preview and explicit confirmation.
- Rollback-safe restore.
- Full business data export/restore.
- Retention, recovery documentation and separate test-account restore.
- Device recovery test.
- Never first-test restore on production; never overwrite historical data without backup and approval.

**Exit:** Khata backup/restore, business export/restore and rollback demonstrated; recovery documentation complete.

### PHASE 05 — FIRESTORE SCALABILITY & RELIABILITY
Priority: P1.

- Firestore 1 MiB document limit and large-array audit.
- Audit `users/{uid}/data/{key}` and real access patterns.
- Pagination, multi-device sync, offline/reconnect, concurrent edit and stale-write prevention.
- Account switching, read/write usage, project cost and storage growth monitoring.
- Migration only when evidence requires it: schema documentation, backup, plan, test migration, data comparison and rollback.
- No irreversible migration without explicit approval.

**Exit:** document-size risk assessed; multi-device/concurrent/offline tests pass; safe migration plan available if needed.

### PHASE 06 — ENGLISH-ONLY UI & MOBILE UX
Priority: P1.

A. English-only:
- All user-facing navigation, buttons, labels, messages, errors, validation, notifications, print/PDF, reports, setup, login/signup and subscription UI.
- Do not alter user-entered names, notes, business names or historical data.

B. Mobile UI:
- Review Stock, Sales, Credit Sales, Customer Khata, Daily Ledger, Financial Overview and wide tables.
- Fix hidden data on vertical scroll and unnecessary horizontal scrolling.
- Responsive cards/compact rows, key information first, expandable details, text wrapping and touch-friendly controls.
- Preserve desktop behavior.

C. Screenshot workflow:
- For every user screenshot: identify screen, visible evidence, issue, PASS/FAIL/NOT TESTED, next action and exact next screenshot/request.
- Do not claim live behavior from code review or screenshot alone.

**Exit:** English-only audit, Stock/Sales/Khata/Ledger mobile tests, desktop regression and Android browser compatibility pass.

### PHASE 07 — GLOBAL CURRENCY & TAX ENGINE
Priority: P1.

A. Country setup:
- Country selection, international phone calling code, date/time zone, number and address format.

B. Currency:
- ISO 4217 currencies (INR, USD, EUR, GBP, AED, SAR, CAD, AUD, JPY and others).
- Business default currency, symbol, formatting and decimal precision.
- Never convert historical transactions automatically when default currency changes.
- Exchange-rate conversion is a separate feature requiring explicit design and rate source.

C. Flexible tax:
- User-facing generic term “Tax”; business-defined tax name (GST, VAT, Sales Tax, etc.).
- Enable/disable, name, percentage, tax type, inclusive/exclusive, multiple components where needed, product-specific rates and registration details.
- Calculation preview and reports.
- Example: price 100 + 10% exclusive tax = tax 10, total 110.
- Preserve old GST records and compatible database fields. Audit before any rename/migration.
- Preserve sale-time tax snapshots and historical amounts.
- Research jurisdiction-specific rules; do not assume universal compliance.

**Exit:** currency formatting/precision, historical currency safety, custom tax, inclusive/exclusive, product rates and reports pass.

### PHASE 08 — OTP AUTHENTICATION & FAKE ACCOUNT PROTECTION
Priority: P1.

#### A. Approved low-cost initial delivery policy (2026-12-05)
The current MVP decision is deliberately narrower than the future multi-provider architecture:

- **Primary phone verification:** Meta WhatsApp Business Platform / Cloud API Authentication template, after required Meta setup, user opt-in and template approval.
- **Email ownership and recovery:** Firebase Authentication email verification action link and password-reset email link.
- **SMS / MSG91:** deferred for now. Do not dispatch SMS, activate SMS fallback, add MSG91 wallet funds, or perform paid SMS testing until the user separately approves the provider, DLT/sender/template readiness and budget.
- **No multi-channel blast:** never send WhatsApp, SMS and email OTP simultaneously.
- **Ordinary login:** Email/Password and Google Sign-In continue without a new OTP for an already verified account.
- **First-time signup / Google account:** verify email ownership as applicable and verify the mobile number before protected business access.
- **Phone change / sensitive recovery:** require a fresh, purpose-bound phone verification; do not apply OTP to every ordinary login.

Important terminology: Firebase's standard email verification is an **action link**, not a six-digit numeric email OTP. The selected initial design uses that link. If a numeric email OTP is later required, design a separate secure server-side email OTP service and compare its provider cost before implementation; do not describe the Firebase link as an email OTP.

This is an interim MVP channel choice, not a claim that WhatsApp is the cheapest or available in every country. Keep provider adapters extensible. International expansion requires a country-by-country coverage, consent, pricing, reliability and compliance review.

#### B. Delivery provider readiness and safety
- WhatsApp Cloud API requires the appropriate Meta Business Portfolio / WhatsApp Business Account / phone-number setup, an approved Authentication template, user opt-in and configured secure credentials.
- India DLT registration is relevant to Indian SMS delivery, not a substitute for WhatsApp onboarding. If SMS is reconsidered, verify Principal Entity, sender/header and content-template requirements with the telecom/provider sources before enabling it.
- MSG91 e-KYC completion and ₹50 wallet balance are recorded only as **owner-provided screenshot / confirmation evidence** from an earlier session. They do not prove SMS channel activation, DLT registration, sender ID/header approval, OTP template approval, API configuration or successful delivery.
- Do not add wallet funds, enable auto-recharge, configure paid production dispatch or send a live paid OTP without explicit user approval.
- Provider secrets must remain in Firebase Secret Manager or another approved server-side secret store; never put API keys in browser code, GitHub source, screenshots or chat.
- No provider credentials or real end-to-end delivery test are currently evidenced. Delivery status remains **NOT_TESTED** until a controlled, approved test is completed and provider billing is reconciled.

#### C. Existing PR #98 — mandatory review before merge
- PR: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/98
- Branch: `feature/phase01-whatsapp-sms-otp`
- Last verified head: `6ef6055dbd2d7067f1b3d774e5c65a03744ba593`
- PR was open, non-draft and mergeable at the 2026-12-05 audit.
- Business Modules Validation run #47519612129: PASS.
- Firestore Security Rules run #47519612179: PASS.
- These CI results apply only to the exact head SHA above. They do not prove real WhatsApp/SMS delivery or provider readiness.
- PR #98 includes Meta WhatsApp primary delivery and MSG91 SMS fallback. That SMS fallback conflicts with the newly selected interim policy. Review and align the implementation so SMS dispatch is disabled/deferred behind a safe, default-off feature flag or removed from the active user path, while preserving reusable code only if it is safe and useful. Do not merge PR #98 as-is until this discrepancy and the complete signup/login regression are resolved.
- Existing trial behavior must remain unchanged. The current implementation has a 14-day trial; do not change it to the Phase 09 target of 7 days without a separate audit and explicit approval.

#### D. OTP security and abuse controls
- Server-side cryptographically secure OTP generation.
- Store keyed hash/HMAC, never plaintext OTP.
- Five-minute expiry, single use, atomic consume, replay prevention and purpose/session binding.
- Resend cooldown, attempt limits, idempotency and server-side rate limiting.
- No OTP or secrets in logs; validate provider callback signatures.
- Apply layered velocity/risk controls by phone, account, IP, device/session, country and global traffic.
- Monitor allowed, blocked, challenged, dispatched, failed, delivered, verified and expired counters; reconcile billable provider attempts.
- A rise in blocked requests is an investigation signal, not proof of attack. Use observe → alert → targeted friction → scoped rate protection → emergency paid-dispatch pause only for credible spend threats.
- Protect genuine users behind shared NAT/mobile carrier IPs. Do not apply a blunt global limit or arbitrary daily spend cap without measured traffic and explicit approval.
- Emergency paid-dispatch pause must not disable ordinary login for already verified users.

#### E. Global phone input and future provider expansion
- Searchable country/territory selector with country name, alias, ISO code and calling code.
- Validate with maintained phone metadata / libphonenumber; store normalized E.164 plus country metadata.
- A listed country does not imply provider coverage. Show unsupported-route guidance.
- Future SMS/international providers may include MSG91, Fast2SMS, 2Factor, Twilio or other suitable services, but select only after current official pricing, country coverage, GST, DLT, templates, minimums, failed-send billing and delivery reliability are verified.
- Cloudflare Workers may broker secure requests; they are not an SMS gateway.

#### F. Exit criteria
- Approved channel policy documented.
- Provider onboarding and credentials securely configured only after approval.
- Controlled WhatsApp delivery test PASS.
- Email verification and password-reset regression PASS.
- OTP expiry, replay, wrong-code, attempt, cooldown and idempotency tests PASS.
- Phone/account/IP/device/country abuse and distributed-abuse tests PASS.
- Genuine-user false-positive tests PASS.
- Provider billing reconciliation PASS.
- Without approved credentials and a real delivery test, delivery remains NOT_TESTED and Phase 08 cannot be COMPLETED.

### PHASE 09 — SAAS SUBSCRIPTION & BILLING
Priority: P1.

- India plan: 7-day free trial and ₹49/month (unless owner changes this).
- Trial eligibility/start/expiry, purchase, renewal, payment history, next renewal, cancellation, failed payment, grace period and access control.
- International local-currency pricing and tax policy; ₹49 is not a global price.
- Compare Razorpay, Cashfree, Stripe, Google Play Billing and other suitable providers by coverage, recurring support, fees and compliance.
- Server-side payment verification and entitlement state, idempotency, duplicate prevention, trial abuse prevention, refund/cancellation handling.
- No client-side paid flag.
- Follow Google Play Billing policy for digital subscriptions in Play-distributed apps.

**Exit:** trial, payment verification, renewal/failure, expiry and access control pass; India plan and international pricing plan approved.

### PHASE 10 — LEGAL, PRIVACY & PRODUCTION QA
Priority: P0/P1 release gate.

- Privacy Policy, Terms, support/contact, account deletion and user data deletion.
- Data Safety disclosure, subscription terms, refund/cancellation policy.
- Applicable country-specific privacy, consumer and legal requirements.
- Security, financial reconciliation, backup restore, mobile/desktop, accessibility, loading/empty/error states, performance, browser compatibility, multi-user and multi-device QA.

**Exit:** privacy/terms/support/deletion available; P0 security, financial and restore tests pass; production QA evidence complete.

### PHASE 11 — PRIVATE BETA, ANDROID APP & GOOGLE PLAY GLOBAL RELEASE
Priority: Final.

A. Private beta:
- 5–10 invited testers, isolated/test data first.
- Gather feedback, fix bugs and repeat security/financial tests.

B. Android:
- Choose suitable Android packaging; do not assume PWA can be uploaded unchanged.
- Package/application ID, app name/icon, splash, signing, target API, permissions and Play App Bundle.
- Website and Android app use the same Firebase backend and account identity. The Android app does not require a `www` domain.
- Verify OAuth Android package/SHA fingerprints and authorized app configuration.

C. Organization Play Console:
- Organization developer account.
- Verify current official registration fee, D-U-N-S and organization verification.
- Verify website, contact and payment method requirements.
- Assess Union Bank Visa compatibility with official sources.

D. Store listing and release:
- App name, short/full description, icon, screenshots, feature graphic, privacy/support URLs, Data Safety and subscription details.
- Internal/closed testing and currently applicable Google Play testing requirements.
- Select supported countries for the target of approximately 190, subject to payment/legal availability.
- Production review and release.

**Exit:** Android build passes, organization verification and required testing complete, listing ready, Google review approved and production release confirmed. Never claim Play Store release before actual approval/release evidence.

## 5. Master Progress Tracker and Status Rules

Allowed statuses:
- NOT_STARTED
- AUDITING
- PLANNED
- IN_PROGRESS
- TESTING
- BLOCKED
- APPROVAL_REQUIRED
- COMPLETED
- DEPLOYED

Task and phase percentages:
- Phase progress = evidence-backed completed tasks / defined tasks × 100.
- Overall progress = evidence-backed completed tasks / all defined tasks × 100.
- Define task denominator before calculating.
- NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed.
- CI PASS is not automatically a live production test.
- Merge and deployment are separate states.

Every significant report includes:
Current Phase; current task; completed/pending/failed/blocked tasks; phase and overall progress; branch and exact SHA; PR number/state; latest CI run; deployment status; evidence links; next exact action; user approval required.

Tracker columns:
Phase ID, Phase Name, Task, Priority, Status, Evidence, PR, Commit SHA, CI Run, Deployment, Remaining Work.

## 6. Mandatory Development and Safety Rules

1. Continue the existing repository; never rebuild from scratch.
2. Preserve existing modules, schemas, financial history and user data unless the owner explicitly authorizes a change.
3. Daily Ledger and Customer Khata remain separate.
4. No production Firestore Rules, Firebase settings, credentials, secrets, IAM or provider configuration changes without showing the exact change and receiving explicit approval.
5. No destructive account cleanup, reset, migration or restore without target-project verification, backup where relevant and explicit approval.
6. No secrets in source code or browser bundles.
7. No payment gateway/provider switch without approval.
8. Every feature requires appropriate tests and validation.
9. Verify current CI on the exact commit; old PASS does not validate a new SHA.
10. Verify PR merge and production deployment separately.
11. Do not claim live UI behavior without testing it.
12. For screenshots, record PASS / FAIL / NOT TESTED and request only the next useful screenshot.
13. External approval/provider setup must be shown as BLOCKED or APPROVAL_REQUIRED.
14. Never invent SHAs, PRs, test outcomes, billing figures or deployment success.
15. Do not expose user secrets or ask for card numbers, CVV, PIN, passwords or OTP.

## 7. First Execution Order

1. At every new cycle, re-fetch latest GitHub main SHA, branches, PRs, Actions/logs and deployments.
2. Review this roadmap, tracker, continuation prompt and reset safety notes.
3. Phase 00 baseline is completed for 2026-12-05; repeat the baseline check for each future cycle.
4. Continue Phase 01 from the repository audit and Firebase Console evidence recorded above. Finish remaining settings inspection, data-path/field inventory, protected entitlement/Admin design, emulator tests and exact proposed Rules. Do not publish/deploy production changes without approval.
5. Phase 02 financial and Khata regression.
6. Phase 03 Admin and storage controls.
7. Phase 04 backup and restore.
8. Phase 05 scalability and reliability.
9. Phase 06 English-only UI and mobile UX.
10. Phase 07 global currency and tax.
11. Phase 08 OTP and fake-account protection.
12. Phase 09 subscription.
13. Phase 10 legal and production QA.
14. Phase 11 private beta, Android app and Google Play release.

## Final Goal

Deliver KharchaSaathi as a secure, reliable, English-only, global-ready Business Management SaaS with a 7-day trial, India ₹49/month plan, secure OTP onboarding, optional passkey/biometric unlock, Admin controls, backup/recovery, financial accuracy, mobile-friendly website and Android app, and a verified Google Play global release. Every milestone must have traceable GitHub, CI, test and deployment evidence.
