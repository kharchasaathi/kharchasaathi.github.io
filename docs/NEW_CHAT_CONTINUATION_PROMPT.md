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

## Latest verified baseline (2026-12-07; always re-fetch before work)
- Main SHA: `587c50097832a40289a5ba8a51256c9a7adb0a21`.
- Main Firebase Hosting run #47494987601 PASS: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47494987601.
- Live homepage URL opened; full interactive/browser QA NOT TESTED.
- First 100 active branch names returned with a continuation cursor; staging branch exists.
- Open PRs at audit time: #100, #99, #98, #97, #96, #95, #92, #91, #65. Reconcile overlapping docs/security/OTP work before merging.
- Staging branch `chore/staging-environment-bootstrap`; tested head `39bce27c676fd4651ca50ad0026ec772b55f5bc9`; Staging Validation #47756271933 PASS. This is repository/emulator validation, not live Firebase Hosting deployment.
- Earlier staging run #47755226310 failed because setup-node npm cache expected a lockfile that was absent; the later workflow run passed.
- Current main is later than the 2026-12-05 baseline. Historical PR #88 remains merged work, not current main SHA.

## Phase status
- Phase 00: AUDITING for the 2026-12-07 cycle. Main SHA, PR inventory, Hosting run, staging source and initial storage search are recorded; live JioMart compatibility, live staging deployment and provider account/bucket checks remain pending. The 2026-12-05 baseline completion is historical only.
- Phase 01: AUDITING / APPROVAL_REQUIRED for production changes. Repository audit and owner-provided Firebase Console screenshot review are recorded, but security fixes, tests and production verification are not complete.
- Phases 02–07, 09–11: follow tracker status; do not claim completion without evidence.
- Phase 08: OTP design work exists; implementation and provider delivery are not complete.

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

## New findings and safety gates (2026-12-07)
- Main `firestore.rules` is UID-scoped with default deny; no public allow-all rule appears in main source. Live deployed Rules/version remains NOT_VERIFIED.
- Main Rules still allow broad client writes under each user's own UID tree, including server-owned entitlement/trial fields. Protect these fields with trusted backend ownership and emulator tests.
- Main `.github/workflows/firebase-firestore-rules.yml` automatically deploys Rules to Production on qualifying pushes to main. Do not merge a Rules change until the exact change is reviewed and the owner explicitly approves the production deployment.
- Current main has no R2/B2/S3 adapter/configuration found. Firebase Storage configuration was not found in main. Do not claim any object-storage provider is configured.
- Staging reuses `jiomart-digital`. Its branch Rules include JioMart public `pages` / `products` reads and KharchaSaathi UID paths, but deploying them may deny other JioMart paths. Do not deploy Firestore Rules until JioMart compatibility is proven.
- Staging Hosting site/target creation and live deployment remain pending; latest CI only validates config isolation and emulator Rules.
- PR #98 is open with WhatsApp + SMS fallback, conflicting with deferred SMS policy. PR #99 documents WhatsApp primary + Firebase email action links and SMS deferred. PR #100 is Draft and adds numeric Email OTP, which is outside PR #99's interim MVP design. Reconcile before merge.

## Next exact work
1. Finish Phase 00 by verifying live Firebase Console project/rules/hosting/auth/storage status and JioMart path compatibility; verify R2/B2 account/bucket status without creating paid resources.
2. Continue Phase 01: inspect remaining Authentication settings (Password policy, User actions, Blocking functions, activity logging, sign-up quota, SMS region policy, Fraud Defense), then Storage and API/backend settings.
3. Inventory Firestore fields/client write paths; design protected entitlement/Admin Rules and expanded Emulator tests.
4. Review PR #97 Admin backend, PR #98 OTP, PR #99 OTP decision and PR #100 numeric Email OTP scope before any merge.
5. Do not publish Production Rules, change Firebase settings, configure provider secrets, enable paid OTP/storage or deploy production changes without the required explicit owner approval.

## JioMart Staging reset — owner authorization (2026-12-07)
- Owner explicitly authorized repurposing Firebase project `jiomart-digital` for KharchaSaathi Staging, including old Firestore data, Storage objects, Hosting content/sites where appropriate, and old Authentication test users.
- Owner screenshot shows Firestore `(default)`, selected `pages/home`, page-builder-like fields and location `asia-south1`. This is partial evidence only; do not assume it is the full resource inventory.
- Detailed runbook: `docs/JIOMART_STAGING_RESET_RUNBOOK.md`.
- Cloud cleanup has NOT been executed. The current assistant session has GitHub access but no Firebase/GCP admin API or authenticated Firebase CLI access. Do not claim any resource is deleted or Staging is live.
- Only project `jiomart-digital` is in scope. Do not delete the Google Cloud project container. Never target `kharchasaathi-main` or other projects. No billing upgrade or paid resource creation is authorized.
- Next exact step: execute the runbook through an authorized Firebase/GCP admin session after recording a full resource inventory and verifying every target resource belongs solely to `jiomart-digital`. Then verify cleanup and configure Staging with isolated project aliases, Hosting, Auth, Firestore Rules/indexes and optional Storage.
- Existing Staging workflow PASS is GitHub/config/emulator validation only; it is not evidence of live Firebase cleanup or deployment.


