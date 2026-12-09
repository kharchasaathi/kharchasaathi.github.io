# KHARCHASAATHI — SERVICE RESPONSIBILITY & DATA FLOW ROADMAP
Last updated: 2026-12-09
Status: Architecture decision / implementation guide. This document does not claim provider deployment or end-to-end tests.

## 1. Purpose and core decision

Use each service only for the job it is designed to do. Avoid duplicate storage, unnecessary replication, and surprise charges.

| Service | Primary responsibility | Must NOT be used for |
|---|---|---|
| Firebase Authentication | User identity, sign-in, sessions, account linking and verified identity | File/object storage or large attachments |
| Cloud Firestore | Structured business records and app metadata: profile, products, stock, sales, Khata, ledger, expenses, settings, subscription state and small storage-object metadata | PDFs, images, backups, large binary files |
| Firebase Cloud Functions (where enabled) | Trusted server-side validation, financial operations, privileged Firestore writes, signed-storage URL issuance and provider orchestration | Browser-exposed secrets or unbounded background jobs |
| Cloudflare D1 (only if the Cloudflare Worker email-OTP design is selected) | Temporary OTP challenge rows, expiry, attempt counters and rate-limit state | Business records, financial ledger or file storage |
| Cloudflare R2 | Private primary object storage for app files and generated documents | OTP codes/challenges, relational records, Firestore replacement or automatic full replication |
| Backblaze B2 | Selective, off-site backup copy of approved R2 objects and recovery archives | Primary database, live business transactions or automatic copy of every object |
| AWS S3 | Future optional alternate/archive provider only if a justified requirement arises | Current default or a resource to provision now |

**Important correction:** R2 is not needed for OTP. R2 is object storage; it is not a database. The R2 subscription activation does not mean a bucket exists or that the app is using it. The Cloudflare dashboard screenshot on 2026-12-09 showed zero usage and no bucket created.

## 2. Firebase — system of record for the application

### Authentication
- Email/password and Google sign-in.
- Stable Firebase UID for each account.
- Secure provider linking, session handling, password reset and account deletion.
- Email/phone verification status only after trusted server-side verification.
- Never create a second identity system in R2 or B2.

### Cloud Firestore
Keep all structured business and financial data in the existing Firestore model, preserving the current schema and UID boundaries:
- Business profile, categories, products and stock.
- FIFO purchase batches, sales, credit sales and collections.
- Customer Credit Khata Book and its payment/history records.
- Daily Ledger, income, expenses, withdrawals, opening/closing balances.
- Profit and tax snapshots, settings, onboarding and subscription entitlements.
- Small object metadata: owner UID, object ID, object type, MIME type, byte size, checksum, provider/key, created time and backup state.

Daily Ledger and Customer Credit Khata Book remain separate modules. Do not migrate financial records to R2/B2. Do not rewrite historical entries or recalculate sale-time tax snapshots during storage work.

### Trusted backend
Use trusted server-side code for:
- Financial writes and reconciliation-sensitive operations.
- Checking Firebase ID tokens and deriving the UID from verified auth, never trusting a client-supplied UID.
- Issuing short-lived R2 upload/download URLs.
- Verifying upload size/type/checksum and updating Firestore metadata.
- Admin-only backup/restore and quota enforcement.

Do not expose service-account JSON, R2/B2 credentials, Brevo API keys or OTP secrets in frontend code, GitHub, logs or chat.

## 3. OTP — separate security workflow; no R2/B2

OTP is small, temporary verification state, not a file. Never write OTP codes, OTP hashes, rate-limit rows or verification challenges to R2 or B2.

- Email OTP: six-digit numeric code (leading zeros allowed), cryptographically generated, HMAC/hash only at rest, five-minute expiry, one-time use, resend cooldown, attempt limits, rate limits, purpose/session binding and replay prevention.
- WhatsApp OTP: send only through the approved Meta WhatsApp Cloud API template and verified recipient/consent flow; do not silently fall back to SMS.
- OTP provider credentials stay in server-side secrets.
- Choose one deployable backend path after reviewing the active OTP PRs:
  1. Firebase Functions + Firestore challenge state (existing Firebase-centric path; confirm billing eligibility and project plan before deployment), or
  2. Cloudflare Worker + D1 for email OTP (separate Cloudflare path; D1 stores challenge state, Worker calls the email provider and validates Firebase ID tokens).
