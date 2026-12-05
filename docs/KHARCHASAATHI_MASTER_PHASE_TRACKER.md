# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-05
Current verified main baseline: `b601379f8553e4c53878778b24e8795ec395b582`.

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED and BLOCKED are not completed.

## Latest live baseline (2026-12-05)
- Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
- Default branch: `main`; verified current HEAD: `b601379f8553e4c53878778b24e8795ec395b582`.
- Previous baseline PR #88 merge SHA: `1394e1334232917e83198da0036e82abbbfe2ab3` (historical, not current).
- PR #89 (master roadmap consolidation): merged at `dfa9e28b13c8b49b775707b3a04f647343a341c7`.
- PR #90 (GitHub Actions Node 24 migration): merged at `b601379f8553e4c53878778b24e8795ec395b582`.
- PR #65 (Phase 0 Firebase security audit documentation): still open; review its diff/status before deciding whether to merge.
- Latest commit compare `b601379...` to `main`: identical, ahead 0 / behind 0.
- Branch inventory returned 80 branch names with a continuation cursor; branch pagination is not yet exhausted.
- Latest main push Actions:
  - Firebase Hosting run #47290599981: SUCCESS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599981
  - Firebase Firestore Rules Deployment run #47290599938: SUCCESS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599938
  - Firestore Security Rules run #47290599993: SUCCESS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599993
- Hosting job completed all steps, including Deploy Firebase Hosting.
- Rules deployment job completed emulator tests, Google Workload Identity authentication, and Deploy Firestore Rules only.
- Security Rules validation job completed npm install and npm run test:rules.
- Public website https://kharchasaathi.in/ was reachable in a web check on 2026-12-05; crawler exposed the public landing page only, not authenticated application behavior.
- GitHub Pages status is NOT_VERIFIED. Opening https://kharchasaathi.github.io/ did not return a usable page through the available check.
- Hosting workflow deploys Firebase Hosting only (`firebase deploy --only hosting --project kharchasaathi-main`). The separate Pages publishing state still needs authoritative verification.
- Firebase project in `.firebaserc`: `kharchasaathi-main`.
- Current repository `firestore.rules` is UID-scoped under `users/{userId}` and has a default-deny catch-all.
- User-provided Firebase Console screenshot on 2026-12-05 shows the same UID-scoped rule and default-deny catch-all in the KharchaSaathi Firestore Rules editor. No public `allow read, write: if true` rule is visible. Screenshot-based Console review: PASS for visible Firestore Rules configuration; screenshot does not prove Storage, Auth, Admin or App Check configuration.
- Latest rules deployment run was triggered by the workflow file change in PR #90; because its push path filter includes the workflow file, it re-deployed the repository's current `firestore.rules`. Console screenshot now corroborates the visible rule text.
- Current rules unit tests cover unauthenticated denial, own profile/module snapshot access, cross-user read/write denial, and denial of unapproved top-level collections. They do not yet exercise every nested collection, queries, Storage, Admin authorization or all app workflows.
- Existing reset safety document retained: `docs/RESET_DATA_SAFETY.md`. It states Daily Ledger archives are same-project user-scoped safety copies, not off-site backups or a tested restore feature.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Repository & deployment baseline | P0 | AUDITING | 50% (6/12 baseline checks verified) | Exhaust branch pagination; verify GitHub Pages; complete module/backend inventory and mobile/live checks; reconcile tracker |
| 01 Firebase security & backend | P0 | AUDITING | 0% phase exit criteria | Inspect live deployed Rules in Firebase Console; complete Auth/Admin/XSS/App Check/API/Storage audit and expanded isolation tests |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Plan isolated end-to-end reconciliation and regression tests |
| 03 Admin & storage quotas | P0/P1 | NOT_STARTED | 0% | Audit server-trusted Admin authorization and quota enforcement |
| 04 Backup & recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and design isolated restore tests |
| 05 Scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, multi-device sync and concurrency |
| 06 English UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce Stock/Sales mobile issues and audit user-facing strings |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | NOT_STARTED | 0% | Compare provider pricing and design server-side OTP broker |
| 09 Subscription & billing | P1 | NOT_STARTED | 0% | Audit current trial/billing implementation and align requirements |
| 10 Legal & production QA | P0/P1 | NOT_STARTED | 0% | Inventory privacy, terms, deletion and QA gaps |
| 11 Beta, Android & Play Store | Final | NOT_STARTED | 0% | Verify Android packaging and current Play Console requirements |

