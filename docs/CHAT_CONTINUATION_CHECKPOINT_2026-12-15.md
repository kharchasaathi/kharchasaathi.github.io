# KHARCHASAATHI — CHAT CONTINUATION CHECKPOINT
Date: 2026-12-15
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Production: https://kharchasaathi.in

## Current baseline
- Default branch: `main`
- Main SHA at checkpoint: `7c107474dd416d3548634d459294dd536ce734ea`
- Existing application must be extended; never rebuild from scratch.
- Preserve existing business modules, Firebase Auth/Firestore data model, finance/ledger calculations, reset safety, and prior merged work.
- Latest verified Actions in this audit: Business Modules Validation run #49386005326 PASS on docs branch `docs/phase00-final-github-baseline-2026-12-10`.
- Cloudflare Email OTP Worker Validation run #48713062949 PASS on PR #103 head `66d6a1827b03adffe5a3a0d8681053a9f5a742b8`; PR #103 remains OPEN and has not been merged/deployed.
- PR #108 (Phase 00 docs) and PR #109 (staging/OTP/storage architecture docs) were OPEN at the latest inspected state. Re-fetch PR state before further action.
- Main deployment/live website availability was not re-proven in this checkpoint; do not claim current deploy success based only on older runs.

## User-approved direction
- The old JioMart project is retired/dead and is not to be developed further.
- Reuse the existing Firebase project `jiomart-digital` as KharchaSaathi STAGING because Firebase project creation is quota-limited.
- Production Firebase project `kharchasaathi-main` must remain unchanged.
- Do not ask for screenshots one at a time. The owner will send console screenshots in batches; review all supplied screenshots together.
- Do not repeatedly perform JioMart security-audit work as a separate product. Inspect only what is needed to safely isolate and start KharchaSaathi staging.
- No paid Firebase/Cloudflare upgrade or billing enablement without explicit approval.
- The user has asked to remove JioMart files before staging. This is NOT permission to delete Firestore collections, Auth users, Hosting, project, rules or the JioMart source repository. Scope any deletion to explicitly identified Storage objects/files only after a complete inventory and explicit confirmation of the deletion set.

## Firebase Console evidence supplied 2026-12-15 for project `jiomart-digital`
- Firestore Data: collection `pages`, document `home`, containing CMS page-builder blocks (text/image/video/tab-like content). This is existing JioMart CMS data; it was not deleted.
- Firestore Rules screenshot: public reads are allowed (`allow read: if true`); writes require authentication and a specific owner email. This is an observation of the displayed rules, not an API-confirmed live ruleset revision.
- Indexes tab: no custom composite indexes currently displayed.
- Disaster Recovery tab: point-in-time recovery/scheduled backup controls prompt for plan upgrade. Do not upgrade.
- Usage tab: selected last-24-hours view showed “No Data” for reads/writes/deletes and connection metrics.
- Query Insights: selected range showed no query data.
- These screenshots do not establish whether Firebase Storage contains objects, whether Auth users remain, or whether Hosting has been created. Earlier screenshots/notes reported Storage not configured and Hosting “Get started”; re-check only if required for staging.

## Staging branch audit
Existing branch: `chore/staging-environment-bootstrap`, head `39bce27c676fd4651ca50ad0026ec772b55f5bc9`.
- Branch contains `.firebaserc` mapping default -> `kharchasaathi-main`, staging -> `jiomart-digital`, and Hosting target `kharchasaathi-staging`.
- Branch `firebase.json` declares Hosting target `staging`.
- Branch `js/firebase.js` points to `jiomart-digital` and sets STAGING runtime markers.
- Branch contains staging config validator, Firestore Emulator tests, and staging-validation workflow.
- Existing staging rules preserve public JioMart `pages` and `products` reads while isolating KharchaSaathi `users/{uid}/...` data. Tests cover UID isolation and JioMart CMS read/write behavior.
- IMPORTANT: this branch diverged from current main: 18 commits ahead and 76 commits behind; merge base is `587c50097832a40289a5ba8a51256c9a7adb0a21`. Do NOT merge/deploy this stale branch as-is. Rebase/rebuild staging changes against current main and audit all config/code changes first.
- The older staging branch's `js/firebase.js` has a one-time localStorage cleanup block. Review this carefully before reusing; do not run code that deletes browser data without validating current app behavior and owner intent.
- Existing staging bootstrap note: `docs/STAGING_ENVIRONMENT_BOOTSTRAP.md`. It currently says preserve JioMart source/data, Storage was not configured in earlier screenshot, Hosting target/site creation is pending, and no authenticated Firebase CLI/Admin session was available to the previous execution environment.
- No Firebase cloud resources have been created, modified, or deployed by this checkpoint. GitHub repo configuration is not proof of live Firebase staging.

