# KharchaSaathi — Phase 00 Live Audit Log

**Audit date:** 2026-12-09 (IST)  
**Repository:** `kharchasaathi/kharchasaathi.github.io`  
**Baseline main SHA at audit start:** `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5`  
**Status:** IN PROGRESS — do not mark Phase 00 complete until every required item has evidence.

This file is the running evidence log for Phase 00. Record each newly verified screenshot, repository state, console observation, test, and outstanding item here so the owner is not repeatedly asked to provide the same evidence. Distinguish owner-provided screenshot evidence from independently verified live configuration.

## 1. GitHub baseline

- Default branch: `main`.
- Main SHA verified during this audit: `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5`.
- Main Actions observed successful:
  - Firebase Firestore Rules Deployment — run [48106666111](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666111).
  - Firebase Hosting — run [48106666158](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666158).
  - Firestore Security Rules — run [48106666124](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666124).
- Hosting workflow deploys to Firebase project `kharchasaathi-main` on pushes to `main`.
- Successful workflow runs prove those jobs completed; they do not prove all live application modules or Firebase Console settings are correct.

## 2. Open PR inventory — 2026-12-09

- PR #103 — Cloudflare Worker backend for numeric email OTP — OPEN, not deployed. Head observed: `1afa8c7dcfd15758632babe97cfd2fe21fa0a0db`.
- PR #104 — Firebase, R2 and B2 service responsibility documentation — OPEN.
- PR #101 — Phase 00 / staging baseline documentation — OPEN.
- PR #99 — OTP design documentation — OPEN.
- PR #96 and #95 — Phase 01 security design/audit documentation — DRAFT.
- Other historical open documentation PRs require review before any merge. Do not bulk-merge.

## 3. PR #103 audit notes

- CI run [48110713231](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48110713231) passed syntax validation and D1 schema-file existence checks only.
- `workers/email-otp/wrangler.toml` still contains a placeholder D1 database ID and a database name that differs from the Cloudflare database shown by the owner.
- Signup frontend integration to `/send`, `/verify`, and `/claim` is not included in this PR.
- Worker secrets and real provider delivery have not been verified.
- Security review and automated tests for replay, concurrency, claim races, token freshness/revocation, and signup integration are still required.
- Therefore PR #103 is NOT READY TO MERGE/DEPLOY based only on the current evidence. Preserve it and resolve blockers before production use.

## 4. Cloudflare D1 — owner-provided dashboard evidence

The following facts were confirmed from screenshots shared by the owner on 2026-12-09:

- Database name: `kharchasaathi-email-otp-prod`.
- Database ID: `95bb478f-458a-42d8-b7b5-4cd7405fa444`.
- D1 overview showed 2 tables.
- Explore Data table list showed:
  - `email_otp_challenges`
  - `otp_rate_limits`
- Overview for the selected last-24-hours period showed:
  - Total queries: 7
  - Rows read: 36
  - Rows written: 7
  - Current storage used: 32.77 KB
  - Billable usage: $0.00
  - Region shown: Asia Pacific (APAC)

**Evidence classification:** owner-provided Cloudflare dashboard screenshots; recorded as observed UI values, not independently queried account telemetry.

**Safety note:** The database name includes `prod`, but this does NOT authorize connecting it to production. Existing rows/queries indicate the database is not empty. Do not clear, alter, rename, or repurpose it during this audit. First identify the origin and purpose of existing activity and confirm schema compatibility.

## 5. D1 configuration mismatch

- Cloudflare dashboard database: `kharchasaathi-email-otp-prod`.
- PR #103 Wrangler config database name: `kharchasaathi-email-otp`.
- PR #103 Wrangler config database ID: placeholder `REPLACE_WITH_D1_DATABASE_ID`.
- Do not update config or deploy until the target environment (isolated staging vs production) is explicitly decided, existing database contents are understood, and the Worker security review passes.

## 6. Cloudflare R2 / Worker status

- Prior owner-provided dashboard evidence indicated R2 subscription active, no bucket created, and no object-storage usage. Reconfirm before relying on this as current.
- PR #103 README states the Worker is not deployed and requires account-owner setup.
- No live deployed Worker has been verified in this audit yet.
- R2 is for private object/file storage; D1 is for OTP challenge and rate-limit metadata. R2 is not the OTP database or email delivery service.

## 7. Phase 00 checklist

| Audit item | Status | Evidence / next action |
|---|---|---|
| GitHub repository and main SHA | PASS | Live repository audit; SHA recorded above |
| Main Actions baseline | PASS | Three successful run links above |
| Open PR inventory | PARTIAL | Key PRs recorded; review all remaining PRs before merge |
| PR #103 code and CI review | PARTIAL | CI scope and blockers recorded; deeper security/test review pending |
| Cloudflare D1 identity and tables | PASS (screenshot evidence) | Name, ID, table names recorded above |
| Cloudflare D1 existing activity | PARTIAL | Usage metrics recorded; source/purpose of existing rows/queries unknown |
| Cloudflare Worker deployment | PENDING | Verify Workers & Pages deployment list |
| Worker secrets/configuration | PENDING | Never request or store secret values in GitHub notes |
| Cloudflare R2 bucket and settings | PENDING | Reconfirm bucket, region/location, access, usage and billing |
| Firebase deployed Rules/Auth/App Check | PENDING | Verify live Firebase Console, not repository source alone |
| JioMart staging resource inventory | PENDING | Inventory only; do not reset/delete or change JioMart resources |
| Production/staging separation | PENDING | Confirm project IDs, origins, credentials and data boundaries |
| Final Phase 00 evidence review | PENDING | Complete only when all required checks have PASS evidence |

## 8. Non-negotiable safety rules

1. Do not rebuild KharchaSaathi. Preserve existing code, modules, financial logic, user identities, business data and history.
2. Do not change production Firebase data, Rules, Auth, billing, hosting, or secrets during Phase 00.
3. Do not delete/reset JioMart resources. Existing JioMart users, data, hosting, rules, billing and files must remain untouched.
4. Do not deploy a Worker or connect D1 to production until security, environment isolation, provider credentials, and tests pass.
5. No paid-plan upgrade, paid resource, or spending commitment without explicit owner approval.
6. Never put API keys, SMTP keys, service-account JSON, private keys, OTPs, passwords, or tokens in GitHub notes.
7. Keep evidence statuses precise: PASS, PARTIAL, PENDING, BLOCKED. Do not mark a phase complete based on screenshots or CI checks that do not prove the full criterion.
8. Append future Phase 00 findings to this file rather than asking the owner to repeat already recorded evidence.

## 9. Next Phase 00 actions

1. Inspect the two D1 table schemas without exposing or copying personal row data.
2. Verify the Worker list/deployment status in Cloudflare.
3. Verify R2 bucket inventory and settings.
4. Verify live Firebase project identity, deployed Rules, Auth settings and App Check.
5. Inventory the proposed JioMart staging resources without modifying them.
6. Reconcile findings, update the master phase tracker, and only then decide whether Phase 00 completion criteria are met.

## 10. Additional Phase 00 verification — 2026-12-09

### Current repository / PR state refresh
- Repository remains public; default branch is main; current main ref rechecked at 7c6eeee18013feb3c539e8630c9c2eb228c3dcf5.
- Current open PR search returned 10 PRs: #105, #103, #104, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91, and #65. Review and reconcile duplicates/stale docs before merging; no bulk merge.
- PR #105 audit-log PR: one documentation file, head cf948d50b6757e9149a8f67a03aa9dc180ca341c; PR check "KharchaSaathi Business Modules Validation" run #48365841984 completed successfully. REST PR metadata reports mergeable/clean. It remains OPEN and unmerged.
- PR #101 is OPEN but its base SHA is stale (587c50097832a40289a5ba8a51256c9a7adb0a21) and GitHub reports mergeable_state=dirty; do not merge without refresh/rebase and duplicate-doc review.
- PR #104 is OPEN and GitHub currently reports mergeable_state=clean; it is documentation only, but do not merge automatically before checking overlap with the current architecture decision and other docs PRs.

