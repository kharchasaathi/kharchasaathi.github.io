# KHARCHASAATHI — Fixed Infrastructure & Staging Decisions

Last updated: 2026-12-13
Status: OWNER-CONFIRMED ARCHITECTURE DECISIONS
This document is the single source of truth for the decisions below. Do not change providers, merge responsibilities, or propose alternatives in later phases unless the owner explicitly reopens a decision.

## 1. Separate environments

- Production Firebase project: `kharchasaathi-main`.
- Intended staging Firebase project: existing `jiomart-digital` project, repurposed for KharchaSaathi staging because the Firebase project-creation quota is exhausted.
- Production and staging must remain isolated: separate Firebase project configuration, Auth users, Firestore data/rules, hosting targets, Worker environment/bindings, secrets and test accounts.
- Never point staging code, Worker secrets, or test clients at `kharchasaathi-main`.
- Do not delete the Firebase project to try to increase project-creation quota. Deleting GitHub files/repositories or Firebase Storage objects does not increase Firebase project-creation quota; project deletion is not a useful shortcut.
- The GitHub repository `kharchasaathi/jiomart-digital` is retained for the staging codebase. Its JioMart website source files have been removed from `main`; only a staging README remains as of 2026-12-13. This does not delete Firebase resources or historical Git commits.

## 2. Email OTP — fixed provider responsibilities

**Cloudflare Worker + Cloudflare D1 + Brevo Email API** is the selected Email OTP architecture.

- Cloudflare Worker: server-side OTP API, validation, rate limiting, Firebase ID-token verification and trusted Firebase custom-claim operation where required.
- Cloudflare D1: OTP challenge metadata only, including email, OTP HMAC/hash, creation/expiry timestamps, attempt count, delivery state, verification/claim state and rate-limit counters.
- Brevo transactional Email API v3: sends the numeric Email OTP email. D1 does not send email.
- OTP rules remain: cryptographically secure six-digit OTP; store only an HMAC/digest, never plaintext; five-minute expiry; one-time use; five failed attempts maximum; resend cooldown and per-email/IP rate limits; bind successful verification to the intended Firebase UID; never trust client-supplied verification claims.
- Keep Brevo API credentials and OTP HMAC secret in Cloudflare Worker secrets, not GitHub source, frontend code, D1 rows or chat. A GitHub Actions repository secret is not automatically a Cloudflare Worker secret; configure each secret in the intended Worker environment separately.
- Use a separate staging Worker environment and staging D1 binding. Do not bind a staging Worker to production data or credentials.
- The existing D1 database `kharchasaathi-email-otp-prod` (ID `95bb478f-458a-42d8-b7b5-4cd7405fa444`) was created and its schema was owner-reported/seen in screenshots. Its name includes `prod`; do not assume it is safe for staging or connect it to live production. Verify its contents, access, environment binding and isolation before reuse. Do not recreate the database/schema without evidence they are missing.
- Firebase Auth remains the identity provider; the Worker integrates with Firebase Auth using server-side token verification and narrowly scoped trusted Admin operations. No caller may set `emailVerified` or privileged claims directly.
- Firebase Cloud Functions/Blaze/SMS Phone Auth are not the selected Email OTP delivery path. Do not switch the OTP sender to Firebase Functions, Firebase Storage, R2, SMS or WhatsApp without explicit owner approval.

## 3. File/object storage — separate from OTP

- Cloudflare R2 is the selected primary private object store for application files: product/business images, invoices, repair photos, documents, attachments, exports and generated PDFs.
- Backblaze B2 is the selected optional selective backup destination for approved critical objects and disaster-recovery copies. It is not an automatic mirror of every upload.
- AWS S3 is a future/optional compatible provider only; do not provision or incur charges until the owner approves a concrete need.
- R2 is not the OTP challenge database and is not needed to send or verify Email OTP.
- D1 is not the application file store. Do not put uploaded files or business documents into D1.
- Firebase Storage is not part of the selected architecture. The owner screenshot for `jiomart-digital` showed Firebase Storage requires a Blaze billing upgrade and had no Files view available. Do not upgrade Firebase or enable Firebase Storage for this design.
- Firebase Authentication + Cloud Firestore remain the identity and structured business/transaction data layer. R2 stores file bytes; Firestore stores UID-scoped metadata/pointers as designed.
- Keep R2 buckets private. Use server-authorized, short-lived signed URLs and UID-derived object paths. Never expose provider credentials or public bucket access.

## 4. Staging repurpose and cleanup guardrails

- The JioMart Firebase project is being repurposed as KharchaSaathi staging, not deleted.
- GitHub JioMart website source cleanup is complete on the retained repository; this is separate from Firebase data cleanup.
- Firebase Storage was not enabled in the owner screenshot; therefore no Firebase Storage file deletion is currently required or possible from that screen.
- Before reusing the Firebase project, inventory Authentication users, Firestore collections/documents, Hosting sites/targets, Rules, indexes, registered apps, service accounts, extensions and any other active resources.
- Do not delete Firestore data, Auth users, Hosting sites/configuration, service accounts, rules, indexes or the Firebase project merely because they are JioMart-related. First identify exact resources, determine whether any are needed for recovery, show the exact deletion list, and obtain explicit owner approval.
- Keep production `kharchasaathi-main` unchanged. Do not deploy staging code or secrets to production.

## 5. Change-control rule

These provider roles and environment boundaries are fixed decisions. Before proposing a change, read this file and the related OTP/object-storage docs. If an existing document or code path conflicts, record it as a documentation/implementation mismatch and align it to this decision; do not silently change the architecture or ask the owner to choose the same providers again.

A phase is complete only after evidence-backed staging isolation, delivery, security and regression tests pass. A screenshot, code commit or CI pass alone is not live end-to-end verification.