- Tracker update PR #91: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/91 (open; documentation-only).
- PR #91 validation run #47436126592: SUCCESS — https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47436126592 (JavaScript syntax and Business Modules validation steps passed).

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | 00 | Verify current main HEAD | COMPLETED | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #90 merged | Commit search + compare main vs SHA identical | Refresh at each new work cycle |
| 2026-12-05 | 00 | Review open and recent merged PRs | COMPLETED | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #65 open; #89/#90 merged | https://github.com/kharchasaathi/kharchasaathi.github.io/pull/65 | Review PR #65 diff and decision still pending |
| 2026-12-05 | 00 | Inspect latest main Actions | COMPLETED | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #90 | Runs #47290599981, #47290599938, #47290599993 all SUCCESS | Historical failed-run audit not yet exhaustive |
| 2026-12-05 | 00 | Verify Firebase Hosting deployment | COMPLETED | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #90 | https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599981 | Hosting deploy job all steps passed |
| 2026-12-05 | 00 | Check public website reachability | COMPLETED | N/A | N/A | https://kharchasaathi.in/ | Landing page reachable; authenticated app/UI not verified |
| 2026-12-05 | 00 | Review master roadmap, handover and reset safety | COMPLETED | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #89 merged | docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md; docs/NEW_CHAT_CONTINUATION_PROMPT.md; docs/RESET_DATA_SAFETY.md | Existing safety notes retained |
| 2026-12-05 | 00 | Exhaust active branch inventory | AUDITING | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | N/A | Branch search returned 80 branches and continuation cursor | Continue pagination |
| 2026-12-05 | 00 | Verify GitHub Pages deployment | NOT_TESTED | N/A | N/A | https://kharchasaathi.github.io/ not confirmed | Check repository Pages settings / deployment history |
| 2026-12-05 | 00 | Complete source-based module and backend inventory | AUDITING | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | N/A | Master roadmap + source inspection | Inventory all modules, paths, integrations and test coverage |
| 2026-12-05 | 00 | Verify live mobile UI issues | NOT_TESTED | N/A | N/A | No current user screenshots/device test in this audit | Request screen-by-screen evidence when ready |
| 2026-12-05 | 00 | Validate tracker documentation PR | COMPLETED | `docs/phase00-live-baseline-2026-12-05` / `5b2cce259c01fd09237e65b390bcbbfdcec7c80` | #91 open | https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47436126592 SUCCESS | Documentation PR checks passed; merge remains pending |
| 2026-12-05 | 01 | Inspect Firebase Authentication providers screenshot | COMPLETED (screenshot review) | User-provided screenshot; Authentication > Sign-in method | N/A | Screenshot evidence in conversation | Email/Password and Google Enabled; Phone sign-in not shown / NOT_VERIFIED; SMS MFA requires Identity Platform upgrade |
| 2026-12-05 | 01 | Inspect Firebase Console Firestore Rules screenshot | COMPLETED (screenshot review) | User-provided screenshot; Console shows KharchaSaathi Firestore Rules | N/A | Screenshot evidence in conversation; deployment run #47290599938 SUCCESS | UID-scoped authenticated access and default-deny catch-all visible; no public allow-true rule; Storage/Auth/Admin remain untested |
| 2026-12-05 | 01 | Inspect repository Firestore Rules | COMPLETED (repository inspection only) | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | #90 | Rules deployment #47290599938 SUCCESS; test #47290599993 SUCCESS | Direct Console confirmation and expanded tests remain pending |
| 2026-12-05 | 01 | Review authentication and admin client code | AUDITING | `main` / `b601379f8553e4c53878778b24e8795ec395b582` | N/A | js/firebase.js, js/login-utils.js, js/security.js reviewed | Client-side reauthentication is not server-trusted Admin authorization; investigate and test |

## Phase 01 initial security findings
1. Repository Rules are UID-scoped:
   `match /users/{userId}/{document=**}` requires an authenticated UID equal to `userId`; the catch-all denies all other paths.
2. Current Rules emulator tests pass on latest main and cover unauthenticated denial, own profile/data access, cross-user read/write denial and unapproved top-level collection denial.
3. The Rules deployment workflow targets Firebase project `kharchasaathi-main`; latest main run successfully executed the deploy step. This is strong deployment evidence, but live Console state must still be checked directly.
4. The existing tests do not yet cover all nested paths (`settings`, `ledger`, `ledgerPostings`, Khata records, subscription records), collection queries, Storage rules, token edge cases or Admin privileges.
5. `js/security.js` uses Firebase email/password reauthentication for UI actions. Reauthentication proves control of the signed-in account; it does not establish that the account is an authorized administrator. No server-trusted Admin role enforcement has been proven.
6. `js/firebase.js` exposes the normal Firebase web config in client code; the API key is not a secret by itself. API key restrictions, App Check and backend abuse controls still need audit.
7. `js/firebase.js` currently initializes new user trial fields for 14 days, while the requested future SaaS policy is 7 days. Do not change in Phase 01; audit in Phase 09.
8. Authentication code inspected currently implements email/password login/signup and email verification/password reset. Google Sign-In and phone verification are not evidenced in the inspected login helper; complete the full auth surface audit before concluding.

## Pending approvals / external evidence
- User approval is required before any production Firestore Rules, credentials, secrets, IAM permissions or payment settings are changed.
- Screenshot-based Firestore Rules review is complete; verify Rules publish/deployed state if the Console indicates unpublished edits.
- User-provided Firebase Authentication Console screenshot on 2026-12-05 shows Email/Password and Google providers as Enabled. This is provider-configuration evidence only; it does not prove end-to-end sign-in, email delivery, OAuth domain configuration or account recovery.
- Phone Verification is visible as a separate left-navigation item, but no Phone sign-in provider status is shown in the screenshot; mark Phone Authentication NOT_VERIFIED. SMS Multi-factor Authentication panel says an Identity Platform upgrade is required; MFA is distinct from ordinary phone-number sign-in and remains not enabled in this screenshot.
- GitHub Pages settings/deployment history are not verified.
- No production data, security Rules, credentials or secrets were changed in this audit.

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds, or a blocker/approval is discovered.
- Record exact commit SHAs and run URLs; do not reuse stale evidence.
- Phase percentage = verified completed tasks / defined phase tasks. Define the task denominator before calculating.
- Overall percentage = verified completed tasks / all defined tasks. Do not estimate from broad phase counts.
- Keep external dependencies (provider approval, D-U-N-S, Play review) visibly BLOCKED or awaiting external action.
- Do not mark a phase COMPLETED until its exit criteria in `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` pass.
- Obtain explicit user approval before production Rules, credentials, permissions, payment settings, destructive operations or irreversible migrations.