- Do not combine both paths for the same OTP request or dispatch duplicate codes. Do not deploy both alternatives without an explicit architecture decision.
- R2/B2 are not part of OTP delivery, OTP storage or OTP verification.

## 4. Cloudflare R2 — private primary file/object storage

### Intended use
R2 is the primary object store for file bytes when a KharchaSaathi feature actually needs file upload/download:
- Customer or supplier documents/attachments, only after a relevant module is approved.
- Invoice/receipt PDFs and report exports generated by the app.
- User-uploaded business images/documents.
- Export bundles and recovery files, if the export workflow requires object storage.

Firestore stores only metadata and ownership references. R2 stores the file bytes.

### Object access and naming
- Keep buckets private. No public read/list/write.
- Object keys are UID-scoped, e.g. `users/{firebaseUid}/{objectId}/...`.
- Server derives UID from a verified Firebase token. Client cannot choose another user's UID.
- Use short-lived presigned URLs (target five minutes) for upload/download.
- Validate allowed MIME type, size, object ownership, checksum and upload completion server-side.
- Current code architecture documents a 25 MB managed-object limit; retain this limit unless a measured use case and tests justify changing it.
- Firestore metadata is server-write-only; users may read only their own metadata.
- Add retention/lifecycle only after recovery and legal retention requirements are agreed.

### Cost controls
The owner activated the R2 subscription on 2026-12-09. The confirmation page showed $0/month base price and included monthly allowances of 10 GB storage, 1 million Class A operations and 10 million Class B operations, with overage rates shown in that checkout. Pricing can change; re-check Cloudflare's current pricing page before any production rollout.
- The account owner accepted the checkbox authorizing charges above free limits. Therefore treat overage billing as enabled, not as impossible.
- Before production traffic, create budget/usage alerts and app-level quotas. Recommended initial hard guardrails: one small private bucket, per-user upload quota, 25 MB per-object cap, no anonymous uploads, no public bucket, and pause/reject new uploads when the configured project/user safety threshold is reached.
- Monitor storage bytes, Class A/B operations and billable usage monthly.
- Do not create multiple buckets or store duplicate copies in R2 without a clear need.
- Do not enable paid storage classes, replication or other billable features without explicit approval.

### Current observed state
- R2 subscription activation was confirmed by Cloudflare's “Purchase complete” page.
- R2 overview screenshot showed zero Class A operations, zero Class B operations and 0 B stored.
- Dashboard showed “You haven't created a bucket yet.”
- Therefore: account subscription ACTIVE; bucket NOT_CREATED; application integration NOT_CONFIGURED/NOT_TESTED; production file usage NOT_STARTED.

## 5. Backblaze B2 — selective off-site backup

B2 is the secondary recovery location, not a second live primary store.

Use it only for:
- A scheduled or Admin-triggered copy of selected important R2 objects.
- Approved invoice/export archives where a second-provider copy is justified.
- Recovery copies required by the backup/retention policy.

Rules:
- No automatic R2+B2 copy for every upload by default.
- Use a separate private B2 bucket and bucket-scoped least-privilege application key.
- Initiate backup only from trusted backend/Admin action or an approved scheduled job.
- Record source object ID, backup provider/key, timestamp, byte size and SHA-256 checksum in trusted metadata.
- Verify copied bytes/checksum; report backup as successful only after verification.
- Restore to a new/empty R2 object by default; never silently overwrite an existing object.
- Define retention and deletion behavior before enabling scheduled backups.
- Test restore using a test account/object before calling disaster recovery ready.
- Monitor B2 storage, transactions and egress allowances; confirm current pricing before provisioning.