### JioMart Storage screenshot (2026-12-07)
- Owner screenshot: project `jiomart-digital`, Firebase Storage landing page, Spark plan; Console says Storage requires Blaze billing. No bucket/object listing shown.
- Treat Firebase Storage as not initialized / no files evidenced by screenshot; do not claim complete Google Cloud Storage inventory.
- Do not upgrade billing or create paid resources without separate explicit approval. Continue R2 evaluation; no R2 account/bucket/configuration is verified.


### JioMart Authentication screenshot (2026-12-07)
- `jiomart-digital` Authentication Users screenshot shows one Email-provider account. Owner confirms it is their old account and authorizes deletion for Staging reuse.
- No user deleted; Firebase/GCP admin access unavailable in this session. Only delete after verifying project ID exactly `jiomart-digital`; never target Production.
- Dynamic Links deprecation notice is visible; assess legacy dependency before new Auth flows.


### JioMart Hosting screenshot (2026-12-07)
- `jiomart-digital` Hosting landing page shows `Get started`, Spark plan, and no visible sites/releases/domains. Treat as not initialized / no site evidenced, not complete API inventory.
- Do not click Get started or deploy until Staging site target and project isolation are reviewed. No billing upgrade authorized.


## Latest GitHub state — refreshed 2026-12-08 (always re-fetch before acting)
- Current `main`: `587c50097832a40289a5ba8a51256c9a7adb0a21`.
- PR #100: OPEN + DRAFT, head `d5f182c8a30e35bcae66eceaadaf102aa591d72c`, 68 commits / 27 files, mergeable/no conflicts at audit time, exact-head checks successful (3 checks shown). Runs: #47864129972 and #47864129982. No deployment.
- PR #101: OPEN, documentation/staging runbook, head `d96c65f3fde0bb949e3946b3456e249ed2f7ff48`; exact-head Business Modules Validation #47821902778 PASS. No cloud cleanup or staging deployment.
- PR #99 and #98 remain open; #98's SMS fallback conflicts with the current deferred-SMS rule. PR #97 Admin work and PR #95/#96 security work need independent review.
- Links: [PR #100](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/100), [PR #101](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/101), [PR #99](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/99), [PR #98](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/98).

## Latest owner decision and important mismatch
- Owner's latest Master Workflow: **Numeric Email OTP first; WhatsApp OTP second; SMS/MSG91 deferred/disabled.**
- PR #100 currently says WhatsApp primary and its signup UI defaults to WhatsApp. Correct/reconcile this mismatch before declaring PR #100 ready. Do not merge solely because CI passes.
- Email OTP security primitives are implemented in PR #100, but actual email delivery is NOT_TESTED. Brevo SMTP is selected in the branch setup document, pending verified domain/sender, owner-configured secrets and isolated staging delivery. Zoho mailbox access does not prove SMTP sending permission.
- PR #98's SMS fallback remains out of scope. Do not trigger paid SMS automatically or manually.

## PR #100 object-storage implementation (branch-only; no provider is live-verified)
- Branch includes R2/B2/AWS S3 adapters, private presigned upload/download, UID-derived object keys, owner-scoped Firestore metadata, 25 MB file limit, MIME allowlist, 5-minute URL TTL, finalization checks and Admin-only selective backup/restore with SHA-256 verification.
- R2 intended primary; B2 selective backup; S3 optional future adapter. No automatic triple replication.
- No cloud account/bucket/credentials/live upload/restore are verified. Do not claim R2 or B2 is configured. No paid resources without approval.
- Review `docs/OBJECT_STORAGE_ARCHITECTURE.md`, `functions/storage-adapters.js`, `functions/storage-adapters.test.js`, and `js/object-storage.js` on PR #100.

## Staging reuse authorization — update
- PR #101 records explicit owner authorization to reuse Firebase project `jiomart-digital` for KharchaSaathi Staging and clean up old resources within the runbook scope. This replaces the earlier "not preferred" assumption.
- Cleanup is NOT EXECUTED; Firebase/GCP admin access unavailable in the prior session. Inventory is partial. Do not delete the project container and never target `kharchasaathi-main`. Follow `docs/JIOMART_STAGING_RESET_RUNBOOK.md` after full inventory/project-ID verification.
- No Firebase billing upgrade, Storage bucket creation, Hosting site creation, data deletion or deployment has been performed.

## Immediate next sequence
1. Re-fetch live main/branches/PRs/Actions and review PR #100 exact diff.
2. Correct OTP priority/default to Email first, WhatsApp second, SMS disabled; review Admin/security changes and tests.
3. Verify Brevo DNS authentication and Zoho/Brevo free SMTP/API restrictions; configure secrets only in staging, never in chat.
4. Test real Email OTP delivery, expiry, replay, resend, rate limits and signup/login/password-reset/trial regression.
5. Audit R2/B2/S3 adapters and test private upload/download/delete/cross-UID/backup/restore with isolated staging accounts after buckets and credentials are owner-configured.
6. Execute the authorized JioMart staging runbook through an authenticated Firebase/GCP admin session; record evidence. Preserve `kharchasaathi-main`.
7. Update tracker with exact SHA/CI/deployment evidence. No merge or production deployment without explicit approval where required.
