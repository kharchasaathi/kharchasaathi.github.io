# KharchaSaathi — Phase 01 Firebase Security & Backend Audit

Audit date: 2026-12-05
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Audited main baseline: `f8687b091c5612801ea21a0f7234c31fd0a613e9`
Firebase project configured in `.firebaserc`: `kharchasaathi-main`

## Status and scope

**Phase 01 remains AUDITING. No production configuration or user data was changed.** This document records repository-source findings and distinguishes them from Firebase Console observations and tests. A source-code review does not prove the currently deployed Firebase configuration.

This is a continuation of the existing project. Do not rebuild Authentication, replace Firebase UIDs, rewrite the data model, or remove existing business modules.

## 1. Evidence reviewed

Repository files reviewed at the current main baseline:

- `firestore.rules`
- `firebase.json`
- `.firebaserc`
- `package.json`
- `tests/firestore.rules.test.mjs`
- `.github/workflows/firebase-firestore-rules.yml`
- `js/firebase.js`
- `login.html`, `signup.html`, `reset-password.html`, `verify-email.html`
- `js/login-utils.js`, `js/security.js`
- `js/firestore-listeners.js`
- `tools/business-dashboard.html`
- Relevant portions of `js/credit-book.js` and `js/sales.js`
- `docs/RESET_DATA_SAFETY.md`
- `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`
- `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`
- Existing OTP design notes and open PR metadata/diffs.

The Firebase project ID in `.firebaserc` and browser config is `kharchasaathi-main`. Verify this exact project in Console before any production operation.

## 2. Firestore Rules — repository finding

Current repository Rules:

- Authenticated access is scoped to `users/{userId}/{document=**}`.
- Access requires `request.auth.uid == userId`.
- A catch-all denies all other paths.

This is a good UID-isolation baseline. It does **not** yet establish least-privilege field-level authorization inside the owner's own user namespace.

### High-priority finding: owner-writable trusted fields

The broad owner rule currently allows a signed-in user to write their own user document and descendants. The application creates the root `users/{uid}` document with fields including:

- `email`
- `plan`
- `trialStartedAt`
- `trialEndsAt`
- `subscriptionActive`
- `businessSetupRequired`
- `createdAt`

The source does not establish that a client cannot alter entitlement-related fields. A malicious authenticated user may attempt to change their own trial/subscription state unless these fields are protected by narrower Rules and trusted server-side writes.

Do not replace the broad rule with guessed field allowlists. First inventory every legitimate root field, every nested path and every client write. Then design compatibility-preserving Rules and tests.

### Rules test coverage currently present

`tests/firestore.rules.test.mjs` has four tests:

1. Unauthenticated reads/writes to user data fail.
2. A user can read/write their own profile and module snapshot.
3. User A cannot read/write User B's user data.
4. Unapproved top-level collections are denied.

Coverage gaps still include:

- Protected root entitlement fields and immutable server-owned fields.
- Every actual nested path and operation used by the app.
- Query/list isolation and collection-group access, if used.
- Admin claims and privileged operations.
- Token expiry/invalid-token cases.
- Storage rules and upload isolation.
- Full application regression under candidate restrictive Rules.

The existing workflow `.github/workflows/firebase-firestore-rules.yml` runs `npm run test:rules` and deploys only Firestore Rules on qualifying pushes to `main`. Never use that production deployment path until the proposed Rules have passed expanded tests and the owner has approved the exact deployment.

## 3. Application data paths and write-path inventory — partial

### Confirmed paths from reviewed source

| Path | Purpose / evidence | Security classification |
|---|---|---|
| `users/{uid}` | User profile / onboarding / trial fields; `ensureUserDoc()` | Mixed: user profile plus trusted entitlement fields |
| `users/{uid}/data/{key}` | Module snapshots via `cloudLoad()`, `cloudSaveDebounced()` | User-owned business data; validate allowed keys and payload shape |
| `users/{uid}/ledger` | Daily Ledger records and reset archive workflow documentation | Financial records; preserve existing behavior |
| `users/{uid}/ledgerPostings` | Idempotency receipts referenced by reset safety documentation | Financial integrity metadata; do not let client forge trusted postings |
| `users/{uid}/resetArchives/{archiveId}/ledger/{sourceDocumentId}` | Verified Daily Ledger reset archive | User-owned sensitive financial archive |

