# Phase 01 — Firebase Security & Backend Audit

## Current reference · 19 December 2026

The [32-item register](PHASE01_EXECUTION_CHECKLIST.md) supersedes historical status statements. #124 fixes bodyless authorization requests, checks the active account and current allowlist, limits invitation attempts, protects root metadata, preserves UIDs after claim errors, and blocks unsafe partial hydration. #128 is the approval-dependent write-window proposal. #130 adds opt-in private file handling and legacy URL and identity checks. Production is unchanged.

The following dated #123 audit is preserved from [891f0b1](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/891f0b1a670af0e8d453c0655ce122f077125d4a/docs/PHASE01_FIREBASE_SECURITY_AUDIT.md). It supplements the #95 and #96 design history. The original #124 notes follow it.

## Historical #123 audit addendum — 2026-12-17

This addendum supersedes stale Phase 01 observations in earlier sections and older draft PRs. It does not mark Phase 01 complete.

### Live GitHub baseline

- Repository: `kharchasaathi/kharchasaathi.github.io`; default branch: `main`.
- Latest main commit observed: `eba9b7f2284316efd7f2a31b3533806bf16a2afe`.
- PR #122 is merged and closed; its merge SHA is the current main SHA. Phase 00 remains COMPLETED; do not reopen it.
- Latest push workflow returned for this exact main SHA: Firebase Hosting run [#49854435970](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49854435970), SUCCESS. Its only job was `deploy_production`. This is Hosting deployment evidence only, not a Firestore Rules deployment, business-module validation, or authenticated live UI verification.
- The PR #122 closeout required `validate-business-modules` and its closeout evidence recorded success. No new `validate-business-modules` or Firestore Rules Emulator run on the exact current main SHA was surfaced in this live audit. Historical Rules Emulator run #49401210574 passed on its tested earlier commit; do not present it as a current-main test.
- Branch search returned 126 branches across its pages. The branch inventory includes legacy names such as `chore/staging-environment-bootstrap`, `staging/kharchasaathi-firebase-bootstrap-2026-12-15`, and staging/hosting feature branches. Their existence is not a reason to create or deploy staging; no staging work is authorized in the current pre-launch scope.
- PR #95 and #96 remain OPEN / DRAFT and are based on an old main base SHA `587c50097832a40289a5ba8a51256c9a7adb0a21`; GitHub reports `mergeable=false`. Do not merge them as-is. Their documentation is useful historical input but contains stale claims corrected below.
- PR #97 (Google-verified Admin enrollment/login) is MERGED; merge SHA `b67c7f97ac91d62a0740b32990d469e8468c94e5`.
- PR #103 remains OPEN / DRAFT (Cloudflare Email OTP). It belongs to Phase 03 and is not to be merged/deployed as part of Phase 01.
- PR #122 is MERGED / CLOSED. PR #98, #100 and #102 are merged historical work; preserve their current code and regression-test as appropriate.

### Current Firestore Rules source — main

Source file `firestore.rules`, blob SHA `2856b0e361659223a878efd1ab0a63fd9fb240fe`:

- `users/{userId}`: owner UID may read and write the entire root document.
- `users/{userId}/storageObjects/{objectId}`: owner may read; all client writes denied.
- Other nested collections under `users/{userId}`: owner UID may read/write, except `storageObjects`.
- Catch-all outside the user namespace denies read/write.

Positive finding: UID boundary and default-deny catch-all are present in source. The storage metadata exception is also present.

**Critical finding SEC-01 — root profile mixes client-owned and server-owned fields.** The root rule still permits a user to change their own entitlement fields, including `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`, and other root fields. The dashboard reads `plan`, `trialEndsAt`, `subscriptionActive`, and `subscriptionEndsAt` from this client-writable document when deciding access. `tools/business-dashboard.html` also still contains `const DEV_MODE = true`, which bypasses expired-trial blocking. This is a launch-blocking entitlement integrity gap, not evidence that anyone has exploited it.

Do not deploy a guessed root-field allowlist. First complete the full root-field and write-call inventory, preserve onboarding/profile behavior, and implement a trusted entitlement write path. The existing 14-day trial behavior must remain unchanged until the separately approved Phase 07 decision.

### Current test coverage

`tests/firestore.rules.test.mjs` currently contains six tests:
1. Unauthenticated user-data read/write denied.
2. Own profile and module snapshot access allowed.
3. Cross-user document access denied.
4. Unapproved top-level collections denied.
5. Own storage metadata read allowed and client write denied.
6. Cross-user storage metadata read denied.

Gaps: root entitlement tampering; server-owned Admin/role/phone-verification/payment fields; nested ledger and ledgerPostings paths; resetArchives; actual application query/list patterns; all current module read/write paths; privilege escalation; token expiry/revocation; and module regression under candidate least-privilege Rules.

No current-main Rules test run was established in this audit. Historical run #49401210574 is not a substitute.

### Admin backend — correction to stale PR #95/#96 notes

Earlier draft notes say no trusted Admin implementation was found. That statement is now superseded:

- PR #97 is merged.
- `functions/index.js` includes `checkAdminInvitation` and `activateAdminAccount`.
- `functions/admin-policy.js` normalizes and checks the private allowlist, verifies Google identity context and linked providers, and builds Admin claims.
- `activateAdminAccount` checks the authenticated UID, verified email, Google provider and linked password provider, then uses Firebase Admin SDK `setCustomUserClaims`.
- `admin.html` implements the separate Google-verified Admin enrollment and password login UI.
- Privileged storage callables check the server-issued `admin` custom claim. The dashboard also checks the Admin claim rather than trusting a client-set profile flag.

This is evidence that Admin code exists in the repository; it is **not** evidence that the Functions are deployed, their secrets are configured, or the Admin flow has passed live end-to-end testing. `js/security.js` reauthentication remains account verification, not Admin authorization by itself.

### Firebase Spark compatibility — hard constraint

- `firebase.json` declares a Functions source and Node.js 22 runtime; `functions/package.json` and `functions/index.js` contain Firebase Functions v2/Admin SDK code.
- Official Firebase documentation states Cloud Functions for Firebase requires the Blaze plan and Spark projects cannot deploy new or existing Cloud Functions. See [Firebase Cloud Functions FAQ](https://firebase.google.com/docs/functions/faq-and-troubleshooting) and [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).
- Owner decision remains **Firebase Spark — no Blaze upgrade**. Therefore do not treat the repository Functions code as a deployable trusted backend until its live deployment state is verified. Do not ask the owner to upgrade.
- A Spark-compatible trusted backend design is required for the launch-critical Admin/entitlement operations. Cloudflare Workers are the owner-approved server-side direction where suitable. This Phase 01 design must remain separate from the Phase 03 Email OTP Worker; do not deploy, bind, or modify the historical D1 database as part of this audit.

### Authentication source findings

- Firebase browser configuration still targets `kharchasaathi-main`; Email/Password is used by the normal login page.
- Current `login.html` exposes Email/Password only; no Google Sign-In control or Forgot Password link is present in that page. `reset-password.html` exists, and `js/login-utils.js` has a reset helper, but the login UI does not expose it.
- The dedicated `admin.html` page uses Google Sign-In and links the password credential for Admin enrollment.
- `js/firebase.js` uses an Auth state listener, enforces email verification for ordinary accounts, clears in-memory business arrays on sign-out, and hydrates data for the current UID. `js/login-utils.js` also contains an Auth listener/helper set; script inclusion and duplicate-listener effects need a complete page-by-page check.
- Account deletion, invalid/expired-token behavior, provider-linking recovery, and account-switch regression have not yet been fully verified.
- Owner-provided Firebase Console screenshots from 2026-12-16 are historical screenshot evidence: Email/Password and Google were enabled; do not claim fresh live Console verification.

### App Check, callable functions and secrets

- No App Check initialization was found in the reviewed browser source.
- Current Functions callable definitions reviewed use `enforceAppCheck: false`, including Admin, OTP and storage callables. Some operations still require Firebase Auth and server-side claim checks; App Check is an additional abuse-resistance layer, not a replacement for authorization.
- Owner screenshot evidence recorded in Phase 00 showed App Check Monitoring, 0% verified / 100% unverified, with two Web Apps not registered at capture. This is not a current live API read.
- Do not enforce App Check until the correct Web App ID(s) and provider are confirmed, client initialization is added, and legitimate traffic is verified.
- Server-side credentials are declared using Functions `defineSecret`; their live configuration and runtime availability are NOT VERIFIED. The Firebase browser API key is public client configuration, not a private secret; its API restrictions still require review. No complete Git-history secret scan or live Secret Manager audit was completed.

### XSS / unsafe DOM audit

- Search identified dynamic HTML sinks in `js/credit-book.js`, `js/collection.js`, `js/stock.js`, `js/types.js`, `js/wanting.js`, `js/service.js`, `js/sales.js`, `js/storage-usage.js`, and other UI files.
- Reviewed Customer Khata output uses escaping for customer/business fields in the inspected render/print paths; Stock uses `escapeStockText` for item fields. This is bounded source evidence, not a completed whole-repository XSS audit.
- Every sink and its source values must be checked. Do not mark XSS PASS based only on finding an escaping helper in selected modules.

### Phase 01 status and remaining work

Status: **AUDITING / BLOCKED — NOT COMPLETED**.

Completed in this audit cycle:
- Latest main SHA, PR disposition, branch inventory and latest exact-main workflow checked.
- PR #95/#96/#97/#103/#122 reviewed; stale Admin claims in #95/#96 corrected.
- Current Firestore Rules source and six existing tests reviewed.
- High-risk root entitlement write gap and dashboard DEV_MODE bypass identified.
- Existing Admin custom-claim code located and reviewed at source level.
- Spark/Cloud Functions deployment incompatibility confirmed from official Firebase documentation.
- Initial Auth, App Check, XSS sink and secret-handling source review completed.

Remaining:
1. Full root-field and all Firestore read/write/query/transaction/listener inventory.
2. Map every trusted field and every client caller; preserve all existing module writes.
3. Verify actual published Production Firestore Rules revision and active Firebase project in Console.
4. Verify Firebase Auth settings, app IDs, App Check registration/telemetry, Functions deployment status and Secret Manager configuration in Console.
5. Complete page-by-page Auth flow, account switching, provider linking, deletion and invalid/expired-token audit.
6. Complete whole-repository XSS/unsafe DOM and Git-history secret scan.
7. Design a Spark-compatible trusted backend for Admin and entitlements without Blaze; review Cloudflare Worker suitability and Firebase token/claim strategy.
8. Add emulator tests for protected fields, Admin privilege, all real nested paths and two-UID isolation.
9. Build candidate Rules only after the full compatibility inventory; do not deploy them.
10. Present exact proposed production diff, compatibility risk, tests and rollback plan for explicit owner approval.

### Production safety boundary

No Production Firestore Rules, Auth settings, App Check enforcement, Functions deployment, Worker deployment, D1 binding, secrets, IAM, billing, user accounts, UIDs or business data were changed during this audit. No staging environment was created or used. No Firebase Blaze upgrade is authorized.

**Next exact action:** complete the Firestore root-field and client-write inventory, then prepare the Spark-compatible trusted-backend design and emulator test matrix. Phase 02 and Phase 03 implementation must not start before Phase 01 exit criteria pass.


### Interim Firestore path and write-caller inventory — 2026-12-17

The following paths are confirmed in current `main` source. This is an initial source-backed inventory, not yet a complete operation/query/transaction inventory.

| Firestore path | Current callers / operations found | Security and compatibility note |
|---|---|---|
| `users/{uid}` | `js/firebase.js` creates root profile/trial fields; `js/business-setup.js` updates `businessSetupRequired` and `businessSetupCompletedAt`; `functions/index.js` writes Admin and verification fields using Admin SDK | Mixed client-owned and server-owned fields. Current owner-write rule is too broad. |
| `users/{uid}/data/{key}` | `js/firebase.js` `cloudSaveDebounced`; `js/firestore-listeners.js`; `js/reset-engine.js`; `js/expense-engine.js`; `js/khata-reset.js` | Existing module snapshots and reset writes are client-side. Preserve compatibility; do not deny writes until every caller is migrated. |
| `users/{uid}/settings/businessProfile` | `js/business-setup.js` writes; `js/invoice.js` reads | User-owned business profile/settings. Validate fields and maintain onboarding/invoice behavior. |
| `users/{uid}/ledger/{date}` | `js/ledger-engine.js`, `js/expense-engine.js`, `js/credit-payment-accounting.js`, `tools/daily-ledger.html`; reset engine archives/deletes ledger docs | Financial writes are currently browser-originated. A blanket server-only rule would break current modules. |
| `users/{uid}/ledgerPostings/{paymentId}` | `js/credit-payment-accounting.js` creates idempotency receipts in a client transaction; `js/storage-usage.js` reads/counts | Receipts are currently client-writable under broad nested rule. Protecting them requires a compatible trusted posting path and regression tests. |
| `users/{uid}/resetArchives/{archiveId}` and `.../ledger/{sourceDocumentId}` | `js/reset-engine.js` creates archive metadata, copies ledger documents, verifies and deletes live ledger docs | Reset archive is client-written today. Preserve reset safety and explicit owner confirmation; do not tighten without migration. |
| `users/{uid}/storageObjects/{objectId}` | `js/object-storage.js` reads/list metadata; Functions callables create/finalize/delete metadata | Current Rules correctly permit owner read and deny client writes. Live provider configuration and Functions deployment are NOT VERIFIED. |
| Server-managed top-level collections | `functions/index.js` uses Admin SDK for `_adminEnrollmentThrottle`, `_phoneOtpChallenges`, `_verifiedPhoneRegistry`, `_phoneOtpIpThrottle`, `_emailOtpChallenges`, `_emailOtpIpThrottle` | These are server-side paths; Admin SDK bypasses Firestore client Rules. No client access should be added. |

### Root-field ownership evidence found so far

- Client initialization in `js/firebase.js`: `email`, `businessSetupRequired`, `createdAt`, and for ordinary accounts `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive`.
- Client onboarding in `js/business-setup.js`: `businessSetupRequired`, `businessSetupCompletedAt`.
- Trusted Admin/verification code in `functions/index.js`: `accountType`, `subscriptionExempt`, Admin activation timestamp, phone/email verification fields.
- This confirms the root document needs field-level ownership rules. A final allowlist must be based on every remaining root read/write caller and existing account compatibility, not this partial list alone.

### Financial compatibility warning

`js/credit-payment-accounting.js` currently writes both `ledger` totals and `ledgerPostings` receipts inside a browser Firestore transaction. `js/expense-engine.js` also writes both the expense snapshot and daily ledger in a browser transaction. `js/reset-engine.js` performs archive/copy/delete operations from the client. These write paths are part of the existing financial behavior. Do not deny them or replace them piecemeal before a trusted backend adapter, idempotency/failure recovery, and module regression tests are ready.

**Inventory status remains IN_PROGRESS.** Remaining work includes a complete search for every get/list/query/batch/transaction/delete caller, all root fields and nested collections, and exact data shapes for each module.

---

## Historical record retained below

Audit updated: 2026-12-05
Repository audit baseline: `b601379f8553e4c53878778b24e8795ec395b582`
Current docs baseline: `f8687b091c5612801ea21a0f7234c31fd0a613e9`
Firebase project configured in source: `kharchasaathi-main`
Status: **AUDITING — PRODUCTION SECURITY FIXES NOT YET IMPLEMENTED**

> This audit combines repository inspection and owner-provided Firebase Console screenshots. Screenshots are observations at capture time, not a live API attestation of every deployed setting. No production Rules, Firebase settings, credentials, IAM permissions, secrets or user data were changed.

## 1. Repository evidence
- `.firebaserc`: default project `kharchasaathi-main`.
- `js/firebase.js`: browser Firebase config uses this project; initializes Auth and Firestore.
- `firebase.json`: declares Firestore Rules; no Storage Rules, Functions or App Check configuration declared in inspected source.
- `firestore.rules`: authenticated UID-scoped wildcard under `users/{userId}`, followed by default deny.
- `tests/firestore.rules.test.mjs`: four emulator tests cover unauthenticated denial, own-user access, cross-user denial and unapproved top-level denial.
- `.github/workflows/firestore-rules.yml`: Rules Emulator tests on relevant PRs/main pushes.
- `.github/workflows/firebase-firestore-rules.yml`: relevant main pushes run emulator tests then deploy Rules to configured project using GitHub OIDC.
- `login.html`, `signup.html`, `reset-password.html`, `verify-email.html`, `js/security.js`: current browser auth/security flow.
- Rules Emulator run #47290599993 PASS: https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599993 (historical baseline SHA `b601379f8553e4c53878778b24e8795ec395b582`).

## 2. Firebase Console evidence supplied by owner (2026-12-05)

### Firestore → Rules
Screenshot shows:
```javascript
match /users/{userId}/{document=**} {
  allow read, write: if request.auth != null
                     && request.auth.uid == userId;
}
match /{document=**} {
  allow read, write: if false;
}
```
Observation: authenticated user access is scoped to their own UID path; other paths default deny. The screenshot does not show public `allow read, write: if true;`. Still verify exact Firebase project, deployed Rules version and latest live Rules before any production change.

### App Check
- APIs tab: Cloud Firestore and Authentication displayed Monitoring.
- Both showed 0% verified requests and 100% unverified requests at screenshot capture.
- Apps tab: two Web Apps, `KharchaSaathi Web` and `kharchasaathi-web`, each showed Register and no attestation provider.
- Do not enable Enforcement yet. First match Firebase App IDs with source config, register the correct app(s), verify valid attestation traffic and test invalid/missing tokens. Roll out Enforcement only after safe monitoring.

### Authentication
- Users tab showed 12 accounts. Owner explicitly clarified these are testing accounts and old test accounts/data may be removed. Do not delete automatically; verify project and request explicit confirmation for a cleanup operation.
- Sign-in method: Email/Password Enabled; Google Enabled. Phone provider was not shown as enabled.
- SMS Multi-factor Authentication panel showed upgrade required. MFA is separate from first-time mobile number verification; do not assume it is required for the desired onboarding flow.
- Account linking setting: “Link accounts that use the same email” selected. Actual app linking must use Firebase's authenticated provider-linking flow; never merge based solely on a client-supplied email string.
- Authorized domains visible: `localhost`, `kharchasaathi-main.firebaseapp.com`, `kharchasaathi-main.web.app`, `kharchasaathi.in`.
- No current need for `www.kharchasaathi.in`. Product includes the main website and an Android app using the same Firebase backend/account identity; Android OAuth app configuration is separate from web authorized domains.
- Password policy, User actions, Blocking functions, User activity logging, Sign-up quota, SMS region policy and Fraud Defense are not yet inspected.

## 3. Findings and risks

### F01 — UID-scoped repository Rules (positive)
Repository source and screenshot show authenticated UID-scoped access and default-deny outside the user namespace. Existing emulator tests pass. This is positive evidence, not proof that every nested application data path and deployed Rules version is safe.

### F02 — User can write trusted subscription/trial fields in own root document (HIGH)
Repository Rules allow owner write across their `users/{uid}` tree. `js/firebase.js` creates root document fields including `plan`, `trialStartedAt`, `trialEndsAt`, `subscriptionActive` and `createdAt`. Client currently may attempt to change trusted entitlement fields.
Required: inventory all legitimate root fields and all read/write paths; move trial/subscription entitlement writes to trusted backend; deny client create/update of server-owned fields; add emulator tests before production Rules changes.

### F03 — Server-trusted Admin authorization missing (HIGH)
No `isAdmin`, `adminRole` or `customClaims` implementation found in inspected repository code search. Reauthentication in `js/security.js` proves control of the signed-in account, not Admin authority.
Required: establish owner-approved Admin identity out of band, assign Firebase custom claims only through trusted Admin SDK, and enforce claims in Rules/backend. Never use client-editable Admin flags.

### F04 — Authentication flow gaps
Repository audit found Email/Password signup and email verification; login UI did not show Google Sign-In; password reset page exists but Login did not link to it; no mobile OTP or Passkey/WebAuthn implementation found in inspected files. Console shows Email/Password and Google providers enabled. Console provider enablement does not prove app UI/flow integration. Align Login, Signup, Auth state, password reset and verification pages; preserve UIDs when linking providers.

### F05 — App Check integration not evidenced in repository
No App Check initialization/enforcement found in inspected app files. Console screenshot confirms Monitoring with 0% verified / 100% unverified for Firestore/Auth and two unregistered web apps. Match app IDs and configure before enforcement.

### F06 — Storage/backend/API restrictions not yet verified
No Storage Rules file or Cloud Functions configuration was found in inspected repository tree. This does not prove external backend resources are absent. Inspect Firebase Storage, Google API key restrictions, Functions/Workers, service accounts, secrets and deployed endpoints.

### F07 — Existing Rules test coverage incomplete
Current four emulator tests do not assert protected entitlement/admin field tampering, all real nested paths, server-verified Admin, query/list behavior or every application data path. Expand tests after data-path/field inventory.

### F08 — Production Rules deploy workflow
`.github/workflows/firebase-firestore-rules.yml` deploys Rules to `kharchasaathi-main` on relevant main changes. Merging Rules changes can deploy to production automatically. CI PASS is not owner approval.

## 4. Phase 01 remaining tasks
1. Inspect Authentication Password policy, User actions, Blocking functions, User activity logging, Sign-up quota, SMS region policy and Fraud Defense.
2. Confirm project ID and current deployed Firestore Rules/version.
3. Match both Firebase Web App IDs to repository app configuration.
4. Inspect Storage usage and deployed Storage Rules, if used.
5. Inspect API key restrictions, OAuth settings, App Check registration and backend endpoints.
6. Inventory every Firestore collection/path, root field and client read/write call.
7. Define protected fields for subscription/trial/payment/Admin and trusted backend ownership.
8. Design least-privilege Rules and tests for unauthenticated, two-user, nested path, query/list, protected field and Admin authorization.
9. Establish trusted backend and secret management for Admin/entitlements and future OTP broker.
10. Test App Check in Monitoring before controlled enforcement.
11. Obtain explicit owner approval for exact production Rules/configuration diff.
12. Deploy only approved changes; record exact commit, CI, deployment and isolated production verification.

## 5. Current gate
| Gate | Status | Evidence / next action |
|---|---|---|
| Repository UID-scoped Rules | PASS — source audit | `firestore.rules` |
| Existing Rules Emulator tests | PASS — limited coverage | Run #47290599993 |
| Owner screenshot: Firestore Rules | OBSERVED | UID-scoped rule and default deny; re-check current project/version |
| Subscription/trial protected fields | BLOCKED — HIGH | Client can write own root fields; inventory and backend fix |
| Server-trusted Admin authorization | BLOCKED — HIGH | No trusted claims/backend found |
| App Check | BLOCKED | Monitoring 0/100; two Web Apps unregistered |
| Email/Password and Google provider | OBSERVED ENABLED | Console screenshot; app UI integration still needs code audit |
| Phone verification / Passkey | NOT_IMPLEMENTED in inspected source | Design and implement later in Phase 08 |
| Authorized domains | OBSERVED | Main domain and Firebase domains present; no www requirement |
| Remaining Auth settings | NOT_TESTED | Inspect individual settings |
| Storage/API/backend | NOT_TESTED | Inspect live project and source |
| Production changes | APPROVAL_REQUIRED | Exact proposed diff and tests must be shown first |

**Phase 01 is not complete.** Repository audit and screenshot review are recorded; protected-field/Admin fixes, expanded tests, App Check registration/enforcement, remaining live settings verification and production approval are outstanding.


## 2026-12-17 — Admin lifetime-free policy and Spark-compatible implementation branch

Owner-approved policy:
- Admin status is invitation-only; the owner controls the allowlist privately.
- Admin access and lifetime-free entitlement apply only while the email remains enabled in the live allowlist.
- Removing an email revokes Admin access at the next Worker authorization after Cloudflare KV propagation. Re-adding restores eligibility.
- Admins are exempt from customer trial/subscription expiry. Ordinary customers retain the existing 14-day trial and paid subscription rules.
- No dedicated test accounts; the owner may add their own email privately to the allowlist.

Implementation branch: `feat/phase01-spark-admin-lifetime-access`
- Added Cloudflare Worker source under `cloudflare/admin-auth/` for Firebase ID-token signature verification and live KV allowlist checks.
- Updated `admin.html` to use Worker invitation/authorization endpoints; signup still verifies Google identity and links a personal password to the same Firebase UID.
- Updated dashboard gate to check live Admin authorization and removed the global `DEV_MODE = true` trial bypass. Customer trial expiry is now enforced in source.
- Added Admin profile metadata only after successful Worker authorization; metadata is not the authorization authority.
- Added Worker unit tests, source validation and CI workflow steps.
- Updated Admin backend setup documentation for Firebase Spark compatibility.

Important blockers / boundaries:
- Worker/KV/DNS route has NOT been deployed or configured in the owner's Cloudflare account. Frontend changes must not be merged/deployed before Worker route is live.
- KV is eventually consistent; removal is not guaranteed instant globally. Strict immediate revocation requires a strongly consistent store.
- Existing Firebase Functions Admin callables remain in source but are no longer used by Admin UI; do not deploy on Spark.
- Other privileged endpoints still requiring Firebase custom Admin claims are not migrated and remain a Phase 01 blocker.
- No production Firestore Rules, Firebase Auth settings, App Check enforcement, accounts, UIDs, business data, secrets, billing, Worker, KV or DNS settings were changed.
- PR CI evidence: Business Modules Validation #49889983282 and Firestore Rules #49889983355 SUCCESS on tested PR head `bb9da40baa72d576f2c080e24515e46e1a45c706`. This is CI/source evidence only, not live Cloudflare deployment.
