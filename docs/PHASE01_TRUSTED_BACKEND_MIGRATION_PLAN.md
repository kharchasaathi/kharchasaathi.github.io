# KharchaSaathi — Phase 01 Trusted Backend & Security Rules Migration Plan

**Date:** 2026-12-05  
**Repository:** `kharchasaathi/kharchasaathi.github.io`  
**Base branch:** `main`  
**Scope:** Design and isolated validation plan only. This document does not authorize production changes.

## 1. Decision summary

The current application uses Firebase Authentication and direct browser Firestore writes. The current Firestore Rules scope access to `users/{uid}/**` and require `request.auth.uid == userId`. This provides UID isolation, but it does not protect trusted fields within a user's own document or make client-written financial records tamper-resistant.

**Do not replace the current Rules with a restrictive guessed allowlist yet.** Current modules write user profile/onboarding fields, module snapshots, ledger documents, expense records, payment idempotency receipts, and reset archives directly from the browser. A blanket deny would break existing workflows and may strand existing users.

The safe target is a staged hybrid:
1. Keep owner-scoped direct access only for explicitly user-owned profile/preferences and business snapshot data.
2. Move trusted entitlement, Admin, payment, quota, and high-integrity financial posting operations to authenticated server endpoints using Firebase Admin SDK.
3. Validate UID, token, role, payload schema, ownership, idempotency and allowed state transitions on the server.
4. Introduce restrictive Rules only after compatibility tests prove every existing feature still works.

## 2. Evidence from current source review

The following are repository observations, not proof of deployed Firebase Console state:

- `firestore.rules` currently grants read/write below `users/{userId}/**` when the signed-in UID matches `userId`, and denies other paths.
- `js/firebase.js` creates `users/{uid}` from the browser with `email`, `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`, `businessSetupRequired`, and `createdAt`.
- `js/firebase.js` initializes a 14-day trial. Preserve this behavior; do not change the duration as part of Phase 01.
- `js/business-setup.js` writes onboarding profile data and updates onboarding completion state.
- `js/ledger-engine.js` writes daily ledger documents directly and calculates balances in the browser.
- `js/expense-engine.js` uses a client Firestore transaction to update both `users/{uid}/data/expenses` and `users/{uid}/ledger/{date}`.
- `js/credit-payment-accounting.js` writes ledger posting/idempotency receipts from the client.
- `js/reset-engine.js` writes reset archive metadata and archived ledger documents from the client.
- `js/storage-usage.js` reads a per-user storage quota field; a trusted assignment path was not identified in the reviewed callers.

These source findings must be rechecked when implementation starts, because the source may change.

## 3. Target ownership model

| Data / operation | Target owner | Client capability | Server responsibility |
|---|---|---|---|
| Verified email identity | Firebase Auth / server-derived | Read own profile | Derive identity from verified ID token; never trust submitted UID/email |
| Business profile | User | Read/write own allowed fields | Validate schema, types, lengths and size |
| Preferences / language | User | Read/write allowed values | Enforce allowlist and payload bounds |
| Business snapshots `data/{key}` | User, constrained | Read/write approved snapshot keys | Enforce key allowlist, payload shape and size limits |
| `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`, `subscriptionEndsAt` | Trusted backend | Read only | Initialize trial, reconcile subscription and enforce state transitions |
| Payment/refund/provider references | Trusted backend | Read own safe status | Verify provider signatures and payment state; idempotent processing |
| Admin roles / claims | Trusted Admin process | No self-assignment | Grant/revoke through controlled Admin SDK process only |
| `storageQuotaBytes` | Trusted backend/Admin | Read only | Set plan quota and validate usage server-side |
| Daily ledger postings | Trusted posting service for high-integrity totals | Read; submit business action | Validate action, calculate authoritative posting, enforce idempotency |
| `ledgerPostings/{paymentId}` | Trusted posting service | Read safe receipt only | Create immutable idempotency receipt atomically with posting |
| Reset archives | User request + trusted validation | Initiate and read own archive | Validate archive lineage/status; protect restore workflow |

The target model must retain legitimate owner access to business data and historical records. It must not delete or reshape existing customer, sales, stock, ledger, Khata, expense, service or GST/tax data.

## 4. Backend architecture to evaluate

No Functions, Cloud Run service or Worker implementation was found in the reviewed repository paths. This does not prove that no external backend exists. Before choosing a runtime, inspect Firebase Console, connected repositories, billing and IAM.

