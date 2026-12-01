# KHARCHASAATHI — LAUNCH ROADMAP & PRODUCTION READINESS

Last updated: 2026-12-02
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Website: https://kharchasaathi.in
Default branch: main
Latest main SHA verified for this note: e0922b5ba708335c733f316af9c3b64d6717f000

> This is the forward-looking launch checklist. It does not claim that every feature has passed real-user testing. Re-verify main, PRs, Actions and live deployment before each new task.

## Current state

- The app is live on GitHub Pages.
- Latest observed Pages deployment: workflow run #1604, SUCCESS, for main SHA e0922b5ba708335c733f316af9c3b64d6717f000.
  https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/46727199075
- Recent completed PRs include #54–#59. PR #57 credit payment ledger posting, #58 global reset protection/storage estimate, and #59 dedicated Khata backup/reset and storage usage estimate were observed merged on 2026-12-01.
- Latest observed Business Modules Validation run #236 succeeded for PR #59 head cce30849d9fff2061fd5e7b3fffcaee489ed708e.
  https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/46727110150
- The successful PR checks and Pages deployment are code/build evidence, not proof of complete end-to-end testing with real users.

## Existing modules — preserve and improve, do not rebuild

Business Dashboard, Business Profile, Product Categories, Stock Management, FIFO Purchase Batches, Sales, Credit Sales and Collections, Customer Credit Khata Book, Mobile Repair/Service Management, Daily Ledger, Income/Expenses, Withdrawals, Opening/Closing Balances, Profit and GST calculations, Universal Finance Bar, Accounting Audit, Firebase Authentication/Firestore sync, Login/Signup/Password Reset and PWA support.

Daily Ledger and Customer Credit Khata Book are separate modules. Never combine their histories or reset behavior.

## Completed work to avoid duplicating

- PR #45: Credit synchronization, legacy reconciliation, duplicate payment protection/idempotency and pending-balance reminders.
- PR #54: Khata navigation and UI.
- PR #55: Khata payment history and print/PDF details.
- PR #56: Khata write readiness/date validation/payment allocation safety.
- PR #57: Credit-sale investment/profit/GST posting per payment, using payment idempotency receipts.
- PR #58: Preserve Customer Khata during global business reset; block global reset while outstanding customer credit remains; add Firestore usage estimate.
- PR #59: Dedicated Customer Khata backup/reset flow and per-account Firestore usage estimate.
Verify the actual PR diffs and merged commits before relying on any detail.

## Launch blockers and remaining work

### P0 — Security and access control
1. Inspect the live Firebase Console Firestore Rules and current deployed rules version.
2. The last user-provided screenshot showed a public rule: `allow read, write: if true;`. Treat this as a critical exposure until verified changed. Do not assume nobody will access the app.
3. Replace public access with authenticated UID-scoped access and least privilege for every collection/subcollection, including `users/{uid}/data`, `users/{uid}/ledger`, and `users/{uid}/ledgerPostings`.
4. Define secure Admin authorization; do not rely on client-side role checks or hidden UI.
5. Test two separate accounts for read/write isolation, unauthenticated access denial and cross-user path access denial.
6. Audit App Check, API key restrictions, Authentication providers, password reset, account deletion and any callable/server-side functions.
7. Do not change production rules or credentials without showing the exact proposed rules and obtaining user approval.

### P0 — Financial and Khata end-to-end validation
Test with isolated test accounts/data:
- Customer create/search, duplicate handling, zero-balance and pending customers.
- Opening balance, historical entries, multiple products/lines, quantity and amount validation.
- Multi-page derived statement (12 statement events per page), opening/closing/running balance recalculation and edits.
- Cash/UPI, partial/full/multiple payments, references/notes, payment history, oldest-outstanding allocation, duplicate submissions and collection mirror.
- Sales credit ↔ Khata consistency and legacy reconciliation.
- Credit-sale payments across multiple installments and multiple Sales; proportional investment, profit and GST; GST ON/OFF snapshots; exactly-once posting; retry/recovery; closed/missing historical ledger fallback.
- Verify failed posting does not cause a duplicate collection or silent accounting loss.
- Pending customer reminders and cross-customer allocation protection.
- Print/save-as-PDF on mobile browsers.
- Global reset preserves Khata and blocks when outstanding credit exists; dedicated Khata reset requires backup, zero outstanding and explicit confirmation; verify ledger and posting receipts are retained as designed.
- Payment correction/edit workflow: design and test safely; never mutate historical payments silently.

