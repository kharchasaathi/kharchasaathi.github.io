# KharchaSaathi — Reused Firebase Staging Environment

Status: **REPOSITORY CONFIGURED — CLOUD-SIDE VALIDATION AND STAGING DEPLOYMENT PENDING**

## Purpose
Use the owner's existing Firebase project `jiomart-digital` as an isolated KharchaSaathi staging target because creating another Firebase project is currently blocked by the project quota/payment issue. Preserve the existing JioMart GitHub repository, source files, Firebase project and existing data. Do not delete or overwrite JioMart assets.

## Project identity
- Staging Firebase project: `jiomart-digital`
- Staging Firebase alias: `staging`
- Production Firebase project: `kharchasaathi-main`
- Production alias: `default`
- Staging code branch: `chore/staging-environment-bootstrap`
- JioMart source repository: `kharchasaathi/jiomart-digital` (preserve unchanged)
- KharchaSaathi application repository: `kharchasaathi/kharchasaathi.github.io`

## Owner-confirmed Firebase Console observations (screenshots, 2026-12-07)
- `jiomart-digital` is an existing Firebase project on the Spark plan.
- One Firebase Web App is registered.
- Cloud Firestore contains a `pages` collection and a `home` document.
- Authentication currently shows one user.
- Storage setup screen says a billing account / Blaze upgrade is required; Storage is not configured for this project.
- Hosting setup screen shows “Get started”; Hosting has not yet been initialized.
- The displayed Firestore Rules allow public reads (`allow read: if true`) and restrict writes to a signed-in email. These rules are not suitable for KharchaSaathi multi-user data and must not be treated as safe.

These observations describe the screenshots, not a live Firebase Admin/API audit. Re-check Console state before deploying rules or enabling services.

## Isolation and preservation rules
1. Keep all JioMart repository files and existing Firestore/Auth data. Do not delete collections, users, files, repositories or branches.
2. Keep Production `kharchasaathi-main` unchanged.
3. The staging branch frontend Firebase config must point to `jiomart-digital`; the Production `main` branch config must continue pointing to `kharchasaathi-main`.
4. The `.firebaserc` default alias remains Production and the explicit `staging` alias points to `jiomart-digital`.
5. Use synthetic KharchaSaathi test accounts and data only. Never copy production customer, ledger, sales, payment, subscription or personal data.
6. Keep KharchaSaathi test data under UID-scoped `users/{uid}/...` paths. Do not reuse JioMart `pages` or `settings` collections.
7. Do not run any deploy command without explicit `--project jiomart-digital` and a reviewed staging-only deployment procedure. Never use an implicit/default deploy target.
8. Do not enable paid services, link billing, send real OTPs, or create paid external resources without cost review and owner approval.

## Repository-side configuration
- `.firebaserc`: `default` = `kharchasaathi-main`; `staging` = `jiomart-digital`.
- `js/firebase.js` on this staging branch now uses the existing `jiomart-digital` Web App configuration.
- A runtime guard throws if the staging frontend's Firebase project ID is not `jiomart-digital`.
- `window.__KHARCHASAATHI_ENV__` identifies this build as `STAGING`.
- `scripts/validate-staging-config.mjs` checks the alias and frontend project target.
- `npm run test:staging` runs the target-isolation validator and Firestore Emulator Rules tests.

The Firebase Web App config is public client configuration, not a service-account credential. Never add service-account private keys or Admin SDK secrets to the repository.

## Current implementation constraints
- The existing JioMart Firebase Web App registration is reused for the staging frontend config; a second Firebase project is not required.
- Auth and Firestore are the intended initial staging services.
- Firebase Storage is not enabled in the observed project state and must not be assumed available. Current KharchaSaathi source search found no direct Firebase Storage upload API usage.
- Firebase Hosting was not initialized in the observed project state. The staging branch now declares a dedicated Hosting site target \`kharchasaathi-staging\`; the site itself must first be created in Firebase, and the target mapping applied with the CLI before any deployment.
- The existing JioMart data and Auth user remain in place. The proposed KharchaSaathi Firestore Rules default-deny non-user collections; deploying them would make old JioMart `pages` data inaccessible to clients even though it is not deleted. Do not deploy these rules until this compatibility consequence is accepted and a staging-only plan is confirmed.
- The Firebase Console screenshot shows public Firestore reads. This is a security concern. Do not use that rule set for KharchaSaathi tests; first run Emulator Rules tests, then plan a staging-only Rules deployment.

## Validation / exit criteria
- [x] Confirm both GitHub repositories and write permission.
- [x] Confirm staging alias points to `jiomart-digital`.
- [x] Change only the staging branch Firebase frontend config to `jiomart-digital`.
- [x] Add a runtime project-ID safety guard.
- [x] Add a repository-side staging config validator and npm scripts.
- [ ] Execute `npm run test:staging` on the exact branch commit and record output.
- [ ] Inspect current Firebase Auth providers, Firestore Rules, authorized domains and usage through Firebase Console/API.
- [ ] Confirm JioMart data remains untouched and test KharchaSaathi UID-scoped reads/writes.
- [ ] In Firebase CLI, create site: \`firebase hosting:sites:create kharchasaathi-staging --project jiomart-digital\`.\n- [ ] Apply target mapping: \`firebase target:apply hosting staging kharchasaathi-staging --project jiomart-digital\`.\n- [ ] Run \`npm run deploy:staging:hosting\` only after the site and build contents are reviewed.
- [ ] Deploy the combined Firestore Rules only after reviewing the current Console rules and confirming JioMart CMS compatibility.\n- [ ] Deploy Hosting only after the dedicated site exists and the staged application is reviewed.
- [ ] Verify the live staging app connects only to `jiomart-digital`.

## Current blocker
GitHub write access is available and repository-side changes are committed. This execution environment does not currently have an authenticated Firebase CLI/Admin session, so it cannot inspect or change live Firebase Auth/Firestore/Hosting resources or deploy. Do not claim the Firebase project has been modified or the staging app is live until cloud-side evidence is obtained.
