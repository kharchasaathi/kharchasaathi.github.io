# JioMart Firebase Project Reuse — Staging Reset & Safety Runbook

Last updated: 2026-12-07

## Purpose and authorization

The owner explicitly authorized repurposing the currently unused Firebase project `jiomart-digital` for KharchaSaathi Staging, including deletion of its old Firestore data, Firebase Storage files, old Hosting content/sites where appropriate, and old Authentication test users.

This authorization applies only to Firebase project ID `jiomart-digital`. It does not authorize any action on `kharchasaathi-main`, any other Firebase project, GitHub production deployment, paid billing upgrade, or creation of paid third-party resources.

**Execution status: NOT EXECUTED.** The available connected tools in this work session provide GitHub access but no Firebase/GCP administrative API or authenticated Firebase CLI session. This document records the approved scope and safe execution sequence; it is not evidence that cloud resources were deleted.

## Screenshot evidence (owner supplied)

The 2026-12-07 Firebase Console screenshot visibly shows:
- Project selector: `jiomart-digital`.
- Cloud Firestore database: `(default)`.
- Data view currently navigated to collection `pages`, document `home`.
- The displayed document contains page-builder-like fields including `blocks`, `data`, `html`, `styleMap`, `color`, and `type`.
- The screenshot does **not** show the complete top-level collection inventory, document count, Storage bucket contents, Hosting sites/content, or Authentication user list.
- The console footer shows database location `asia-south1`.

The owner clarified that this is a dead/unused project and explicitly approved deletion of all old project data/resources in the categories listed above. Do not infer that the screenshot's `pages` collection is the only Firestore collection.

## Target isolation rules

1. Before every destructive operation, verify the selected project ID is exactly `jiomart-digital`.
2. Never use a bare `firebase deploy`, `firebase firestore:delete`, `gcloud`, or `gsutil` command without an explicit target project/bucket.
3. Never use `kharchasaathi-main` as a target in this runbook.
4. Do not change billing plan or enable paid services. If a required service prompts for billing, stop and request separate approval.
5. Keep the current KharchaSaathi production app, users, Firestore, Auth, Rules and Hosting untouched.
6. Do not commit service-account keys, access tokens, private keys or provider secrets to GitHub.

## Preflight inventory — record before deletion

Using Firebase Console with project `jiomart-digital` selected, record only resource names/metadata (do not copy secrets or personal data):
- Project ID and project number.
- Firestore database IDs, location, collection names, and any other databases.
- Firestore Rules currently deployed and index inventory.
- Storage bucket names, locations, object count/size if Storage exists.
- Hosting site IDs, domains, channels/releases, and whether Hosting is initialized.
- Authentication provider settings and user count; confirm accounts are test-only before deleting.
- Any Functions, Extensions, App Check registrations, scheduled jobs, OAuth clients, API restrictions, or linked services.
- Billing account/plan status; do not upgrade or add a payment method.

The supplied screenshot is insufficient to complete this inventory. In particular, the visible `pages/home` record is not a complete Firestore inventory.

## Approved cleanup scope

After preflight confirms the exact resource IDs belong to `jiomart-digital`, cleanup may cover:
- All Firestore documents and collections in the approved project/database(s), including nested subcollections. Deleting a parent document alone is not sufficient to remove descendants.
- All objects in Storage buckets belonging to this project.
- Old Hosting releases/channels/sites and hosted content belonging to this project, where the Firebase/GCP console or CLI supports removal. Keep a note of the site IDs before removal.
- Existing Authentication users in this project, after confirming the list is only the old test/dead-project accounts.
- Old project-specific rules/indexes/configuration only where necessary for the new Staging setup.

Do not delete the Google Cloud project itself unless the owner separately asks for project deletion. The approved goal is reuse of the project, not deletion of the project container.

## Cleanup sequence

1. Confirm project ID in Console and CLI context.
2. Capture the preflight inventory and a minimal configuration record (resource IDs, not secrets).
3. Confirm there are no live JioMart users, production domains, active apps, or external integrations still depending on this project. The owner says it is unused; verify resource bindings before removal.
4. Remove Firestore data recursively, database by database. Verify the database is empty and account for nested subcollections.
5. Empty each identified Storage bucket; verify object count is zero.
6. Remove old Hosting releases/channels/sites only after recording site IDs and verifying no active domain is needed.
7. Delete old Authentication test users in controlled batches; verify user count is zero.
8. Review Functions, Extensions, App Check, API keys, OAuth clients, IAM and scheduled jobs. Remove only obsolete project-specific items; do not remove shared Google Cloud identities or organization-wide resources.
9. Re-open each console section and verify the intended empty/clean state.
10. Configure Staging resources and deploy only after project-ID isolation checks and compatibility tests pass.

## Staging setup design after cleanup

- Firebase project alias `staging` must resolve to `jiomart-digital`; production alias must remain `kharchasaathi-main`.
- Create/verify a dedicated Hosting site/target for Staging. Do not overwrite or repurpose an unverified site/domain.
- Create/verify Firestore database, Rules and indexes. Start with restrictive default-deny rules and test UID isolation using dedicated test accounts.
- Configure Authentication providers and authorized domains deliberately; do not copy Production secrets.
- Configure Storage only if the product needs Firebase Storage. Current architecture direction is Firebase Auth/Firestore for identity/data and Cloudflare R2 for object storage, with Backblaze B2 selective backup later. No R2/B2 account, bucket, credentials or billing state is verified by this document.
- Keep secrets in GitHub Environments/managed secret storage, never source files.
- Use Staging-specific GitHub Environment approvals and deployment workflow. A Staging CI PASS does not prove live Firebase readiness.

## Required verification tests

