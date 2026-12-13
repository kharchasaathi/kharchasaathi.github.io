# KHARCHASAATHI — NEW CHAT CONTINUATION PROMPT

Continue the existing KharchaSaathi repository and product. Never rebuild from scratch.

## Read first
1. `docs/FIXED_INFRASTRUCTURE_AND_STAGING_DECISIONS.md` — owner-confirmed, fixed provider roles and staging boundaries. Do not reopen these decisions without explicit owner request.
2. `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` — single master workflow Phase 00–11.
3. `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md` — current verified status and evidence.
4. `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md` — detailed Phase 01 repository audit.
5. `docs/RESET_DATA_SAFETY.md` — before reset/backup/destructive work.
6. `docs/OTP_AUTHENTICATION_DESIGN.md` and `docs/OBJECT_STORAGE_ARCHITECTURE.md` — implementation-specific details; fixed-decision document takes precedence if any conflict exists.

## Owner-confirmed infrastructure decisions — 2026-12-13
- Production Firebase project remains `kharchasaathi-main`; do not touch it during staging work.
- Existing Firebase project `jiomart-digital` is selected to be repurposed as isolated KharchaSaathi staging because Firebase project-creation quota is exhausted. Do not delete this Firebase project.
- GitHub repository `kharchasaathi/jiomart-digital` is retained for staging. JioMart website source files have been removed from its `main` branch; the remaining `README.md` identifies KharchaSaathi Staging. This does not delete Firebase data or Git history.
- Email OTP: Cloudflare Worker + D1 for OTP challenge/rate-limit metadata + Brevo transactional Email API v3 for sending. D1 does not send email.
- R2 is a separate private object/file store for uploads/documents/PDFs; it is not used for OTP challenge storage or email delivery.
- Backblaze B2 is optional selective backup for approved critical objects; AWS S3 is future/optional only. No provisioning or paid upgrades without approval.
- Firebase Auth + Firestore remain identity and structured business/transaction data. Firebase Storage is not selected; the owner screenshot showed Blaze upgrade required, so do not enable/upgrade it for this architecture.
- Do not change providers, swap D1/R2 responsibilities, or re-ask the owner to choose these providers unless the owner explicitly reopens the decision.
- Before reusing `jiomart-digital`, inventory Auth users, Firestore data, Hosting sites/targets, Rules, indexes, registered apps, service accounts and other resources. No deletion of Firebase Auth/Firestore/Hosting/project resources without showing the exact list and getting explicit approval.
- Existing D1 database `kharchasaathi-email-otp-prod` ID `95bb478f-458a-42d8-b7b5-4cd7405fa444` was previously created and schema observed. Do not recreate it without evidence. Its `prod` name does not make it safe for staging; verify contents and isolation before binding it.
- GitHub repository secrets are not automatically Cloudflare Worker secrets. Configure Brevo API key and OTP HMAC secret in the intended Worker environment only.

## Project
- Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
- Website: https://kharchasaathi.in
- Main branch: `main`
- Frontend: HTML/CSS/JavaScript
- Backend: Firebase Authentication + Cloud Firestore
- Product: Business Manager / Mini ERP / SaaS
- Target: website and Android app share the same Firebase backend and account identity. The Android app does not require a `www` domain.

## Latest verified baseline (2026-12-10; always re-fetch before work)
- Main SHA at that audit: `c6fb66693c45146e71cc6fd0c982ec86c64a468d`; a later live fetch returned `7c107474dd416d3548634d459294dd536ce734ea` while preparing this documentation PR. Re-fetch main before any new work.
- PR #105 Phase 00 audit evidence log was merged/closed at the earlier audit.
- Earlier observed main deployment workflows: Firebase Hosting run #48386605740 SUCCESS; GitHub Pages run #48386605070 SUCCESS. Re-check current runs.
- Re-fetch all current PRs, branches, Actions and deployments; do not rely on stale status.

## Phase status
- Phase 00: AUDITING / BLOCKED until current live Firebase and Cloudflare inventory, staging isolation and live QA are evidenced.
- Phase 01: AUDITING / APPROVAL_REQUIRED for production changes.
- Phase 03: IN_PROGRESS — R2/B2/AWS S3 adapter code exists; real provider accounts/buckets/secrets and live upload/restore remain NOT_TESTED.
- Phase 08: IN_PROGRESS — Worker/D1/Brevo Email OTP architecture is fixed; Worker deployment, staging D1 isolation, real Brevo delivery and signup end-to-end remain NOT_TESTED. WhatsApp OTP remains an alternative route, not an automatic fallback.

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
1. Finish Phase 00 non-destructive inventory of the `jiomart-digital` Firebase project (Auth, Firestore, Hosting, Rules, indexes, apps and service accounts). Do not delete data before presenting exact targets and receiving approval.
2. Verify Cloudflare account context, existing Worker(s), D1 database contents/schema, bindings and R2 buckets without creating paid resources.
3. Reconcile the current Worker source and tests with the fixed Worker + D1 + Brevo API v3 architecture; do not switch back to Firebase Functions/SMTP or use R2 for OTP.
4. Configure staging-only Worker secrets/bindings after the staging project and D1 isolation are proven; test real email delivery and Firebase UID claim safely.
5. Continue R2 private file-storage validation separately from OTP. Test UID isolation, upload/download/delete and selective B2 restore only after owner-controlled buckets/secrets are available.
6. Keep production `kharchasaathi-main` unchanged. No production deployment, paid resources, secret configuration or Rules changes without the required explicit approval.
