# Phase 00 — Cloudflare Account and Integration Audit

**Audit date:** 2026-12-16 (IST)  
**Repository:** `kharchasaathi/kharchasaathi.github.io`  
**Main baseline:** `e491c3828a703b9eb8f850c5b0bbc950f9f27f50` (PR #117 merge)  
**Scope:** GitHub source/configuration audit plus previously supplied owner-console evidence. This is not a claim of live Cloudflare account access.

## 1. Executive status

| Area | Status | Evidence / limitation |
|---|---|---|
| Worker source and signup integration | CODE AUDIT COMPLETED; NOT DEPLOYED | PR #103 source reviewed. It adds `/send`, `/verify`, `/claim`, signup calls and automated tests. PR #103 remains open. |
| D1 database identity/schema | PARTIAL — owner screenshot evidence | Existing database `kharchasaathi-email-otp-prod`, ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`; OTP tables and expiry index previously shown. `PRAGMA integrity_check` returned `SQLITE_AUTH`; integrity is not verified. |
| D1 Worker binding | CONFIGURED IN SOURCE; ENVIRONMENT SAFETY REVIEW REQUIRED | Wrangler config binds the same D1 ID at top level and under `env.staging`. The database name includes `-prod` but README says staging/test-only. No production connection is approved. |
| Worker deployment / secrets | NOT DEPLOYED / NO PROJECT | Owner screenshots dated 2026-12-16 show Workers & Pages: “No projects found”; usage 0 / 100,000 requests and 0 / 200,000 observability events today. No Worker project is currently listed in this account view. Secrets are not evidenced. |
| Signup endpoint | NOT CONFIGURED ON MAIN | `js/email-otp-config.js` sets `KS_EMAIL_OTP_WORKER_URL = ""`. The endpoint must remain empty until a verified staging Worker exists. |
| R2 bucket and configuration | ACCOUNT ACTIVE; NO BUCKET | Owner screenshots dated 2026-12-16 show R2 Object Storage overview and account details, but the bucket list explicitly says “You haven't created a bucket yet.” Usage shows 24 Class A operations, 0 Class B, 0 B stored and $0.00 billable usage for the displayed period. R2 free allowance shown: up to 10 GB storage, 1 million Class A and 10 million Class B operations/month. |
| Backblaze B2 / AWS S3 | NOT PROVISIONED / NOT TESTED | Repository adapter code exists, but no live account, bucket, credentials or backup/restore test is evidenced. |
| Production/staging isolation | NOT VERIFIED END-TO-END | Worker README requires a dedicated staging Firebase project/service account and staging origin. No live deployment or end-to-end isolation test is evidenced. |

## 2. Email OTP architecture — important distinction

- **Cloudflare D1** stores OTP challenge metadata and rate-limit counters.
- **Cloudflare Worker** exposes the send, verify and claim API.
- **Brevo Email API v3** delivers the email. A Worker is not an email delivery provider; Brevo API credentials and a verified sender are required.
- **Firebase Authentication remains the identity provider**: the Worker validates Firebase ID tokens and calls Identity Toolkit to set `emailVerified=true`. This does not require Firebase Cloud Functions or a Blaze upgrade, but it does not remove Firebase Authentication from the app.
- **R2 is not required for email OTP.** R2 is object/file storage for uploads and attachments. D1 is the OTP database. Upgrading R2 does not configure D1, deploy a Worker, or deliver email.

## 3. PR #103 source review

PR #103 (`feat(otp): integrate Cloudflare D1 and Worker numeric email OTP`) is OPEN and targets `main`. It changes 11 files and adds:
- Worker routes `POST /send`, `POST /verify`, and authenticated `POST /claim`.
- D1 schema for `email_otp_challenges`, `otp_rate_limits`, and the expiry index.
- Brevo API v3 delivery; HMAC-only OTP storage; 5-minute expiry; one-time verification; resend cooldown; per-email/IP limits; five-attempt limit; scheduled expiry cleanup.
- Signup UI calls and a Worker URL config file.
- Automated Worker tests and signup integration validation.

### Remaining code/configuration gates
1. The Worker URL in the public frontend config is intentionally blank. Signup cannot use this Worker until a staging endpoint is deployed and configured in a staging-only build.
2. Worker secrets are required: `BREVO_API_KEY`, `EMAIL_FROM`, `OTP_HASH_SECRET`, and staging-only `FIREBASE_SERVICE_ACCOUNT_JSON`. Non-secret variables: `FIREBASE_PROJECT_ID` and `ALLOWED_ORIGIN`. No secret values should be committed or shared in chat.
3. Wrangler's top-level and staging D1 bindings both point to the database whose name contains `-prod`. Keep this resource disconnected from live signup. Confirm its intended use and integrity before any remote schema operation or deployment.
4. Worker ID-token verification checks signature, issuer, audience and expiry, but the reviewed code does not perform Firebase token revocation checking or enforce a meaningful recent-authentication window. Review this before accepting the claim route for production.
5. Tests use an in-memory D1 mock for behavior; they are not a live Cloudflare D1, Brevo delivery, Firebase Auth or full browser signup test.
6. PR #103 must not be merged/deployed to production merely because its CI passes. First complete the staging security review and controlled end-to-end tests.

## 4. R2 / object-storage source review

- `docs/OBJECT_STORAGE_ARCHITECTURE.md` defines R2 as primary private object storage, B2 as selective backup, and S3 as optional future storage.
- `functions/storage-adapters.js` implements provider configuration and tests cover the R2 endpoint/region configuration.
- Storage backend functions use server-side configuration; the browser should receive short-lived signed URLs. UID-scoped paths and server-controlled metadata are the intended boundary.
- `OBJECT_STORAGE_CONFIG` is a Firebase Functions Secret Manager value in the current implementation. It is not a Cloudflare Worker binding.
- No R2 bucket, B2 bucket, S3 bucket, credentials, CORS policy, live upload, cross-UID denial, backup or restore has been independently verified by this source audit.
- R2 is independent of D1/OTP and should not be added to the Worker unless a separate concrete requirement is approved.

## 4A. Confirmed Firebase staging decision and R2 bucket mapping

Updated owner decision (2026-12-16): launch-first; do not make a separate staging environment or multi-cloud storage a Phase 00/pre-launch blocker.

- Production Firebase project remains `kharchasaathi-main`; preserve its Auth users, Firestore data, Rules and Hosting configuration.
- `jiomart-digital` and `kharchasaathi-staging` are historical staging artifacts only. No deployment, cleanup, migration or repurposing is authorized by this workflow. Preserve all JioMart resources.
- Firebase Authentication and Firestore remain the existing identity/business-data backend. Do not migrate or replace them.
- Cloudflare D1 may be used for OTP challenge/rate-limit metadata only after environment, schema and integrity are verified. A Worker provides API logic; Brevo (or an approved email provider) delivers email.
- R2 is separate private object/file storage. No bucket currently exists in the owner screenshots. Bucket creation and live file-transfer tests are deferred until required for a launch feature and explicitly approved.
- B2, AWS S3, cross-cloud replication, complex staging and disaster-recovery automation are post-launch work, not Phase 00 blockers.
- Never delete, alter or repurpose JioMart collections, files, Auth users or settings.

## 4B. Phase 00 Cloudflare task 3 — exit criteria

Creating two R2 buckets by itself does **not** complete this task. The task closes only when all applicable evidence is recorded:

1. Cloudflare account inventory: account identity, access/roles and relevant product availability confirmed without exposing secrets.
2. Workers: project inventory checked; OTP Worker source/security reviewed; staging Worker deployed only after required configuration and secrets are supplied securely; endpoint and allowed origin verified.
3. D1: intended database identified, staging/production separation decided, schema and integrity checked with appropriate permissions, Worker binding verified. The existing database name containing `-prod` must not be bound to staging until its intended environment is resolved.
4. R2: staging and production buckets created in the intended account, with private access, separate credentials/policies, CORS/lifecycle settings as required, and verified upload/download plus unauthorized-access denial.
5. Integration evidence: Worker↔D1 and storage adapter↔R2 tested in staging; no production data or JioMart data touched.
6. GitHub evidence: config/docs/validation committed, CI passed, PR merged, and deployment state recorded.

No live Cloudflare resource creation, secrets, D1 migration or deployment is claimed by this repository-only audit.

## 5. Owner-console evidence already recorded — do not request again

- D1 database name/ID and table names are recorded in `docs/PHASE_00_LIVE_AUDIT_LOG.md`.
- Previously supplied D1 table screenshots showed the two OTP table schemas and expiry index. The separate integrity check was blocked by `SQLITE_AUTH`.
- Current owner screenshots dated 2026-12-16 confirm Workers & Pages has no projects and R2 has no buckets in the displayed Cloudflare account. R2 is enabled/available; usage panel shows 24 Class A operations, 0 Class B, 0 B storage and $0.00 billable usage for the displayed billing period. The R2 page advertises up to 10 GB storage, 1 million Class A and 10 million Class B operations free each month. The screenshots show an account ID and a truncated `kharchasaathi-official.worke...` subdomain; the full account ID is deliberately not copied into this report.
- Do not ask for Firebase screenshots again for this Cloudflare task.

## 6. Exact remaining owner-console evidence

The screenshots supplied on 2026-12-16 close the requested basic account inventory:
1. Account details panel is visible; account ID and truncated account subdomain are present.
2. Workers & Pages project list confirms no projects/Worker deployment currently listed.
3. R2 overview confirms the service page is available but the bucket list is empty.

Still not evidenced by these screenshots: API token inventory/permissions, Worker secrets, D1 remote connectivity/integrity, R2 bucket settings (because no bucket exists), CORS, signed URL behavior, live upload/download, or B2 backup/restore. Do not send API tokens, access keys, secret values, service-account JSON, email OTPs or private key material.

Do not send API tokens, access keys, secret values, service-account JSON, email OTPs or private key material. Do not create a bucket, Worker, database, deploy, run a remote migration, or change billing as part of this audit.

## 7. Phase 00 disposition

**Cloudflare source/configuration audit:** COMPLETED.
**Staging:** DEFERRED POST-LAUNCH; historical `jiomart-digital` / `kharchasaathi-staging` artifacts are not an approved active target.  
**R2 / B2 / AWS:** DEFERRED; no R2 bucket or B2/S3 provisioning is required for Phase 00.  
**Cloudflare live account inventory:** BASIC CONSOLE EVIDENCE RECEIVED — no Worker project and no R2 bucket existed in the displayed 2026-12-16 account view. D1 integrity/binding and secrets remain unverified.  
**Email OTP implementation:** PR #103 remains open and not deployed; security review, environment isolation and real delivery tests remain outstanding.  
**Production readiness:** NOT APPROVED. No production resource, data, secret, signup setting or deployment was changed by this audit.


## 8. Owner decision alignment — 2026-12-16

This section supersedes earlier pre-launch staging/bucket requirements in this report. Launch-first decisions in the latest Master Workflow govern. Deferred infrastructure is not marked completed; it is explicitly DEFERRED and excluded from the Phase 00 exit gate. Do not create resources or incur charges without explicit owner approval.
