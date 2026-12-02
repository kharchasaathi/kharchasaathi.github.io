# KharchaSaathi — Phase 0 Firebase Security Audit

Audit date: 2026-12-02
Repository: https://github.com/kharchasaathi/kharchasaathi.github.io
Audited main SHA: 672e02c740a8a81ab2fa04e103ebbb925bd58c46
Firebase project: kharchasaathi-main

## Status

**Phase 0 is not security-complete yet.** Repository-side inspection is complete for the files listed below. Live Firebase Console configuration, deployed Firestore/Storage Rules, App Check enforcement, Authentication provider settings, API-key restrictions, and cross-account isolation have not been independently verified from the Firebase project. Do not label production security as complete until these checks pass.

## Repository evidence

- `firebase.json` configures Hosting only. It does not declare Firestore Rules, Storage Rules, indexes, or Functions deployment.
- `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `functions/package.json`, and root `package.json` were not present at the audited main SHA (GitHub Contents API returned 404).
- `.github/workflows/firebase-hosting.yml` deploys `--only hosting`; it does not deploy Rules or Functions.
- `js/firebase.js` initializes Firebase Auth and Firestore in the browser, creates `users/{uid}`, and reads/writes module snapshots under `users/{uid}/data/{key}`.
- The Auth state handler currently redirects every signed-in user whose `emailVerified` is false to `/verify-email.html`. This conflicts with the approved product decision: Gmail plus mobile number are required at signup, mobile OTP is verified once, email verification is not mandatory, and OTP is not requested on every login.
- `signup.html` and `js/login-utils.js` send Firebase email-verification messages. `verify-email.html` enforces the old email-verification journey. These must be migrated together, not by removing only one redirect.
- `js/security.js` uses client-side password reauthentication for sensitive UI actions. Reauthentication is not server-side Admin authorization and does not prove an admin role.
- Existing app data paths include `users/{uid}/data/{key}`. Other paths (ledger, ledger postings, referral/credits, subscriptions, etc.) must be inventoried from the complete application before authoring final restrictive Rules.

## Required Firebase Console review and target configuration

1. Authentication → Sign-in method:
   - Enable Email/Password.
   - Enable Google only if the Google Sign-In flow is retained and tested.
   - Do not enable Firebase Phone provider as a substitute for the agreed shared cross-channel OTP. Firebase Phone Auth SMS codes cannot be reused as the same code over Gmail and WhatsApp.
   - Configure authorized domains for the production site and approved development domains only.
2. Authentication → Settings:
   - Review password policy; target minimum 8 characters and a stronger policy supported by Firebase.
   - Review authorized domains and email templates.
3. Firestore Database → Rules:
   - No public `allow read, write: if true`.
   - Require authenticated UID ownership for private user data.
   - Deny client writes to trusted fields such as roles, subscription entitlements, credit balances, referral rewards, and payment records; trusted backend only.
   - Add explicit Admin authorization using server-verified custom claims; never trust a client field or hidden admin UI.
   - Preserve every legitimate existing collection/subcollection path after inventory.
4. Storage → Rules:
   - Deny public writes.
   - Scope user uploads to authenticated UID paths, enforce file size and content type, and define read access intentionally.
5. App Check:
   - Register the production web app.
   - Monitor metrics first, then enable enforcement separately for supported products after legitimate traffic is verified. Do not switch enforcement blindly.
6. Project Settings → General / API restrictions:
   - Confirm only required web APIs are enabled and restrict the browser key by HTTP referrer to production and approved development origins. Firebase web config is public by design; service-account keys and provider secrets are not.
7. Functions / backend:
   - Use Admin SDK only on trusted server runtime.
   - Store provider credentials in Secret Manager / Firebase Functions secrets, never in HTML, JS, Git, or Firestore.
   - Unified OTP broker needs one server-generated OTP, hashed-at-rest challenge, 5-minute expiry, attempt/resend/rate limits, channel delivery adapters (email, SMS, WhatsApp), replay prevention, and server-side verification. WhatsApp/email providers and sender configuration are external dependencies.
8. Monitoring:
   - Review Authentication users, Firestore usage, Storage, Functions logs, billing alerts, and audit logs.
   - Establish backups and a tested restore procedure before any migration or destructive change.

## Required verification tests

- Unauthenticated Firestore reads/writes are denied.
- Account A cannot read or write Account B's user document, data, ledger, or files.
- A normal user cannot set their own admin role, credits, subscription plan, or referral reward.
- Admin operations fail without a verified server-side admin claim.
- Upload size/type/path restrictions are enforced.
- App Check enforcement does not block valid production clients.
- Existing business modules still read/write all required paths under restrictive rules.
- Rules Emulator tests pass before deploying rules.
- Deployment SHA and deployed Rules version are recorded after production rollout.

## Approved authentication product behavior

- Gmail address and mobile number are both required during signup.
- Mobile number is verified once through the approved OTP flow.
- Email verification is not mandatory.
- Normal login uses password or Google Sign-In without OTP on every login.
- Forgot Password offers Email, SMS, and WhatsApp delivery choices; one OTP verification precedes new-password and confirm-password fields.
- Same OTP across email/SMS/WhatsApp requires a custom server-side OTP broker. Firebase Phone Auth alone does not implement this requirement.

## Phase 0 completion gate

Phase 0 can be marked COMPLETE only after:
- Live Rules and provider settings are inspected.
- Final Firestore and Storage Rules are written from a complete data-path inventory.
- Emulator tests and two-account isolation tests pass.
- App Check and API restrictions are configured and verified.
- Admin authorization is server-side.
- Production deployment and smoke tests are evidenced.
- No existing user data is deleted or migrated as part of the security rollout.

## Safety note

Do not copy/paste untested restrictive Rules into production. They may block legitimate modules. Do not weaken Rules to make errors disappear. Never commit provider credentials, service-account JSON, OTP secrets, or private keys.