### Canonical project configuration and deployment boundary
- .firebaserc sets default Firebase project to kharchasaathi-main.
- firebase.json configures Firebase Hosting and Firestore Rules; Functions runtime is Node.js 22.
- .github/workflows/firebase-hosting.yml deploys Hosting to kharchasaathi-main on every push to main.
- .github/workflows/firebase-firestore-rules.yml runs Rules Emulator tests and then deploys Firestore Rules to kharchasaathi-main on relevant pushes to main.
- This confirms merges affecting hosting or Rules can trigger production deployment automatically. Treat PR merge as a production-change boundary; inspect exact diff and obtain explicit approval before merging such changes.
- .github/workflows/firestore-rules.yml is the PR/push validation workflow and runs npm run test:rules.

### Firebase source findings — Phase 00 handoff to Phase 01
- Current repository firestore.rules allows a signed-in user to read/write their entire own root /users/{userId} document. Nested user-owned collections are UID-scoped, and storage metadata is server-write-only.
- Root-document broad write means trusted fields (subscription/trial/payment/admin entitlements, if stored there) are not protected at Rules level. This is a HIGH security finding to carry into Phase 01; no production change made.
- Existing repository Phase 01 audit document already records historic console observations: App Check was Monitoring with 0% verified / 100% unverified at capture, both listed Web Apps were unregistered, Email/Password and Google providers were enabled, and additional Auth settings remained uninspected. These are historical screenshot observations, not current live Console verification.
- Live deployed Firestore Rules version, current Auth settings, App Check state, Storage Rules, API key restrictions and deployed Functions still cannot be proven from GitHub source/CI alone.

### PR #103 deeper source review
- D1 schema source defines email_otp_challenges with email primary key and otp_hash, timestamps, attempts, delivery, verified timestamp and claimed UID; otp_rate_limits stores rate key, window start and hits; one expiry index is defined.
- The schema executed successfully in a local in-memory SQLite compatibility check, creating both tables and the expiry index. This proves SQL syntax under SQLite only; it does NOT prove the Cloudflare D1 database's live columns/indexes match.
- Worker source verifies Firebase JWT signature, issuer, audience and expiry, but a Firebase revocation check and robust auth_time freshness policy are not implemented in the inspected code.
- In claimOtp, Firebase emailVerified is updated before the D1 atomic claim update. Concurrent requests could race; claim reservation/idempotency must be redesigned so only the winning verified challenge can update Firebase.
- No Worker deployment, provider delivery, secrets, frontend integration or end-to-end signup verification is proven.
- These are Phase 08 implementation blockers discovered during Phase 00 inventory; record now, implement/fix in the correct phase or an explicitly approved urgent security fix. Do not deploy.

### D1 evidence limitations
- Owner screenshots prove the D1 dashboard lists the two expected table names and shows 7 queries, 36 rows read, 7 rows written, 32.77 KB storage and $0.00 billable usage for the selected last-24-hour view.
- Screenshots do not expose column definitions or indexes. Do not ask the owner to reopen the same overview/table list. If schema confirmation is still required, ask only for the specific table's Structure/schema view (not row data) after the current audit items are exhausted.
- D1 database ID and name are recorded in section 4. Never place secret values in this log.

## 11. Updated exit checklist — 2026-12-09

| Audit item | Updated status | Evidence / next action |
|---|---|---|
| GitHub repo/default branch/current main SHA | PASS | Rechecked main ref |
| Current open PR inventory | PARTIAL | 10 open PRs recorded; review duplicate/stale docs and all changed files before disposition |
| Main CI / Hosting / Rules workflows | PASS (workflow runs) | Three successful run IDs recorded in section 1 |
| PR #105 audit-log validation | PASS | Run #48365841984 success; PR remains unmerged |
| PR #101 stale base/conflict state | BLOCKED | GitHub reports dirty; reconcile against current main |
| PR #104 doc overlap review | PENDING | Mergeable clean but requires content/architecture review |
| Firebase project target in repo | PASS (source config) | .firebaserc = kharchasaathi-main |
| Production deployment automation identified | PASS (source config) | Hosting and Rules workflows deploy to kharchasaathi-main on main push |
| Firestore Rules source review | PARTIAL / HIGH RISK | Root user document broad write; carry to Phase 01 |
| Live deployed Firebase Rules/Auth/App Check | PENDING | Must inspect current Firebase Console; repo source is insufficient |
| D1 table names / usage screenshot | PASS (owner screenshot) | Section 4 |
| D1 actual column/index schema | PENDING | Dashboard schema/Structure view or verified D1 query required |
| PR #103 schema source syntax | PASS (local SQLite syntax check only) | Not live D1 schema parity |
| PR #103 Worker security / signup integration | BLOCKED | JWT revocation/auth_time and claim race; no frontend integration / E2E evidence |
| Cloudflare Worker live deployment/secrets | PENDING | Cloudflare account view needed; do not disclose secret values |
| Cloudflare R2 bucket/settings | PENDING | Current inventory/bucket settings not independently verified |
| JioMart staging resource inventory | PENDING | Cloud account/project inventory required; do not alter JioMart |
| Production/staging isolation | PENDING | Verify actual resource IDs, domains, credentials and data boundaries |
| Final Phase 00 exit review | BLOCKED | Console-side items and PR disposition still open |

## 12. Safe next actions
1. Review PR #105 and merge only after owner approval; it is documentation-only but remains unmerged.
2. Reconcile PR #101 stale/conflicting documentation and inspect #104/#99/#91/#65 for duplicates before deciding which to close or merge.
3. Continue Console verification only for genuinely missing evidence: Firebase live Rules/Auth/App Check; Cloudflare Worker deployments and R2 bucket inventory; D1 table Structure; staging project resource inventory.
4. Do not ask for screenshots already represented in sections 4 and 10.
5. Do not modify production Rules, user data, Cloudflare databases/buckets, JioMart resources, billing or secrets during Phase 00.

## 13. Branch protection and staging branch evidence — 2026-12-09

- GitHub branch inventory was paginated: 100 branches on page 1 and 8 on page 2 (108 total observed).
- Every returned branch, including main, reports protected=false. Main branch protection is therefore NOT enabled in the current GitHub API response. This is a repository governance risk; do not change protection settings during Phase 00 without owner review. Recommend requiring PR review and required CI checks before production merges in a later controlled governance task.
- Staging branch exists: chore/staging-environment-bootstrap at 39bce27c676fd4651ca50ad0026ec772b55f5bc9.
- Historical Staging Validation run #47756271933 completed successfully. Its jobs show:
  - Validate staging target isolation — success.
  - Firestore Security Rules Emulator — success.
- The staging workflow source uses npm run test:staging-config and npm run test:rules. It is triggered on the staging branch and selected pull-request paths.
- This is repository/emulator validation only. It does NOT prove a live Firebase staging project has been provisioned, Hosting deployed, real Authentication configured, or that JioMart project resources were reset.
- PR #101 contains docs/JIOMART_STAGING_RESET_RUNBOOK.md. It records owner authorization for project ID jiomart-digital and says execution was NOT EXECUTED. Its screenshot evidence showed project selector jiomart-digital, Firestore (default), collection pages/document home, location asia-south1; screenshot did not enumerate all collections, Storage, Hosting sites or Auth users. The runbook explicitly prohibits touching kharchasaathi-main and paid upgrades. Treat this as a scope record, not proof of resource cleanup or a complete inventory.
- The staging branch and runbook must be reconciled with current main and the owner-approved environment architecture before any real staging reset/deployment. Do not execute cleanup during Phase 00.

