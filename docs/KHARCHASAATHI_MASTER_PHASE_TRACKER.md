# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-05
Current main SHA at latest audit: `587c50097832a40289a5ba8a51256c9a7adb0a21` (PR #94 merge). Re-fetch before each cycle.
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | AUDITING | GitHub main/branches/PRs and exact-head CI checked; current live-site and full deployment re-check pending | Verify live site, latest Pages/Hosting/Rules runs and full baseline before closing this cycle |
| 01 Firebase security & backend | P0 | AUDITING | Audit evidence recorded; implementation/exit tests pending | Inspect remaining Auth settings, Storage/API/backend; inventory data fields; design protected Rules and tests; request approval before production changes |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Define isolated end-to-end reconciliation tests |
| 03 Admin & storage management | P0/P1 | NOT_STARTED | 0% | Audit existing usage estimate and server-trusted Admin |
| 04 Backup & disaster recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Firestore scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, sync and concurrency |
| 06 English-only UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce mobile Stock/Sales/Khata/Ledger issues |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | IN_PROGRESS | WhatsApp + Firebase email-link MVP decision recorded; PR #98 open and exact-head CI PASS; real provider delivery NOT_TESTED | Align PR #98 by deferring SMS fallback; verify Meta setup/template/opt-in and complete approved delivery test |
| 09 SaaS subscription & billing | P1 | NOT_STARTED | 0% | Audit existing trial and entitlement model |
| 10 Legal, privacy & production QA | P0/P1 | NOT_STARTED | 0% | Inventory policy, deletion and QA gaps |
| 11 Private beta, Android & Play Store | Final | NOT_STARTED | 0% | Audit Android packaging and current Play Console requirements |

## Phase 00 — dated completion evidence (2026-12-05)
| Task | Status | Evidence |
|---|---|---|
| Latest main SHA and PR state fetched | COMPLETED | Main `f8687b091c5612801ea21a0f7234c31fd0a613e9`; PR #93 merged; historical baseline only |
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

## Current cycle refresh — 2026-12-05 (main `587c50097832a40289a5ba8a51256c9a7adb0a21`)
| Task | Status | Evidence | Remaining work |
|---|---|---|---|
| Main SHA and PR inventory | COMPLETED (GitHub snapshot) | PR #94 merged to main at `587c50097832a40289a5ba8a51256c9a7adb0a21`; current open PRs include #98, #97, #96, #95, #92, #91 and #65 | Re-fetch before any subsequent work; reconcile overlapping old docs PRs |
| Main push workflow check | COMPLETED (limited evidence) | Firebase Hosting run #47494987601 SUCCESS for main SHA `587c50097832a40289a5ba8a51256c9a7adb0a21` | Verify GitHub Pages, Rules deployment and live website for this exact current baseline |
| PR #98 exact-head CI | COMPLETED (CI only) | Head `6ef6055dbd2d7067f1b3d774e5c65a03744ba593`; Business Modules Validation #47519612129 PASS; Firestore Security Rules #47519612179 PASS | CI does not verify real WhatsApp/SMS delivery or provider setup |
| Phase 08 channel policy | COMPLETED (design decision) | WhatsApp Cloud API primary; Firebase email verification/reset action links; SMS/MSG91 deferred | Numeric email OTP is not part of this MVP; revisit only with separate cost/security design |
| PR #98 SMS fallback alignment | BLOCKED / IN_PROGRESS | PR #98 currently includes MSG91 SMS fallback and remains open | Review and make SMS dispatch default-off/deferred before merge; run signup/login/reset/Google/trial regressions |
| MSG91 account readiness | NOT_TESTED | Earlier owner-provided screenshot/confirmation indicated e-KYC complete and ₹50 wallet balance | Live account status, DLT, sender/header, OTP template, API and delivery remain unverified; no top-up or paid test without approval |
| WhatsApp provider readiness | BLOCKED | No Meta credentials/template/real delivery evidence recorded | User-led Meta onboarding and template approval; secure secret configuration after approval |
| Current cycle Phase 00 | AUDITING | GitHub inventory and current-main Hosting run checked | Live website, current Pages/Rules deployment, app availability and full evidence reconciliation remain pending |

### Phase 08 task evidence
| Task | Status | Evidence / note |
|---|---|---|
| Channel policy selection | COMPLETED (design only) | WhatsApp primary; Firebase email action link; SMS deferred |
| Firebase email verification semantics | COMPLETED (design) | Action link, not numeric email OTP |
| PR #98 implementation review | IN_PROGRESS | Open, non-draft, mergeable at audit; SMS fallback conflicts with selected MVP |
| PR #98 Business Modules Validation | PASS (exact head only) | Run #47519612129 |
| PR #98 Firestore Rules CI | PASS (exact head only) | Run #47519612179 |
| Meta setup/template/opt-in | NOT_TESTED | External setup evidence required |
| MSG91/DLT/SMS readiness | NOT_TESTED | No SMS activation or delivery claim |
| Real OTP delivery and billing reconciliation | NOT_TESTED | Requires explicit approval for paid test |

