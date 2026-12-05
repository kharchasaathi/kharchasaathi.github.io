# KHARCHASAATHI — MASTER DEVELOPMENT ROADMAP
Last updated: 2026-12-04
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Website: https://kharchasaathi.in
Default branch: main

> This is the single source of truth for the forward development plan. It is a plan, not evidence that work is complete. Live GitHub, Firebase Console, CI and deployment evidence always override historical notes.

## Mission
Continue the existing KharchaSaathi Business Manager. Do not rebuild it. Prepare a secure, financially reliable, English-only, global-ready multi-user SaaS for a target distribution of approximately 190 countries, then release the Android app through Google Play.

## Verified baseline at roadmap preparation
- Main SHA: `1394e1334232917e83198da0036e82abbbfe2ab3` (PR #88 merge).
- PR #88: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/88
- Firebase Hosting run: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47025580858
- User-provided screenshots showed PR #88 merged and Firebase deployment successful.
- Re-fetch main, PRs, Actions and production state before every new work cycle. The SHA above is not assumed to remain current.

## Existing modules — preserve
Business Dashboard, Business Profile, Categories, Stock/FIFO batches, Sales, Credit Sales/Collections, Customer Credit Khata Book, Mobile Repair/Services, Daily Ledger, Income/Expenses, Withdrawals, Opening/Closing Balances, Profit and existing GST calculations, Universal Finance Bar, Accounting Audit, Firebase Auth/Firestore sync, Login/Signup/Password Reset, PWA, Financial Overview and Reset tools.

Daily Ledger and Customer Credit Khata Book must remain separate modules with separate histories and reset behavior. Never change or delete real customer, sales, payment, Khata or ledger data as part of ordinary UI work.

## Completed work to preserve — verify current source before relying on it
- PR #45: Credit synchronization, legacy reconciliation, idempotency and pending reminders.
- PR #54: Khata navigation/UI.
- PR #55: Khata payment history and print/PDF.
- PR #56: Khata write/date/allocation safety.
- PR #57: Credit-payment investment/profit/tax posting and idempotency.
- PR #58: Global reset protection and usage estimate.
- PR #59: Dedicated Khata backup/reset and per-user usage estimate.
- PR #69–#77: Financial Overview and compact UI changes.
- PR #87: Daily Ledger archive safety.
- PR #88: Daily Ledger partial-credit installment reconciliation by actual posting date.
Do not duplicate these features; perform regression tests and fill verified gaps only.

## Master phase order and release gates

### PHASE 00 — Repository, deployment and project baseline (start here)
- Fetch latest main SHA, branches, open/recent PRs, changed files and Actions.
- Inspect latest CI failures/logs, Firebase Hosting and GitHub Pages deployments.
- Verify live website availability and current production code.
- Review this roadmap, continuation prompt and `docs/RESET_DATA_SAFETY.md`.
- Inventory modules, known issues, backend services and existing test coverage.
**Exit:** dated baseline with exact SHA, PR/CI/deployment evidence and prioritized task list.

### PHASE 01 — Firebase security and backend foundation (P0, public-launch blocker)
- Verify deployed Firestore Security Rules directly in Firebase Console; repository code alone cannot prove deployed rules.
- A prior screenshot showed `allow read, write: if true;`. Treat as a critical exposure until current deployed rules are checked.
- Design least-privilege UID-scoped rules for `users/{uid}`, `data`, `settings`, `ledger`, `ledgerPostings` and all related records.
- Audit Firebase Authentication, Google Sign-In, password reset, account deletion, sessions, App Check, API restrictions, Cloud Functions/Worker endpoints and secrets.
- Establish server-trusted Admin authorization; never trust hidden UI or client-side role flags.
- Test unauthenticated denial and two-user cross-account isolation, including nested paths and query behavior.
- Audit XSS/dynamic `innerHTML`, old localStorage admin-password patterns, and server-side input validation.
**Approval gate:** show exact proposed production Rules and test evidence; obtain explicit user approval before changing production Rules, credentials, permissions or secrets.
**Exit:** no public Firestore access; UID isolation, unauthenticated denial and Admin authorization pass with evidence.

### PHASE 02 — Financial accounting and Customer Khata integrity (P0)
- End-to-end test Customer creation/search, duplicates, opening balance, historical entries, multi-product lines, editing and page balance recalculation.
- Test cash/UPI, partial/full/multiple payments, FIFO allocation, references, receipts, payment history and duplicate submissions.
- Verify Sales ↔ Khata ↔ Collections ↔ Daily Ledger consistency.
- Regression-test PR #45 and PR #57 posting behavior and PR #88 actual posting-date reconciliation.
- Test proportional investment, profit and tax, GST/tax ON/OFF sale-time snapshots, multiple-sale allocations, retries, failed writes, idempotency and historical ledger fallback.
- Test pending reminders, cross-customer isolation, Print/PDF and payment correction workflow.
- Test Stock/FIFO, Sales, Services, Expenses, Withdrawals, Profit, existing tax calculations and Reset regressions.
**Safety:** use isolated test accounts/data. Never rewrite or delete production financial history without explicit approval.
**Exit:** financial totals reconcile; partial/full/duplicate/retry/failure cases pass; no silent loss or duplicate posting.

### PHASE 03 — Secure Admin, usage reporting and quota enforcement (P0/P1)
- Admin-only user list, account state, per-user Firestore usage estimate/breakdown and measurement timestamp.
- Admin-assigned per-user quota, remaining capacity and threshold warnings (e.g. 75/90/100%).
- Enforce quotas through trusted backend/server-side checks; a UI-only quota is not enforcement.
- Separate per-user estimates from project-wide Firebase usage/billing.
- Document estimate limitations (indexes/overhead and billing meter differences).
**Exit:** Admin authorization, reports, quota assignment and server-side enforcement pass.

### PHASE 04 — Backup, restore and disaster recovery (P1)
- Preserve PR #58/#59 reset and Khata backup behavior; preserve PR #87 ledger archive safety.
- Validate Khata JSON backup schema, preview, explicit confirmation and rollback-safe restore.
- Define full business export/restore, retention and recovery instructions.
- Demonstrate restore on an isolated test account/device; never first-test restore on production data.
**Exit:** backup and restore demonstrated, data compared, rollback and recovery documentation complete.

### PHASE 05 — Firestore scalability and reliability (P1)
- Audit large arrays/documents against Firestore 1 MiB document limit.
- Review `users/{uid}/data/{key}` shape, pagination, read/write volume and cost growth.
- Test multi-device sync, offline/reconnect, concurrent edits, stale writes and account switching.
- Plan granular documents/migration only if evidence requires it; include backup, test migration, comparison and rollback.
**Approval gate:** no irreversible schema migration without explicit approval and verified backup.
**Exit:** document-size risk assessed; sync/concurrency/offline tests pass; safe migration plan exists if needed.

### PHASE 06 — English-only UI and responsive mobile experience (P1)
- Remove Telugu from user-facing labels, buttons, messages, validation, notifications, reports, setup, print/PDF and navigation.
- Do not alter user-entered names, notes, addresses or historical data.
- Fix mobile vertical-scroll visibility and excessive horizontal scrolling, especially Stock and Sales; review Khata, Ledger, Financial Overview and wide tables.
- Use responsive cards/rows, key information first, expandable details and proper wrapping where suitable; preserve desktop layout.
- Verify Android small/medium screens, portrait/landscape and desktop using user screenshots and actual tests.
**Exit:** English-only UI audit and mobile/desktop regression pass. Screenshot-only observations must be labelled as such.

### PHASE 07 — Global country, currency and flexible tax engine (P1)
- Country, international phone code, address, date/time-zone and number formatting.
- ISO 4217 currency selection, symbols and decimal precision per business.
- Preserve transaction currency and historical amounts; never silently convert old records when default currency changes.
- Design exchange-rate conversion separately if needed.
- Replace generic user-facing “GST” wording with “Tax” while retaining compatible historical fields/data.
- Business-configurable tax name, rate, enable/disable, inclusive/exclusive mode, optional multiple components and product-specific rates.
- Tax reports and tax-registration labels configurable by jurisdiction.
- Research local tax rules; do not assume one tax rate/rule applies to all countries.
**Exit:** currency precision/rounding, historical safety, configurable tax name/rate, inclusive/exclusive and reports pass.

### PHASE 08 — OTP, verification and fake-account abuse protection (P1)
- Follow `docs/OTP_AUTHENTICATION_DESIGN.md` for the approved UX/security architecture and searchable international country-code input.
- Signup mobile verification; first-time Google Sign-In phone verification; secure password reset.
- Avoid OTP on every ordinary login unless separately justified.
- Email/Password and Google are the two entry points; verify email ownership (Firebase action link or verified Google claim) and phone ownership separately.
- Login with an already verified account does not trigger routine OTP; password reset uses Firebase email action link by default.
- Country picker searches country/territory name, aliases, ISO alpha-2 and calling code; normalizes numbers to E.164 and validates with maintained phone metadata. Listing a country does not imply provider coverage.
- Compare India and international SMS/WhatsApp/email providers using current official pricing, coverage, delivery reliability, GST, DLT, sender ID, template and minimum-fee requirements.
- Compare Fast2SMS, 2Factor, Twilio and suitable providers; choose by evidence, not brand alone.
- Choose Cloud Functions or Cloudflare Worker only after auditing the deployed Firebase project and trusted backend needs; a Worker is an OTP broker, not an SMS gateway.
- Automatically select the lowest-cost eligible channel only after checking consent, WhatsApp template eligibility, country coverage, current pricing and delivery health; fallback must be controlled and rate-limited.
- Preserve existing Firebase UIDs and existing trial/subscription records. Current `ensureUserDoc()` creates a 14-day trial; reconcile the planned 7-day trial separately in Phase 09.
- Hash OTPs; five-minute expiry; single use; replay protection; resend cooldown; attempt limits; rate limiting; abuse monitoring; secrets server-side.
- Do not allow client-side writes to assert `phoneVerified`; verification must be server-trusted.
- Do not mark OTP complete until real provider delivery, fallback, abuse and UID-isolation tests pass.
- Verify email ownership; detect disposable email and duplicate/signup abuse without blocking legitimate non-Gmail providers.
- Check Union Bank Visa card international e-commerce/recurring/merchant compatibility, forex charges and Google Payments requirements. Never request card number, CVV, PIN or OTP in chat.
**Exit:** provider selected, credentials safely configured, real delivery and abuse/security tests pass. Without credentials/delivery evidence mark NOT TESTED.

### PHASE 09 — SaaS subscription and billing (P1)
- India plan: 7-day free trial and ₹49/month.
- Trial eligibility/expiry, purchase, renewal, history, next date, cancellation, failed payment and access control.
- Define international local-currency pricing and applicable taxes separately; do not assume ₹49 is a global price.
- Compare Razorpay, Cashfree, Stripe and Google Play Billing by country coverage, recurring support, fees and compliance.
- Verify payment server-side; subscription entitlements server-side; idempotency, duplicate payment, refund/cancel and renewal handling.
- No client-only “paid” flag. Follow Google Play Billing policies for in-app digital subscriptions.
**Exit:** trial, payment verification, renewal/failure, expiry and access-control tests pass; pricing approved.

### PHASE 10 — Legal, privacy and production QA (P0/P1 release gate)
- Privacy Policy, Terms, support/contact, account deletion and user-data deletion.
- Data Safety disclosures, subscription terms and refund/cancellation policy.
- Country-specific privacy/consumer/legal review for launch markets.
- Security, financial, backup-restore, mobile/desktop, accessibility, performance, browser and multi-user/device tests.
**Exit:** all P0 security/financial/restore tests pass; legal/support and deletion flows available.

### PHASE 11 — Private beta, Android packaging and Google Play global release
- Private beta with 5–10 invited testers using test data first; gather feedback and fix issues.
- Choose appropriate Android packaging; do not assume a PWA can be uploaded unchanged.
- Prepare package/application ID, signing, target API, permissions, Play App Bundle, icon, splash and screenshots.
- Google Play Organization developer account: verify current one-time registration fee, D-U-N-S and organization verification requirements; assess Union Bank Visa compatibility.
- Store listing, privacy/support URLs, Data Safety, account deletion and subscription disclosures.
- Internal/closed testing and any currently applicable Google Play testing requirements.
- Select supported countries for target ~190-country distribution, subject to legal/payment availability and Play review.
**Exit:** Android build passes, account verification and required testing complete, Google review approved and production release actually confirmed.

## Global release definition
Do not announce public launch until:
1. No public Firestore rules; UID isolation and Admin authorization independently tested.
2. Sales, Khata, Collections and Daily Ledger reconcile.
3. Duplicate/retry/partial payment and reset/restore tests pass.
4. Backup restore demonstrated.
5. Quota enforcement and multi-user/device reliability work.
6. English-only and mobile/desktop tests pass.
7. Currency/tax behavior is tested with historical data protected.
8. OTP and subscription server-side validation pass.
9. Privacy, terms, support and account/data deletion are ready.
10. Android build, Play Console requirements and review are complete.

## Mandatory workflow
- Fetch latest main SHA, PRs, branches, Actions, logs and deployment evidence before each task.
- Inspect exact source and current behavior before editing.
- Use focused feature/docs branches; add tests; preserve schemas and user data.
- Check latest commit SHA, CI, PR mergeability and base SHA.
- Merge ordinary non-destructive changes only after successful checks.
- Verify main SHA, Pages/Firebase deployment and live behavior after merge.
- Clearly separate code review, CI, screenshot observation, manual device test and production verification.
- Obtain explicit approval before production Rules, secrets, payment settings, destructive operations, irreversible migration or financially risky changes.

## Status vocabulary
NOT_STARTED, AUDITING, PLANNED, IN_PROGRESS, TESTING, BLOCKED, APPROVAL_REQUIRED, COMPLETED, DEPLOYED.
Only evidence-backed tasks count as completed. NOT_TESTED and BLOCKED are not completed.

## Continuity documents
- Master roadmap: this file.
- Live phase/task tracker: `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`.
- New-chat handover: `docs/NEW_CHAT_CONTINUATION_PROMPT.md`.
- Reset-specific safety rules: `docs/RESET_DATA_SAFETY.md` (retain; not obsolete).