### Confirmed snapshot keys from `js/firebase.js`

- `types`
- `stock`
- `sales`
- `wanting`
- `expenses`
- `services`
- `collections`
- `creditBookEntries`
- `offsets`
- `dashboardOffset`
- `unMetrics`
- `withdrawals`
- `gstSettings`

These are not necessarily the complete application schema. Additional paths and keys must be discovered from the complete source before final Rules are authored.

### Required continuation of inventory

Inspect every Firestore reference and write helper across the repository, including Khata, Sales, Daily Ledger, reset/archive, subscription, referral, admin, settings and any support modules. Record exact collection path, operation (get/list/create/update/delete), caller, data shape, trusted fields, and whether a server runtime is required.

Do not assume a collection exists merely because it appears in an old note. Confirm it in current source.

## 4. Authentication findings

### Current source behavior

- Firebase Authentication uses the compat SDK.
- `login.html` exposes Email/Password login. The reviewed page does not show Google Sign-In UI or a Forgot Password link.
- `signup.html` creates an Email/Password account through `fsSignUp()`.
- `fsSignUp()` creates the Firestore user document and sends Firebase email verification.
- `js/firebase.js` redirects signed-in users with `emailVerified === false` to `verify-email.html`.
- `verify-email.html` provides resend and reload/check behavior.
- `reset-password.html` provides a Firebase email reset flow.
- `js/login-utils.js` also contains signup/login/reset helpers and attaches an Auth state listener. Avoid introducing duplicate or conflicting Auth listeners during future refactoring.
- No phone OTP broker, phone verification UI or Google Sign-In UI was found in the reviewed login/signup pages.

### Product-flow conflict to resolve during implementation planning

The current source enforces email verification. The accepted OTP design describes a different future onboarding flow: Email/Password and Google entry, first-time phone verification, email ownership confirmation according to provider, and no OTP on every ordinary login.

Do not remove the email-verification guard as an isolated change. Design and test the complete signup, resume, verification, login, recovery and existing-account migration flow first. Preserve existing UIDs and business data.

### Existing trial behavior

`ensureUserDoc()` currently initializes a **14-day** trial for a newly created user document. Do not change trial duration during Phase 01. The roadmap's 7-day target must be reconciled in Phase 09 with explicit owner approval.

## 5. Admin authorization finding

`js/security.js` performs Firebase Email/Password reauthentication for sensitive UI actions. This proves recent control of the signed-in account; it does **not** prove that the user is an authorized Admin.

No server-trusted Admin authorization path was established in the reviewed files. A hidden Admin UI, client-side boolean, email comparison or reauthentication prompt is not sufficient.

Required design:

1. Define the trusted Admin identity and approval process.
2. Assign Admin custom claims only from a trusted server using Firebase Admin SDK.
3. Verify ID tokens and claims server-side for privileged operations.
4. Enforce claims in Firestore Rules where direct client access is allowed.
5. Keep Admin-only user management, quotas, entitlement changes and destructive operations server-controlled.
6. Add tests proving normal users cannot self-assign Admin claims or invoke privileged actions.

No Admin role should be granted or changed during this audit.

## 6. Firebase backend, deployment and Storage findings

- `firebase.json` declares Hosting, Firestore Rules and a Firestore emulator port.
- `.firebaserc` points the default project to `kharchasaathi-main`.
- Root `package.json` contains the Firestore Rules emulator test script and test dependencies.
- `functions/package.json` and `functions/index.js` were not found at the audited repository paths.
- `storage.rules` and `firestore.indexes.json` were not found at the audited repository paths.
- The reviewed Firebase Rules workflow authenticates through Google Workload Identity Federation and deploys Firestore Rules only.

These repository 404 results do not prove that no Cloud Functions, Storage configuration, API endpoints or external backend exist in Firebase Console or another repository. Verify Console resources and connected infrastructure before concluding they are absent.

