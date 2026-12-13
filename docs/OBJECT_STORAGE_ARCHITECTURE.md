# KHARCHASAATHI — Object Storage Architecture (R2 / B2 / AWS S3)

> **Separation rule:** This document covers application file/object storage only. It does not define Email OTP storage or delivery. Email OTP uses Cloudflare Worker + D1 + Brevo transactional Email API v3 as recorded in `docs/FIXED_INFRASTRUCTURE_AND_STAGING_DECISIONS.md`. D1 is not a file store; R2 is not an OTP store or email sender. Firebase Storage is not selected and must not be enabled/upgraded for this architecture.

Last updated: 2026-12-13

## Owner-confirmed provider roles
- Cloudflare R2: primary private object/file storage.
- Backblaze B2: optional selective backup for approved critical objects; no automatic replication.
- AWS S3: future/optional provider; no provisioning or charges without explicit owner approval.
- Firebase Auth + Firestore: identity and structured business/transaction data; Firestore stores UID-scoped file metadata, while R2 stores file bytes.
- Keep R2 private and use server-authorized short-lived signed URLs and UID-derived object paths.


Last updated: 2026-12-07

## Decision

- Firebase Authentication and Cloud Firestore remain the identity and relational/transactional data layer.
- Cloudflare R2 is the intended primary object store for user uploads.
- Backblaze B2 is the intended selective off-site backup target. It is not written automatically for every upload.
- AWS S3 is implemented as a compatible optional provider for future archive/alternate-region use; do not provision or incur charges until the owner selects a concrete use case.
- Storage provider secrets and bucket names remain server-side. The browser receives short-lived presigned URLs only.
- Every object is namespaced under `users/{firebaseUid}/{objectId}/...`. The server derives UID from Firebase Auth; a client cannot choose another UID.
- Firestore metadata is stored at `users/{uid}/storageObjects/{objectId}`. Client reads are allowed for that UID; client writes are denied. Cloud Functions Admin SDK owns metadata mutations.
- No automatic R2+B2+S3 triple replication. Backup is a deliberate Admin-only operation to B2 or S3.
- Existing Firestore business records, financial history, Khata, ledger, Auth users and trial state are not migrated or modified by this integration.

## Implemented backend surface in this branch

- `createStorageUploadUrl`: creates a UID-scoped metadata record and a 5-minute presigned PUT URL.
- `finalizeStorageUpload`: HEAD-verifies object size and content type before marking metadata ready.
- `createStorageDownloadUrl`: returns a 5-minute presigned GET URL for the signed-in owner's ready object.
- `deleteStoredObject`: deletes only an object whose metadata belongs to the signed-in UID.
- `getStorageProviderStatus`: Admin-claim-only readiness summary; never returns credentials.
- `backupStorageObject`: Admin-claim-only selective copy to B2 or S3; source object remains unchanged; copy size and SHA-256 metadata are verified.
- `restoreStorageObjectFromBackup`: Admin-claim-only restore from a recorded B2/S3 replica; refuses to overwrite an existing primary object.
- Allowed upload MIME types: JPEG, PNG, WebP, PDF, JSON, plain text and CSV.
- Current managed-object limit: 25 MB. Large media/chunked multipart support is a separate follow-up.
- Firestore Rules reserve `storageObjects` for trusted server writes; owners may read only their own metadata.

## Browser integration

`js/object-storage.js` is loaded by the Business Dashboard after Firebase Auth/Firestore/Functions compat SDKs. It exposes `window.KSObjectStorage`:

- `list()` — list up to 100 metadata records for the signed-in UID.
- `upload(file)` — request a short-lived URL, PUT the file, then finalize server-side verification.
- `download(objectId)` — request a short-lived private download URL.
- `remove(objectId)` — remove the owner's object and recorded backup replicas.
- `providerStatus()`, `backup(objectId, "b2"|"s3")`, `restore(objectId, "b2"|"s3")` — Admin-claim-only management operations.

No current business module has an existing Firebase Storage upload integration. This client API is the integration surface for future invoice/attachment/document modules; do not replace or migrate existing business data with it automatically.

## Provider configuration

Set only in the intended KharchaSaathi staging project first, using Firebase Secret Manager. The Functions use one JSON secret named `OBJECT_STORAGE_CONFIG`, so an R2-only staging setup does not require B2 or AWS accounts to exist.

Example shape (replace every placeholder in the Secret Manager editor; never paste actual values into Git, browser JavaScript, screenshots, issues or chat):

