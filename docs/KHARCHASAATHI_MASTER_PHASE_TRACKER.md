# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-05
Current verified main baseline: `f8687b091c5612801ea21a0f7234c31fd0a613e9`
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | COMPLETED | 100% of baseline checklist | Repeat live baseline at the start of the next work cycle; this completion is dated 2026-12-05 |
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


## Phase 01 — trusted backend migration plan (2026-12-05)

| Task | Status | Evidence | Next action |
|---|---|---|---|
| Trusted backend architecture and ownership model | COMPLETED (design only) | `docs/PHASE01_TRUSTED_BACKEND_MIGRATION_PLAN.md` | Verify available Firebase backend/runtime in owner Console |
| Existing client-write compatibility map | IN_PROGRESS | Source review confirms browser writes to root user doc, business setup, snapshots, ledger, expenses, credit payment receipts and reset archives | Complete full call-site/query/transaction inventory |
| Entitlement and Admin trusted write migration | BLOCKED | No trusted Admin SDK implementation found in reviewed repo paths | Confirm existing external backend; otherwise propose Functions/Run implementation |
| Financial posting migration | BLOCKED | Current ledger/expense/credit flows have coupled client-side writes | Finish event-level audit and failure/idempotency design |
| Candidate Rules and expanded Emulator suite | NOT_STARTED | Existing Rules are broad owner-UID scoped; current test suite has four tests | Implement after ownership and backend contracts are approved |
| App Check / Storage / API / IAM / secrets live verification | NOT_TESTED | Historical owner screenshots recorded; no fresh Console verification in this task | Owner verifies active project and settings |
| Production changes | APPROVAL_REQUIRED | No production config, Rules, credentials, IAM, user data or deployments changed | Present exact diff and rollback plan for explicit approval |

### Current Phase 01 decision

**BLOCKED / NOT COMPLETED.** The trusted-backend migration plan is documented. The next safe engineering step is a complete operation-level inventory and isolated backend prototype. Do not deny existing client writes or deploy candidate Rules until the replacement backend covers all current workflows and the full regression suite passes.

| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | 01 | Trusted backend and Rules migration plan | COMPLETED (design only) | `docs/phase01-backend-migration-plan-2026-12-05` `8432246a21299e23c435797f0dbe5fbd49bbd5ce` | Pending | Not run | Design only; no production change |


### Admin access requirement added (design only)

| Task | Status | Evidence / decision |
|---|---|---|
| Bottom-right floating Admin entry icon | PLANNED | Dedicated accessible icon; separate Admin sign-in; UI visibility is not authorization |
| Owner-controlled Admin email allowlist | APPROVED FOR IMPLEMENTATION | Exactly one approved initial email: `abidalimohammad94@gmail.com`; no other email is authorized. Backend implementation is still pending |
| Shared Admin password | APPROVAL_REQUIRED | `admin123` is too weak for production; no plaintext password in repository/client. Use Secret Manager + strong secret/hash; recommend individual credentials + MFA |
| Admin subscription exemption | PLANNED | No trial/payment gating for allowlisted Admin; preserve ordinary user's existing 14-day trial |
| Admin data isolation | PLANNED | Each Admin has separate Firebase UID; no cross-Admin data access |

Admin requirements are documented in section 11 of `docs/PHASE01_TRUSTED_BACKEND_MIGRATION_PLAN.md`. No Admin code, account, secret, allowlist, custom claim, Rules or production setting has been changed.


### Revised Admin onboarding decision (2026-12-05)

| Task | Status | Approved design |
|---|---|---|
| Initial Admin allowlist | APPROVED | Exactly `abidalimohammad94@gmail.com`; private backend only |
| Admin Google email proof | APPROVED FOR DESIGN | Google Sign-In/OAuth; verified Google email must exactly match allowlist; no OTP |
| Personal Admin password | APPROVED FOR DESIGN | Admin creates and confirms own password after Google proof; no shared `admin123` |
| Forgot password | APPROVED FOR DESIGN | Firebase email reset action link; no SMS/WhatsApp/email OTP |
| Biometric sign-in | PLANNED | WebAuthn/passkeys using device authenticator; biometric templates never collected |
| Admin notifications | PLANNED | Send to verified allowlisted email; no Gmail inbox access or send-as permission |
| Admin trial/subscription exemption | PLANNED | Admin has no customer trial/paywall; ordinary customer 14-day trial unchanged |
| Admin-to-Admin isolation | REQUIRED | Separate Firebase UID and strict per-UID data access |

Detailed workflow and acceptance tests: Section 12 of `docs/PHASE01_TRUSTED_BACKEND_MIGRATION_PLAN.md`. Design update only; no production configuration or account created.