### Required checks

- Firebase Storage usage and deployed Rules, if Storage is enabled.
- Cloud Functions, Cloud Run, Cloudflare Workers or other API endpoints, including source repository, runtime identity, IAM, authentication and logs.
- Google API key restrictions, authorized domains and OAuth client configuration.
- App Check registration, valid-token telemetry, invalid-token behavior and staged enforcement.
- Secret Manager / environment secrets; ensure no provider credentials are exposed in browser bundles or Git history.
- Billing alerts, audit logs, backups and restore capability.

## 7. Data isolation and business safety

Rules must preserve the existing modules and financial records. Before any restrictive Rules deployment, tests must exercise at least:

- Business Profile and setup.
- Categories, Stock and FIFO batches.
- Sales and credit sales.
- Customer Credit Khata entries and collections.
- Daily Ledger and posting receipts.
- Services, expenses and withdrawals.
- GST/tax settings and financial snapshots.
- Reset archive and recovery paths.
- Subscription/trial reads and trusted updates.
- Multi-device listeners, account switching and logout cleanup.

A two-account test must prove User A cannot read or alter User B's records. A normal user must not be able to self-assert subscription, payment, Admin, verified-phone, referral-credit or other trusted server-owned fields.

## 8. Prioritized risk register

| ID | Severity | Finding | Required next action | Status |
|---|---|---|---|---|
| SEC-01 | Critical / P0 | Broad UID rule allows owner writes to trusted root entitlement fields | Field/write inventory; protect trusted fields; emulator tests | AUDITING |
| SEC-02 | High / P0 | Server-trusted Admin authorization not established | Design claims + Admin SDK enforcement | BLOCKED pending backend audit |
| SEC-03 | High / P0 | Current email-verification gate conflicts with future phone-first onboarding design | Complete transition plan; no isolated redirect removal | PLANNED |
| SEC-04 | High / P0 | Storage Rules and usage not established in repository | Verify Firebase Console and all storage callers | NOT_TESTED |
| SEC-05 | High / P0 | App Check and API-key restriction status not fully established | Verify correct app IDs, telemetry and staged enforcement | NOT_TESTED |
| SEC-06 | High / P0 | Rules tests cover only a small subset of app paths and trusted fields | Expand test matrix using complete path inventory | IN_PROGRESS |
| SEC-07 | Medium / P1 | Duplicate Auth state listeners/helpers may cause overlapping state handling | Map script inclusion and listener lifecycle before refactor | AUDITING |
| SEC-08 | Medium / P1 | Existing 14-day trial conflicts with roadmap 7-day target | Preserve 14-day behavior until Phase 09 approval | APPROVAL_REQUIRED |

Severity labels are audit prioritization, not proof of exploitation or a claim that production data has been accessed.

## 9. Required test matrix before any Rules deployment

| Test | Expected result |
|---|---|
| Unauthenticated read/write | DENY |
| User A reads/writes own allowed business data | ALLOW |
| User A reads/writes User B data | DENY |
| User changes own plan/trial/subscriptionActive | DENY |
| User assigns own Admin role/custom claim | DENY / impossible from client |
| User marks own phone as verified | DENY |
| User writes trusted payment/referral credit | DENY |
| Authorized backend updates trusted entitlement | ALLOW through trusted server path |
| Normal user invokes Admin operation | DENY |
| User reads own permitted ledger/archive | ALLOW |
| User accesses another UID's ledger/archive | DENY |
| Existing business modules under candidate Rules | PASS without data loss |
| App Check valid/invalid request behavior | Expected allow/deny in staged test |
| Storage path, size and content-type rules | Expected allow/deny if Storage is used |

Use isolated emulator/test accounts. Do not run destructive tests against production user records.

## 10. Approval and release gates

Before production changes, provide the owner with:

1. Exact proposed Firestore Rules diff.
2. Complete current path/field inventory and compatibility mapping.
3. Backend/Admin architecture and IAM permissions required.
4. Expanded Rules Emulator test output.
5. Two-account isolation and module regression evidence.
6. Rollback plan and verified backup/recovery status.
7. Exact Firebase project, target service and deployment command.