Current state: B2 is an intended selective backup provider in the repository architecture. Do not claim a live B2 bucket, credentials, backup or restore until the owner creates/configures it and an end-to-end test passes.

## 6. AWS S3 — future optional provider

The code architecture has an optional S3-compatible adapter. Keep it disabled and unprovisioned unless a concrete archive, regional, compliance or portability requirement appears. Do not create an AWS account/bucket or incur charges for the current rollout. No automatic triple replication.

## 7. End-to-end data flow

### Business records
Browser → Firebase Authentication → verified UID → Firestore business collections.
All financial transactions remain in Firestore under the existing data model and trusted write paths.

### File upload/download
Browser → Firebase Auth token → trusted backend validates owner and policy → short-lived R2 presigned URL → private R2 object.
Backend verifies object metadata/checksum/size → writes metadata to Firestore.
Download follows the same ownership check and receives a short-lived GET URL.

### Selective backup
Admin/scheduler → trusted backend checks permission → reads approved R2 object → copies to private B2 → verifies byte count and SHA-256 → records backup metadata in Firestore.
Restore: authorized Admin → verify B2 copy → restore to a new/empty R2 key → verify checksum → update metadata.

### OTP
Signup UI → selected OTP backend (Firebase Functions or Cloudflare Worker) → challenge state in Firestore or D1, according to the chosen backend → email/WhatsApp provider → verify code → trusted backend claims verified identity in Firebase Auth.
R2 and B2 are not involved.

## 8. Recommended rollout order

| Order | Work | Gate |
|---|---|---|
| 1 | Keep Firebase Auth/Firestore as the existing application foundation; audit UID isolation and protected fields | Emulator tests and security review |
| 2 | Complete OTP architecture decision and provider tests; choose Firebase Functions or Worker+D1 for email OTP | Confirm plan/billing, provider credentials and controlled test delivery |
| 3 | R2 bucket setup only when a real file feature is ready; private bucket, scoped credentials and limits | Owner approval; cost alerts and upload/download/delete/UID tests |
| 4 | Connect one low-risk file feature through the existing object-storage client | R2 end-to-end test and regression tests |
| 5 | Configure B2 only when selective backup is required; test backup and restore | Owner account/bucket setup, least-privilege key and checksum-verified restore |
| 6 | Consider AWS S3 only if a new requirement justifies it | Separate cost/architecture approval |

## 9. Acceptance checklist

- [ ] Firestore remains the source of truth for all business/financial records.
- [ ] Authentication UID ownership is enforced server-side and in Rules.
- [ ] OTP state is not stored in R2/B2.
- [ ] OTP backend path is explicitly selected; no duplicate dispatch.
- [ ] R2 bucket remains private and has no public access.
- [ ] Upload/download URLs are short-lived and UID-scoped.
- [ ] Unsupported MIME types, oversized files and cross-user access are rejected.
- [ ] Upload finalization verifies size/type/checksum.
- [ ] Usage monitoring, budget alerts and app-level quotas are configured.
- [ ] B2 backup is selective, checksum-verified and restorable.
- [ ] Restore never overwrites an existing primary object without explicit approval.
- [ ] No production data migration or historical financial data change occurred.
- [ ] Live provider tests are recorded with exact branch/SHA/CI evidence.

## 10. Approval and safety boundaries

No paid plan upgrade, paid feature, bucket creation that incurs charges, overage-producing test, production secret deployment, production data migration, bulk backup, retention deletion, or production rollout without showing the exact change/cost/risk and receiving explicit owner approval.

Do not share card details, passwords, API keys, service-account JSON, OTP secrets or access tokens in chat or GitHub.

## 11. References

- Existing implementation design: `docs/OBJECT_STORAGE_ARCHITECTURE.md`
- Master workflow: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`
- Current status/evidence: `docs/KHARCHASAATHI_MASTER_PHASE_TRACKER.md`
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Backblaze B2 pricing: https://www.backblaze.com/cloud-storage/pricing
