# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-04
Baseline at creation: main `1394e1334232917e83198da0036e82abbbfe2ab3` (re-verify).

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED and BLOCKED are not completed.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Repository & deployment baseline | P0 | NOT_STARTED | 0% | Fetch current main, PRs, Actions, deployments |
| 01 Firebase security & backend | P0 | NOT_STARTED | 0% | Verify deployed Firestore Rules and Auth paths |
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
| 2026-12-04 | Baseline | Last known baseline recorded | PLANNED | `1394e1334232917e83198da0036e82abbbfe2ab3` | #88 merged | Firebase run #47025580858; user screenshots showed success | Re-fetch live status before claiming current |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds, or a blocker/approval is discovered.
- Record exact commit SHAs and run URLs; do not reuse stale evidence.
- Phase percentage = verified completed tasks / defined phase tasks. Define the task denominator before calculating.
- Overall percentage = verified completed tasks / all defined tasks. Do not estimate from broad phase counts.
- Keep external dependencies (provider approval, D-U-N-S, Play review) visibly BLOCKED or awaiting external action.
- Do not mark a phase COMPLETED until its exit criteria in `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` pass.
