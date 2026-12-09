# KHARCHASAATHI — NEW CHAT CONTINUATION PROMPT

Continue the existing KharchaSaathi repository and product. Never rebuild from scratch.

## Read first
1. `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` — single master workflow Phase 00–11.
2. `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md` — current verified status and evidence.
3. `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md` — detailed Phase 01 repository audit.
4. `docs/RESET_DATA_SAFETY.md` — before reset/backup/destructive work.
5. `docs/SERVICE_RESPONSIBILITY_DATA_FLOW_ROADMAP.md` — authoritative Firebase/R2/B2 responsibilities, OTP separation, data flows and cost controls.

## Project
- Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
- Website: https://kharchasaathi.in
- Main branch: `main`
- Frontend: HTML/CSS/JavaScript
- Backend: Firebase Authentication + Cloud Firestore
- Product: Business Manager / Mini ERP / SaaS
- Target: website and Android app share the same Firebase backend and account identity. The Android app does not require a `www` domain.

## Latest verified baseline (2026-12-05; always re-fetch before work)
- Main SHA: `f8687b091c5612801ea21a0f7234c31fd0a613e9`.
- PR #93 merged: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/93
- Business Modules Validation #47490668833 PASS: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490668833
- Firebase Hosting #47490700367 PASS: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490700367
- GitHub Pages #47490699621 PASS: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47490699621
- Live website opened successfully on 2026-12-05.
- Main branch protection was reported disabled at baseline check.
- PR #92 (OTP design docs) and PR #91 (older baseline/security docs) were open at the baseline check; fetch and reconcile before further work.
- Historical PR #88 is merged work, not the current main SHA.

## Service architecture decision (2026-12-09)
- Firebase Auth + Firestore remain the system of record for identity and structured business/financial data.
- R2 is only for private object/file bytes (PDFs, images, attachments, exports) when a real feature needs it; it is not an OTP database.
- B2 is selective off-site backup for approved R2 objects/recovery archives; no automatic copy of every upload.
- OTP challenge state belongs in Firestore or D1 depending on the approved backend path; never store OTP in R2/B2.
- R2 subscription is active, but the 2026-12-09 dashboard showed no bucket, 0 B, 0 Class A/B operations and $0.00 billable usage. Overage authorization is enabled; set budget alerts and app quotas before production traffic.
- Read `docs/SERVICE_RESPONSIBILITY_DATA_FLOW_ROADMAP.md` before further storage/OTP implementation.

## Phase status
- Phase 00: AUDITING for the 2026-12-07 cycle; the prior 2026-12-05 cycle baseline was completed. Do not mark this cycle complete until its checklist is revalidated.
- Phase 01: AUDITING / APPROVAL_REQUIRED for production changes. Repository audit and owner-provided Firebase Console screenshot review are recorded, but security fixes, tests and production verification are not complete.
- Phases 02–07, 09–11: follow tracker status; do not claim completion without evidence.
- Phase 03: IN_PROGRESS — R2/B2/AWS S3 adapter code, UID-scoped signed URLs, backup/restore callables, metadata Rules and browser client are in PR #102. Real provider accounts/buckets/secrets and live uploads/restores are NOT_TESTED.
- Phase 08: IN_PROGRESS — Brevo numeric Email OTP and Meta WhatsApp Cloud API OTP are implemented as alternative signup methods. Firebase Phone Auth and automatic SMS/MSG91 fallback are deliberately excluded. Real provider delivery is NOT_TESTED.