Preferred first-party candidate: Firebase Cloud Functions (or an already-operated trusted backend if one exists). Use Firebase Admin SDK only in a trusted server environment. Never bundle Admin credentials or service-account private keys in browser assets or Git.

Candidate callable/HTTP operations (names are proposals, not existing APIs):

- `ensureAccountEntitlements`: idempotently initialize a missing user entitlement record after verified Auth; preserve existing UIDs and 14-day trial behavior. Must not reset an existing trial.
- `getAccountEntitlements`: return a safe entitlement view for the authenticated UID.
- `applyVerifiedPaymentEvent`: verify provider signature, amount, currency, order mapping and event idempotency before changing subscription state.
- `adminSetEntitlement`: Admin-only operation protected by verified custom claims and server authorization; audit actor, reason and timestamp.
- `postLedgerAction`: accept a typed business event (sale/collection/expense/withdrawal/etc.), validate it, derive UID/date/amount server-side where appropriate, and atomically persist the posting and idempotency receipt.
- `createResetArchive` / `restoreResetArchive`: only if source review confirms a server-side migration is needed; preserve the existing reset UX and require explicit confirmation for destructive restore.
- `getStorageQuotaStatus`: return server-computed plan allowance and measured usage; never trust a client-submitted quota.

Every endpoint must:
- Verify Firebase ID token and derive UID from token, not request payload.
- Apply App Check where supported after legitimate clients are registered and monitored.
- Validate exact schema, allowed enum values, amount bounds, document size and request size.
- Apply per-user rate limits and abuse controls.
- Use transactions/batched writes where atomicity is required.
- Require idempotency keys for retried payment and ledger operations.
- Return safe errors without leaking secrets or other users' data.
- Emit structured audit events without logging OTPs, tokens, payment secrets or sensitive customer data.

## 5. Financial migration — do not break existing accounting

Current source has multiple coupled writes. In particular, expense creation updates a global expense snapshot and a date-specific ledger document in one client transaction, then calls `updateLedgerField("expensesTotal", amount)`. If that second operation fails, expense details may already be saved while the ledger total is not updated. Credit collection and sales paths also need a complete event-to-ledger audit before migration.

Before moving writes:
1. Map each sale, credit sale, collection, partial payment, expense, deletion, withdrawal, service and GST/tax action to every Firestore document it changes.
2. Record current calculations and date selection rules.
3. Record duplicate/retry behavior and current idempotency identifiers.
4. Define a canonical immutable business event and deterministic posting ID.
5. Design atomic posting/reversal/reconciliation behavior for partial failure.
6. Compare old and new ledger totals against isolated fixture data.
7. Provide a one-way migration and rollback plan before any live data migration.

Do not silently recalculate, rewrite, delete, or backfill historical ledger entries. Daily Ledger and Customer Credit Khata Book remain separate modules.

## 6. Firestore Rules migration sequence

### Stage A — preserve baseline and characterize writes
- Freeze a known main SHA for the implementation branch.
- Inventory every Firestore get/list/create/update/delete path, query, transaction, batch and listener.
- Include nested collections, reset archives, referrals, subscriptions, support and any Admin paths actually found.
- Record the exact client-writable fields and data shape for every path.

### Stage B — server implementation in isolation
- Build backend code in a separate feature branch and isolated Firebase project/emulator.
- Add emulator tests for token identity, role enforcement, invalid payloads, cross-UID access, immutable fields, idempotency, replay, duplicate delivery and failed writes.
- Do not add production secrets or service-account keys to repository files.

### Stage C — compatibility client migration
- Migrate one operation at a time behind a compatibility adapter.
- Preserve the current UI and existing Firestore data format until verified.
- Ensure old clients fail safely or receive a controlled upgrade path before tightening Rules.
- Test account switching, logout, multi-device and offline/reconnect behavior.

### Stage D — candidate least-privilege Rules
- Allow only authenticated owner reads and writes to explicitly user-owned paths/fields.
- Deny client writes to entitlement, payment, Admin, quota and server-owned financial posting fields.
- Ensure backend Admin SDK access is governed by IAM and server authorization; Firestore Rules do not protect Admin SDK writes.
- Test both positive and negative cases using isolated accounts.

### Stage E — release gate
- Present exact Rules diff, backend deployment plan, IAM requirements, emulator logs, module regression results, backup evidence and rollback steps.
- Obtain explicit owner approval.
- Deploy to the exact verified Firebase project only after approval.
- Run post-deployment smoke tests and record commit SHA, deployment run ID and evidence.

