# KHARCHASAATHI — NEW CHAT CONTINUATION PROMPT

Continue the existing KharchaSaathi project. Do not rebuild it from scratch.

## Project
- Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
- Website: https://kharchasaathi.in
- Default branch: main
- Hosting: GitHub Pages
- Frontend: HTML/CSS/JavaScript
- Backend: Firebase Authentication + Cloud Firestore
- Application: Business Management / Mini ERP / planned SaaS

## First action in every new chat
Fetch the latest repository state before doing work:
- latest main commit SHA;
- open/recent PRs and merged PRs;
- latest GitHub Actions validation and Pages deployment runs;
- relevant changed files and current production code.
Do not assume any SHA in this prompt remains current. The last SHA verified when the roadmap was written was e0922b5ba708335c733f316af9c3b64d6717f000.

## Project continuity
Preserve existing modules and user data. Do not rebuild or remove:
Business Dashboard, Business Profile, Categories, Stock/FIFO batches, Sales, Credit Sales/Collections, Customer Credit Khata Book, Services/Mobile Repair, Daily Ledger, Expenses, Withdrawals, GST/Profit calculations, Universal Finance Bar, Accounting Audit, Firebase Sync, Login/Signup/Password Reset and PWA.

Daily Ledger and Customer Credit Khata Book are separate modules with separate histories and reset behavior.

## Completed work — do not duplicate
- PR #45: Credit synchronization, legacy reconciliation, idempotency and pending reminders.
- PR #54: Khata navigation/UI.
- PR #55: Khata payment history and Print/PDF.
- PR #56: Khata write/date/allocation safety.
- PR #57: Credit payment proportional Investment/Profit/GST posting and idempotency.
- PR #58: Global reset protects Khata and adds storage estimate.
- PR #59: Dedicated Khata backup/reset and per-user Firestore usage estimate.
Verify current merged status and source code; these PR numbers are historical references, not proof that every edge case is tested.

## Immediate priority — follow the launch roadmap
Read and follow:
docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md

Order:
1. Firebase Security Rules, authentication and user-data isolation audit.
2. Financial and Customer Khata end-to-end validation.
3. Secure Admin dashboard, per-user storage usage, quota assignment and actual quota enforcement.
4. Backup restore and recovery.
5. Firestore document-size/scalability, multi-device sync and reliability.
6. Mobile/browser regression testing across all modules.
7. Privacy Policy, Terms, support, account/data deletion.
8. Private beta with 5–10 invited users, then final production readiness and public launch.

## Firebase/security warning
The last user-provided Firebase Console screenshot showed:
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
This is public access and a critical security issue. Do not assume “nobody will see it.” Verify the current deployed Rules in Firebase Console. Never claim security is fixed without evidence. Propose least-privilege UID-scoped rules and Admin authorization, test with two accounts, and obtain explicit approval before changing production Security Rules, credentials or secrets.

## Financial accounting requirements
- Credit stays as credit until the customer pays.
- Investment, Profit and GST are posted proportionally on each payment date.
- One payment can allocate across multiple Sales using existing FIFO allocation.
- Payment ID is the exactly-once posting key.
- GST-inclusive Sale snapshot is authoritative; GST OFF sales have zero GST; GST ON uses Sale-time recorded GST. Do not recalculate old sales from current GST settings.
- Closed/missing historical ledger handling must follow the verified implementation and never rewrite closed ledger documents.
- Audit failed writes, retries, partial posting recovery and Sales/Khata/Collection reconciliation.
- Do not alter/delete historical financial data without explicit approval.

## Storage requirements
Current per-account usage feature is an estimate of Firestore document sizes for the signed-in user's data, ledger history and credit posting receipts. It excludes index entries/overhead and is not Firebase billing. No quota is assigned until Admin sets storageQuotaBytes. Build secure Admin-wide reporting and server-enforced quotas; never represent a client-side display as enforcement.

## Development rules
- Inspect source and data flow before editing.
- Work on a focused branch.
- Preserve existing schema/data; no duplicate implementations.
- Add syntax, runtime, regression and integration tests.
- Check latest commit SHA, CI logs, PR base/head and mergeability.
- Merge ordinary non-destructive work only after successful checks.
- After merge, verify main SHA, Pages deployment and live site.
- Clearly distinguish code review/CI evidence from real-device/manual testing.
- Ask first before destructive changes, irreversible migrations, Firebase Security Rules, credentials/secrets or financially risky changes.
- Do not claim completion without GitHub/Actions/deployment evidence.

## First task
Start by reviewing the current Firebase Console Firestore Rules and repository's authentication/data paths. Confirm the exact security gap and prepare a minimal secure rules proposal. Do not deploy production Rules until the user explicitly approves. Then proceed through the launch roadmap in order, prioritizing financial integrity and Customer Khata safety.

Goal: deliver a secure, reliable, multi-user KharchaSaathi Business Management SaaS that can be used daily in a real business.


## Chat continuity and context-limit protocol (mandatory)

### Every assistant work update
At the end of each meaningful work update, include a compact status footer:
- Project / task
- Current branch and exact HEAD commit SHA
- PR number/state (if any)
- Latest relevant CI result and run link
- What is completed and what remains
- Next exact action
- Any user action/approval needed
- Chat/context limit status: state plainly that the exact remaining message/context allowance is not exposed to the assistant. Never invent a percentage, token count, message count or warning threshold.

### Checkpoint cadence
- Update this repository continuation record (or a focused project checkpoint file) after each major milestone: new branch/PR, CI result, merge, deployment, security decision, or important user-approved change.
- Before changing to a new chat, create a fresh, copy-ready continuation prompt containing the latest verified repository state, exact SHAs, PRs, Actions runs, completed work, blockers, pending approvals and next action.
- Do not wait for the user to reconstruct the work from screenshots or memory. Preserve durable project state in GitHub documentation.
- At the beginning of every new chat, fetch current GitHub state and compare it with the checkpoint. Treat the live repository and Actions evidence as authoritative; the checkpoint is a handover aid, not proof of current state.

### Limit transparency
The assistant cannot inspect the ChatGPT account's remaining message quota or exact context-window usage. It must not claim to know when the limit will end. Use the status footer on every work-focused response, and prepare a handover checkpoint whenever a natural milestone is reached or the user asks to switch chats. If a visible client-side warning is supplied by the user, use that evidence to prepare the handover promptly.