## 14. Additional exit checklist

| Audit item | Updated status | Evidence / next action |
|---|---|---|
| Full branch inventory | PASS (108 names returned) | API pages 1 and 2 |
| Main branch protection | BLOCKED / HIGH RISK | API reports protected=false; no protection settings changed |
| Staging branch existence | PASS (source branch) | chore/staging-environment-bootstrap |
| Staging isolation / Rules emulator CI | PASS (historical workflow evidence) | Run #47756271933; not live staging deployment |
| JioMart project scope / prior authorization record | PARTIAL | PR #101 runbook; execution NOT EXECUTED; screenshot inventory incomplete |
| Live JioMart Firebase resources | PENDING | Need current console inventory before any destructive work |
| Live staging Firebase Hosting/Auth/Rules | PENDING | Emulator success is not live environment provisioning |

## 15. Cloudflare Workers & Pages Console verification — 2026-12-10

Owner-provided Cloudflare dashboard screenshots inspected:
- Workers & Pages account overview explicitly displays "No projects found" / "You have not created any projects yet."
- Usage panel for the displayed "Today" period shows Requests today 0 / 100,000 and Observability events today 0 / 200,000.
- Therefore, at screenshot capture time, this Cloudflare account has no listed Workers & Pages projects and no Worker deployment is evidenced. Do not claim the email OTP Worker is deployed.
- The screenshots show account details but the account ID is truncated; do not transcribe or store an incomplete ID as a verified identifier.
- This screenshot does not prove absence of Workers in another Cloudflare account, another account context, or another environment. Verify the account selector before any deployment.
- No project was created and no deployment/settings/billing changes were made during this audit.

### Phase 00 checklist update
| Audit item | Status | Evidence / next action |
|---|---|---|
| Cloudflare Workers & Pages listed projects | PASS (screenshot observation) | No projects found in the displayed account |
| Worker deployment in displayed account | NOT DEPLOYED / NOT EVIDENCED | No projects listed; verify correct account context before any creation |
| Workers request usage | PASS (screenshot observation) | 0 / 100,000 for displayed Today period |
| Observability events | PASS (screenshot observation) | 0 / 200,000 for displayed Today period |
| R2 bucket inventory | PENDING | Separate R2 dashboard/bucket view still required |
| D1 database schema parity | PENDING | Table Structure/schema evidence still required |

## 16. Cloudflare R2 Object Storage Console verification — 2026-12-10

Owner-provided R2 dashboard screenshots inspected:
- R2 Object Storage Overview is accessible in the displayed Cloudflare account.
- Bucket list explicitly says "You haven't created a bucket yet." Therefore no R2 bucket is currently evidenced in this account.
- Usage period displayed: December 9 – January 9.
- Class A Operations: 9.
- Class B Operations: 0.
- Total storage: 0 B.
- Billing Dashboard shows $0.00 billable usage / no billable usage incurred yet.
- Account Details displays an Account ID and S3 API endpoint, both partially truncated in the screenshots. Do not record incomplete values as full identifiers.
- "Manage API Tokens" is visible, but no token was created, viewed, copied, or changed. Never put R2 credentials in GitHub notes.
- R2 pricing notice displayed: new pay-as-you-go subscriptions starting Jan 1, 2027 are shown at $0.0185/GB-month; existing pay-as-you-go subscriptions retain $0.015 until Mar 15, 2027; contract rates unchanged until renewal. This is a dashboard notice and should be rechecked against official pricing before financial forecasting.
- No bucket was created and no billing, token, or account setting was changed during this audit.

### Phase 00 checklist update
| Audit item | Status | Evidence / next action |
|---|---|---|
| R2 account overview accessible | PASS (screenshot observation) | R2 Overview visible |
| R2 bucket inventory | PASS (screenshot observation) | Empty bucket list; no bucket created |
| R2 storage usage | PASS (screenshot observation) | 0 B for displayed period |
| R2 Class A / Class B operations | PASS (screenshot observation) | 9 / 0 |
| R2 billable usage | PASS (screenshot observation) | $0.00 |
| R2 S3 endpoint / Account ID | PARTIAL | Visible but truncated; obtain full values only if needed through safe console copy; never expose credentials |
| R2 API credentials | NOT CREATED / NOT VERIFIED | No token created or exposed |
| R2 bucket policy, lifecycle, CORS, public access | PENDING | No bucket exists; design before creation |

## 17. Cloudflare D1 overview and console screenshots — 2026-12-10

Additional owner-provided screenshots for database `kharchasaathi-email-otp-prod`:
- Billing dashboard shows $0.00 billable usage / no billable usage incurred yet.
- Database overview shows 2 tables and current storage used 32.77 kB.
- The captured overview metrics show Total queries 0, Rows read 0, Rows written 0 for the displayed dashboard view/period.
- D1 Console tab is open and shows the SQL query entry area and Execute button. No SQL statement or query result is visible in the screenshots.
- These screenshots do not reveal table columns, constraints, indexes, triggers, or actual row contents. Schema audit remains pending.
- No SQL was executed and no database data or schema was changed during this screenshot review.

### Phase 00 checklist update
| Audit item | Status | Evidence / next action |
|---|---|---|
| D1 database visible in dashboard | PASS (screenshot observation) | kharchasaathi-email-otp-prod |
| D1 table count | PASS (screenshot observation) | 2 tables |
| D1 current storage | PASS (screenshot observation) | 32.77 kB |
| D1 displayed query/read/write metrics | PASS (screenshot observation) | 0 / 0 / 0 for displayed view |
| D1 billable usage | PASS (screenshot observation) | $0.00 |
| D1 table columns and types | PENDING | Run read-only PRAGMA table_info for each table |
| D1 indexes and constraints | PENDING | Inspect sqlite_master and index_list after column audit |
| D1 row contents / OTP retention | PENDING | Avoid exposing OTP values; inspect only metadata/counts if needed |


## 16. Additional D1 schema inspection — 2026-12-10

Owner-provided Cloudflare D1 Explore Data screenshots were inspected. These are dashboard/query-console observations, not an independent API-level integrity audit.

### Observed schema

- `email_otp_challenges` columns:
  - `email TEXT PRIMARY KEY` (PRAGMA table_info reports notnull=0)
  - `otp_hash TEXT NOT NULL`
  - `created_at INTEGER NOT NULL`
  - `expires_at INTEGER NOT NULL`
  - `attempts INTEGER NOT NULL DEFAULT 0`
  - `delivery TEXT NOT NULL`
  - `verified_at INTEGER`
  - `claimed_uid TEXT`
- `otp_rate_limits` columns:
  - `rate_key TEXT PRIMARY KEY` (PRAGMA table_info reports notnull=0)
  - `window_start INTEGER NOT NULL`
  - `hits INTEGER NOT NULL`
- Index inventory shows the expected automatic primary-key indexes and `idx_email_otp_expiry` on `email_otp_challenges(expires_at)`.
- `PRAGMA table_list` displayed both application tables plus Cloudflare/internal SQLite metadata tables.

### Current row-count observation

A read-only count query displayed 0 rows in both `email_otp_challenges` and `otp_rate_limits` at screenshot capture. The accompanying `SUM(CASE...)` expression returned NULL for empty tables; therefore the screenshot does not establish a numeric null-key count. No row data was exposed or changed.