## PR #103 — Email OTP
- PR: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/103
- Branch: `feat/cloudflare-worker-email-otp`
- Last observed head: `66d6a1827b03adffe5a3a0d8681053a9f5a742b8`
- Cloudflare Worker Validation #48713062949 PASS and Business Modules Validation #48713062911 PASS on that head.
- PR remains OPEN / NOT MERGED / NOT DEPLOYED.
- D1 schema was owner-created earlier for OTP challenge/rate-limit metadata; D1 does not send email. Brevo Email API is the delivery provider. Cloudflare Worker secrets must be configured separately from GitHub repository secrets.
- Do not deploy to production. Complete isolated staging tests and provider delivery verification first.

## Phase 00 status at this checkpoint
Status: IN_PROGRESS / NOT COMPLETE.
Completed evidence:
- Current main SHA fetched: `7c107474dd416d3548634d459294dd536ce734ea`.
- Branch inventory fetched; staging bootstrap branch exists.
- PR/Actions snapshots fetched.
- Owner-provided Firestore Data, Rules, Indexes, Disaster Recovery, Usage and Query Insights screenshots reviewed.
Remaining:
1. Reconcile open PRs and latest merge/deployment evidence.
2. Verify current GitHub Pages/Firebase Hosting deployments and live site availability.
3. Audit current main vs staging bootstrap branch and prepare a fresh staging branch from current main.
4. Review the exact JioMart Storage inventory if the owner still wants files deleted; delete nothing until object list/scope is confirmed.
5. Establish live staging Firebase project configuration and services without changing Production.
6. Run staging config validator and Firestore Emulator tests on exact current-main-derived commit.
7. Only after safe isolation and owner-approved cloud changes: create dedicated Firebase Hosting site `kharchasaathi-staging` in `jiomart-digital`, apply target mapping, deploy staging Hosting and verify the live app points only to `jiomart-digital`.
8. Confirm whether existing JioMart CMS collections need preservation or can be archived/removed; do not make them inaccessible or delete them without explicit decision.

## Immediate next execution sequence
1. Start from latest `main` SHA, not the stale staging branch.
2. Create a fresh staging implementation branch from latest main; transplant only audited staging-specific changes, preserving all latest app changes.
3. Add hard project-ID guard and explicit staging config; keep Production `.firebaserc` default and production workflow untouched.
4. Make Firestore staging rules compatible with the intended KharchaSaathi user paths; test UID A/B isolation and all existing required paths in Emulator.
5. Do not carry over JioMart public-read CMS rules into the KharchaSaathi application unless a specific legacy site still needs them; do not delete the old CMS data.
6. Ensure staging workflow cannot deploy to `kharchasaathi-main`; use explicit project and target names.
7. Run tests and report exact SHA/Actions evidence.
8. Firebase Console operations require authenticated owner console/CLI access. Do not claim live changes until verified.

## Safety boundaries
- Never delete Production data or alter `kharchasaathi-main`.
- Never delete the JioMart Firebase project, Firestore data, Auth users, source repository or Hosting resources under the broad phrase “JioMart files”.
- Never expose API keys beyond public Firebase client config; never commit service-account private keys or provider secrets.
- Never deploy with implicit Firebase project selection.
- Never mark a phase complete without evidence.
- Report code, CI, merge, cloud configuration, deployment and live functional verification as separate statuses.


## Work started on 2026-12-15 after checkpoint creation
- Created documentation checkpoint PR #110: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/110 (branch `docs/staging-phase00-checkpoint-2026-12-15`; head `cfe85e12e4d0723ca067ef8e94b7e5558b6d4218`). It records screenshots, decisions, current status and continuation instructions. CI run #49388527191 was started; check final result.
- Created a NEW staging branch from current main, avoiding the stale branch: `staging/kharchasaathi-firebase-bootstrap-2026-12-15`.
- Staging PR #111: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/111; latest head at creation `d40bd54da552f363dd3d1496b1095efaa403fcc2`.
- New branch changes only staging branch Firebase client config to `jiomart-digital`, adds a project-ID runtime guard and STAGING markers, retains Production as `.firebaserc` default, adds a staging alias/Hosting target, and adds a GitHub Actions config-isolation validator.
- Staging config workflow run #49388647972 started on the exact branch head; check final result before treating config validation as PASS.
- No Firebase Console/Cloud resources changed, no rules deployed, no hosting site created, no Firestore/Auth/Storage data deleted, and no Production settings touched.
- Next code tasks: add comprehensive Firestore Emulator UID isolation tests against current-main Rules; inspect/adjust the existing staging build for correct current-main dependencies; confirm hosting site creation prerequisites; validate branch in CI. Then, with owner console/CLI session, create the dedicated hosting site and deploy only to explicit `jiomart-digital` after showing exact rules/deployment effects.