## 7. Minimum emulator and integration test matrix

| Test | Expected result |
|---|---|
| Unauthenticated read/write | DENY |
| User A reads/writes own approved profile/preferences | ALLOW |
| User A reads/writes User B data | DENY |
| Client creates or edits own plan/trial/subscription status | DENY |
| Client assigns own Admin claim/role | DENY |
| Client edits storage quota | DENY |
| Trusted backend initializes a new account once | ALLOW; no trial reset on repeat |
| Verified backend payment webhook replay | One subscription transition only |
| Normal user invokes Admin operation | DENY |
| Expense create/delete with injected failure | No inconsistent totals; recoverable/idempotent |
| Duplicate collection/payment request | One financial posting |
| User reads own ledger and reset archive | ALLOW |
| User accesses another UID's ledger/archive | DENY |
| Existing Stock/Sales/Khata/Services/Expenses/Withdrawals/Tax modules | PASS with no data loss |
| Account switch and logout | No previous user's data remains visible or writable |
| App Check invalid/missing token in staged enforcement | Expected deny only after valid clients are registered |

## 8. App Check, API, Storage, IAM and secret verification

Repository absence is not evidence of Console absence. Owner-side verification must confirm:
- Exact Firebase project ID and active production app registrations.
- App Check provider registration for every Web App and valid-token telemetry before enforcement.
- Storage Rules, upload/download callers, file size/content type constraints and UID isolation if Storage is used.
- Google API key restrictions, authorized domains, OAuth client settings and exposed API surface.
- Cloud Functions/Run/Workers, runtime service identities, least-privilege IAM and audit logs.
- Secret Manager/environment secrets and rotation; no provider credentials in frontend bundles or Git history.
- Billing alerts, backups, restore tests and incident response contacts.

Do not enable App Check enforcement or change API restrictions based only on a screenshot or source review. Verify production traffic and rollback first.

## 9. Explicit non-goals and protected behavior

- No rebuild of KharchaSaathi and no removal of existing modules.
- No Firebase UID changes or account recreation.
- No changes to existing 14-day trial duration.
- No production Firestore Rules/Auth/App Check/API/IAM changes in this design task.
- No deletion, rewrite or migration of user data.
- No production payment provider selection or credential setup.
- No merging or deployment without owner approval.
- No claim that GitHub CI PASS proves production Firebase security.

## 10. Phase 01 exit criteria

Phase 01 may be marked COMPLETED only when all of the following have evidence:
1. Full Firestore read/write/query/listener/transaction inventory is reviewed against the current main source.
2. Field ownership matrix is implemented and compatibility gaps are resolved.
3. Trusted backend authorization and server-owned fields are implemented and tested.
4. Candidate Rules pass expanded emulator tests, including two-account isolation and every real module path.
5. Financial event migration passes idempotency, failure-recovery and reconciliation tests.
6. App Check, Storage, API restrictions, IAM, secrets and backup settings are verified in the active Firebase project.
7. All existing business modules pass regression tests with preserved test data.
8. Exact production diff, backup, rollback and smoke-test plan are approved by the owner.
9. Approved deployment and post-deployment verification evidence are recorded.

**Current decision: BLOCKED / NOT COMPLETED.** This is a migration design and execution plan, not a production security fix.

## 11. Admin access model — owner-managed email allowlist

### Requested product behavior

- The Admin entry point must be a small floating icon at the bottom-right of the dashboard, not a prominent item in the normal user navigation or a control that overlaps the user-facing content.
- Selecting it opens a dedicated Admin sign-in screen/modal. The icon's visibility is not an authorization control.
- The owner has explicitly approved exactly one initial Admin email: `abidalimohammad94@gmail.com`. No other email is approved or enabled. Add further emails only after the owner explicitly supplies and approves each address.
- Every allowlisted email maps to its own Firebase Authentication UID and its own `users/{uid}` data namespace. Admins must never see, query, export or modify another Admin's business data by virtue of Admin status.
- Admin access bypasses customer trial/subscription gating and provides the app's paid features without a subscription. This is an entitlement exemption, not cross-user data access.
- The current 14-day customer trial remains unchanged for ordinary users.

### Credential and storage security

The requested shared password `admin123` is weak and must not be used in production. Do not commit plaintext passwords, password hashes, or the Admin email list into this public GitHub Pages repository, browser JavaScript, HTML, Firebase Remote Config, or any downloadable client file. A file under this public repository is not a private backend file.