Obtain explicit approval before publishing/deploying Rules, changing Firebase Auth providers, registering/enforcing App Check, changing API restrictions/IAM, creating production secrets, deleting accounts or altering trusted entitlement records.

A successful GitHub Actions run or a merge does not alone prove live security. Record the exact commit SHA, deployment run and post-deployment smoke-test evidence.

## 11. Next Phase 01 execution sequence

1. Finish the Firestore reference/write-path inventory across all current source files.
2. Produce a field ownership matrix: client-writable, server-only, immutable, derived.
3. Inspect Firebase Console Storage, App Check, API restrictions, Authentication settings, Functions/backend and IAM.
4. Design least-privilege Rules without changing production.
5. Expand emulator tests for trusted fields, real nested paths, queries and two-account isolation.
6. Review the complete module regression matrix under candidate Rules.
7. Present exact production changes and request owner approval.
8. Deploy only after approval; then verify live behavior and record evidence.

**Current phase status: AUDITING. No production Firebase settings, Rules, credentials, secrets, IAM, user accounts or user data were changed by this audit.**


## 12. Expanded source-level Firestore path and field ownership matrix

The following paths were confirmed by additional repository code search and direct source inspection. This expands (but does not claim to exhaust) the initial inventory.

| Exact path | Source / operation | Client write? | Ownership / required policy |
|---|---|---:|---|
| `users/{uid}` | `js/firebase.js` `ensureUserDoc()`: creates `email`, `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`, `businessSetupRequired`, `createdAt` | YES | Mixed profile and entitlement. Trial/subscription fields must be server-owned; preserve current 14-day trial until approved migration |
| `users/{uid}` | `js/business-setup.js`: merge writes `businessSetupRequired:false`, `businessSetupCompletedAt` | YES | Onboarding state is client-written today; decide whether to validate server-side or allow only constrained transition |
| `users/{uid}` | `js/storage-usage.js`: reads `storageQuotaBytes` | NO in inspected caller | Quota is trusted policy data; no trusted Admin assignment path was identified |
| `users/{uid}/settings/businessProfile` | `js/business-setup.js`, `js/invoice.js`: profile read/create/update | YES | User-owned business profile; validate field types/size and preserve existing profile schema |
| `users/{uid}/settings/preferences` | Language preference module: read/write language and update timestamp | YES | User-owned preference; constrain allowed language values and payload |
| `users/{uid}/data/{key}` | `js/firebase.js`, `js/firestore-listeners.js`: module snapshot read/write/listeners | YES | User-owned snapshots; allowlist keys, validate size/shape, avoid one unbounded growing document |
| `users/{uid}/ledger/{date}` | `js/ledger-engine.js`, `tools/daily-ledger.html`, `js/expense-engine.js`: daily ledger read/create/update; expense transactions also update date document | YES | Financial records; direct client writes currently permitted by broad owner rule. Need field/schema validation and idempotent server design for high-risk postings |
| `users/{uid}/ledgerPostings/{paymentId}` | `js/credit-payment-accounting.js`: transaction creates idempotency receipt alongside ledger update | YES | Financial idempotency receipt. Client-forgeable today under broad rule; protect/verify before trusted posting is moved server-side |
| `users/{uid}/resetArchives/{archiveId}` | `js/reset-engine.js`: archive header create/update/verify | YES | User-owned recovery metadata; constrain allowed status transitions and prevent forged verification claims |
| `users/{uid}/resetArchives/{archiveId}/ledger/{sourceDocumentId}` | `js/reset-engine.js`: copies ledger documents into archive | YES | User-owned financial archive; protect from cross-UID access and validate archive lineage |
| `users/{uid}/data/creditBookEntries` | `js/khata-reset.js`: customer Khata reset snapshot | YES | Financial/customer data; retain independent separation from Daily Ledger |
| `users/{uid}/ledger/{date}` + `users/{uid}/data/expenses` | `js/expense-engine.js`: Firestore transaction updates both global expense snapshot and daily ledger document | YES | Atomicity currently relies on client transaction; ensure candidate Rules preserve both writes |

