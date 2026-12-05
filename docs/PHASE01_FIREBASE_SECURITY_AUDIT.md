# Phase 01 — Firebase Security & Backend Audit

Audit date: 2026-12-05  
Repository baseline: `b601379f8553e4c53878778b24e8795ec395b582`  
Firebase project configured in source: `kharchasaathi-main`  
Status: **AUDIT FINDINGS RECORDED — PHASE BLOCKED PENDING LIVE PROJECT VERIFICATION AND APPROVAL**

> This is a repository-side audit. It is not proof of the currently deployed Firebase configuration. No production Rules, credentials, IAM permissions, Firebase settings, or user data were changed during this audit.

## 1. Evidence checked

- `.firebaserc` — default project is `kharchasaathi-main`.
- `js/firebase.js` — browser Firebase config uses the same project ID; initializes Firebase Auth and Firestore.
- `firebase.json` — declares `firestore.rules`; no Storage Rules, Functions, or App Check configuration is declared here.
- `firestore.rules` — authenticated UID-scoped wildcard under `users/{userId}`, followed by default deny.
- `tests/firestore.rules.test.mjs` — four emulator tests cover unauthenticated denial, own-user access, cross-user denial and unapproved top-level denial.
- `.github/workflows/firestore-rules.yml` — runs Rules Emulator tests for relevant pull requests and main pushes.
- `.github/workflows/firebase-firestore-rules.yml` — on relevant pushes to main, runs emulator tests and then deploys Firestore Rules to the configured production project using GitHub OIDC.
- `login.html`, `signup.html`, `reset-password.html`, `verify-email.html`, `js/security.js` — current browser authentication and account-security flow.
- GitHub Actions run [47290599993](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/47290599993) for baseline SHA `b601379f8553e4c53878778b24e8795ec395b582`: **success**. The job completed `npm run test:rules` successfully.

## 2. Findings

### F01 — Firestore Rules are UID-scoped in repository source

Current rule behavior:
- Authenticated user can read/write documents under `users/{theirUid}`.
- A different UID is denied.
- Any path outside `users/{uid}` is denied by the catch-all rule.

This is materially safer than public access in the checked-in source. The deployed Firebase Rules version still must be inspected in Firebase Console.

### F02 — User can write trusted subscription/trial fields in their own root document (HIGH)

`firestore.rules` currently grants the owner write access to the complete `users/{uid}` tree. `js/firebase.js` creates the root user document from the browser with fields including:
- `plan`
- `trialStartedAt`
- `trialEndsAt`
- `subscriptionActive`
- `createdAt`

The current rule does not distinguish ordinary profile fields from trusted entitlement fields. A malicious signed-in user may attempt to alter their own plan/trial/subscription fields. This is a real authorization gap even though cross-user isolation is present.

**Required fix:** move entitlement/trial creation and all entitlement changes to a trusted backend using verified payment/trial policy. Rules must prevent clients from creating or changing server-owned entitlement fields. First inventory all legitimate root-document fields and read/write paths; do not deploy a guessed restrictive rule.

### F03 — Admin authorization is not implemented as server-trusted authorization (HIGH)

- No `isAdmin`, `adminRole`, or `customClaims` implementation was found in repository code search.
- `js/security.js` reauthenticates the signed-in user's password for sensitive UI actions. Reauthentication proves control of that account; it does not prove that the account is an authorized administrator.
- Hidden UI or client-side checks must not grant Admin privileges.

**Required fix:** define the Admin identity/role out of band, assign Firebase custom claims only from a trusted Admin SDK environment, and enforce those claims in backend endpoints and Firestore Rules. Do not add a client-editable Admin field.

### F04 — Authentication provider and journey gaps

- The checked-in Login page implements Email/Password.
- The checked-in Login page does not show a Google Sign-In control.
- Signup creates an Email/Password account and sends Firebase email verification.
- `js/firebase.js` redirects signed-in users with unverified email to `verify-email.html`.
- A reset-password page exists, but the inspected Login page does not link to it.
- No mobile OTP verification or Passkey/WebAuthn login implementation was found in the inspected authentication files.

These are repository observations, not proof of which providers are enabled in Firebase Console. The desired product flow must be implemented consistently across Login, Signup, Auth state handling and verification pages; do not remove only one redirect.

### F05 — App Check, Storage Rules and trusted backend are not evidenced in repository

- No App Check initialization/enforcement was found in the inspected application files.
- `firebase.json` does not declare Storage Rules or Cloud Functions.
- No `storage.rules` file was present in the checked-in tree.
- No trusted Admin SDK function/endpoint for role or subscription enforcement was identified in this audit.

This does not prove that no external service exists in Firebase Console or another deployment environment. Verify the live project and all deployed endpoints.

### F06 — Firestore Rules test coverage is incomplete for sensitive fields

The current four emulator tests are useful and pass, but do not assert:
- a user cannot set/change `plan`, `trialEndsAt`, `subscriptionActive`, role/admin or payment-derived fields on their own root document;
- nested ledger, ledger-posting, settings and other real app paths remain isolated;
- authorized Admin operations require server-verified claims;
- query/list behavior and any backend-mediated access are correct.

Add these only after the approved data-path and field inventory is complete. Keep emulator tests isolated from production data.

### F07 — Production Rules deployment is automated from main

`.github/workflows/firebase-firestore-rules.yml` deploys Firestore Rules to `kharchasaathi-main` after relevant changes reach `main`. Therefore, merging a Rules change can trigger production deployment automatically. A passing CI run is not approval to deploy a newly changed Ruleset.

## 3. Required Phase 01 completion work

1. Owner inspects Firebase Console and confirms project ID, deployed Firestore Rules and their last deployment/version.
2. Verify Authentication providers, authorized domains, email templates, password policy and account deletion behavior.
3. Verify App Check registration and enforcement status; use monitoring before enforcement.
4. Verify Google API key restrictions and authorized origins.
5. Inventory all Firestore collections, documents, subcollections, trusted fields and client read/write operations.
6. Design and emulator-test least-privilege Rules, including immutable/server-owned entitlement and Admin fields.
7. Establish trusted backend for Admin claims, subscription entitlements and future OTP broker; store secrets in managed server secrets.
8. Verify Storage usage and deploy least-privilege Storage Rules if Storage is used.
9. Run unauthenticated, two-user, nested-path, protected-field and Admin-authorization tests.
10. Obtain explicit owner approval for the exact Rules diff, Firebase settings, credentials and permissions before any production change.
11. Deploy only the approved Rules/backend changes; record deployment SHA and verify production behavior with isolated test accounts.

## 4. Current gate

| Gate | Evidence | Status |
|---|---|---|
| Repository UID-scoped Firestore Rules | `firestore.rules` at baseline SHA | PASS — source only |
| Existing Rules Emulator suite | Run #47290599993, success | PASS — current limited tests |
| Live deployed Firestore Rules | Firebase Console inspection unavailable in this repository audit | BLOCKED |
| Protected subscription/trial fields | Client can currently write own root document | BLOCKED — high-priority fix |
| Server-trusted Admin authorization | No custom-claim/backend implementation found | BLOCKED |
| Auth provider and domain settings | Firebase Console inspection required | BLOCKED |
| App Check / API restrictions | Live project inspection required | BLOCKED |
| Storage Rules / backend inventory | Not evidenced in current repository | BLOCKED |
| Owner approval for production Rules/settings | Exact proposed diff and approval required | APPROVAL REQUIRED |

**Phase 01 is not complete and must not be marked complete yet.** The repository-side audit and existing emulator run are complete, but the public-launch exit criteria are not met. No production configuration was changed and no production security claim is made.
