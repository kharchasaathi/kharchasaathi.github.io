# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-07
Current verified main baseline: `587c50097832a40289a5ba8a51256c9a7adb0a21`
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | AUDITING | 2026-12-07 re-baseline partially verified; cloud-side checks pending | Complete live Firebase/JioMart compatibility, deployment and storage-provider verification; do not reuse 2026-12-05 completion as current |
| 01 Firebase security & backend | P0 | AUDITING | Audit evidence recorded; implementation/exit tests pending | Inspect remaining Auth settings, Storage/API/backend; inventory data fields; design protected Rules and tests; request approval before production changes |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Define isolated end-to-end reconciliation tests |
| 03 Admin & storage management | P0/P1 | NOT_STARTED | 0% | Audit existing usage estimate and server-trusted Admin |
| 04 Backup & disaster recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Firestore scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, sync and concurrency |
| 06 English-only UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce mobile Stock/Sales/Khata/Ledger issues |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | PLANNED | Design notes exist; implementation not started | Finalize lean threat controls and verify official provider prices |
| 09 SaaS subscription & billing | P1 | NOT_STARTED | 0% | Audit existing trial and entitlement model |
| 10 Legal, privacy & production QA | P0/P1 | NOT_STARTED | 0% | Inventory policy, deletion and QA gaps |
| 11 Private beta, Android & Play Store | Final | NOT_STARTED | 0% | Audit Android packaging and current Play Console requirements |

## Phase 00 — dated completion evidence (2026-12-05)
| Task | Status | Evidence |
|---|---|---|
| Latest main SHA and PR state fetched | COMPLETED | Main `f8687b091c5612801ea21a0f7234c31fd0a613e9`; PR #93 merged; PR #92 and #91 open at baseline check |
| Existing module inventory and roadmap reviewed | COMPLETED | Master roadmap and prior module inventory |
| Business Modules Validation | COMPLETED | Run #47490668833 PASS |
| Firebase Hosting deployment | DEPLOYED | Run #47490700367 PASS |
| GitHub Pages deployment | DEPLOYED | Run #47490699621 PASS |
| Live website availability | COMPLETED | https://kharchasaathi.in opened on 2026-12-05 |
| Phase 00 baseline notes refreshed | IN_PROGRESS | This tracker and continuation update are being committed in this docs PR |

Note: Phase 00 completion is for the 2026-12-05 baseline cycle, not a promise that every module has undergone full manual functional QA. Repeat Phase 00 baseline verification at the start of every new work cycle.

## Phase 00 — new live baseline cycle (2026-12-07)