An earlier owner screenshot recorded non-zero usage counters for a selected 24-hour dashboard period. These observations may represent different time windows or database states; do not infer that rows were deleted or that the counters contradict the current empty-table result without a timestamped audit trail.

### Integrity-check limitation

- `PRAGMA integrity_check;` returned `not authorized: SQLITE_AUTH` in the Cloudflare Console.
- This is an authorization restriction on that console command, not evidence that the database is corrupt.
- Database integrity remains NOT VERIFIED. Do not claim PASS.
- The schema's TEXT primary-key columns report `notnull=0`; review whether application-side validation and explicit NOT NULL constraints are adequate before any schema migration. Do not change the existing database during Phase 00.

### Updated D1 status

| Item | Status | Evidence |
|---|---|---|
| Both application tables exist | PASS (screenshot) | Explore Data / PRAGMA table_list |
| Column inventory | PASS (screenshot) | PRAGMA table_info |
| Expiry index exists | PASS (screenshot) | sqlite_master index query |
| Current row counts | PASS (screenshot observation) | Both tables show 0 rows at capture |
| Null-key aggregate | INCONCLUSIVE | SUM returned NULL because tables were empty |
| SQLite integrity check | NOT VERIFIED | Console returned SQLITE_AUTH |
| Schema safety / constraints review | PENDING | Review code and test constraints; no live migration |
| D1-to-Worker binding / production connection | NOT APPROVED | Keep D1 disconnected from production until environment decision and security gates pass |



## 12. GitHub documentation PR triage — 2026-12-10

