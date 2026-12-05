# KHARCHASAATHI — NEW CHAT HANDOVER

Continue the existing project; never rebuild from scratch.

## Start here
1. Read `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md` (single master roadmap).
2. Read `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md` (current task status).
3. Read `docs/RESET_DATA_SAFETY.md` before any reset/backup-related work.
4. Fetch live GitHub main SHA, branches, PRs, Actions/logs and deployment status. The repository is authoritative; this handover is not proof of current state.

## Project
- Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
- Website: https://kharchasaathi.in
- Default branch: main
- Frontend: HTML/CSS/JavaScript
- Backend: Firebase Authentication + Cloud Firestore
- Existing app: Business Manager / Mini ERP / planned SaaS

## Last verified baseline (2026-12-05; re-verify before work)
- Main SHA: `b601379f8553e4c53878778b24e8795ec395b582`.
- Firestore Rules Emulator workflow: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599993 (success).
- Firebase Hosting workflow: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599981 (success).
- Main branch protection was reported disabled at audit time.
- Read `docs/PHASE01_FIREBASE_SECURITY_AUDIT.md`: Phase 01 remains blocked pending live Firebase Console verification, protected-field Rules/backend work, server-trusted Admin authorization, App Check/API/Storage checks and explicit owner approval.
- These CI results do not prove deployed Firebase Rules or live-site behavior. Fetch latest main before work.

## Existing modules to preserve
Dashboard, Business Profile, Categories, Stock/FIFO, Sales, Credit Sales/Collections, Customer Credit Khata, Services, Daily Ledger, Expenses, Withdrawals, opening/closing balances, profit and existing GST calculations, Finance Bar, Accounting Audit, Firebase Sync, Login/Signup/Password Reset, PWA, Financial Overview and Reset tools.
Daily Ledger and Customer Khata are separate.

## Completed work to preserve (verify source)
PR #45, #54, #55, #56, #57, #58, #59, #69–#77, #87 and #88. Do not duplicate. Regression-test relevant behavior.

## Current master execution order
- Phase 00: GitHub/deployment/project baseline.
- Phase 01: Firebase Security Rules, Auth, UID isolation, Admin authorization (P0).
- Phase 02: Financial and Customer Khata integrity (P0).
- Phase 03: Secure Admin, usage reporting and server-enforced quotas.
- Phase 04: Backup, restore and disaster recovery.
- Phase 05: Firestore scalability, multi-device and concurrency.
- Phase 06: English-only UI and mobile UX.
- Phase 07: Global currency and flexible tax engine.
- Phase 08: OTP and fake-account abuse protection.
- Phase 09: 7-day trial, India ₹49/month and global subscription billing.
- Phase 10: Privacy, legal and production QA.
- Phase 11: Private beta, Android packaging and Google Play global release.
Follow the detailed scope and exit criteria in the master roadmap.

## Critical security warning
A prior Firebase Console screenshot showed public Firestore access via `allow read, write: if true;`. Verify the currently deployed Rules directly in Firebase Console. Treat as a critical exposure until proven otherwise. Propose least-privilege UID-scoped rules and test two accounts. Do not change production Rules, credentials, permissions or secrets without explicit user approval.

## Financial safety
Preserve existing Sales, Khata, Collection and Daily Ledger data. PR #57/#88 accounting behavior must be regression-tested. Never rewrite historical payments/ledger entries or run destructive migrations without explicit approval and verified backups.

## Work reporting
For every meaningful update report:
- Current Phase and task.
- Completed / pending / blocked tasks.
- Phase and overall progress based only on verified tasks.
- Branch and exact HEAD SHA.
- PR number/state.
- Latest CI run/result/link.
- Deployment status/link.
- Evidence and next exact action.
- Any user approval/action required.

Use statuses: NOT_STARTED, AUDITING, PLANNED, IN_PROGRESS, TESTING, BLOCKED, APPROVAL_REQUIRED, COMPLETED, DEPLOYED.

At a major milestone update the tracker. At a chat handover, refresh this file with current verified SHA, PRs, Actions, deployment, blockers and next task. Never invent remaining message/context quota; it is not exposed.

## First task
Start Phase 00 by verifying live GitHub state. Then begin Phase 01 security audit. Show findings and exact proposed production Rules before requesting approval for any production change.
