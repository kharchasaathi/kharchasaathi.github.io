# KHARCHASAATHI — MASTER DEVELOPMENT WORKFLOW

## Launch-first scope · v4.2 · 19 December 2026

Use the [master tracker](KHARCHASAATHI_MASTER_PHASE_TRACKER.md) for current numbering and evidence. Phase 00 is closed. Security and financial integrity gate release. The owner permits isolated GitHub development across phases in parallel. Do not release or integrate unapproved production changes to advance a phase. Use the preferred high-reasoning development model if available. Verify every change independently of the generating model.

Group compatible changes, reproduce failures with isolated fixtures, fix causes, rerun prior suites, review the entire diff and record exact source, CI and rollback evidence. Defer dedicated cloud staging unless safe isolation requires it. Keep basic owner export and recovery before any real customer data. Advanced backup, B2, S3, enterprise disaster recovery and quota infrastructure are deferred. Do not block launch on them.

Require UID isolation, current admin authorization, verified expiry enforcement, safe signup, one verified OTP method, accurate financial reconciliation, recovery and deletion, the actual support and privacy flows, real mobile QA, approved billing, Android packaging and observed Play availability. The 5–10 person internal beta is a product test, with Play requirements to be checked independently at submission. Pricing and a future seven-day trial remain targets only.

---

## Historical record retained below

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

A. Desired user flow:
- Signup phone verification.
- First-time Google Sign-In phone verification.
- Do not require OTP on every ordinary login.
- Password reset should prefer Firebase email reset link unless a separately approved requirement justifies OTP.
- Preserve existing UID/account data when securely linking providers.
- Email/Password and Google Sign-In remain supported.
- First-time phone verification and future passkey/biometric login are distinct capabilities.

B. Delivery options:
- WhatsApp OTP, SMS OTP, and email verification/reset.
- Compare India providers (Fast2SMS, 2Factor and suitable alternatives) and international providers (Twilio and reliable alternatives).
- Compare current official pricing, country coverage, GST, DLT, sender ID, template approval, delivery reliability, minimums and hidden fees. Do not rely on old illustrative prices.
- Choose delivery server-side based on country, consent, coverage, template/provider readiness, delivery health and current cost.
- Controlled fallback must respect a combined spend budget; do not send on every channel at once.
- Cloudflare Workers may broker OTP requests and rate limits; they are not an SMS gateway.

C. OTP security:
- Server-side cryptographically secure OTP generation.
- Store keyed hash/HMAC, not plaintext OTP.
- Five-minute expiry, single use, purpose/session binding and replay prevention.
- Resend cooldown, attempt limits, rate limiting and server-side secrets.
- No OTP in logs; validate provider callback signatures.
- Idempotency and bounded fallback/retry.

D. Fake-account / distributed abuse protection:
- Monitor signup and OTP allowed, blocked, challenged, dispatched, failed, delivered, verified, expired events.
- Apply layered velocity limits to phone, account, IP, device and country; a per-phone limit alone is insufficient.
- An unusual rise in blocked attempts compared with normal traffic is an alert/investigation signal, not proof by itself.
- Correlate multiple signals and use targeted friction or temporary controls for suspicious cohorts; avoid blanket blocks that affect shared NAT/mobile carrier IPs and genuine users.
- Global paid-dispatch emergency pause is a last-resort containment tool for credible spend threat; ordinary login for already verified users should continue.
- Provider spend ceiling must be measured, configurable and explicitly approved; do not impose an arbitrary low fixed cap that blocks genuine users.
- Reconcile provider billing and distinguish billable failed sends from non-billable failures.
- CAPTCHA should be risk-based/targeted, not forced on every signup by default; direct block is appropriate only when a request meets a reliable abuse rule, with false-positive safeguards.
- Disposable email/duplicate/referral abuse detection must not indiscriminately block legitimate non-Gmail providers.

E. Passkey / biometrics:
- Add passkey/WebAuthn as the platform-supported passwordless option where technically compatible.
- Fingerprint/Face Unlock is performed by the device OS/passkey authenticator; the website/app should not collect or store biometric data.
- Android app biometric unlock may protect a locally stored credential/session, subject to secure implementation. It must not replace server-side authentication or be presented as fingerprint data sent to Firebase.
- Keep password/email and Google recovery routes available.

