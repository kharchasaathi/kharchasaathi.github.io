# Phase 01 — Firebase Security & Backend Audit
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
