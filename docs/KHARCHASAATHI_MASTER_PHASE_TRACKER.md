# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-05
Baseline at creation: main `1394e1334232917e83198da0036e82abbbfe2ab3` (re-verify).

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED and BLOCKED are not completed.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Repository & deployment baseline | P0 | NOT_STARTED | 0% | Fetch current main, PRs, Actions, deployments |
| 01 Firebase security & backend | P0 | BLOCKED | Repository path/field inventory and ownership matrix documented; exit criteria not met because trusted backend migration, expanded tests and live Console verification remain | Build trusted backend design + candidate Rules/tests in isolated environment; owner verifies Console settings; request approval for exact production diff |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Plan isolated end-to-end regression tests |
| 03 Admin & storage quotas | P0/P1 | NOT_STARTED | 0% | Audit existing usage estimate and Admin authorization |
| 04 Backup & recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Scalability & reliability | P1 | NOT_STARTED | 0% | Audit Firestore document sizes and sync |
| 06 English UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce Stock/Sales horizontal-scroll issue |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax fields |
| 08 OTP & fake-account protection | P1 | NOT_STARTED | 0% | Compare provider costs and architecture |
| 09 Subscription & billing | P1 | NOT_STARTED | 0% | Audit current billing code and trial model |
| 10 Legal & production QA | P0/P1 | NOT_STARTED | 0% | Inventory privacy, terms, deletion and QA gaps |
| 11 Beta, Android & Play Store | Final | NOT_STARTED | 0% | Verify Play Console and Android packaging requirements |

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | Baseline | Historical baseline recorded | PLANNED | `1394e1334232917e83198da0036e82abbbfe2ab3` | #88 merged | Historical Firebase run #47025580858 | Superseded by live baseline below |
| 2026-12-05 | 00 | Live repository baseline verified | COMPLETED | `b601379f8553e4c53878778b24e8795ec395b582` | — | Firestore Rules run #47290599993 PASS; Firebase Hosting run #47290599981 PASS | Main branch unprotected; live Firebase Console still not verified |
| 2026-12-05 | 01 | Repository-side Firebase/Auth security audit | AUDITING | `b601379f8553e4c53878778b24e8795ec395b582` | Pending | Rules emulator run #47290599993 PASS | Findings: owner can write own root subscription/trial fields; no server-trusted Admin claims found; Google UI absent; App Check/Storage/backend not evidenced. See `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md` |
| 2026-12-05 | 01 | Live Firebase Rules/provider/App Check/API settings verification and production Rules approval | APPROVAL_REQUIRED | — | Pending | Not available from repository/CI evidence | Do not change/deploy production Rules or credentials until owner verifies Firebase Console and approves exact diff |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds, or a blocker/approval is discovered.
- Record exact commit SHAs and run URLs; do not reuse stale evidence.
- Phase percentage = verified completed tasks / defined phase tasks. Define the task denominator before calculating.
- Overall percentage = verified completed tasks / all defined tasks. Do not estimate from broad phase counts.
- Keep external dependencies (provider approval, D-U-N-S, Play review) visibly BLOCKED or awaiting external action.
- Do not mark a phase COMPLETED until its exit criteria in `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` pass.


## Phase 01 — expanded field ownership and exit-gate update (2026-12-05)

| Task | Status | Evidence | Next action |
|---|---|---|---|
| Expanded Firestore reference/path inventory | COMPLETED (repository source review) | `docs/PHASE01_FIREBASE_SECURITY_BACKEND_AUDIT.md` sections 12–14; inspected Firebase, setup, preferences, snapshot, ledger, expense, credit posting, reset/archive and storage meter callers | Re-run inventory after backend implementation |
| Field ownership matrix | COMPLETED (design only) | Matrix records client-owned profile/preferences/snapshots, constrained onboarding state, and server-only entitlement/payment/Admin/quota fields | Implement trusted write service and compatibility migration |
| Financial write path protection | BLOCKED | `ledger`, `ledgerPostings`, and expense transaction writes are client-side today; simply denying writes would break current modules | Design trusted posting endpoints and idempotent migration with rollback |
| Firebase Console / App Check | APPROVAL_REQUIRED / NOT_TESTED (fresh) | Prior screenshot observations are recorded in the audit; no fresh live Console read in this session | Owner verifies active project, App Check app registrations, valid-token telemetry and current settings |
| Storage / API restrictions / IAM / secrets / backend | NOT_TESTED | Repository paths reviewed; absence in repo does not prove absence in Firebase Console or external services | Inspect live Console and connected services |
| Expanded Rules Emulator tests | PENDING | Existing test file contains four tests; protected-field, real nested-path, archive, query, Admin and module regression coverage missing | Add tests after the final field inventory and backend design |
| Production Rules/backend changes | APPROVAL_REQUIRED | No production Rules, Auth providers, IAM, App Check enforcement, secrets, accounts or data changed | Present exact diff, test evidence and rollback plan for explicit approval |

### Phase 01 completion decision

Phase 01 remains **BLOCKED / NOT COMPLETED**. The audit and field-ownership design are documented, but current client-side financial and entitlement writes have not been migrated to a trusted backend; expanded emulator/module regression tests and fresh live Firebase Console verification are outstanding. Do not mark the phase complete or deploy restrictive Rules until the audit document's exit gates pass.