Target storage:
- Keep the Admin email allowlist in a private backend-only configuration file or server-controlled database collection, outside the public static hosting tree. Changes require owner authorization and an audit record.
- Keep the shared Admin password as a Secret Manager secret (or equivalent backend secret), never in source control. If password verification is implemented locally by the backend, store only a modern salted password hash (Argon2id/scrypt) and compare server-side. Never return the secret/hash to the browser.
- Prefer individual Admin credentials with MFA/passkeys. If the owner still requires one shared password, explicitly accept the risk that compromise of one Admin credential affects every allowlisted Admin; enforce strict rate limits, lockout/backoff, audit alerts and periodic rotation.
- The email must be verified and match the allowlist exactly after normalization. Do not trust a client-supplied email, hidden button, localStorage flag, or Firestore field to grant Admin privileges.

### Authentication and authorization flow

1. Admin enters email and password in the dedicated Admin sign-in view.
2. A trusted backend verifies the password secret, verifies the email is allowlisted and verified, and applies abuse/rate-limit controls.
3. Backend issues a Firebase custom token for that exact user's existing UID (or securely links an existing Auth identity without replacing its UID). Admin custom claim is assigned only by Admin SDK on the trusted backend.
4. Client signs in using the custom token and obtains entitlement state from a trusted server-owned record.
5. Server-side authorization checks the Admin claim on every privileged operation. Firestore Rules deny clients from writing Admin claims, plan, trial, subscription or other trusted fields.
6. For Admin users, the server creates/maintains an entitlement exemption such as `accountType: "admin"` / `subscriptionExempt: true`; do not create a customer trial or paid subscription record for them. The precise schema must be finalized against current entitlement checks before implementation.
7. Data reads/writes remain UID-scoped. An Admin dashboard may manage only the signed-in Admin's own business data unless a separately designed, explicitly authorized support workflow is approved. No Admin-to-Admin data access.

### UI placement and accessibility

- Fixed bottom-right floating Admin icon, with safe-area spacing on mobile and enough z-index to remain reachable without covering critical controls.
- Small neutral icon, accessible label/title "Admin login", keyboard focus, visible focus state and adequate touch target.
- Keep the normal user Login/Signup flows unchanged. Do not expose an Admin tab inside the ordinary user navigation.
- The Admin icon may be visible to all visitors; only backend authentication grants access. Do not rely on hiding it.

### Required tests

- Non-allowlisted email + correct shared password: DENY.
- Allowlisted email + wrong password: DENY.
- Allowlisted but unverified email: DENY until verified.
- Allowlisted email + correct credential: Admin claim issued for that UID only.
- Admin account receives no 14-day trial and no subscription payment prompt.
- Ordinary user still receives the existing 14-day trial.
- Admin A cannot read/write Admin B's profile, business snapshots, ledger, Khata, sales, stock, expenses, reset archives or exports.
- Normal user cannot grant itself Admin, alter allowlist, set subscription exemption or invoke Admin endpoints.
- Repeated failures, credential stuffing and distributed attempts trigger rate limits and alerts without locking out unrelated ordinary users.
- Account switching/logout clears prior Admin state and cached data.

### Approval gates

No Admin login code, production Admin account, password secret, allowlist file, Firebase custom claim, Rules, or production configuration is created/changed by this design update. Before implementation, owner must approve the credential model (shared password risk versus individual credentials), confirm which emails are actually enabled, and approve the private backend runtime/secret storage. Never add `admin123` as a production password.


## 12. Revised Admin onboarding — Google email proof, personal password and passkeys

This section supersedes the earlier shared-password login proposal in Section 11. The owner has selected individual Admin passwords created by each approved Admin. Do not implement a shared `admin123` password.

### Owner-controlled invitation allowlist

- The private backend allowlist currently contains exactly one approved address: `abidalimohammad94@gmail.com`.
- No other address is authorized unless the owner explicitly provides and approves it.
- Store the allowlist in a private backend-controlled configuration store/file outside this public GitHub Pages repository. Only the trusted backend can read or change it. Record who added an address and when.
- The allowlist means "eligible to register as Admin"; it does not itself create an account or grant a session.

### Admin sign-up flow