- CLI project target prints `jiomart-digital` before any destructive or deployment command.
- Production project alias still resolves to `kharchasaathi-main`.
- Firestore Staging rules: unauthenticated requests denied; User A cannot read/write User B; own UID data allowed only as intended; protected plan/trial/admin fields cannot be client-tampered.
- Authentication signup/login/logout/password reset tested with disposable Staging accounts.
- Hosting Staging domain serves the intended KharchaSaathi Staging build, not the production build.
- Storage access is private and UID-scoped or brokered by signed URLs as designed.
- No Production endpoints, keys, OAuth clients or billing resources are accidentally referenced by Staging.
- CI and live smoke tests run against the exact Staging commit; capture run IDs and screenshots.

## Stop conditions

Stop without proceeding if:
- Project ID is not exactly `jiomart-digital`.
- A resource is shared with Production or another active application.
- Console asks to upgrade billing or create a paid resource.
- A domain, OAuth client, API key, IAM principal or bucket appears shared.
- Any Production project ID, secret, endpoint or user data appears in the target configuration.
- The Firebase CLI/Admin access is unavailable or ambiguous.

## Evidence log

| Date | Evidence | Status |
|---|---|---|
| 2026-12-07 | Owner screenshot: project `jiomart-digital`, Firestore `(default)`, visible `pages/home`, location `asia-south1` | OBSERVED; partial inventory only |
| 2026-12-07 | Owner explicitly authorized deleting old Firestore data, Storage files, Hosting content and old Auth test users in this project for Staging reuse | APPROVED |
| 2026-12-07 | Firebase/GCP administrative access through this assistant session | NOT AVAILABLE |
| 2026-12-07 | Any cloud resource deletion, new resource creation, Rules change or deployment | NOT EXECUTED |


## Additional Firebase Console evidence — Storage (2026-12-07)

Owner supplied a Firebase Console screenshot with project selector `jiomart-digital` and Storage page selected. The screenshot shows:
- Storage landing page rather than an object browser/bucket view.
- Prompt: Storage requires a billing account (Blaze) and offers an Upgrade project action.
- Project plan indicator remains Spark (No-cost / $0/month).
- No bucket name, object listing, or existing Storage files are shown.

Assessment:
- Firebase Storage has not been initialized for this project as of this screenshot; no existing Storage bucket/files are evidenced.
- This is screenshot evidence, not an API-level inventory of all Google Cloud Storage buckets in the project.
- Do not upgrade to Blaze solely to enable Firebase Storage. Stop if a setup path requires billing or paid resources; obtain separate approval before any upgrade.
- Continue evaluating Cloudflare R2 for object storage as the preferred candidate, with Firebase Auth/Firestore retained. R2 account/bucket/credentials and pricing remain unverified; do not claim it is configured.

| 2026-12-07 | Owner screenshot: `jiomart-digital` Storage landing page; Spark plan; Blaze billing required; no bucket/object view | OBSERVED — Storage not initialized in Firebase Console; no existing files evidenced |

## Additional Firebase Authentication evidence — Users page (2026-12-07)

Owner supplied a Firebase Console screenshot with project selector `jiomart-digital`, Authentication > Users selected. Screenshot shows:
- Users table count: `1–1 of 1` (one account).
- Provider icon shown: Email.
- Identifier and UID are partially masked in the screenshot; do not reproduce them in documentation.
- Owner explicitly confirmed this sole account belongs to them and authorized its deletion as part of repurposing the unused JioMart project for KharchaSaathi Staging.

Assessment and handling:
- One existing Firebase Authentication account is evidenced in this screenshot.
- Owner-approved cleanup scope includes deleting this one old account.
- No Authentication user has been deleted in this session; Firebase/GCP admin access is unavailable.
- Before deletion by an authorized operator, verify the Console project selector and CLI target both show exactly `jiomart-digital`. Do not delete any account in `kharchasaathi-main`.
- The screenshot also shows a Dynamic Links deprecation notice. Record this as a separate compatibility warning: review whether the legacy app depends on Firebase Dynamic Links before configuring new Auth flows. Do not treat this notice as evidence that sign-in is already broken.

| 2026-12-07 | Owner screenshot: `jiomart-digital` Authentication Users page shows 1 Email-provider user; owner confirms it is their old JioMart account and approves deletion | OBSERVED / DELETION APPROVED — NOT EXECUTED |

## Additional Firebase Hosting evidence — Hosting landing page (2026-12-07)

Owner supplied a Firebase Console screenshot with project selector `jiomart-digital`, Hosting selected. Screenshot shows:
- Hosting landing page with a `Get started` action; it is not showing a Hosting sites list, deployed releases, channels or domain.
- Project plan indicator is Spark (No-cost / $0/month).
- No existing Hosting site ID, deployed content, custom domain or Hosting release is evidenced.

Assessment:
- Firebase Hosting appears not initialized in this project as of this screenshot; no existing Firebase Hosting site/content is evidenced.
- This is screenshot evidence only, not a complete Google Cloud inventory or proof that no manually created Hosting resources exist elsewhere.
- Do not click `Get started` or create a site until the Staging site ID, authorized domains, project target and deployment workflow are reviewed.
- Creating a Hosting site may be possible without upgrading, but verify current Console requirements before proceeding; no billing upgrade or paid resource creation is authorized.
- The Hosting site required by Staging still needs to be created/verified. Do not deploy Production content to this project or vice versa.

| 2026-12-07 | Owner screenshot: `jiomart-digital` Hosting landing page shows `Get started`, Spark plan, no sites/releases/domains visible | OBSERVED — Hosting not initialized / no existing Firebase Hosting site evidenced; NOT API-verified |
