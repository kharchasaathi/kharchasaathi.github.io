# KHARCHASAATHI — NEW CHAT CONTINUATION PROMPT

## Current work · 26 December 2026

Keep Phase 00 closed. Start from [#142](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) over #139 and verify the latest head, checks and actual deployed versions. Read the [tracker](KHARCHASAATHI_MASTER_PHASE_TRACKER.md) and [register](PHASE01_EXECUTION_CHECKLIST.md). The proxied apex and strict TLS are active. The routed Admin API reaches an Access login page. Review invitation privacy before changing exposure. The four open tasks are 10 and 30–32. Dated notes below describe earlier states.

## Current work · 24 December 2026

Start from the [current integration review](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Asecurity%2Fphase01-current-main) for the joint Phase 01 tree. Read [the register](PHASE01_EXECUTION_CHECKLIST.md) before the historical handoff. Keep #124, #127 and #128 open as source references. Do not apply them over this candidate. Recheck the candidate against current main and verify all Actions conclusions. No. 10 still needs a private, authorized comparison. The KV name is confirmed. No. 31 cannot use the proposed path on the current direct Pages DNS. No approval to enable a fallback, change DNS or deploy.

## Active handoff · 24 December 2026 · launch-first v4.2

Start with **PHASE 01 — SECURITY & BACKEND FOUNDATION — CONTINUATION**. The owner wants GitHub work across the roadmap batched safely before manual requests. Keep Phase 00 closed. Protect the production environment and follow the [current tracker](KHARCHASAATHI_MASTER_PHASE_TRACKER.md) and [numbered evidence](PHASE01_EXECUTION_CHECKLIST.md).

1. Refresh main, branch protection, open and merged PRs, actual head checks, conflicts, release workflows and deployment history. Verify #103, #123–131 and newer work. Main at this review was `6c4c5b422ffa3cac1d7d71d4192871e8b763b3d6` including #138. #128 and #130 depend on #124. The #131 fixture composes code snapshots for testing only. Check which main and PR revisions it actually used.
2. Read the current register before the older handoff. Preserve reviewed #95, #96, #97, #103 and #123 material. Do not merge a docs branch as a shortcut. Even a main docs push triggers hosting. Changes to Rules, firebase.json or the rules test file can trigger production Rules deployment.
3. The [20 December design decision](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128#issuecomment-7879348194) stands. On 24 December the owner confirmed 4/4 visible Firestore IDs match unique accounts among 12 Auth test accounts. Do not request more UIDs. Eight identities lack a row in that view. Review [remaining private checks and the proposed new-trial guard](PHASE01_WRITE_GRANT_REVIEW.md) before any release. No live configuration, account operations or resets approved. No. 30 already has the owner-supplied KV ID in the draft. Check Workers & Pages in the same account for kharchasaathi-admin-auth before considering any changes.
4. No. 29 read-only review is complete. The source matches kharchasaathi-web. Keep App Check in monitoring. Keep Nos. 30–32 as the console and release queue. Ask for one current redacted screen at a time only if existing evidence is insufficient. Do not ask for keys, tokens, passwords, verification codes or personal identifiers. Separate console observations, operating approvals, deployment and controlled live tests.
5. Retain 14-day customer trials. Keep customer accounts and UIDs, Firebase Spark, separate Daily Ledger and Customer Khata modules, and existing GST snapshots. Email verification comes first. WhatsApp needs separate readiness. SMS stays off. No JioMart changes, no #111, no paid infrastructure or data reset.
6. Give the owner a Telugu update and the same 32 numbered items with counts, links, remaining work and next exact action. Keep UI strings in English. GitHub tests cannot substitute for real delivery, device checks or deployment evidence.

This section supersedes the historical operating instructions below.

---

## Historical record retained below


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


# NEW CHAT HANDOFF — START PHASE 01 — 2026-12-16

## Phase 00 is complete — do not restart

**PHASE 00 — PROJECT AUDIT & BASELINE: COMPLETED.** PR #121 merged and closed (documentation-only, four files). Merge commit/current Main SHA at handoff: `d7fca3d59125755febd7980777a23d5a54f78889`. Required validation passed. Main branch protection is enabled; required check: `validate-business-modules`. Firebase Hosting run #49847610158 and GitHub Pages run #49847606329 succeeded on this SHA. Owner opened `https://kharchasaathi.github.io/` on Android; screenshot shows landing page, English selector and Business Manager card. This verifies the landing page only. Owner screenshot confirms PR #121 merged/closed.

Phase 00 audit work and screenshot findings are retained in `docs/PHASE_00_LIVE_AUDIT_LOG.md` sections 25–26, `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`, PR #120 comment 7777206512 and PR #121. Owner Rules Release History screenshot shows latest published release Dec 8, 2026 10:00 PM; screenshot evidence only, not independent Firebase Rules API verification. Rules editor screenshot showed UID-scoped rules and catch-all deny; no broad allow-all rule visible in that capture. Rules source blob SHA `2856b0e361659223a878efd1ab0a63fd9fb240fe`; emulator workflow #49401210574 passed on its tested commit. Source/emulator evidence does not prove deployed revision.

Phase 00 completed current GitHub Main/branches/PR/CI/deployment baseline, existing modules inventory, Firebase/Auth/Firestore and Rules screenshot review, Cloudflare/R2/D1/Worker status capture, OTP PR/branch baseline, documentation review, blocker/deferred classification and tracker synchronization. No mandatory Phase 00 task remains for the 2026-12-16 cycle. Do not reopen Phase 00 or carry later-phase work into it.

## Live GitHub baseline at handoff

- Repository: `kharchasaathi/kharchasaathi.github.io`; default branch `main`.
- Current Main SHA: `d7fca3d59125755febd7980777a23d5a54f78889`.
- Branch protection enabled; required status check `validate-business-modules`.
- Firebase Hosting #49847610158 SUCCESS; GitHub Pages #49847606329 SUCCESS, both on current SHA.
- Open PR #103 Draft — Cloudflare D1/Worker numeric Email OTP; head `feat/cloudflare-worker-email-otp`, SHA `66d6a1827b03adffe5a3a0d8681053a9f5a742b8`. No Worker deployment, production binding, secrets/provider setup or real mailbox E2E evidenced. Do not merge/deploy in Phase 01; OTP is Phase 03.
- Open PR #95 Draft — Firebase security audit documentation; Phase 01 reference.
- Open PR #96 Draft — trusted backend migration plan; Phase 01 reference.
- PR #111 closed/not merged because it switches production configuration to JioMart/staging; never merge.
- PR #121 is the Phase 00 closeout, merged/closed.

## Key prior evidence — do not ask owner to resend

### Firebase / Firestore / Auth
- Project `kharchasaathi-main`; Firestore location `asia-south1`.
- Owner Rules editor screenshot showed UID-scoped `/users/{userId}` rules, storage object owner read/server-write denied, and catch-all deny; no broad `allow read, write: if true` visible in that capture.
- Latest published Rules release per owner screenshot: Dec 8, 2026 10:00 PM; PR #120 comment 7777206512. This is not an independent Firebase API revision read.
- Auth screenshot: Email/Password and Google enabled; email verification and password reset templates present; 12 test accounts visible at capture. Do not delete Auth accounts/UIDs.
- Same-email account linking setting selected; email enumeration protection enabled; password policy minimum 6, notify-only.
- App Check in monitoring; 0% verified / 100% unverified at capture; two web apps had registration actions/no attestation provider. Do not enforce until app IDs/provider/traffic verified.
- Critical Phase 01 check: trusted admin/role/entitlement/subscription/trial fields must not be user-self-writable at `users/{uid}` root. Audit server-side authorization and every UID-scoped path.
- Legacy top-level collections were visible in console; current browser business data paths were found under `users/{uid}`. Preserve legacy data; do not delete or loosen rules.
- No production Rules/Auth changes were made in Phase 00.

### Cloudflare / OTP / email
- Historical D1: `kharchasaathi-email-otp-prod`, ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`; tables `email_otp_challenges`, `otp_rate_limits`.
- D1 integrity check returned `SQLITE_AUTH`; integrity is **NOT VERIFIED**, not proven corrupt. D1 is Cloudflare, not Firebase; no direct DB link. Worker is the application bridge.
- No Worker deployment or production signup binding evidenced. Do not clear/migrate/bind/deploy against this historical DB without isolated OTP setup and safety review.
- Cloudflare screenshots showed no Worker project and no R2 bucket at capture. R2 subscription upgrade is owner-reported; verify current subscription/bucket when Phase 06 needs it.
- Email OTP design: Cloudflare Worker + D1 + Brevo Transactional Email API v3; D1 stores challenge metadata/digests/rate limits, Worker validates and calls provider, Firebase Auth remains identity backend. No real Brevo delivery verified.
- Owner decision: Email OTP first; WhatsApp second; SMS/MSG91 deferred/disabled. Signup should allow Email OR WhatsApp; one successful method is sufficient.
- Never request API keys, SMTP passwords, service-account private keys, passwords or OTPs in chat. Secrets only in secure provider UI.

### Existing application and financial work
- Preserve all existing modules: Business Dashboard/Profile, Categories, Stock/FIFO Purchases, Sales, Credit Sales/Collections, Customer Credit Khata, Mobile Repair/Service, Daily Ledger, Income/Expenses, Withdrawals, Opening/Closing Balance, Profit/GST, Universal Finance Bar, Accounting Audit, Firebase Sync, Login/Signup/Password Reset, PWA, Financial Overview and Business Data Reset.
- Daily Ledger and Customer Credit Khata remain separate.
- Preserve merged work PR #45, #54–#59, #69–#77, #87, #88 and all other merged code; audit before changes.
- PR #119 fixed Sales Pending Credit All Dates footer; owner confirmed live ₹375.00. This is not full accounting reconciliation.
- Phase 02 must audit FIFO, payment allocation, sale status, profit/investment-return/GST ledger posting, partial/full collection, idempotency, sale-time GST snapshot and Sales/Khata/Ledger consistency.
- Owner says existing financial data is testing data and may be reset after exact collection/impact inventory and explicit confirmation. Never delete Auth users/UIDs, business profile, categories, app/system config, subscription settings or security configuration during financial reset.

## Start PHASE 01 now — Security & Backend Foundation

1. Refresh current Main SHA, branch/PR state and checks; do not redo Phase 00.
2. Review PR #95/#96 and current Firestore Rules source, Firebase config, auth flows, Firestore paths, admin/entitlement logic, server-side code and security tests.
3. Distinguish source Rules, emulator tests, owner screenshots and actual deployed Rules revision. Do not claim an independent deployed revision without evidence.
4. Audit Email/Password, Google, verification, password reset, session/logout, account switching, provider linking, account deletion, UID preservation and invalid/expired token handling.
5. Audit UID isolation for `users/{uid}`, `users/{uid}/data/{key}`, settings, ledger, ledgerPostings, Khata, subscriptions and storage metadata. Pay special attention to owner-writable root fields and trusted admin/role/entitlement/trial/billing values.
6. Audit server-side authorization, admin-only operations, XSS/innerHTML, unsafe DOM insertion, secrets exposure, token validation and privileged operations.
7. Audit App Check and propose safe registration/enforcement; do not enforce prematurely.
8. Consolidate useful #95/#96 findings into a coherent Phase 01 plan/PR; avoid tiny PR fragmentation.
9. Run emulator/automated tests for unauthenticated denial, cross-user denial, privilege escalation, admin authorization and auth regression. Record exact run/commit evidence; never mark unrun tests PASS.
10. Prepare exact proposed production Rules/Auth changes with risk, compatibility, test evidence and rollback plan. **Do not change/deploy production Rules, Auth settings, App Check enforcement or user data without showing the plan and obtaining explicit owner approval.**

### Phase 01 exit criteria
Auth audit complete; Rules/UID isolation audit complete; trusted privileged fields protected and tested; server-side admin authorization reviewed; XSS/secrets/token audit complete; unauthenticated and cross-user denial tests PASS; login/signup/provider-linking/UID regression PASS; proposed production changes owner-approved before rollout; deployment and live verification separately recorded.

### Boundaries
Preserve Firebase Spark; no Blaze upgrade. No production destructive action, paid resource, migration or test-user deletion. Do not merge #103 or start OTP delivery in Phase 01. No staging/B2/AWS/advanced backup/DR/multi-cloud work now. Preserve current app, Auth, Firestore, UIDs, business modules and data. Work independently in GitHub for non-destructive audit/code/tests/docs; ask only for genuine owner approvals or required console actions.

**First action: start Phase 01 live audit; inspect PR #95/#96 and current production security source. Phase 00 is closed.**


## Latest Phase 01 continuation — 2026-12-17 Admin policy and Spark Worker

Owner-approved Admin rule: Admin access and lifetime-free entitlement remain active only while the email is on the owner-managed allowlist. Removing an email revokes Admin access; adding it again restores access. Ordinary customer trial/subscription rules remain unchanged (existing 14-day trial).

Implementation branch: `feat/phase01-spark-admin-lifetime-access`. It contains Worker source, Admin UI Worker wiring, dashboard live allowlist check, DEV_MODE removal, Worker tests, CI wiring and updated documentation. Worker/KV/DNS are not deployed. Do not merge/deploy frontend until the Worker route and private owner allowlist are configured and tested in Cloudflare.

Important: Cloudflare KV is eventually consistent, so revocation may take a short propagation period. Other Admin-only backend operations still using Firebase custom claims are not migrated; Phase 01 remains incomplete. Firebase Spark remains selected; do not upgrade to Blaze. No production Rules/Auth/App Check/data/secret/billing changes have been made.
