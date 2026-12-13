# KHARCHASAATHI — MASTER PHASE TRACKER
Last updated: 2026-12-13 (fixed infrastructure decisions recorded)
Current main baseline at documentation branch creation: `7c107474dd416d3548634d459294dd536ce734ea` (re-fetch before merge/work)
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`
Fixed architecture: `docs/FIXED_INFRASTRUCTURE_AND_STAGING_DECISIONS.md`

## Owner-confirmed architecture decisions — DO NOT REOPEN WITHOUT OWNER REQUEST

| Concern | Fixed decision | Explicit separation / guardrail |
|---|---|---|
| Production Firebase | `kharchasaathi-main` | Never use for staging tests or staging Worker secrets |
| Staging Firebase | Reuse existing `jiomart-digital` Firebase project | Isolate Auth, Firestore, Hosting, Rules, apps and secrets; inventory before cleanup |
| Email OTP API | Cloudflare Worker | Server-side validation and trusted Firebase integration |
| OTP metadata / rate limits | Cloudflare D1 | D1 stores challenge metadata only; it does not send email |
| Email delivery | Brevo transactional Email API v3 | API key stored as Worker secret; not Firebase Storage, R2 or SMTP by default |
| Application file bytes | Private Cloudflare R2 | Separate from OTP; signed URLs and UID-scoped object keys |
| Selective file backup | Backblaze B2 | Only approved critical objects; not automatic replication |
| Future optional object provider | AWS S3 | No provisioning/charges until explicit owner approval |
| Firebase Storage | Not selected | Console screenshot showed Blaze upgrade required; do not upgrade/enable for this architecture |

The existing D1 database `kharchasaathi-email-otp-prod` (ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`) and schema were previously observed. Verify actual contents and staging isolation before binding; the `prod` suffix is not evidence that it is safe for staging. Do not recreate it without evidence.

The GitHub repository `kharchasaathi/jiomart-digital` was cleaned on 2026-12-13: 46 legacy JioMart files deleted from `main`, and only a KharchaSaathi Staging `README.md` remains. This does not remove Firebase data, deployments, resources or Git history. Firebase project cleanup is pending a non-destructive inventory and explicit approval for any deletion.

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | AUDITING / BLOCKED | GitHub notes and repository cleanup verified; Firebase Storage screenshot confirms Storage not enabled (Blaze upgrade required) | Complete non-destructive JioMart Firebase Auth/Firestore/Hosting/Rules/apps inventory and Cloudflare Worker/D1/R2 inventory |
| 01 Firebase security & backend | P0 | AUDITING | Prior UID-scoped Rules/source audit and screenshot observations recorded; no production deploy | Review staging project separately; obtain approval before production changes |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Define isolated end-to-end reconciliation tests |
| 03 Admin & storage management | P0/P1 | IN_PROGRESS | R2 adapter code documented; real R2/B2 provider tests NOT_TESTED | Test private R2 file operations and UID isolation separately from OTP |
| 04 Backup & disaster recovery | P1 | NOT_STARTED | 0% | Review existing backup/restore code and test plan |
| 05 Firestore scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, sync and concurrency |
| 06 English-only UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce mobile Stock/Sales/Khata/Ledger issues |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | IN_PROGRESS | Fixed architecture recorded: Cloudflare Worker + D1 + Brevo API v3; provider delivery NOT_TESTED | Verify Worker source/secrets/bindings, D1 staging isolation, then real delivery and abuse tests; no SMS fallback |
| 09 SaaS subscription & billing | P1 | NOT_STARTED | 0% | Audit existing trial and entitlement model |
| 10 Legal, privacy & production QA | P0/P1 | NOT_STARTED | 0% | Inventory policy, deletion and QA gaps |
| 11 Private beta, Android & Play Store | Final | NOT_STARTED | 0% | Audit Android packaging and current Play Console requirements |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds or a blocker/approval is discovered.
- Record exact SHA, PR and run URLs; do not reuse stale evidence.
- Define the task denominator before calculating progress.
- Keep external dependencies visibly BLOCKED or APPROVAL_REQUIRED.
- Do not mark a phase COMPLETED until its exit criteria in the master roadmap pass.
- Screenshot observations are not the same as code-level verification or production tests.
