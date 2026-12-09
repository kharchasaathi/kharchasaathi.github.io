# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-09
Current verified main baseline at documentation branch creation: `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5` (main; re-fetch before merge)
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`
Service boundaries: `docs/SERVICE_RESPONSIBILITY_DATA_FLOW_ROADMAP.md`

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | AUDITING | Current main SHA and active work PRs rechecked on 2026-12-07; full cycle checklist still open | Refresh the current cycle's repo/PR/CI/deployment and staging evidence before Phase 00 exit |
| 01 Firebase security & backend | P0 | AUDITING | Storage metadata server-write-only Rules added in feature branch; emulator tests PASS; no production deploy | Complete entitlement/App Check review and obtain approval before any production Rules or Functions deployment |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Define isolated end-to-end reconciliation tests |
| 03 Admin & storage management | P0/P1 | IN_PROGRESS | Architecture documented: Firebase = identity/business data; R2 = private file objects; B2 = selective verified backup; OTP excluded from R2/B2. R2 subscription active, but bucket not created; usage 0 B / 0 operations in 2026-12-09 screenshots. PR #102 adapter code exists; live provider tests NOT_TESTED | Add cost alerts/quotas; create private R2 bucket only when file integration is ready; configure/test B2 only when backup is needed |
| 04 Backup & disaster recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Firestore scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, sync and concurrency |
| 06 English-only UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce mobile Stock/Sales/Khata/Ledger issues |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | IN_PROGRESS | Brevo numeric Email OTP + Meta WhatsApp OTP signup routes and UI wired in PR #102 stacked on draft PR #100; CI code tests PASS; provider delivery NOT_TESTED | Configure staging SMTP/Meta secrets, verify sender/template, run real delivery and abuse tests; no SMS fallback |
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

## Service architecture decision — 2026-12-09
- Added `docs/SERVICE_RESPONSIBILITY_DATA_FLOW_ROADMAP.md` to define the exact responsibilities of Firebase, Cloudflare R2, Backblaze B2, OTP storage and optional AWS S3.
- Firebase Auth + Firestore remain the system of record for identity and structured business/financial data.
- R2 is for private file bytes only; it is not needed for OTP. B2 is selective off-site backup, not a live primary database and not automatic replication of every upload.
- OTP challenge state belongs in Firestore or D1 depending on the final approved OTP backend path; never in R2/B2.
- Owner screenshots on 2026-12-09: R2 subscription purchase confirmed at $0/month base price; dashboard showed no bucket created, 0 B stored, 0 Class A/B operations and $0.00 billable usage. Overage authorization was accepted during activation; configure alerts/limits before production use.
- R2 account subscription ACTIVE; bucket NOT_CREATED; app integration NOT_CONFIGURED/NOT_TESTED; B2 provisioning and live backup/restore NOT_VERIFIED.

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | 00 | Live baseline, PRs and deployments | COMPLETED | main `f8687b091c5612801ea21a0f7234c31fd0a613e9` | #93 merged | Business validation #47490668833 PASS; Firebase Hosting #47490700367 PASS; Pages #47490699621 PASS | Live website opened; repeat baseline next cycle |
| 2026-12-05 | 01 | Repository Firebase/Auth security audit | AUDITING | baseline `b601379f8553e4c53878778b24e8795ec395b582` | #93 merged audit docs | Rules Emulator #47290599993 PASS | High risk: own-root entitlement fields client-writable; Admin backend missing |
| 2026-12-05 | 01 | Firebase Console screenshot review | AUDITING | User-provided screenshots | — | Screenshot evidence only | Rules UID-scoped; App Check Monitoring 0/100; both Web Apps unregistered; Email/Password and Google enabled; domains recorded |
| 2026-12-05 | 01 | Phase 01 production security changes | APPROVAL_REQUIRED | — | — | Not run | Do not publish/deploy until exact proposal and explicit approval |

## Current work cycle — 2026-12-07
| 2026-12-07 | 00 | New-cycle main baseline and PR state | AUDITING | main `587c50097832a40289a5ba8a51256c9a7adb0a21` | #100 draft; #102 open | GitHub branch and PR state fetched | Re-check remaining baseline docs, deploy and staging state before marking Phase 00 complete |
| 2026-12-07 | 01 | Server-managed storage metadata Rules | TESTING | `feature/otp-email-whatsapp-storage-r2-b2-s3` | #102 | Firestore Rules Emulator 6/6 PASS in run #47863278806 | No production Rules deployment; review App Check and entitlement protections separately |
| 2026-12-07 | 03 | R2/B2/AWS S3 adapter and client implementation | IN_PROGRESS | `feature/otp-email-whatsapp-storage-r2-b2-s3` head `f60db17cd9f3771e5f2c7a3646bcf5c8358cf05d` | #102 open, stacked on OTP branch | Provider configuration, UID keys, signed URLs, finalize, delete, selective backup and verified restore implemented; latest CI #47863394740 in progress | External accounts/buckets/secrets not provisioned; no live provider upload/restore |
| 2026-12-07 | 08 | Numeric Email OTP + WhatsApp OTP alternative signup | IN_PROGRESS | `feature/otp-email-whatsapp-storage-r2-b2-s3` | #100 draft; #102 open | OTP primitives, signup UI validator, business module validation passed in #47863278806; latest CI #47863394740 in progress | Meta OTP body+copy-code button payload fixed; real Brevo/Meta delivery and App Check remain untested |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds or a blocker/approval is discovered.
- Record exact SHA, PR and run URLs; do not reuse stale evidence.
- Define the task denominator before calculating progress.
- Keep external dependencies visibly BLOCKED or APPROVAL_REQUIRED.
- Do not mark a phase COMPLETED until its exit criteria in the master roadmap pass.
- Screenshot observations are not the same as code-level verification or production tests.