### P0 — Admin and storage controls
- Build secure Admin-only user list and per-user usage report.
- Show each user's Firestore document-size estimate, breakdown and last measurement time.
- Add Admin-assigned per-user app quota and remaining capacity.
- Enforce quotas server-side or through trusted backend; a UI-only quota is not enforcement.
- Add threshold warnings (e.g. 75%, 90%, 100%) and safe write-block/upgrade behavior.
- Show project-wide Firestore usage/billing separately from per-user estimates.
- Current `js/storage-usage.js` measures a client-side estimate for the signed-in user's Firestore data, ledger and posting receipts; excludes indexes/overhead and is not the Firebase billing meter. No assigned limit means “Admin limit not assigned”.

### P1 — Backup and recovery
- Implement and test Khata JSON restore with schema validation, preview, explicit confirmation and rollback-safe behavior.
- Define full business data export/restore.
- Test recovery on a separate test account/device.
- Document backup frequency, retention, recovery responsibility and restore limitations.
- Do not promise automatic backups until Firebase configuration and successful restore tests prove them.

### P1 — Data scalability and reliability
- Audit large single-document arrays under `users/{uid}/data/{key}` against Firestore's 1 MiB document limit.
- Plan migration to appropriately granular documents/pagination where needed; preserve existing user data and provide tested migration/rollback.
- Test multi-device sync, offline/reconnect, concurrent edits, stale writes and account switching.
- Audit Firestore read/write volume and project-wide cost as users grow.
- Do not perform irreversible schema migration without explicit approval and verified backups.

### P1 — App quality and launch materials
- Full mobile UI/browser compatibility and accessibility review.
- Regression tests for Stock/FIFO, Sales, Services, Expenses, Collections, GST, Daily Ledger and reset.
- Error states, loading states, empty states and recovery messages.
- Privacy Policy, Terms & Conditions, contact/support and account/data deletion process.
- Define free/trial/paid plans and pricing only after cost model and product scope are clear.
- Subscription expiry, roles, payment gateway and server-side subscription validation belong to later SaaS phase; do not add client-only payment/entitlement checks.

## Recommended execution order

1. Firebase Security Rules and authentication/data-isolation audit.
2. Financial/Khata end-to-end testing, including PR #57 posting behavior.
3. Secure Admin dashboard and per-user quota/reporting.
4. Backup restore and full recovery.
5. Firestore data-size/scalability and multi-device reliability.
6. Mobile regression and usability testing across all business modules.
7. Legal/support/plan readiness.
8. Private beta with 5–10 invited test users using test data first; fix feedback.
9. Final security, backup-restore, financial reconciliation and deployment verification.
10. Public launch only after all P0 items pass.

## Mandatory development workflow

For every task:
1. Fetch latest main SHA, recent PRs, open PRs, changed files and latest Actions runs. Never reuse a stale SHA as current.
2. Inspect the exact relevant source files, data flow and current behavior.
3. Make focused changes on a feature/docs branch; preserve existing modules, schema and user data.
4. Add/extend syntax, unit/runtime and regression tests.
5. Verify latest commit SHA, CI result/logs, PR mergeability and base SHA.
6. Merge ordinary non-destructive changes only after checks pass.
7. After merge, verify main SHA, GitHub Pages build/deploy success and live site behavior.
8. Report evidence and clearly distinguish code/CI verification from real-device/manual testing.

Stop and request explicit approval before: data deletion/migration, irreversible changes, Firebase production Security Rules, credentials/secrets, payment gateway or financially risky transaction behavior.

## Definition of launch-ready

- No public Firestore read/write rules.
- UID-scoped security and Admin permissions independently tested.
- Financial totals reconcile across Sales, Khata, Collections and Daily Ledger.
- Duplicate/retry/partial-payment and reset/restore tests pass.
- Backup restore demonstrated successfully.
- Per-user storage reporting and enforceable limits work as designed.
- Multi-user, multi-device and mobile browser tests pass.
- Privacy/terms/support and account/data deletion are available.
- Final production deployment SHA and live-site smoke test are recorded.

## Known caveats
- GitHub CI success does not equal full production QA.
- Firebase Console settings/rules cannot be inferred from repository code; verify directly in Console.
- Browser-generated Print/Save as PDF does not itself require Firebase Cloud Storage.
- Firestore per-user byte estimates are approximations, not exact Firebase billing/quota measurements.