| Task | Status | Evidence / remaining work |
|---|---|---|
| Main branch SHA | COMPLETED | `587c50097832a40289a5ba8a51256c9a7adb0a21` — [commit](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/587c50097832a40289a5ba8a51256c9a7adb0a21) |
| Repository / permissions | COMPLETED | Repository exists, default branch `main`, connected account has Admin / Push permissions |
| Branch inventory | AUDITING | First 100 branch names returned with a continuation cursor; staging and OTP/security branches confirmed; finish pagination if full inventory is needed |
| Open PR inventory | COMPLETED | #100, #99, #98, #97, #96, #95, #92, #91 and #65 open at audit time; #95 non-mergeable; review overlap before merge |
| Main Firebase Hosting workflow | DEPLOYED | Run [#47494987601](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47494987601) succeeded for the current main SHA |
| Live homepage availability | COMPLETED (limited check) | [https://kharchasaathi.in](https://kharchasaathi.in) opened; crawler returned homepage shell. Full interactive/browser QA NOT TESTED |
| Staging repository config | COMPLETED (source audit) | Branch `chore/staging-environment-bootstrap`; latest tested SHA `39bce27c676fd4651ca50ad0026ec772b55f5bc9`; [run #47756271933 PASS](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47756271933) |
| Staging live Hosting | BLOCKED | Dedicated Hosting site/target creation and live deployment not verified; Firebase Console screenshot record says Hosting not initialized |
| JioMart Firebase compatibility | BLOCKED | Existing `pages` / `products` and user data must be preserved; combined Rules deployment may deny other JioMart paths. Do not deploy until full path/behavior compatibility is verified |
| R2 / B2 / S3 | NOT_STARTED | No provider adapters/configuration found in main source search; accounts, buckets, credentials and billing NOT_VERIFIED |
| Firebase Storage | NOT_VERIFIED | No Storage Rules/config in main tree; JioMart screenshot record says Storage setup requires billing and was not configured |
| Main Rules source | COMPLETED (source audit) | UID-scoped `users/{uid}` wildcard plus default deny; no public allow-all rule in current main source |
| Main Rules live deployment | NOT_VERIFIED | Source and emulator tests do not attest currently deployed Console Rules/version |

### CI detail
- Main Firebase Hosting: #47494987601 PASS.
- Staging Validation: #47756271933 PASS; target-isolation validator and Firestore Emulator Rules job succeeded.
- Earlier staging run #47755226310 failed at `actions/setup-node@v4` because npm cache was enabled but no lockfile existed. Dependency install and tests were skipped. Later staging run #47756271933 passed after workflow update; no remaining failure inferred from the old run.
- PR #98 exact head `6ef6055dbd2d7067f1b3d774e5c65a03744ba593`: Business Modules Validation #47519612129 PASS; Firestore Rules #47519612179 PASS. These do not prove real OTP delivery.
- PR #100 exact head `a923d8f03ce127cdc5b1dc8aadadc324cfc9318f`: Business Modules Validation #47560077796 PASS; Firestore Rules #47560077717 PASS. Draft remains unmerged.

## Phase 01 — additional source audit findings (2026-12-07)
- Current main `firestore.rules` is UID-scoped and default-deny; the historical `allow read, write: if true;` string is not present in current main source. Live Production Rules/version still NOT_VERIFIED.
- High risk: broad owner write under `users/{uid}/{document=**}` permits the client to write server-owned root entitlement fields (including trial/plan/subscription fields identified in prior audit). Add protected-field tests and trusted-backend ownership before production Rules changes.
- Main `.github/workflows/firebase-firestore-rules.yml` automatically deploys Firestore Rules to `kharchasaathi-main` on qualifying pushes to `main`. Any Rules change merged to main can therefore deploy to Production; require explicit approval before merge/deployment.
- Admin custom-claim/trusted backend implementation is not present on current main; PR #97 is open and requires review/tests.
- App Check Console screenshot evidence remains Monitoring with 0% verified / 100% unverified at capture; do not enforce until app registration and legitimate attestation are validated.
- Existing Rules emulator suite has four tests; it does not yet cover protected entitlement-field tampering, all real paths, or server-verified Admin authorization.

## Phase 08 — OTP branch reconciliation (2026-12-07)
- PR #98 remains open/non-draft/mergeable at head `6ef6055dbd2d7067f1b3d774e5c65a03744ba593`; CI PASS is historical for that exact head only. SMS fallback conflicts with the interim deferred-SMS policy documented in PR #99.
- PR #99 remains open and contains `docs/OTP_AUTHENTICATION_DESIGN.md`; that document is not yet present on main.
- PR #100 remains Draft/open at head `a923d8f03ce127cdc5b1dc8aadadc324cfc9318f`; it adds numeric Email OTP, which is outside the PR #99 interim MVP decision (Firebase email action link, not numeric email OTP). Keep draft until scope is explicitly reconciled.

## Phase 01 — Firebase Security & Backend audit evidence
| Task | Status | Evidence / observation | Remaining work |
|---|---|---|---|
| Repository UID-scoped Firestore Rules | COMPLETED (source audit) | `firestore.rules` at baseline; emulator run #47290599993 PASS | Re-test protected fields and all real nested paths |
| Live Firestore Rules screenshot | COMPLETED (screenshot observation) | User screenshot shows authenticated UID path and default-deny catch-all; no public `allow true` shown | Confirm project/version and re-check before production change |
| Subscription/trial field protection | BLOCKED | Client can write own root user document fields including plan/trial/subscription | Inventory legitimate fields; move entitlements to trusted backend; test Rules |
| Admin authorization | BLOCKED | No server-trusted custom claims/Admin SDK authorization found in repository audit | Design trusted Admin identity, claims and server enforcement |
| App Check API status | COMPLETED (screenshot observation) | Firestore and Authentication Monitoring; 0% verified / 100% unverified at capture | Register correct Web App(s), test valid/invalid requests, staged enforcement |
| App Check Web Apps | BLOCKED | Two Web Apps listed, both show Register and no provider | Match Firebase App IDs with repository config; register correct app(s) |
| Authentication providers | COMPLETED (screenshot observation) | Email/Password and Google enabled; Phone provider not shown enabled | Verify app code and provider configuration for planned phone verification |
| Test account inventory | COMPLETED (owner clarification) | 12 visible accounts are testing-only; owner says they may be removed | Do not delete automatically; verify project and get explicit cleanup confirmation |
| Account linking | COMPLETED (screenshot observation) | “Link accounts that use the same email” selected | Implement secure authenticated provider-linking; never trust email-string matching alone |
| Authorized domains | COMPLETED (screenshot observation) | localhost, kharchasaathi-main.firebaseapp.com, kharchasaathi-main.web.app, kharchasaathi.in | No www domain needed now; Android OAuth config is separate |
| Remaining Auth settings | NOT_STARTED | Password policy, User actions, Blocking functions, activity logging, signup quota, SMS region, Fraud Defense not yet inspected | Inspect screenshots and record current values |
| Storage/API restrictions/backend | NOT_STARTED | Repository audit did not evidence Storage Rules/App Check integration/trusted backend; live config not yet fully checked | Inspect Storage, API key restrictions, Functions/Workers and secrets |
| Production Rules/settings change | APPROVAL_REQUIRED | No production configuration changed | Present exact diff and test evidence; obtain explicit approval |

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | 00 | Live baseline, PRs and deployments | COMPLETED | main `f8687b091c5612801ea21a0f7234c31fd0a613e9` | #93 merged | Business validation #47490668833 PASS; Firebase Hosting #47490700367 PASS; Pages #47490699621 PASS | Live website opened; repeat baseline next cycle |
| 2026-12-05 | 01 | Repository Firebase/Auth security audit | AUDITING | baseline `b601379f8553e4c53878778b24e8795ec395b582` | #93 merged audit docs | Rules Emulator #47290599993 PASS | High risk: own-root entitlement fields client-writable; Admin backend missing |
| 2026-12-05 | 01 | Firebase Console screenshot review | AUDITING | User-provided screenshots | — | Screenshot evidence only | Rules UID-scoped; App Check Monitoring 0/100; both Web Apps unregistered; Email/Password and Google enabled; domains recorded |
| 2026-12-05 | 01 | Phase 01 production security changes | APPROVAL_REQUIRED | — | — | Not run | Do not publish/deploy until exact proposal and explicit approval |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds or a blocker/approval is discovered.
- Record exact SHA, PR and run URLs; do not reuse stale evidence.
- Define the task denominator before calculating progress.
- Keep external dependencies visibly BLOCKED or APPROVAL_REQUIRED.
- Do not mark a phase COMPLETED until its exit criteria in the master roadmap pass.
- Screenshot observations are not the same as code-level verification or production tests.

| 2026-12-07 | 00 | New live baseline and staging/storage audit | AUDITING | main `587c50097832a40289a5ba8a51256c9a7adb0a21`; staging `39bce27c676fd4651ca50ad0026ec772b55f5bc9` | Open PRs #100/#99/#98/#97/#96/#95/#92/#91/#65 | Hosting #47494987601 PASS; Staging #47756271933 PASS | Live JioMart compatibility, Firebase Console state, R2/B2 accounts and live staging deployment remain unverified |
| 2026-12-07 | 01 | Source Rules and deployment workflow audit | AUDITING | main `587c50097832a40289a5ba8a51256c9a7adb0a21` | — | Existing Rules emulator evidence only | Protect entitlement fields, audit Admin backend, verify deployed Rules; production Rules merge can auto-deploy and requires approval |


## JioMart Staging reuse — owner authorization and reset runbook (2026-12-07)
- Owner explicitly authorized repurposing `jiomart-digital` for KharchaSaathi Staging, including deletion of old Firestore data, Storage objects, Hosting content/sites where appropriate, and old Authentication test users.
- Owner screenshot shows project `jiomart-digital`, Firestore `(default)`, currently selected `pages/home`, page-builder fields (`blocks`, `data`, `html`, `styleMap`), and location `asia-south1`. This is a partial screenshot, not a complete collection/resource inventory.
- Added `docs/JIOMART_STAGING_RESET_RUNBOOK.md` with approved scope, preflight inventory, project isolation, cleanup sequence, Staging design and verification tests.
- **Cloud execution: NOT EXECUTED.** This session has GitHub repository access but no Firebase/GCP administrative API or authenticated CLI access. No Firestore, Storage, Hosting, Auth, Rules, billing, IAM or other cloud resources were changed.
- Next: owner/authorized operator runs the runbook against explicitly verified project ID `jiomart-digital`; capture resource inventory and completion evidence. Do not delete the Google Cloud project container or touch `kharchasaathi-main`.

| 2026-12-07 | 00 | JioMart Staging reuse scope and reset runbook | APPROVED / NOT EXECUTED | docs branch; runbook commit `b587b832f09cebd1e0a786b554c99048ea137a61` | PR #101 (open) | Documentation only; no cloud execution | Owner authorized old project data cleanup; Firebase/GCP admin access unavailable in this session; live inventory and cleanup remain pending |


### JioMart Firebase Storage screenshot review (2026-12-07)
- Owner screenshot confirms the project selector is `jiomart-digital`; Storage page displays a Blaze billing requirement and project plan Spark (No-cost / $0/month).
- Storage landing page is shown; no bucket name or object listing is present. Record as **Storage not initialized / no existing Firebase Storage files evidenced by screenshot**, not as a complete GCS bucket inventory.
- No billing upgrade or Storage bucket creation performed. Firebase Storage is not a requirement for the selected architecture at this stage; continue evaluating Cloudflare R2 for objects while retaining Firebase Auth/Firestore. R2 setup/pricing remains unverified.
- Runbook updated at `docs/JIOMART_STAGING_RESET_RUNBOOK.md`; cloud cleanup and Staging setup remain NOT EXECUTED.


### JioMart Authentication Users screenshot (2026-12-07)
- Screenshot shows Authentication > Users in `jiomart-digital`, count 1–1 of 1, Email provider. Identifier/UID masked; not copied.
- Owner confirmed this single account is theirs and explicitly approved deletion as part of Staging reuse.
- Deletion remains NOT EXECUTED; no Firebase/GCP admin access in this session. Verify exact project ID `jiomart-digital` before any deletion; never touch `kharchasaathi-main`.
- Screenshot also displays a Firebase Dynamic Links deprecation notice; audit legacy dependency separately before new Auth implementation.


### JioMart Hosting screenshot review (2026-12-07)
- Owner screenshot shows `jiomart-digital` Hosting landing page with `Get started`, Spark plan, and no site/release/domain listing. Record as Hosting not initialized / no Firebase Hosting site evidenced; not API-verified.
- Do not initialize or deploy until Staging target/site ID and deployment isolation are reviewed. No billing upgrade or paid resource creation authorized.
- Runbook updated; no Firebase resource changes made.


## Live GitHub refresh — 2026-12-08 (PR #100 / #101 audit)

### Current repository baseline
- Default branch: `main`.
- Current main SHA verified from GitHub: `587c50097832a40289a5ba8a51256c9a7adb0a21`.
- This is the current main baseline at this audit, not the head of any open PR.
- PR #101 is the documentation/staging runbook PR; it remains OPEN, not merged, head `d96c65f3fde0bb949e3946b3456e249ed2f7ff48`. Exact-head Business Modules Validation run #47821902778 PASS. No cloud cleanup or deployment was performed.
- PR #100 is the OTP + object-storage implementation PR; it remains OPEN and DRAFT, base `main`, head branch `feature/otp-whatsapp-primary-email-alternative`, head SHA `d5f182c8a30e35bcae66eceaadaf102aa591d72c`, 68 commits, 27 changed files (+1,912 / -83), mergeable with no conflicts at audit time. It is NOT deployed.
- PR #100 exact-head checks: 3 check runs reported successful (Business Modules Validation and Firestore Security Rules workflows; the checks page also showed all 3 checks passed). Workflow runs: [#47864129972](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47864129972) and [#47864129982](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47864129982). CI PASS is source/automation evidence, not live provider delivery or deployment.
- PR #99 remains OPEN; it records an earlier interim OTP policy. PR #98 remains OPEN and contains an SMS fallback design that conflicts with the later no-automatic-SMS policy. PR #97 Admin implementation and PR #95/#96 security documentation also remain separate review items. Re-fetch all open PRs before merge.

### PR #100 — work completed in the branch (not merged/deployed)
- Signup UI supports choosing WhatsApp OTP or numeric Email OTP.
- Numeric Email OTP primitives and backend callable integration added: six digits (including leading zero), five-minute expiry, single-use challenge, 60-second resend cooldown, 3 sends/hour per email, 20 requests/hour per network, 5 verification attempts, HMAC protection and UID binding.
- Backend sets only `emailVerified` for the Email OTP route; it does not claim that the phone was verified.
- WhatsApp OTP remains implemented as a separate route; the PR description states WhatsApp is primary and does not automatically fall back to paid SMS.
- Functions SMTP transport, provider setup documentation, OTP tests, Admin backend work, and storage adapters are included in the same large PR. Review these scopes independently before merge.
- Existing 14-day trial and sign-in path are stated as preserved in the PR description; regression tests and live user-flow validation remain required.

### PR #100 — object storage code evidence (branch only)
- Added `docs/OBJECT_STORAGE_ARCHITECTURE.md`, `functions/storage-adapters.js`, `functions/storage-adapters.test.js`, and `js/object-storage.js`.
- Implemented adapter code for R2, B2 and S3-compatible AWS; R2 is the intended primary object store, B2 selective backup, S3 optional future/archive provider.
- Backend design includes UID-derived object namespace, private presigned upload/download URLs (5-minute TTL), 25 MB managed-object limit, MIME allowlist, owner-scoped metadata, upload finalization/HEAD verification, delete, Admin-only selective backup/restore, and SHA-256 verification of replicas.
- These are code/documentation artifacts on PR #100 only. They are NOT present on current main until merged.
- No R2/B2/AWS account, bucket, credentials, billing configuration, live upload, cross-UID provider test, backup or restore is verified. Provider activation remains NOT_TESTED / BLOCKED on owner-side account, bucket and secret setup.
- Do not create paid resources or configure production credentials. Verify current official pricing before provisioning.

### OTP decision conflict — owner’s latest workflow must win
- The latest owner-provided Master Workflow in chat sets **Numeric Email OTP first, WhatsApp OTP second, SMS/MSG91 deferred/disabled**.
- PR #100 currently describes WhatsApp as primary and the Signup UI defaults the WhatsApp option. This is a scope mismatch that must be corrected/reconciled on the PR branch before it can be considered ready.
- PR #98's automatic/explicit SMS fallback must remain disabled/deferred; do not merge the conflicting SMS behavior.
- PR #100's code includes Numeric Email OTP, but real delivery is NOT_TESTED until the selected provider's domain, sender, credentials and staging delivery are verified.
- `functions/OTP_PROVIDER_SETUP.md` in PR #100 selects Brevo SMTP and documents the required server-side secrets. No secret values should be requested in chat or committed.
- Zoho mailbox access and Brevo DNS record entry are owner-reported setup progress only. SMTP authentication, domain authentication status, real send/receive and OTP delivery are not verified by GitHub CI.

### Staging authorization update
- PR #101 records the owner's explicit authorization to repurpose Firebase project `jiomart-digital` for KharchaSaathi Staging, including cleanup of old project data/resources within the stated scope.
- This supersedes the earlier assumption that JioMart reuse was not preferred, but does NOT authorize deleting the Google Cloud project container or touching `kharchasaathi-main`.
- Cleanup has NOT EXECUTED. This session has GitHub access only; Firebase/GCP admin access was unavailable. The screenshot inventory is partial. Follow `docs/JIOMART_STAGING_RESET_RUNBOOK.md` only after full inventory and exact project-ID verification.
- JioMart Storage screenshot showed Spark and a Blaze requirement with no bucket/object listing; Hosting screenshot showed Get started and no site listing; Auth screenshot showed one owner-confirmed test account. These are screenshot observations, not a complete API inventory. No billing upgrade, bucket, Hosting site, deletion or deployment was performed.

### Next exact actions
1. Re-fetch main SHA, all open PRs and exact-head CI before changes.
2. Review PR #100 full diff; reconcile signup default and channel priority to Email OTP first, WhatsApp second, no SMS fallback.
3. Review Admin backend/security changes in PR #100 against PR #97 and Phase 01 audit; expand protected-field and authorization tests before merge.
4. Verify Brevo DNS authentication in its dashboard and compare Zoho/Brevo current free-plan SMTP/API eligibility; do not infer from mailbox access or DNS entry alone.
5. Configure SMTP only in an isolated staging environment after provider credentials and project/billing prerequisites are owner-approved; then run real delivery tests.
6. Review R2/B2/S3 adapter tests; obtain owner-side account/bucket status and run isolated upload/download/delete/cross-UID/backup/restore tests only after secure staging setup.
7. Execute JioMart staging reset runbook through an authorized Firebase/GCP session; record a full resource inventory and preserve `kharchasaathi-main`.
8. Do not merge PR #100/#101 or deploy production until scope, review, CI, approval and deployment effects are explicitly checked.