1. User opens the floating bottom-right Admin icon and chooses **Admin Sign Up**.
2. User enters the email address.
3. Backend checks the normalized address against the private allowlist. If absent, show the exact user-facing message: **"Your email is not registered as an admin."** Do not disclose which addresses are on the allowlist.
4. If eligible, use Google Sign-In / OAuth to let the user select and authenticate the Google account on their device. Request only the minimum identity scopes needed (email and basic profile). Verify the Google ID token on the trusted backend: issuer, audience/client ID, signature, expiry, subject, and verified email claim. The authenticated Google email must match the allowlisted email. Do not treat a typed email, browser Gmail account picker, or unverified client response as proof.
5. If Google identity does not match the approved email, deny registration. Do not create an Admin account.
6. After successful email proof, show **Create password** and **Re-enter password** fields. Validate equality and a strong password policy; never log or expose the password.
7. Create/link the Firebase Authentication identity securely. Preserve an existing UID if the approved email already has a legitimate account; do not create duplicate UIDs or link identities based only on matching email text. The trusted backend assigns the Admin custom claim only after allowlist and Google verification succeed.
8. Show a success confirmation and allow the Admin to sign in. Do not create a customer trial or subscription for this Admin.

Google Sign-In verifies control of the Google account without sending an OTP. It is not a guarantee that the user's device is malware-free. If a Google account has no verified email claim, registration must fail safely.

### Admin login and password recovery

- Admin signs in using the registered email and the personal password they created. The backend/Firebase Auth verifies credentials; authorization still requires the server-assigned Admin claim and current allowlist status.
- **Forgot password** uses Firebase Authentication's email password-reset action link (or an equivalent signed, expiring email link). No SMS OTP, WhatsApp OTP or email OTP is used for Admin password recovery.
- Reset links must be single-use/short-lived according to provider behavior, and success/failure responses must not reveal whether an arbitrary email is registered. Rate-limit reset requests.
- Admin notification emails (security alerts, account changes, service notices) go to the verified Google email. Provide unsubscribe/preferences only for non-essential notices; security-critical notices remain deliverable as legally permitted.
- Do not use the Admin's Gmail OAuth access token to read inbox contents or send mail as the Admin. The app only needs verified identity and a destination address for notifications.

### Fingerprint / biometric login

- Support passkeys / WebAuthn where browser, Android/iOS device and platform authenticator support it. The device may unlock the passkey using fingerprint, face recognition or device PIN.
- The website/backend must never collect or store fingerprint/face images or biometric templates. The device's authenticator performs local biometric verification; the server receives a cryptographic passkey assertion.
- Offer password login as recovery/fallback and provide a way to revoke lost-device passkeys after re-authentication.
- Passkeys are an optional follow-on after the basic email-proof + personal-password flow is secure and tested.

### Admin privileges and isolation

- Each Admin maps to one Firebase UID and only that UID's `users/{uid}` data. Admin status removes trial/subscription payment gating for that account, but does not grant access to another Admin's data.
- Admin users receive no 14-day customer trial; ordinary customer trial behavior remains 14 days and unchanged.
- Every privileged server endpoint verifies the Firebase ID token, Admin custom claim, allowlist status, and UID ownership. Client-side flags/localStorage are never authorization.
- Firestore Rules prevent clients from modifying Admin claims, allowlist, subscription/trial entitlement, or other trusted fields.

### Security and acceptance tests

- Allowlisted address + matching Google verified identity: proceed to password creation.
- Non-allowlisted address: show exactly "Your email is not registered as an admin." and create no account.
- Typed allowlisted email but different Google account: DENY.
- Google token invalid, expired, wrong audience/issuer, or email not verified: DENY.
- Password fields mismatch or fail policy: do not create account.
- Successful registration creates/links exactly one UID and server-issued Admin claim.
- Forgot-password sends an email action link only; no OTP is sent.
- Admin login and password reset are rate-limited and do not leak account existence.
- Passkey works on supported devices; unsupported devices retain password fallback; lost passkey can be revoked securely.
- Admin A cannot access Admin B's profile, business data, ledger, Khata, sales, stock, expenses, archives or exports.
- Admin has no trial/subscription paywall; ordinary users retain their existing 14-day trial.
- Logout/account switching clears cached data and passkey/session state appropriately.

### Implementation boundary and approval

This is an approved product design, not proof of implementation. No live Admin account, allowlist secret store, Auth provider setting, custom claim, password, passkey, Firestore Rule, email provider or production configuration has been changed by this documentation update. Implementation must first verify the existing Firebase Auth provider configuration and current user/UID migration behavior, then be delivered in isolated stages with emulator tests and explicit owner approval before production rollout.