### PR #105 latest-head validation
- PR #105 head: `b30d1232a5fe91fd14089a02496831a8edb65d00`.
- Exact-head workflow run [#48385260021](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48385260021) completed SUCCESS.
- Job `validate-business-modules` completed all listed steps, including JavaScript syntax, Firestore Rules Emulator tests, Cloud Functions dependency install, phone OTP security primitives, OTP signup UI wiring, onboarding/service integration, Admin authentication safeguards and Admin authorization policy.
- This is CI validation of the branch; it is not production deployment, live Firebase verification, or proof of external email/WhatsApp delivery.
- PR #105 remains OPEN and mergeable. Do not merge automatically: the repository's Firebase Hosting workflow runs on every push to `main` and deploys to `kharchasaathi-main`, including a docs-only merge. Production deployment boundary remains approval-gated.

### Open documentation PR disposition review
- **#104 — service responsibility/data-flow roadmap:** useful architecture content (Firebase remains identity/business-data system of record; R2 private object bytes; B2 selective backup; OTP excluded from R2/B2). However, the PR also changes the master tracker, launch roadmap and continuation prompt using a stale 2026-12-09 baseline and older phase/OTP status text. Do not merge the whole PR as-is. Reconcile the authoritative service-responsibility document and cherry-pick/rebase only the non-conflicting content in a later docs-only PR.
- **#101 — 2026-12-07 baseline/staging docs:** GitHub reports dirty/non-mergeable; contains stale main SHA and historical PR #100/WhatsApp-primary assumptions. Do not merge. Retain as historical evidence; supersede its current-status claims with this live audit.
- **#99 — 2026-12-05 OTP channel decision:** documents WhatsApp-primary + Firebase email action-link MVP and SMS/MSG91 deferred. This conflicts with the later owner decision and PR #103 work for numeric Email OTP first, WhatsApp second. Do not merge as current product policy. Retain as dated historical decision only; Phase 08 must use the latest owner-approved direction.
- **#96 — Phase 01 trusted-backend migration plan:** substantive design-only material and explicit warning not to replace current Rules before operation-level compatibility inventory. It is useful Phase 01 source material, but its tracker edits are stale and must not be merged wholesale. Carry forward the plan as a reference during Phase 01.
- **#95 — Phase 01 Firebase security/backend audit:** useful detailed field/path ownership inventory, but old baseline SHA and duplicate tracker changes. Do not merge wholesale; reconcile with the newest Phase 01 audit document when Phase 01 begins.
- **#92 — older OTP design:** useful requirements (preserve UIDs, searchable international phone input, server-side OTP broker), but older channel assumptions and stale tracker/continuation notes. Retain as historical design input; do not merge wholesale.
- **#91 — 2026-12-05 baseline:** superseded by later Phase 00 audit evidence and stale baseline SHA. Retain as historical record; do not merge.
- **#65 — 2026-12-02 legacy Phase 0 Firebase audit:** dated legacy audit; retain for historical findings only. Do not merge as the current baseline.
- No PRs were closed, force-pushed, rebased, or merged during this triage. No production resources or settings were changed.

### Current GitHub action boundary
- #105 is the only currently mergeable PR directly containing the new Phase 00 audit update, but merge triggers the production Hosting workflow on `main`.
- #104 is mergeable but has stale/overlapping documentation changes.
- #101, #99, #95, #92, #91 and #65 report non-mergeable/dirty states; #96 is mergeable but contains Phase 01 docs that are not Phase 00 exit work.
- Keep all PRs open pending a deliberate consolidation/approval decision. Do not bulk-merge documentation PRs.

### Phase 00 GitHub exit status
- Latest-head PR #105 validation: PASS.
- Documentation PR inventory and content triage: COMPLETED for the 10 open PRs returned on 2026-12-10.
- PR merge/deployment: APPROVAL_REQUIRED because main push triggers production Hosting deployment.
- Phase 00 remains BLOCKED / AUDITING until live Firebase Console verification, complete Cloudflare account inventory, JioMart staging resource inventory, and the final exit review are complete.


## 18. Post-merge and deployment verification — 2026-12-10

### PR #105 merge and main baseline
- Owner-provided GitHub screenshots show PR #105 ("docs: add Phase 00 live audit evidence log") as MERGED and CLOSED. The merge event shows commit `c6fb666` entering `main`; GitHub reports one check passed.
- Live GitHub API recheck confirms current default branch is `main` and latest main SHA is `c6fb66693c45146e71cc6fd0c982ec86c64a468d`.
- PR #105 head recorded in its merge body: `6311fc3226ceefca1a31c5bcca13cd232e120956`; PR merged at 2026-12-09T19:29:59Z.
- Exact post-merge workflows on the current main SHA:
  - Firebase Hosting run [#48386605740](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48386605740) — COMPLETED / SUCCESS (workflow run #31).
  - GitHub Pages build/deployment run [#48386605070](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48386605070) — COMPLETED / SUCCESS (workflow run #1637).
- These results prove both deployment workflows completed for the current main commit. They do not independently prove live website page content, Firebase Console configuration, authentication, or business workflows. Manual live-site functional verification remains NOT TESTED in this evidence log.

### Updated GitHub PR inventory
Live open-PR query after PR #105 merge returned 9 open PRs: #104, #103, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91 and #65. PR #100 and #102 are now CLOSED / MERGED; PR #105 is CLOSED / MERGED. Keep OTP/security work and older documentation PRs subject to the previously recorded scope review; do not bulk-merge or bulk-close.

### Additional owner-provided D1 Explore Data screenshots
The latest screenshots show the D1 Console query results for database `kharchasaathi-email-otp-prod`:
- `PRAGMA table_info(email_otp_challenges)` displays: `email TEXT` (primary key), `otp_hash TEXT NOT NULL`, `created_at INTEGER NOT NULL`, `expires_at INTEGER NOT NULL`, `attempts INTEGER NOT NULL DEFAULT 0`, `delivery TEXT NOT NULL`, `verified_at INTEGER`, `claimed_uid TEXT`.
- `PRAGMA table_info(otp_rate_limits)` displays: `rate_key TEXT` (primary key), `window_start INTEGER NOT NULL`, `hits INTEGER NOT NULL`.
- Index query displays the automatic primary-key indexes and `idx_email_otp_expiry` on `email_otp_challenges(expires_at)`.
- `PRAGMA table_list` shows both application tables. The read-only count query displays 0 rows in both tables at capture time.
- `PRAGMA integrity_check` returned `not authorized: SQLITE_AUTH`. Database integrity therefore remains NOT VERIFIED; this response is not proof of corruption.
- The screenshots do not show a Worker binding to this D1 database. Do not connect it to production or modify its schema/data during Phase 00.

### Updated Phase 00 status
| Item | Status | Evidence / remaining action |
|---|---|---|
| PR #105 merged | PASS | GitHub PR page screenshot + live PR API |
| Current main SHA | PASS | `c6fb66693c45146e71cc6fd0c982ec86c64a468d` |
| Post-merge Firebase Hosting workflow | PASS | Run #48386605740 |
| Post-merge GitHub Pages workflow | PASS | Run #48386605070 |
| Current open PR inventory | PASS (inventory only) | 9 open PRs enumerated; no bulk merge/close |
| D1 table columns and types | PASS (owner screenshot) | Both table_info outputs visible |
| D1 expiry index | PASS (owner screenshot) | `idx_email_otp_expiry` visible |
| D1 current row counts | PASS (owner screenshot) | 0 rows in each table at capture |
| D1 integrity check | NOT VERIFIED | Console rejects command with SQLITE_AUTH |
| Live website functional QA | NOT TESTED | Open public site and test page behavior separately |
| Live Firebase Rules/Auth/App Check | PENDING | Requires Firebase Console evidence |
| Cloudflare account/Worker/R2 full inventory | PARTIAL | Screenshots show no Worker project and no R2 bucket in displayed account; confirm account context and remaining settings |
| JioMart staging complete resource inventory | PENDING | Must enumerate Auth, Firestore, Storage, Hosting, Rules and billing without changing anything |
| Production/staging isolation | PENDING | Verify exact project IDs, domains, bindings and credentials before any setup |

**Conclusion:** GitHub Phase 00 documentation, PR #105 merge, and the two post-merge deployment workflows are now verified PASS. Phase 00 as a whole remains BLOCKED / IN PROGRESS because the Firebase live-console audit, full Cloudflare inventory, complete JioMart staging inventory/isolation and final live functional review are not yet evidenced. No production data, Firebase settings, Cloudflare resources, secrets or JioMart resources were changed during this update.


## 19. Firebase Console access and live Rules screenshot review — 2026-12-10

The owner supplied additional screenshots after switching to the correct Google account. These supersede the earlier temporary “ask a project owner” access message for the screens shown.

### Project identity and access
- Firebase Project Settings screenshot identifies the selected project as **KharchaSaathi**, project ID `kharchasaathi-main`, project number `116390837159`.
- Project Settings → Users and permissions shows the signed-in owner account with the **Owner** role.
- Google Cloud IAM screenshot also shows the owner principal with **Owner (Legacy)** and the Firebase/GitHub deployment service accounts. Email addresses are intentionally not copied into this audit log.
- Firestore Data view now loads and displays existing collections, including `collections`, `expenses`, `offsets`, `sales`, `services`, `stock`, `test`, `types`, `users` and other existing collections visible in the screenshot. This confirms the earlier empty/permission-denied view was an account/session access issue, not evidence that the database was empty.
- Do not delete, rename, migrate, or bulk-edit any collection or document during Phase 00.

### Firestore Rules screenshot
- The Rules tab displays the UID-scoped rules matching the current GitHub `firestore.rules` source:
  - `/users/{userId}`: authenticated user UID must equal `userId`.
  - `/users/{userId}/storageObjects/{objectId}`: owner read allowed; client writes denied.
  - Existing user-owned nested collections remain UID-scoped; `storageObjects` excluded from client writes.
  - Catch-all rule denies all other document paths.
- No public `allow read, write: if true` rule is visible in the supplied screenshot.
- The screenshot shows the Rules editor and its source text, but does not expose a clear publish timestamp/version or prove that the currently displayed editor buffer is the exact deployed release. Therefore record **LIVE RULES CONTENT VISIBLE — DEPLOYED VERSION NOT INDEPENDENTLY CONFIRMED** until the Rules page's published status/version is verified.
- The root user document rule permits its owner to write the whole root document. This is a known entitlement-integrity concern for Phase 01 (plan/trial/subscription/admin fields must be server-managed); do not weaken UID isolation or make broad changes in Phase 00.

### Phase 00 status update
| Item | Status | Evidence / remaining action |
|---|---|---|
| Correct Firebase project selected | PASS (owner screenshot) | Project ID `kharchasaathi-main` and project number visible |
| Owner permission | PASS (owner screenshot) | Project Settings and Google Cloud IAM show Owner |
| Firestore data access | PASS (owner screenshot) | Existing collections visible after correct account/session |
| Firestore Rules content review | PASS (screenshot/source match) | UID ownership, storage metadata write-deny and catch-all deny visible |
| Exact deployed Rules version | NOT VERIFIED | Confirm published version/timestamp; editor screenshot alone is insufficient |
| Firebase Auth settings | PARTIAL / PENDING | Need provider, authorized domains, password policy, user actions and account security settings evidence |
| App Check settings | PENDING | Need current app registrations, provider state, metrics and enforcement evidence |
| Firestore functional QA | NOT TESTED | Use isolated test accounts/emulator; do not write test data into real customer collections |
| Phase 00 exit | BLOCKED | Cloudflare account-wide inventory, JioMart staging inventory/isolation and live site functional QA remain open |

### Safety decision
No Firestore Rules, Auth settings, App Check settings, production data, Cloudflare resources, D1 rows/schema, secrets, billing, or JioMart resources were changed as part of this screenshot review. Phase 00 is an audit/baseline phase: it records risks and evidence; it does not silently implement Phase 01 security changes. The correct next step is to close the remaining Phase 00 evidence gaps, then begin Phase 01 with a separate reviewed Rules/claims design and emulator tests.


## 20. Latest GitHub baseline refresh — 2026-12-10 (current live API)

- Current repository default branch is `main`; latest verified main SHA is `70cac7a67d29bdfe071cb4a0cde19a41cffcc143`.
- The latest main commit is documentation-only: it refreshes Firebase/infrastructure audit evidence. No application code, Firebase configuration, production data, Cloudflare resources, or secrets were changed by that commit.
- Exact-main Actions run [#48446849902](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48446849902) — Firebase Hosting — COMPLETED / SUCCESS for SHA `70cac7a67d29bdfe071cb4a0cde19a41cffcc143`.
- Exact-main Actions run [#48446848387](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48446848387) — GitHub Pages build and deployment — COMPLETED / SUCCESS for the same SHA.
- Latest Business Modules Validation run observed: [#48446699252](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48446699252) — SUCCESS, PR event. This is not a main-commit functional QA result.
- Live open-PR inventory (9): #104, #103, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91, #65. The inventory was fetched from GitHub; prior content triage and no-bulk-merge decision remain in force.
- Current main branch API response reports `protected=false`; branch protection is NOT ENABLED. The GitHub connection can read this state but the available integration does not expose a branch-protection write operation. Manual owner action is required to enable protection; recommended policy is PR-only changes, required successful validation checks, and no force pushes/deletions.
- Current `firestore.rules` source blob SHA `2856b0e361659223a878efd1ab0a63fd9fb240fe` matches the UID-scoped rule text visible in the owner's Firebase screenshot: authenticated UID ownership, owner read/server-only write for `storageObjects`, and default deny outside the user's namespace. The screenshot still does not prove the exact published Rules version/timestamp.
- The owner-provided Firebase screenshots now establish project ID `kharchasaathi-main`, project number `116390837159`, Owner access, existing Firestore collections visible, and the Rules editor content. Do not repeat requests for those same screenshots. Still outstanding: exact deployed Rules version; Firebase Auth full settings; App Check app registration/provider/metrics; live functional QA.
- Important compatibility warning: the Firestore screenshot shows root-level collections (including `sales`, `stock`, `expenses`, `services`, `collections`, `users` and others), while the current Rules catch-all denies paths outside `/users/{uid}`. Before any Rules change or Phase 01 deployment, inspect application read/write paths and verify whether those root collections are legacy, active, or server-managed. Do not infer that the data is inaccessible or alter Rules during Phase 00.
- GitHub Phase 00 baseline refresh: PASS. GitHub branch protection: BLOCKED / OWNER ACTION. Firebase deployed configuration and functional QA: PENDING. Overall Phase 00 remains BLOCKED / AUDITING; no Phase 01 implementation or production Rules change is authorized by this documentation refresh.


## 21. GitHub main branch protection — owner action completed (2026-12-10)

- Owner created and saved the classic branch protection rule for branch pattern `main`.
- Owner screenshot explicitly confirms “Branch protection rule settings saved.”
- Saved configuration observed in the immediately preceding screenshot:
  - Require a pull request before merging: ON.
  - Require status checks to pass before merging: ON.
  - Required status check: `validate-business-modules` (GitHub Actions).
  - Require branches to be up to date before merging: ON.
  - Require conversation resolution before merging: ON.
  - Do not allow bypassing the above settings: ON.
  - Allow force pushes: OFF; Allow deletions: OFF.
- Independent follow-up GitHub API read of `GET /repos/kharchasaathi/kharchasaathi.github.io/branches/main` reports `protected: true` and required check context `validate-business-modules` with GitHub Actions app ID 15368, enforcement `everyone`.
- Required check evidence: PR #107 head `9d8691c2294fc89c4ce2da171175a01a5e3d0b42` completed workflow run [#429](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48448070639) successfully; job `validate-business-modules` passed all listed steps.
- This supersedes the earlier “main branch protection NOT ENABLED” observation in sections 13/20. No production code/config/data changed by this owner action.
- Phase 00 remains BLOCKED / AUDITING. Branch protection is now PASS; remaining gates include exact deployed Firestore Rules version, Firebase Auth/App Check settings, root-level collection compatibility audit, Cloudflare inventory, JioMart staging resource inventory/isolation and live website functional QA.


## 22. Post PR #113 merge and deployment audit — 2026-12-15

### GitHub evidence
- Main ref re-fetched after merge: `6db84b6def4b83c23108d65131c0cbcaa0c6e23d`.
- PR #113: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/113 — MERGED / CLOSED at 2026-12-14T21:36:15Z. Squash merge SHA equals current main.
- PR #113 exact head CI: Business Modules Validation run [#49393505419](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49393505419) SUCCESS.
- Production Firebase Hosting run [#49398862916](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49398862916) SUCCESS; deploy_production job and Deploy Firebase Hosting step completed successfully.
- GitHub Pages run [#49398860258](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49398860258) SUCCESS; build and deploy jobs completed.
- A web fetch of the custom domain returned the KharchaSaathi page but was served from a crawl dated four days earlier; this is not sufficient evidence of a fresh post-deploy live UI verification. Record live functional verification as NOT VERIFIED.

### Production/staging source separation
- Main `js/firebase.js` source audit still selects project ID `kharchasaathi-main`.
- Main `.firebaserc` default project remains `kharchasaathi-main`.
- Main `firebase.json` retains the existing production Hosting configuration without a staging target.
- PR #113 adds `.firebaserc` alias `staging` -> `jiomart-digital`, target `kharchasaathi-staging`, separate `firebase.staging.json`, and manual-only `workflow_dispatch` Hosting deployment. No staging workflow was run.

### PR disposition
- PR #111 remains OPEN / NOT SAFE TO MERGE AS-IS. Its diff changes `js/firebase.js` to `jiomart-digital` and sets the main `firebase.json` Hosting target to `staging`. Merging it would redirect the production app configuration and interfere with the existing production Hosting workflow.
- PR #112 remains DRAFT / OPEN (staging Hosting documentation); PR #110 remains OPEN (Phase 00 checkpoint documentation). Both were reviewed; neither is represented as merged.
- Owner-provided PR #111 description records legacy `pages/home` content and broad legacy read Rules in `jiomart-digital`. No staging deployment may occur until a non-destructive inventory and proper isolated Auth/Firestore/Rules configuration are complete. Do not delete or modify JioMart resources.

### Status
- PR #113 merge: PASS.
- Production Firebase Hosting workflow: PASS.
- GitHub Pages workflow: PASS.
- Production Firebase project/config preservation: PASS (source audit).
- Fresh post-deploy live functional QA: NOT VERIFIED.
- Staging WIF secrets: NOT VERIFIED.
- Staging frontend/backend isolation: BLOCKED.
- Overall Phase 00: AUDITING / BLOCKED — NOT COMPLETED. No Phase 01 implementation started.


## 21. Firebase Rules and Firestore compatibility audit — 2026-12-16

Audit scope: owner-provided Firebase Console screenshots already recorded in this log, current GitHub `main` source at `3c9297e8b51d326a794a679293d26e0f04b635c4`, and the exact-main Firestore Rules workflow.

### Firebase / Firestore Rules audit
- Firebase project identity in the owner's prior screenshots: `kharchasaathi-main`; this matches `.firebaserc` and the Firebase client configuration in `js/firebase.js`.
- The Rules editor screenshot matches the current repository `firestore.rules` source: owner-only access to `/users/{userId}`, owner read/server-only write for `/users/{userId}/storageObjects/{objectId}`, UID-scoped nested user collections, and a default-deny catch-all. No public `allow read, write: if true` rule is present in the screenshot or current source.
- Current exact-main Firestore Security Rules workflow run [#49401210574](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49401210574) completed SUCCESS on commit `3c9297e8b51d326a794a679293d26e0f04b635c4`. Job `firestore-rules` completed `npm run test:rules` successfully. This proves emulator tests against repository rules, not the live published Rules version.
- Auth screenshots previously supplied show Email/Password and Google providers enabled; the Settings screenshots cover user actions, signup quota, password policy, authorized domains, SMS region policy and Fraud Defense setup. App Check screenshots show both listed Web App entries as Unregistered; prior API metrics screenshot records Firestore and Authentication in Monitoring with 0% verified / 100% unverified at capture. These are recorded screenshot observations, not current live API polling.
- Exact live published Rules version / publication timestamp is not exposed in the supplied Rules editor screenshot. Keep this narrow console-version check marked NOT VERIFIED; do not ask the owner to resend the same Rules code screenshot. No production Rules or Auth/App Check settings were changed.

### Firestore compatibility code audit
- Active browser application data paths found in current source are user-scoped: `users/{uid}`, `users/{uid}/data/{key}`, `users/{uid}/settings/{doc}`, `users/{uid}/ledger/{date}`, `users/{uid}/ledgerPostings/{paymentId}`, `users/{uid}/resetArchives/...`, and `users/{uid}/storageObjects/{objectId}`.
- The active dashboard/listener and module code stores business snapshots such as sales, stock, expenses, services, collections, types and offsets as documents beneath `users/{uid}/data`; Ledger and payment receipts use the corresponding user-scoped subcollections. No active browser-code access to top-level `/sales`, `/stock`, `/expenses`, `/services`, `/collections`, `/types` or `/offsets` was found in the repository search.
- The top-level collections visible in the owner's Firestore Data screenshot (including `sales`, `stock`, `expenses`, `services`, `collections`, `types`, `offsets` and `test`) therefore appear to be legacy / historical collections from the current code audit, not active paths used by the present browser application. Their ownership, age and retention status are NOT proven by source code. Do not delete, migrate, rename or bulk-edit them as part of this audit.
- Cloud Functions use several top-level underscore-prefixed collections (for example `_adminEnrollmentThrottle`, `_phoneOtpChallenges`, `_verifiedPhoneRegistry`, `_phoneOtpIpThrottle`, `_emailOtpChallenges`, `_emailOtpIpThrottle`) through the Admin SDK. Admin SDK access bypasses Firestore client Security Rules; these are server-managed collections, not client paths that need broad Rules access.
- Conclusion: current active browser data paths are compatible with the UID-scoped Rules; the catch-all correctly denies legacy top-level business collections to browser clients. Do NOT loosen the catch-all to make legacy root collections accessible. Any future legacy migration must be separately planned, backed up, owner-scoped and tested.
- Existing HIGH finding remains: `/users/{userId}` root document is fully writable by its owner, so trusted entitlement/admin fields stored there need field-level/backend protection in Phase 01. This is not a reason to weaken UID isolation or to change production Rules in this Phase 00 audit.

### Result and evidence boundary
| Work item | Result |
|---|---|
| Firebase project/config source match | PASS |
| Rules source vs owner screenshot | PASS |
| Current-main Rules Emulator workflow | PASS — run #49401210574 |
| Auth / App Check screenshot review | COMPLETED as screenshot evidence; App Check registration/enforcement remains a security follow-up |
| Exact live published Rules version/timestamp | NOT VERIFIED from available screenshot |
| Active Firestore client path compatibility | PASS — code audit |
| Legacy top-level collection provenance / retention | NOT VERIFIED; no data changed |
| Production Rules/Auth/App Check changes | NONE |

No production Firestore Rules, user data, Firebase Authentication settings, App Check settings, Cloudflare resources, secrets or deployments were changed by this audit.


## 22. Phase 00 launch-first baseline refresh — 2026-12-16 (IST)

### Current GitHub baseline
- Repository: `kharchasaathi/kharchasaathi.github.io`; default branch `main`.
- Latest confirmed main SHA at this audit: `e491c3828a703b9eb8f850c5b0bbc950f9f27f50` (PR #117 merge SHA and PR #118 base SHA).
- PR #117 (Firebase/Firestore compatibility audit) is MERGED. Its exact-main Firestore Rules workflow #49401210574 passed `npm run test:rules`.
- PR #115 (Firebase CLI / CI repair) is MERGED. Exact-head Business Modules Validation #49401054222 and Firestore Rules #49401054093 passed.
- PR #113 (manual-only staging Hosting workflow) is MERGED. It does not authorize staging deployment or JioMart data changes.
- PR #118 (Cloudflare audit) is OPEN, mergeable at the time checked, head `e5040e3104303d17514c48c3c857e953974a2a29`; this branch is being updated to align with the owner's latest launch-first decisions. Do not treat it as merged until checks and merge are verified.
- Search returned the current PR inventory with several historical open PRs (#112, #111, #110, #109, #108, #104, #103, #101, #99, #96 draft, #95 draft, #92 draft, #91, #65). Each requires triage; do not bulk merge or close. PR #111 is unsafe to merge as-is because its diff redirects production Firebase client/Hosting configuration to `jiomart-digital` / staging.
- Branch search shows many stale feature and docs branches. Do not delete branches without PR/commit reachability and owner-approved cleanup.
- Branch protection was previously confirmed enabled for `main` with required `validate-business-modules`; a fresh branch-protection API read was not available in this audit, so retain as previously verified rather than claiming a new verification.

### CI / deployment evidence
- Current main push workflow query for SHA `e491c3828a703b9eb8f850c5b0bbc950f9f27f50` returned Firebase Hosting run #49815877522 — SUCCESS.
- The live custom domain `https://kharchasaathi.in/` responded and rendered the KharchaSaathi landing page in the web fetch. This is basic public-page availability only, not authenticated module, transaction, mobile, OTP or end-to-end functional QA.
- Prior PR #113 production Firebase Hosting #49398862916 and GitHub Pages #49398860258 succeeded. Treat these as workflow deployment evidence, not proof of every live UI path.
- Main `.firebaserc` keeps `default: kharchasaathi-main` and includes historical `staging: jiomart-digital` alias. Main `js/firebase.js` points to `kharchasaathi-main`. Preserve this production selection. No production config was changed in this audit.

### Firebase / Firestore
- PR #117 records the current source Rules matching owner-provided screenshot evidence, UID-scoped active browser paths and default-deny catch-all; exact live published Rules version/timestamp remains NOT VERIFIED.
- Firebase Auth screenshot review and App Check screenshot review are already recorded; do not ask the owner to resend them. App Check registration/provider status remains a Phase 01 security follow-up, not a Phase 00 launch-first staging task.
- Active browser business data paths are UID-scoped under `users/{uid}`; legacy top-level business collections are not to be deleted, migrated or exposed by loosening Rules.
- HIGH carry-forward to Phase 01: owner-writable `/users/{uid}` root document includes fields that may contain trusted entitlement/admin values; protect them with trusted backend/Rules design.

### Cloudflare / OTP / storage
- Owner screenshots dated 2026-12-16 show no Workers & Pages project and no R2 bucket in the displayed Cloudflare account. R2 is available/upgraded, but no bucket exists; screenshots show 24 Class A operations, 0 Class B, 0 B stored and $0.00 billable usage for the displayed period.
- Existing D1 database/table screenshots are already recorded. `PRAGMA integrity_check` returned `SQLITE_AUTH`; D1 integrity is NOT VERIFIED. Do not migrate, clear, bind or deploy against this database until purpose and integrity are resolved.
- PR #103 Worker Email OTP source is not merged/deployed; its public Worker URL is blank, required secrets/provider delivery are not verified, and its code review identifies token revocation/recent-authentication hardening still required. CI/mock tests are not real email-delivery evidence.
- R2 is file/object storage only and is not needed for Email OTP. D1 stores OTP metadata; Worker supplies API logic; Brevo/approved email provider sends email; Firebase Auth remains identity provider.
- R2 bucket provisioning/live uploads, B2, AWS S3, multi-cloud replication, advanced storage quotas/analytics and automated disaster recovery are DEFERRED post-launch. A separate staging environment is also DEFERRED under the latest owner decision; no staging deployment, JioMart cleanup or repurposing is authorized.

### Revised Phase 00 status
- GitHub repository identity/default branch and current-main SHA baseline: PASS.
- PR inventory / historical branches: INVENTORIED; triage of remaining open PRs is pending and no bulk action taken.
- Firebase production project selection/source compatibility: PASS.
- Firestore Rules source/emulator validation: PASS; exact live published Rules timestamp NOT VERIFIED.
- Firebase Auth/App Check screenshot evidence: REVIEWED; live settings not independently re-polled.
- Cloudflare basic account inventory: PASS as owner screenshot evidence; D1 integrity/binding/secrets NOT VERIFIED.
- Production Hosting workflow: PASS; public landing page responds. Authenticated functional/mobile/financial QA: NOT VERIFIED.
- Staging, R2 bucket creation, B2/S3, multi-cloud and advanced backup: DEFERRED post-launch; not blockers.
- No production Firebase Rules/Auth/App Check settings, user data, Cloudflare resources, secrets, billing, JioMart resources or deployment settings were changed.

**Phase 00 overall: AUDIT BASELINE RECORDED; EXIT REVIEW STILL OPEN / NOT COMPLETED.** Remaining pre-Phase-01 gates are the exact live Firestore Rules publication check (or explicit acceptance of screenshot/source evidence boundary), final current open-PR triage, and an authenticated live smoke-test of core modules/financial flows. Do not claim Phase 00 completed until those evidence gaps are resolved or explicitly accepted by the owner. No Phase 01 implementation was started.


## 23. Owner-performed authenticated module smoke test — 2026-12-16

Owner supplied six Android Chrome screenshots after signing into the production website. Categories (Mobile Accessories and two subcategories), Stock (Mi 6a; total 10, sold 1, remaining 9; stock investment displayed ₹400 then ₹360 after sale), Sales history/Collect/Print Bill/totals, separate Customer Credit Khata (2 accounts, ₹375 total outstanding; ₹250 and ₹125), and Financial Overview (opening ₹1,015; sales profit/today profit ₹110; closing ₹1,165) all rendered. Record this as owner-performed UI smoke-test PASS, not automated E2E or full accounting validation.

The Sales page showed pending-credit summary ₹0 while the independent Customer Khata showed ₹375. Khata is explicitly separate and can include off-app/opening balances; confirm the origin before treating this as a defect. No data was changed. Carry full sales/Khata/FIFO/ledger/GST reconciliation to Phase 02. Android screenshot access does not establish responsive usability: desktop-scaled content is visible; mobile responsive QA remains partial and carries to Phase 05.

**Updated:** authenticated core module screen loading PASS (owner screenshot evidence); financial integrity and mobile usability remain NOT VERIFIED. Phase 00 exit review remains open; PR #118 CI/merge, final open-PR disposition, and explicit acceptance of remaining live Rules/D1 evidence limits are outstanding. No Phase 01 work started.


## 24. Confirmed Sales pending-credit footer bug — 2026-12-16

The owner's latest Android Chrome Sales screenshot shows multiple `Credit` rows with active `Collect` actions, but `Pending Credit (All Dates)` remains ₹0. Source review confirms the root cause: `tools/business-dashboard.html` initializes `#pendingCreditTotal` to static `0`; `js/sales.js` `renderSales()` calculates total sales, GST and profit, but never assigns the pending-credit total. The footer therefore remains zero regardless of outstanding Credit Sale records.

Required Phase 02 fix: sum each Sales record's outstanding amount from its sale total less paid-to-date (safe handling of legacy missing paid amount, partial payments, settled records and rounding); keep it independent of date/category/view filters because the label says All Dates; exclude independent manual/opening Khata balances; add regression tests for no/one/multiple/partial/paid credits, filter independence and no Khata double-counting. Cross-check sale-linked Khata entries. **FIXED, MERGED AND LIVE-VERIFIED** by PR #119 (merge `16c24cf8e731bfc212182b5795e43bf33eb44143`). Owner's post-deployment production screenshot shows Sales `Pending Credit (All Dates)` = ₹375.00. No production records were modified.

Device clarification from owner: earlier screenshot set is mixed, with some Android/mobile captures and some desktop captures. Do not classify all captures as one device type. The latest Sales defect screenshot is Android Chrome with desktop-scaled content. Responsive mobile usability remains a separate QA follow-up.


## Phase 00 exit review and PR triage — 2026-12-16

- PR #119 merged and owner-confirmed live: Sales Pending Credit footer displays ₹375.00 after deployment. Merge SHA `16c24cf8e731bfc212182b5795e43bf33eb44143`.
- PR #118 Cloudflare audit documentation merged after required checks passed. Merge SHA `8662ffdfad0d3dd5fcc9b937f6c7b38375a26923`.
- PRs closed as superseded: #112, #110, #109, #108, #104, #101, #99, #92, #91, #65.
- PR #111 closed as unsafe for current scope because it redirects production browser config to `jiomart-digital` and staging Hosting target. Production `kharchasaathi-main` is preserved.
- PR #103 remains OPEN AS DRAFT. No Worker deployed; Worker URL blank; D1 integrity/binding and real Brevo delivery remain unverified. Not production-approved.
- PRs #95 and #96 remain OPEN DRAFT for Phase 01 security/backend work.
- No branch deletion, cloud resource deletion, secrets, billing or production settings changed.
- Firestore source Rules and Emulator tests PASS; exact published Production Rules revision/timestamp remains owner-console evidence pending.
- D1 `PRAGMA integrity_check` previously returned `SQLITE_AUTH`. D1 is not bound to production signup and no Worker is deployed; integrity verification is deferred until OTP staging work is authorized.
- Authenticated module UI smoke test is evidenced by owner screenshots. Financial reconciliation moves to Phase 02; mobile responsive QA moves to Phase 05.
- Separate staging, R2 bucket provisioning, B2/S3, multi-cloud and advanced disaster recovery are DEFERRED post-launch.

**Phase 00 exit review:** GitHub triage complete; only exact published Firestore Rules evidence/owner acceptance remains for Phase 00 closure. D1 is explicitly deferred as an unused, unbound OTP dependency.


## 25. Authoritative Phase 00 closeout — 2026-12-16

This section is the final closeout for the 2026-12-16 launch-first audit cycle and supersedes earlier statements in this log that the same cycle remained open pending the Rules Release History screenshot, final PR triage or authenticated core-module smoke test.

- **Firestore Rules Release History:** owner confirmed in PR #120 comment 7777206512 that Dec 8, 2026, 10:00 PM is the latest published release. This is owner-console screenshot evidence only; no independent Firebase Rules API revision/hash was fetched. No Rules were edited or republished.
- **PR inventory:** live GitHub currently shows only #103, #95 and #96 open. #103 remains Draft and not approved for merge/deployment; #95/#96 are Phase 01 drafts. Superseded PRs were closed and unsafe #111 was closed. PR #120 records final triage.
- **Main / protection:** main SHA d2288b96dfb6bae1b3ff1c2f0a8169f157ea66ba; branch protection enabled; required check validate-business-modules.
- **CI/deploy:** Firebase Hosting #49837098683 and GitHub Pages #49837096535 succeeded on the exact current main SHA. Firestore Rules Emulator #49401210574 passed on its tested commit.
- **Core UI smoke test:** owner screenshots show Categories, Stock, Sales, separate Customer Khata and Financial Overview loading. PR #119 Sales pending-credit footer fix is merged and owner-confirmed live at ₹375.00. This is bounded smoke-test evidence, not complete accounting reconciliation or responsive QA.
- **Cloudflare:** screenshots show no Worker project and no R2 bucket in the displayed account. D1 PRAGMA integrity_check returned SQLITE_AUTH; integrity remains NOT VERIFIED. Since no Worker is deployed and D1 is not bound to production signup, D1 integrity is explicitly deferred to the OTP workstream, not a Phase 00 blocker.
- **Deferred scope:** separate staging, R2 bucket provisioning, B2/S3, multi-cloud and advanced DR remain post-launch deferrals. No JioMart resources, production Firebase settings, secrets, billing or user data were changed.

**Final Phase 00 status: COMPLETED for the 2026-12-16 audit cycle.** Phase 01 security implementation, Phase 02 financial reconciliation, OTP delivery, mobile responsive QA and post-launch infrastructure remain separately tracked in their owning phases. Do not relabel those as Phase 00 incomplete work.
