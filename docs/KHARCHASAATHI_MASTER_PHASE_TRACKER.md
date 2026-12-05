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
| 01 Firebase security & backend | P0 | AUDITING | 0% | Verify deployed Rules, project identity, Auth, UID isolation and trusted backend |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Plan isolated end-to-end regression tests |
| 03 Admin & storage quotas | P0/P1 | NOT_STARTED | 0% | Audit existing usage estimate and Admin authorization |
| 04 Backup & recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Scalability & reliability | P1 | NOT_STARTED | 0% | Audit Firestore document sizes and sync |
| 06 English UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce Stock/Sales horizontal-scroll issue |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax fields |
| 08 OTP & fake-account protection | P1 | PLANNED | 0% | Implement searchable global phone input and trusted OTP broker after Phase 01 backend gates |
| 09 Subscription & billing | P1 | NOT_STARTED | 0% | Audit current billing code and trial model |
| 10 Legal & production QA | P0/P1 | NOT_STARTED | 0% | Inventory privacy, terms, deletion and QA gaps |
| 11 Beta, Android & Play Store | Final | NOT_STARTED | 0% | Verify Play Console and Android packaging requirements |

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | Baseline | Last known baseline recorded | PLANNED | `1394e1334232917e83198da0036e82abbbfe2ab3` | #88 merged | Firebase run #47025580858; user screenshots showed success | Re-fetch live status before claiming current |
| 2026-12-05 | 01 | Audit current Authentication source | AUDITING | `main` baseline `b601379f8553e4c53878778b24e8795ec395b582` | — | `login.html`, `signup.html`, `js/firebase.js`, `reset-password.html`, `verify-email.html` inspected | Email/password exists; Google UI absent; reset page exists but login link absent; current new-user trial initializer is 14 days. End-to-end auth and project-console match remain NOT TESTED |
| 2026-12-05 | 08 | Define OTP and searchable international phone UX | PLANNED | `feature/secure-auth-otp-design` | Pending PR | `docs/OTP_AUTHENTICATION_DESIGN.md` | Architecture documented: email/Google entry, separate email/phone verification, automatic cheapest eligible channel, WhatsApp/SMS fallback, all-country searchable E.164 phone input. Backend, UI and real delivery not implemented |
| 2026-12-05 | 08 | Select OTP provider and approve production credentials/budget | APPROVAL_REQUIRED | — | — | Official provider pricing and delivery tests required | Do not configure provider secrets or send production OTP until provider, costs, compliance and credentials are approved |
| 2026-12-05 | 08 | Define distributed OTP abuse detection and genuine-user safeguards | PLANNED | `feature/secure-auth-otp-design` / `2b1724682f1544dfd442fcbe1d6d8b8c51cf2570` | #92 | Design section 12 added; documentation only | Blocked-request anomaly/baseline is primary alert signal; targeted friction and admin emergency dispatch pause; no fixed ₹500 production cap. Requires traffic baselines, simulations and owner-approved emergency fuse before production |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds, or a blocker/approval is discovered.
- Record exact commit SHAs and run URLs; do not reuse stale evidence.
- Phase percentage = verified completed tasks / defined phase tasks. Define the task denominator before calculating.
- Overall percentage = verified completed tasks / all defined tasks. Do not estimate from broad phase counts.
- Keep external dependencies (provider approval, D-U-N-S, Play review) visibly BLOCKED or awaiting external action.
- Do not mark a phase COMPLETED until its exit criteria in `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` pass.


## Authentication design PR evidence
- PR #92: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/92 (open, draft; documentation-only).
- Head commit at PR creation: `5c74b6fa3241f5d81ceebf0cc7acdbe7de35b7e7`; base main: `b601379f8553e4c53878778b24e8795ec395b582`.
- No PR workflow runs were returned for the docs-only head commit; no application test or deployment is claimed.
- The PR does not implement OTP, country selector UI, Google UI/linking, provider integrations or live delivery. Keep those NOT_STARTED / NOT_TESTED until implemented and validated.
