# KharchaSaathi — Phase 00 Launch-First Baseline

**Audit date:** 2026-12-16 (IST)  
**Repository:** https://github.com/kharchasaathi/kharchasaathi.github.io  
**Current main SHA:** `e491c3828a703b9eb8f850c5b0bbc950f9f27f50`  
**Status:** AUDIT BASELINE RECORDED; EXIT REVIEW OPEN / NOT COMPLETED.

## Owner-approved scope

Pre-launch focus is limited to protecting the existing production application, confirming its baseline, resolving launch-critical security and financial integrity risks, and verifying essential live functionality. Do not rebuild the app. Keep Firebase Authentication and Firestore. Keep Firebase Spark; do not upgrade to Blaze. No paid resources, secret changes, production configuration changes or destructive data operations without explicit approval.

Defer separate staging infrastructure, R2 bucket provisioning/live transfer tests, B2, AWS S3, multi-cloud replication, advanced quotas/analytics and automated disaster recovery until post-launch. These are DEFERRED, not completed. Preserve `jiomart-digital` and all JioMart resources; do not deploy to, clean, repurpose or migrate them.

## Verified GitHub baseline

- Repository exists, public, default branch `main`.
- Current main SHA: `e491c3828a703b9eb8f850c5b0bbc950f9f27f50` (PR #117 merge SHA / PR #118 base SHA).
- PR #117 Firebase/Firestore compatibility audit merged; Firestore Rules workflow #49401210574 SUCCESS.
- PR #115 CI/Firebase CLI repair merged; exact-head validation runs #49401054222 and #49401054093 SUCCESS.
- PR #113 manual-only staging Hosting workflow merged; no staging deployment was performed or approved by this audit.
- PR #118 Cloudflare audit is open; do not treat it as merged until CI and merge are verified.
- PR #103 Email OTP is not merged/deployed and remains subject to security and real-delivery gates.
- PR #111 must not be merged as-is: its diff changes production Firebase client/Hosting selection to `jiomart-digital` / staging.
- Other historical open PRs are inventoried in `docs/PHASE_00_LIVE_AUDIT_LOG.md`; do not bulk-merge/close.

## Production and live website

- `js/firebase.js` points to Firebase project `kharchasaathi-main`.
- `.firebaserc` default project remains `kharchasaathi-main`; it also contains a historical staging alias. Do not change production selection.
- Firebase Hosting workflow for current main SHA: run #49815877522 SUCCESS.
- Public `https://kharchasaathi.in/` responds with the KharchaSaathi landing page. This is only a public-page availability check, not authenticated module/financial/mobile QA.

## Firebase / Firestore

- PR #117 records UID-scoped Rules source matching the owner-provided Rules screenshot and passing emulator validation.
- Active browser business data paths are under `users/{uid}`; no evidence supports loosening the default-deny catch-all for legacy root collections.
- Exact live published Rules version/timestamp remains NOT VERIFIED.
- Existing Auth/App Check screenshots were reviewed and recorded; do not ask the owner to resend them. App Check registration/provider hardening remains a Phase 01 follow-up.
- Phase 01 HIGH finding: owner-writable `/users/{uid}` root document may include trusted entitlement/admin fields. Protect these through trusted backend/Rules design.

## Cloudflare / OTP / object storage

- 2026-12-16 owner screenshots show no Worker project and no R2 bucket in the displayed Cloudflare account. R2 plan availability does not mean a bucket exists.
- D1 table screenshots exist, but `PRAGMA integrity_check` returned `SQLITE_AUTH`; integrity is NOT VERIFIED. Do not connect, migrate or clear this D1 database until its purpose and integrity are resolved.
- PR #103 Worker Email OTP is not merged/deployed. Worker URL remains blank; secrets/provider setup and actual email delivery are unverified. Security review must address token revocation/recent-authentication and concurrency/replay concerns.
- R2 is not needed for OTP. D1 stores challenge/rate-limit metadata; Worker provides API; approved email provider sends; Firebase Auth remains identity provider.

## Phase 00 checklist

| Item | Status | Evidence / boundary |
|---|---|---|
| Repository/default branch/main SHA | PASS | GitHub repository and PR base verified |
| Main CI baseline | PASS | Firebase Hosting #49815877522 SUCCESS; Rules and validation evidence above |
| Open PR and branch inventory | PARTIAL | Inventoried; stale PRs need final triage |
| Production Firebase project selection | PASS | Source + .firebaserc point to kharchasaathi-main |
| Firestore Rules source/emulator | PASS | PR #117 and run #49401210574 |
| Exact live Rules publication timestamp | NOT VERIFIED | Screenshot does not expose published version/timestamp |
| Auth/App Check live re-poll | PARTIAL | Existing screenshots reviewed; not current API polling |
| Cloudflare Worker/R2 inventory | PASS (screenshot evidence) | No Worker project / no R2 bucket in displayed account view |
| D1 integrity and binding safety | NOT VERIFIED | SQLite AUTH result; no remote operation attempted |
| Public website availability | PASS | Landing page responds |
| Authenticated module / financial / mobile smoke tests | NOT VERIFIED | Requires controlled authenticated browser session/test account |
| Separate staging, R2 buckets, B2/S3, advanced backup | DEFERRED | Post-launch; not Phase 00 blockers |

## Exit decision

Phase 00 is not marked complete yet. The GitHub baseline and source audits are recorded, but current open-PR triage, exact published Rules evidence boundary, and authenticated live smoke testing remain open. Once those checks are completed or the owner explicitly accepts a documented limitation, update the tracker and move to Phase 01. No Phase 01 implementation is authorized by this audit entry.

## Safety record

No production Firebase Rules/Auth/App Check settings, customer/business data, JioMart resources, Cloudflare resources, secrets, billing settings, R2 buckets, Worker deployments or production configuration were changed during this audit.


## Authenticated live smoke-test evidence — owner screenshots, 2026-12-16

The owner logged into `https://kharchasaathi.in` and supplied six screenshots showing the signed-in application. These screenshots are recorded as user-performed live smoke-test evidence; no credentials or sensitive account identifiers are reproduced here.

| Area | Observed evidence | Status |
|---|---|---|
| Categories | Mobile Accessories category, two subcategories (6d glass, Uv glass), linked-record counts, archive action | UI PASS |
| Stock | Mi 6a stock row; 10 total, 1 sold, 9 remaining; batch details and Sell/Credit actions visible | UI / basic flow PASS (owner-performed) |
| Stock value | Stock investment card changes from ₹400 before sale to ₹360 after the sale in the supplied sequential screenshots | UI / observed update PASS; ledger reconciliation not independently verified |
| Sales | Sales history, Cash/Credit statuses, Collect and Print Bill controls, totals shown | UI PASS; full sale-to-ledger reconciliation not verified |
| Customer Credit Khata | Two customer accounts; total outstanding ₹375; individual balances ₹250 and ₹125 | UI PASS; separate from Daily Ledger by design |
| Financial Overview | Opening balance ₹1,015, sales profit ₹110, today's profit ₹110, closing balance ₹1,165, cash-flow/withdrawal cards visible | UI PASS; accounting formula/source reconciliation not independently verified |
| Navigation / signed-in shell | Categories, Stock, Sales, Khata, Ledger and Financial Overview screens load while signed in | UI PASS |

### Important evidence limits / follow-up
- These are owner-operated screenshots, not an automated browser test. They prove the screens loaded and the displayed sample actions/values were visible; they do not prove every validation, reload, concurrency, permission or cross-user isolation case.
- The Sales screen shows a pending-credit summary of ₹0 while the independent Customer Khata shows ₹375 outstanding. This may be expected because Customer Khata can contain independently entered/off-app opening or credit balances. Confirm with the user whether the ₹375 is independent Khata debt or should reconcile to app credit sales; do not alter records based on screenshots alone.
- Reconcile the stock investment and financial overview values against FIFO batches, sales postings, ledger postings, GST state and opening/closing balance calculations in Phase 02. Do not infer a financial bug or change data from UI screenshots alone.
- Mobile screenshot evidence shows the user accessed the application on Android Chrome, but the application content appears desktop-scaled/small in several screenshots. Mobile usability/scroll/column readability still needs a dedicated responsive QA pass; signed-in access alone is not a mobile UX PASS.

### Revised Phase 00 disposition
- Authenticated access and core module screen loading: PASS (owner screenshot evidence).
- Basic stock sale state update: PASS (owner screenshot sequence; not full integration proof).
- Sales, Customer Khata and Financial Overview screen availability: PASS.
- Financial reconciliation, Khata↔Sales relationship, FIFO allocation, ledger posting and GST correctness: NOT VERIFIED; carry forward to Phase 02.
- Mobile responsive usability: PARTIAL / NOT VERIFIED; carry forward to Phase 05.
- Phase 00 remains EXIT REVIEW OPEN pending PR #118 CI/merge and final open-PR disposition, plus an explicit decision on whether the remaining live Rules/D1 evidence gaps are accepted as documented limitations. No Phase 01 implementation has started.


## Confirmed Sales pending-credit total defect — 2026-12-16

Owner's additional Sales screenshot shows multiple rows whose status is `Credit` and whose `Collect` buttons are available, while the footer `Pending Credit (All Dates)` remains `0`. This is a confirmed UI-calculation defect, not merely a possible mismatch with the independent Customer Khata.

### Source-level root cause
- `tools/business-dashboard.html` defines the footer element `#pendingCreditTotal` with a static initial text value of `0`.
- Current `js/sales.js` `renderSales()` filters and renders Credit rows and calculates `totalSum`, `profitSum` and `gstSum`, but it never reads `#pendingCreditTotal` or assigns a pending-credit amount to it.
- Therefore the footer remains at its hard-coded initial `0`, even when one or more sales have `status === "Credit"`.

### Required correction / validation (carry forward to Phase 02)
1. Calculate Sales-module outstanding from each Credit Sale's own amount and paid-to-date data (e.g. `total - creditPaidAmount`, with safe non-negative rounding); do not use independent Khata opening/manual balances in this Sales-only total.
2. Handle legacy records where `creditPaidAmount` is absent, partial payments, fully paid/settled rows, malformed/negative values and currency rounding safely.
3. Keep the summary independent of current date/category/view filters because its label explicitly says `All Dates` (and should be all sales categories); decide whether it means all outstanding credit sales, not the currently filtered table.
4. Add regression tests proving: no credit = ₹0; one unpaid credit = full due; multiple credits = sum; partial payment = remaining due; paid/settled = ₹0; filter changes do not alter All Dates total; independent manual Khata opening balances do not inflate Sales pending credit.
5. Verify the Sales footer against the sum of Credit rows' outstanding amounts and reconcile Sales-linked balances with Khata sale-linked entries without double-counting.

**Status:** BUG CONFIRMED BY SOURCE REVIEW; FIX NOT YET APPLIED. This is a financial-summary correctness issue and a Phase 02 priority. No production data was modified.

## Screenshot device classification clarification

The owner clarifies that the previously supplied screenshot set is mixed: some captures are from Android/mobile UI and others are desktop UI. Do not describe the entire set as desktop-only or mobile-only. The latest Sales screenshot is an Android Chrome capture showing desktop-scaled content; it demonstrates the pending-credit defect. Mobile responsiveness remains a separate QA item; desktop captures establish desktop UI evidence only.


## Phase 00 exit review — final GitHub triage (2026-12-16)

### Merged and live-verified work
- PR #119 Sales pending-credit total fix: merged to main; required CI passed; owner confirmed production Sales footer displays ₹375.00 after deployment. Merge SHA: `16c24cf8e731bfc212182b5795e43bf33eb44143`.
- PR #118 Cloudflare source/account-evidence audit: required CI passed, owner updated branch, then merged to main. Merge SHA: `8662ffdfad0d3dd5fcc9b937f6c7b38375a26923`.
- Authenticated core-module UI smoke test: owner screenshots confirm Categories, Stock, Sales, Customer Credit Khata, Ledger navigation and Financial Overview load. This is screenshot-based smoke evidence, not complete financial reconciliation or mobile responsive QA.

### Open PR triage — 2026-12-16
| PR | Decision | Reason |
|---|---|---|
| #112 | CLOSED — superseded | Staging Hosting rollout plan; separate staging is deferred post-launch. |
| #111 | CLOSED — unsafe for current scope | Changes browser Firebase project to `jiomart-digital` and Hosting target to staging. Production must remain `kharchasaathi-main`; no staging deployment is authorized. |
| #110 | CLOSED — superseded | Historical continuation checkpoint; current baseline is recorded here and in the live audit log. |
| #109 | CLOSED — superseded | Old fixed-staging/OTP/storage assumptions conflict with latest launch-first decisions. |
| #108 | CLOSED — superseded | Stale Phase 00 baseline snapshot. |
| #104 | CLOSED — superseded | Older Firebase/R2/B2 architecture note; latest service boundaries and Cloudflare audit are recorded in PR #118 documentation. |
| #103 | OPEN AS DRAFT — not production-approved | Email OTP implementation candidate. Worker URL is blank; no Worker deployed; D1 integrity/binding and secrets/provider delivery remain unverified. Do not merge/deploy until security and staging-safe acceptance gates pass. |
| #101 | CLOSED — superseded | Historical staging reset/runbook; no cloud cleanup is authorized by current workflow. |
| #99 | CLOSED — superseded | Old WhatsApp-first/email-link/SMS-fallback design conflicts with current numeric Email OTP first, WhatsApp second, SMS deferred decision. |
| #96 | OPEN DRAFT — Phase 01 handoff | Trusted backend migration plan; keep for Phase 01. |
| #95 | OPEN DRAFT — Phase 01 handoff | Firebase security audit; keep for Phase 01. |
| #92 | CLOSED — superseded | Old OTP design draft; current OTP policy is maintained in the latest master workflow. |
| #91 | CLOSED — superseded | Historical Phase 00 tracker snapshot. |
| #65 | CLOSED — superseded | Historical Phase 0 Firebase audit snapshot. |

No branch deletion, Firebase resource deletion, Cloudflare resource change, secret change or production Rules change was performed. PR closures preserve commits and historical files.

### Remaining Phase 00 evidence boundaries
- Production Firebase project selection remains `kharchasaathi-main` in source/config. Source Rules and Emulator validation pass, but exact currently published Firestore Rules revision/timestamp is not independently API-verified.
- Cloudflare screenshots already recorded show no Worker project and no R2 bucket in the displayed account view. D1 integrity check previously returned `SQLITE_AUTH`; because no Worker is deployed and D1 is not connected to production signup, D1 remote integrity/binding verification is deferred until the Email OTP staging setup is authorized. Do not run migrations or bind this database.
- Financial reconciliation, sale-to-Khata allocation and FIFO/GST/ledger correctness carry to Phase 02. Responsive mobile usability carries to Phase 05.
- Staging infrastructure, R2 bucket provisioning, B2/S3, multi-cloud backup and advanced DR are DEFERRED post-launch, not Phase 00 blockers.

**Phase 00 disposition:** GitHub baseline and open-PR triage are complete; authenticated UI smoke evidence is recorded; Sales footer defect is fixed and live-verified. Exact live Firestore Rules publication evidence remains an owner-console evidence item. D1 integrity is explicitly deferred because the database is unused/unbound and Email OTP is not deployed. Phase 00 may be closed once the owner confirms the current published Rules view or explicitly accepts the recorded screenshot/source/emulator evidence boundary. No Phase 01 implementation has started.