## Phase 01 — latest owner-provided Firebase Console evidence
- Firestore Rules screenshot: authenticated UID-scoped `/users/{userId}/{document=**}` rule and default-deny catch-all; screenshot does not show public `allow true`. Verify current deployed Rules/version before changes.
- App Check APIs: Firestore and Authentication both Monitoring, 0% verified / 100% unverified at capture.
- App Check Apps: two Web Apps (`KharchaSaathi Web`, `kharchasaathi-web`) both show Register and no attestation provider. Match their Firebase App IDs with source config before registering.
- Authentication providers: Email/Password and Google enabled. Phone provider not shown enabled. SMS MFA panel indicated upgrade required; MFA is distinct from first-time phone verification.
- Authentication Users: 12 visible accounts are testing-only; owner said they may be removed. Do not delete without explicit cleanup confirmation and project verification.
- Account linking: “Link accounts that use the same email” selected. Implement secure authenticated provider linking; do not merge solely by matching email text.
- Authorized domains: `localhost`, `kharchasaathi-main.firebaseapp.com`, `kharchasaathi-main.web.app`, `kharchasaathi.in`. No `www.kharchasaathi.in` requirement currently. Android app OAuth identity/config is separate.
- Password policy, User actions, Blocking functions, activity logging, signup quota, SMS region policy, Fraud Defense, Storage, API restrictions and backend endpoints still need inspection.

## Critical security findings
- Repository Rules are UID-scoped, but owner can write own root user document including subscription/trial fields such as `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`. Protect server-owned entitlements using trusted backend and restrictive Rules after field/write-path inventory.
- No server-trusted Admin custom-claim/Admin SDK authorization was identified in repository audit. Reauthentication is not Admin authorization.
- No App Check integration or Storage Rules/trusted backend was evidenced in inspected repository files. Live Firebase Console may contain external configuration; inspect rather than assume.
- App Check should remain Monitoring until correct app registration and verified legitimate requests; do not enforce prematurely.

## Preserve existing modules and work
Dashboard, Profile, Categories, Stock/FIFO, Sales, Credit Sales/Collections, Customer Khata, Services, Daily Ledger, Expenses, Withdrawals, opening/closing balances, profit, GST, Finance Bar, Accounting Audit, Firebase Sync, Login/Signup/Password Reset, PWA, Financial Overview and Reset.
Daily Ledger and Customer Khata are separate.
Preserve/regression-test PR #45, #54–#59, #69–#77, #87 and #88; do not rebuild them.

## Mandatory rules
- Verify latest GitHub state before each cycle.
- Inspect exact source before editing.
- Do not change production Firestore Rules, Firebase settings, secrets, credentials, IAM or provider configuration without showing exact proposed changes and obtaining explicit user approval.
- No destructive account deletion, reset, migration or restore without explicit approval and backup where relevant.
- Do not expose secrets or ask for passwords, OTP, card number, CVV or PIN.
- Tests must run on the exact commit being reported.
- PR merge and deployment are separate; verify both.
- Label screenshot observations, code review, CI, manual testing and production verification separately.
- Do not mark a phase complete before exit criteria pass.

## Reporting
For every meaningful update include current Phase/task, completed/pending/blocked items, evidence-based progress, branch/SHA, PR, CI run, deployment status, links, next exact action and required owner approval.

## Next exact work
1. Finish CI on the latest PR #102 head and fix any failures before merge.
2. Merge PR #102 into its OTP base branch `feature/otp-whatsapp-primary-email-alternative`, then re-review PR #100 as a combined Email OTP + WhatsApp OTP implementation.
3. Keep PR #100 and #102 off `main` until the owner approves the production deployment boundary.
4. Configure Brevo SMTP and Meta WhatsApp Cloud API secrets in the intended isolated KharchaSaathi staging project; test controlled email inboxes and a verified WhatsApp test recipient. Never send secrets in chat.
5. Follow `docs/SERVICE_RESPONSIBILITY_DATA_FLOW_ROADMAP.md`: R2 bucket only when a file feature is ready; B2 only for selective backup; never use either for OTP. Set usage alerts/quotas before R2 production use. Keep AWS S3 disabled unless separately justified.
6. Keep JioMart console inventory closed; do not spend time on more retired-project screenshots. Do not delete JioMart data or deploy to that project unless the owner explicitly asks.
7. Production deployment, paid resources, secret configuration and any production Rules change remain separate approval gates.
