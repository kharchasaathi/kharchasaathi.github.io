# KharchaSaathi — Isolated Staging Environment

Status: **BOOTSTRAP PREPARED — Firebase project creation pending Firebase Console access**

## Purpose
Create a separate Firebase project for development, QA, authentication, Firestore Rules, OTP and storage integration tests. Production remains isolated.

## Project identity
- Display name: KharchaSaathi Staging
- Intended Firebase project ID: `kharchasaathi-staging-2026`
- Production project ID: `kharchasaathi-main` (do not modify)
- Git branch: `chore/staging-environment-bootstrap`

The project ID is a proposed identifier only. It is not evidence that the Google Cloud/Firebase project exists or is available.

## Isolation rules
1. Staging must use its own Firebase Authentication users, Firestore database, Storage bucket and App Check registrations.
2. Never import production customer, ledger, sales, payment, subscription or personal data into staging. Use synthetic test data only.
3. Never point staging builds at `kharchasaathi-main`.
4. Do not deploy Functions, enable paid APIs, link billing, or create paid resources until the exact cost and required plan are reviewed and approved.
5. Keep production hosting and production GitHub Actions deployment workflows unchanged.
6. Secrets and service-account credentials must be stored in approved secret storage; never commit them or paste them into chat.

## Repository configuration
The `.firebaserc` file on this branch keeps `default` mapped to production for backward compatibility and adds an explicit `staging` alias. Always select the target explicitly for any Firebase CLI command. Do not run deploy commands until the project ID has been confirmed in Firebase Console and a staging-only deployment workflow has been reviewed.

## Firebase Console bootstrap checklist
- [ ] Confirm project creation quota/limit and whether the intended project ID is available.
- [ ] Create a separate Firebase project named **KharchaSaathi Staging** with ID `kharchasaathi-staging-2026` (or record the actual assigned ID if unavailable).
- [ ] Do not attach a billing account initially. Check the selected products' Spark-plan eligibility and limits first.
- [ ] Register a separate Web App; record its Firebase config in environment-specific configuration, not in production config.
- [ ] Enable only required Authentication providers for test accounts.
- [ ] Create a separate Firestore database and deploy reviewed staging Rules only after emulator tests pass.
- [ ] Enable Storage only if required; configure private, UID-scoped access rules.
- [ ] Keep App Check in Monitoring during integration and test legitimate traffic before considering enforcement.
- [ ] Add staging-only authorized domains and OAuth configuration as needed.
- [ ] Verify that no staging workflow can deploy to `kharchasaathi-main`.

## Cost and plan guardrails
- Start on the no-cost Spark plan where the required services are available.
- Firebase Cloud Functions deployment and some integrations may require the Blaze plan. Do not upgrade automatically.
- If a required feature needs billing, document the feature, expected usage, pricing, budget alerts and alternatives; obtain owner approval before linking billing.
- Do not enable SMS, paid AI, external email delivery, or other metered providers as part of initial project creation.

## Validation / exit criteria
- Firebase Console confirms the staging project ID.
- Staging Web App config matches the staging project ID.
- Auth and Firestore operations succeed only against staging.
- Unauthenticated and cross-user access tests fail as expected.
- Staging test data is synthetic.
- CI/emulator tests pass on the exact staging branch SHA.
- No production project, users, data, rules, secrets, hosting or deployment changed.

## Current blocker
This execution environment has GitHub repository access but no Firebase/Google Cloud project-management connector or authenticated Firebase CLI session. Therefore it cannot create the actual Firebase project, register the Web App, inspect the live quota, or enable services. Those Console operations remain pending; this branch prepares the safe repository-side bootstrap without claiming the cloud project exists.