F. Union Bank Visa card:
- Assess international e-commerce, recurring/mandate support, Google Payments, forex markup, merchant restrictions and compatibility using official bank/provider sources.
- Never ask for card number, CVV, PIN or OTP in chat.

**Exit:** provider pricing and selection evidence; secure delivery, expiry, replay, limits and abuse tests pass; passkey design/test passes where included. Without configured credentials and real delivery evidence, mark delivery NOT_TESTED.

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


## Current audit-cycle closeout — 2026-12-16

Phase 00 (Project Audit & Baseline) is **COMPLETED for the 2026-12-16 launch-first audit cycle**. See docs/PHASE_00_LIVE_AUDIT_LOG.md section 25 and docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md authoritative closeout for the task-by-task evidence. This closes only the audit/baseline scope; it does not certify full financial reconciliation, responsive mobile QA, OTP provider delivery or later-phase implementation.

The owner-confirmed latest published Firestore Rules release (Dec 8, 2026, 10:00 PM) is recorded as screenshot evidence in PR #120 comment 7777206512, not as an independently fetched Firebase API revision. Current main is d2288b96dfb6bae1b3ff1c2f0a8169f157ea66ba; Firebase Hosting #49837098683 and GitHub Pages #49837096535 succeeded on that SHA. Main branch protection is enabled with required validate-business-modules.

Do not keep Phase 00 open for work owned by later phases: Phase 01 security implementation; Phase 02 financial reconciliation; OTP delivery; Phase 05 mobile responsive QA; or post-launch staging/R2/B2/S3/advanced DR. D1 integrity remains NOT VERIFIED and deferred to the OTP workstream because the Worker is not deployed and D1 is not bound to production signup.


## Authoritative workflow update — Version 3.1 — 2026-12-16

This addendum supersedes any earlier status in this document that says the 2026-12-16 Phase 00 cycle is still auditing, blocked or awaiting evidence.

### PHASE 00 — PROJECT AUDIT & BASELINE: COMPLETED

- PR #121, “docs(phase00): close 2026-12-16 audit cycle”, was merged into main.
- Merge commit / current Main SHA at handoff: d7fca3d59125755febd7980777a23d5a54f78889.
- Required check on PR #121 passed; main branch protection is enabled and requires validate-business-modules.
- Firebase Hosting run #49847610158: SUCCESS on the current Main SHA.
- GitHub Pages run #49847606329: SUCCESS on the current Main SHA.
- Owner opened https://kharchasaathi.github.io/ on mobile and supplied a screenshot showing the KharchaSaathi landing page, English selector and Business Manager card loaded. This verifies the public landing page only, not all modules.
- Owner supplied the PR #121 merge screenshot showing Merged & Closed and post-merge workflow completion evidence.
- Owner supplied Firestore Rules Release History screenshot; latest published release confirmed as Dec 8, 2026, 10:00 PM. Recorded in PR #120 comment 7777206512. This is owner-console screenshot evidence, not an independently fetched Firebase Rules API revision/hash.
- Current open PRs at handoff: #103 Draft (Email OTP candidate; not merge/deploy approved), #95 Draft and #96 Draft (Phase 01 security/backend documentation). PR #111 remains closed as unsafe for production config.
- No production Firebase Rules, Auth settings, Firestore data, Cloudflare resources, secrets, billing or JioMart resources were changed as part of Phase 00 closeout.
- D1 PRAGMA integrity_check returned SQLITE_AUTH; integrity is NOT VERIFIED. D1 is not deployed/bound to production signup; this is an OTP-workstream follow-up, not a Phase 00 blocker.
- No Worker deployment, real Brevo delivery, or R2 bucket creation is evidenced. Displayed Cloudflare console screenshots showed no Worker project and no R2 bucket at capture time.
- Full financial reconciliation belongs to Phase 02; responsive mobile QA belongs to Phase 05; security implementation belongs to Phase 01; staging, B2/S3, advanced backup and DR are deferred post-launch.

