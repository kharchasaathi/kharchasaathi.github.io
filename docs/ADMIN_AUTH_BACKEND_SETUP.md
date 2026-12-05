# Admin Authentication — private backend setup and rollout

## Implemented in this branch

- `functions/checkAdminInvitation`: checks one submitted email against a private Secret Manager allowlist; does not return the list.
- `functions/activateAdminAccount`: verifies the signed-in Google identity and linked password provider, then assigns the Admin custom claim server-side.
- `admin.html`: Admin invitation check, Google identity proof, personal password creation, email/password login, email-link password reset.
- Dashboard Admin icon: floating bottom-right entry point.

## Required private configuration

The approved initial allowlist is exactly:

`["abidalimohammad94@gmail.com"]`

Do not put this value in the public repository, frontend, Firestore public documents, or browser config. Before deploying Functions, set it directly as a Firebase Secret Manager secret:

```bash
firebase functions:secrets:set ADMIN_EMAIL_ALLOWLIST --project kharchasaathi-main
```

When prompted, enter the JSON string above. Never paste secret values into GitHub issues, PR descriptions, logs, or chat.

## Firebase Console prerequisites (owner action)

1. Confirm Google provider is enabled in Firebase Authentication.
2. Confirm Email/Password provider is enabled.
3. Confirm authorized domain includes `kharchasaathi.in` and the active Hosting domains.
4. Confirm the project is on a billing plan that supports Cloud Functions deployment.
5. Review the secret access IAM permissions and Functions service identity.
6. Configure App Check for all web apps and observe valid-token traffic before considering enforcement.

## Deploy only after review and tests

Install Functions dependencies, run local emulator tests, set the secret, then deploy only Functions to the verified project. Do not deploy Firestore Rules or change Hosting as part of this setup step.

```bash
cd functions
npm install
cd ..
firebase deploy --only functions --project kharchasaathi-main
```

## Important limitations / follow-up

- This branch does not configure Firebase Console providers, create a live Admin user, set Secret Manager values, or deploy Functions.
- The callable rate limiter is a basic per-IP-and-email throttle; before public rollout, add App Check, distributed abuse monitoring, alerting, expiry cleanup and stronger per-IP/device/global limits.
- Password reset uses Firebase Auth's email action link; no OTP.
- Passkeys/WebAuthn are not included in this first implementation.
- Existing users/UIDs are preserved; the activation function merges only Admin metadata. Validate any existing account conversion carefully in staging.
- Existing ordinary users retain the 14-day trial. Ensure the dashboard entitlement gate reads the trusted Admin claim/metadata before production activation; this branch intentionally does not silently rewrite the existing trial initialization flow.
- The Functions must be deployed to the same Firebase project and region configured by the client.
