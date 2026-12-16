# KHARCHASAATHI — NEW CHAT CONTINUATION PROMPT

Continue the existing KharchaSaathi repository and product. Never rebuild from scratch.

## Read first
1. `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` — single master workflow Phase 00–11.
2. `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md` — current verified status and evidence.
3. `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md` — detailed Phase 01 repository audit.
4. `docs/RESET_DATA_SAFETY.md` — before reset/backup/destructive work.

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
5. Create separate KharchaSaathi-owned R2, B2 and AWS S3 buckets only after owner account setup; configure `OBJECT_STORAGE_CONFIG` in staging Secret Manager; test upload/finalize/download/delete, UID isolation, selective backup and restore.
6. Keep JioMart console inventory closed; do not spend time on more retired-project screenshots. Do not delete JioMart data or deploy to that project unless the owner explicitly asks.
7. Production deployment, paid resources, secret configuration and any production Rules change remain separate approval gates.


## Latest verified status — 2026-12-10 (post PR #105 merge)
- Current main SHA: `c6fb66693c45146e71cc6fd0c982ec86c64a468d` (re-fetch before any new work).
- PR #105 Phase 00 audit evidence log is MERGED/CLOSED.
- Exact current-main deployment workflows: Firebase Hosting run #48386605740 SUCCESS; GitHub Pages run #48386605070 SUCCESS.
- Current open PRs observed: #104, #103, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91, #65. PR #100 and #102 are merged; PR #105 is merged. Review before any merge/closure; do not bulk-merge.
- Owner-provided D1 screenshots verify both application table schemas, expiry index, and 0 rows in each table at capture. `PRAGMA integrity_check` returned `SQLITE_AUTH`, so database integrity is NOT VERIFIED. Do not modify or connect this D1 database to production.
- Cloudflare Workers & Pages showed no projects in the displayed account; R2 showed no bucket. Confirm account context before creating anything.
- Phase 00 GitHub/docs/deployment tasks are complete, but Phase 00 overall remains BLOCKED until live Firebase Rules/Auth/App Check, full Cloudflare account inventory, complete non-destructive JioMart staging inventory/isolation and live functional QA have evidence.
- First next action: finish the remaining Phase 00 external-console inventory and update the audit log. Do not start Phase 01 implementation until the Phase 00 exit review passes. Preserve all production/JioMart data and do not create paid resources or deploy OTP Worker without the appropriate explicit gate.


## Latest owner-provided Firebase Console evidence — 2026-12-10
- Correct Google account now selected; Firebase Project Settings confirms project ID `kharchasaathi-main` and Owner access.
- Firestore Data view loads existing collections. The earlier permission-denied/empty view was a session/account access issue; do not infer data loss.
- Firestore Rules editor shows UID-scoped ownership, storage metadata client-write denial, and catch-all deny. No public `allow true` appears in the screenshot. Exact published Rules version/timestamp remains unverified.
- The root `/users/{userId}` document is owner-writable; protect trusted entitlement/admin fields in Phase 01 through backend/Rules design, not by weakening UID ownership.
- Do not ask the owner to repeat already supplied Firebase screenshots. Do not edit or publish production Rules during Phase 00.
- Phase 00 is still BLOCKED by remaining Firebase Auth/App Check and deployed Rules evidence, full Cloudflare account inventory, complete non-destructive JioMart staging inventory/isolation, and live website functional QA. Finish those gates before Phase 01 implementation.


## Latest continuation — 2026-12-15 (after PR #113 merge)

- Current main SHA: `6db84b6def4b83c23108d65131c0cbcaa0c6e23d` — re-fetch before work.
- PR #113 is MERGED. Exact-main Firebase Hosting run #49398862916 SUCCESS and GitHub Pages run #49398860258 SUCCESS. This is deployment workflow evidence; do not equate it with live functional UI verification.
- Production source remains pointed at Firebase project `kharchasaathi-main`; `.firebaserc` default and production `firebase.json` are preserved. PR #113 adds a separate manual-only staging Hosting workflow and `firebase.staging.json`.
- Do NOT merge PR #111 as-is: it switches `js/firebase.js` to `jiomart-digital` and changes `firebase.json` Hosting target to `staging`, which is unsafe for main/production. It also targets a project with legacy JioMart data/rules that must be inventoried and isolated before any KharchaSaathi staging app is deployed.
- PR #112 (staging Hosting documentation) and PR #110 (Phase 00 checkpoint) remain open; review and reconcile their dated notes before merging documentation.
- Staging deployment has NOT been run. Verify staging-only WIF secrets and prepare an isolated staging frontend/backend configuration first; never deploy the current production frontend to a project containing legacy JioMart data.
- Phase 00 remains AUDITING / BLOCKED. Do not begin Phase 01 implementation until all Phase 00 exit criteria have evidence. Continue non-destructive audit work only.


## Latest authoritative continuation — 2026-12-16 (Phase 00 closed)

- Current verified main SHA: d2288b96dfb6bae1b3ff1c2f0a8169f157ea66ba.
- Phase 00 for the 2026-12-16 launch-first audit cycle is **COMPLETED**. The authoritative exit checklist and evidence are in docs/PHASE_00_LIVE_AUDIT_LOG.md section 25 and docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md closeout section.
- Current-main Firebase Hosting #49837098683 and GitHub Pages #49837096535 both SUCCESS. Main branch protection is enabled with required validate-business-modules.
- Owner confirmed the latest published Firestore Rules release is Dec 8, 2026, 10:00 PM (PR #120 comment 7777206512). This is screenshot evidence, not an independently fetched Rules API revision. No production Rules were changed.
- Current open PRs: #103 Draft (OTP; not approved for merge/deploy), #95 and #96 Draft (Phase 01). Superseded PRs are closed; #111 remains closed as unsafe for production configuration.
- Cloudflare screenshots show no Worker project and no R2 bucket in the displayed account. D1 integrity remains NOT VERIFIED due to SQLITE_AUTH; it is not bound to production signup and is deferred to OTP work, not a Phase 00 blocker.
- Authenticated core UI smoke test is complete within its evidence limits; Sales Pending Credit All Dates fix PR #119 is merged and owner-confirmed live at ₹375.00. Full financial reconciliation belongs to Phase 02; mobile responsive QA belongs to Phase 05.
- Separate staging, R2 bucket provisioning, B2/S3, multi-cloud and advanced DR are post-launch deferrals. No JioMart resources were modified.

**Next phase: Phase 01 — Firebase Security & Backend Foundation.** Begin with a fresh Phase 01 scope audit and PR #95/#96 review. Do not make production Rules/Auth/App Check changes without presenting the exact proposed diff, tests and obtaining explicit approval. Preserve the existing Firebase project, user data and all business modules.