**Phase 00 status: COMPLETED. Do not reopen this cycle or move Phase 00 tasks into Phase 01.** Every new independent development cycle may perform a fresh Phase 00 baseline refresh, but that is not a reopening of the completed 2026-12-16 cycle.

### New-chat handoff rule

The next chat must start directly with PHASE 01 — SECURITY & BACKEND FOUNDATION, after checking current GitHub Main and reviewing PR #95/#96. Do not repeat Phase 00 work unless a new live change makes a baseline refresh necessary. Phase 01 is a separate chat and must be completed against its own evidence-backed exit criteria.


## Phase 00 final closeout — 2026-12-16 (authoritative)

**PHASE 00 — PROJECT AUDIT & BASELINE: COMPLETED.** PR #121 (documentation-only, four files) merged and closed. Merge commit/current main at handoff: `d7fca3d59125755febd7980777a23d5a54f78889`. Required validation passed. Main branch protection is enabled with required check `validate-business-modules`. Firebase Hosting run #49847610158 and GitHub Pages run #49847606329 both completed SUCCESS on this SHA. Owner opened `https://kharchasaathi.github.io/` on mobile; supplied screenshot shows the landing page, English selector and Business Manager card loaded (landing-page evidence only, not authenticated module QA). Owner screenshot confirms PR #121 Merged & Closed.

Phase 00 evidence already recorded in `docs/PHASE_00_LIVE_AUDIT_LOG.md` sections 25–26, `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`, PR #120 comment 7777206512 (Firestore Rules Release History screenshot), and PR #121. Rules Release History screenshot confirms latest published release Dec 8, 2026 10:00 PM; screenshot evidence only, not independent Firebase Rules API verification. Owner Rules editor screenshot showed UID-scoped rules and catch-all deny, with no broad `allow read, write: if true` visible in that capture. Rules source blob SHA `2856b0e361659223a878efd1ab0a63fd9fb240fe`; emulator workflow #49401210574 passed on its tested commit. Do not conflate source/emulator evidence with deployed revision.

Phase 00 completed its GitHub/PR/branch/CI/deployment baseline, existing module inventory, Firebase/Auth/Firestore and Rules screenshot review, Cloudflare/R2/D1/Worker status capture, OTP branch/PR baseline, docs review, launch blocker identification, and tracker/roadmap/continuation-note synchronization. No mandatory Phase 00 task remains for the 2026-12-16 cycle. Do not reopen this cycle or count later-phase work as Phase 00 incomplete.

At handoff, open PRs: #103 Draft (Email OTP; no Worker deployment, production binding, secrets/provider delivery or real mailbox E2E evidenced; do not merge/deploy before Phase 03 review); #95 Draft and #96 Draft (Phase 01 security/backend documentation). #111 remains closed, not merged, because it changes production config to JioMart/staging. D1 integrity is NOT VERIFIED: `PRAGMA integrity_check` returned `SQLITE_AUTH`; D1 is Cloudflare, separate from Firebase, and no Worker/production signup binding is evidenced. This is Phase 03 follow-up, not Phase 00 blocker. Cloudflare screenshots showed no Worker project and no R2 bucket at capture; R2 subscription upgrade is owner-reported and bucket must be reverified when Phase 06 begins. PR #119 Sales Pending Credit footer fix is merged and owner-confirmed live at ₹375.00; this is not full financial reconciliation. Full finance QA belongs to Phase 02; mobile responsive QA belongs to Phase 05. Dedicated staging, B2/S3, multi-cloud, advanced backup/DR and advanced quotas are post-launch deferrals. No JioMart resources, production Firebase settings, secrets, billing or user data were changed during Phase 00 closeout.

**Next chat: start PHASE 01 — SECURITY & BACKEND FOUNDATION directly.** Refresh current GitHub state and inspect #95/#96 and current security source; do not repeat Phase 00 or request screenshots already recorded. No production Rules/Auth/App Check changes without exact proposed diff, risk/compatibility review, tests, rollback plan and explicit owner approval.