```json
{
  "defaultProvider": "r2",
  "r2": {
    "accountId": "<CLOUDFLARE_ACCOUNT_ID>",
    "bucket": "<R2_BUCKET_NAME>",
    "accessKeyId": "<R2_ACCESS_KEY_ID>",
    "secretAccessKey": "<R2_SECRET_ACCESS_KEY>"
  },
  "b2": {
    "region": "<B2_S3_REGION>",
    "bucket": "<B2_BUCKET_NAME>",
    "accessKeyId": "<B2_KEY_ID>",
    "secretAccessKey": "<B2_APPLICATION_KEY>"
  },
  "s3": {
    "region": "<AWS_REGION>",
    "bucket": "<AWS_S3_BUCKET>",
    "accessKeyId": "<AWS_ACCESS_KEY_ID>",
    "secretAccessKey": "<AWS_SECRET_ACCESS_KEY>"
  }
}
```

The `b2` and `s3` objects are optional until those providers are actually provisioned. Create bucket-scoped, least-privilege credentials for each provider and store them only in this Secret Manager value. AWS S3 currently requires an explicit access-key pair in this adapter; rotate it periodically. Configure only the R2 object first, then add B2/S3 fields after the respective account and bucket are ready.

R2 endpoint is generated as `https://{accountId}.r2.cloudflarestorage.com` with S3 region `auto`.
B2 endpoint is generated as `https://s3.{region}.backblazeb2.com`.
AWS S3 uses the regional AWS SDK endpoint.

## Current published pricing snapshot (USD; verify before provisioning)

- **Cloudflare R2 Standard:** 10 GB-month free, 1 million Class A operations and 10 million Class B operations included monthly; paid storage currently $0.015/GB-month. Internet egress is free. Operations beyond included usage are billed separately.
- **Backblaze B2:** first 10 GB free on the published pricing page; current listed starting rate $6.95/TB/month, free egress up to 3× average monthly stored data, then $0.01/GB. Transaction pricing page lists many Class A/B/C calls as free; confirm current account/region terms.
- **AWS S3:** pricing depends on region, storage class, request type and transfer route. AWS currently documents the first 100 GB/month internet data transfer out as free aggregated across AWS services and regions (excluding China and GovCloud); storage and request charges remain. Use the AWS pricing calculator for the selected region and expected workload.

Sources:
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Cloudflare plans/free allowances: https://www.cloudflare.com/plans/
- Backblaze B2 pricing: https://www.backblaze.com/cloud-storage/pricing
- Backblaze transaction pricing: https://www.backblaze.com/cloud-storage/transaction-pricing
- Backblaze S3-compatible integration guide: https://www.backblaze.com/docs/en/cloud-storage-get-started-with-a-backblaze-integration
- AWS S3 pricing: https://aws.amazon.com/s3/pricing/

## Bucket CORS and privacy requirements

All buckets must remain private; do not enable public bucket access or public object URLs. Configure bucket CORS before browser upload tests:

- Allowed origin: the exact KharchaSaathi staging origin during staging, then `https://kharchasaathi.in` for production. Add `https://www.kharchasaathi.in` only if the app actually uses it.
- Allowed methods: `PUT`, `GET`, `HEAD`.
- Allowed request headers: `Content-Type`.
- Expose response headers: `ETag`, `Content-Length`, `Content-Type`.
- Keep presigned URL expiry at five minutes; do not use wildcard origins for production.

Do not allow public list, public read, or anonymous write at the bucket level. The app uses private buckets and UID-scoped presigned requests.

## Required staging verification before any production use

1. Provision separate KharchaSaathi-owned buckets/accounts; do not use the retired JioMart project as a live storage target.
2. Create least-privilege credentials restricted to the intended bucket and required operations.
3. Configure secrets only in staging Secret Manager; do not expose secret values to the frontend.
4. Test R2 upload → finalize → download → delete with two separate Firebase UIDs; confirm cross-UID access fails.
5. Test selective R2 → B2 backup, verify byte count and SHA-256 checksum, then remove the test primary object and test restore/download from B2.
6. Test AWS S3 upload/download/delete and cross-account isolation only if an AWS account/bucket is actually provisioned.
7. Test provider outage, expired presigned URL, oversize file, unsupported MIME type, interrupted upload, missing object and metadata mismatch.
8. Add lifecycle/retention only after backup restore tests and an approved retention policy.
9. Add App Check enforcement after the production web app is registered and valid-token traffic is verified.
10. Add cost alerts and usage monitoring before production traffic.

## Not done / owner actions

- No Cloudflare, Backblaze or AWS account/bucket was created by this code change.
- No paid resources, billing plan, API keys, access policies, DNS, secrets or provider settings were changed.
- No live provider upload or restore has been claimed.
- Real end-to-end provider verification remains NOT_TESTED until staging credentials and buckets exist.
- Firebase Functions deployment requires the correct project, billing eligibility and Secret Manager IAM. Do not deploy to production as part of this PR.