### Field ownership decision table

| Field / group | Current writer evidence | Target ownership |
|---|---|---|
| `email` | Auth user data copied by client during first profile creation | Derive from verified Auth token or trusted backend; do not accept arbitrary email claims |
| `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`, `subscriptionEndsAt` | Root document / dashboard reads | SERVER_ONLY; client read-only |
| Payment status, payment references, referral credit, Admin claims/roles | No trusted server implementation established | SERVER_ONLY; deny client writes |
| `businessSetupRequired`, `businessSetupCompletedAt` | Business setup client writes | Constrained transition; decide whether backend should own completion marker |
| `storageQuotaBytes` | Client read in storage meter; assignment writer not found | SERVER_ONLY; Admin SDK/backend only |
| `settings/businessProfile`, `settings/preferences` | Authenticated owner | CLIENT_OWNED with schema, type, size and allowed-value validation |
| `data/{key}` business snapshots | Authenticated owner | CLIENT_OWNED with key allowlist and document-size/shape limits |
| `ledger/{date}`, `ledgerPostings/{paymentId}` | Client modules | FINANCIAL_SENSITIVE; current broad-rule model is not sufficient for tamper-resistant accounting; design trusted posting service before enforcement |
| `resetArchives/**` | Client reset workflow | OWNER_READ; archive creation/verification must be validated, and destructive restore operations require controlled workflow |

This matrix is a design target, not an implemented authorization policy. In particular, simply denying client writes to `ledger` or `ledgerPostings` would break existing Daily Ledger, Expense, Credit Collection, reset and recovery flows. A compatible trusted backend and migration plan are prerequisites.

## 13. Existing Firebase Console observations already recorded in the project tracker

The project tracker contains prior owner-provided Firebase Console screenshot observations:

- Email/Password and Google providers were shown enabled; Phone provider was not shown enabled.
- App Check was shown in Monitoring with 0% verified and 100% unverified requests at the time of capture.
- Two Web App registrations were shown as not registered for an App Check provider.
- Authorized domains recorded: `localhost`, `kharchasaathi-main.firebaseapp.com`, `kharchasaathi-main.web.app`, and `kharchasaathi.in`.
- “Link accounts that use the same email” was shown selected. This is not a substitute for authenticated provider linking in the app.

These are dated screenshot observations, not a fresh live Console read in this session. Recheck the active project and current settings before any change. Do not turn on App Check enforcement until legitimate app traffic has valid attestations and a rollback plan.

## 14. Phase 01 exit assessment

**Phase 01 is NOT COMPLETED.** Repository audit and documentation are substantially recorded, but the phase exit criteria are not met because:

1. The root user document and sensitive financial collections remain client-writable under the broad UID rule.
2. No trusted backend/Admin SDK implementation was found in the audited repository paths to own trial, subscription, payment, quota, Admin or ledger-posting writes.
3. Restrictive Rules cannot safely be deployed until those write paths are migrated and every current business module is tested.
4. App Check Web App registration/valid-token telemetry and current Firebase Console settings require owner-side live verification.
5. Storage, API restrictions, IAM, secrets, Functions/Workers and backup configuration require live Console/backend verification.
6. The existing four Rules tests do not cover protected fields, all real paths, queries, archive operations, Admin claims or module regression.

### What can be completed without production approval

- Repository source inventory and ownership matrix.
- Candidate Rules design and expanded emulator tests in an isolated branch/project.
- Backend architecture proposal and migration plan.
- Firebase Console verification checklist with exact screenshots/settings to inspect.
- Full test and rollback plan.

### What remains blocked / approval-gated

- Creating/deploying production backend resources or Admin claims.
- Changing production Firestore Rules, App Check enforcement, API restrictions or IAM.
- Changing Firebase Auth providers or user verification flow.
- Migrating existing users' entitlement/financial data.
- Deleting test accounts or changing production data.

Do not label Phase 01 complete until the blockers above are resolved, the emulator and module regression suites pass, the owner approves the exact production diff, and post-deployment live smoke tests are evidenced.
