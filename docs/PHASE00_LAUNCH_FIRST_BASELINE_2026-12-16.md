# KharchaSaathi — Phase 00 Launch-First Baseline

**Audit date:** 2026-12-16 (IST)  
**Repository:** https://github.com/kharchasaathi/kharchasaathi.github.io  
**Current main SHA:** `e491c3828a703b9eb8f850c5b0bbc950f9f27f50`  
**Status:** AUDIT BASELINE RECORDED; EXIT REVIEW OPEN / NOT COMPLETED.

## Owner-approved scope

Pre-launch focus is limited to protecting the existing production application, confirming its baseline, resolving launch-critical security and financial integrity risks, and verifying essential live functionality. Do not rebuild the app. Keep Firebase Authentication and Firestore. Keep Firebase Spark; do not upgrade to Blaze. No paid resources, secret changes, production configuration changes or destructive data operations without explicit approval.

Defer separate staging infrastructure, R2 bucket provisioning/live transfer tests, B2, AWS S3, multi-cloud replication, advanced quotas/analytics and automated disaster recovery until post-launch. These are DEFERRED, not completed. Preserve `jiomart-digital` and all JioMart resources; do not deploy to, clean, repurpose or migrate them.

## Verified GitHub baseline

- Repository exists, public, default branch `main`.
- Current main SHA: `e491c3828a703b9eb8f850c5b0bbc950f9f27f50` (PR #117 merge SHA / PR #118 base SHA).
- PR #117 Firebase/Firestore compatibility audit merged; Firestore Rules workflow #49401210574 SUCCESS.
- PR #115 CI/Firebase CLI repair merged; exact-head validation runs #49401054222 and #49401054093 SUCCESS.
- PR #113 manual-only staging Hosting workflow merged; no staging deployment was performed or approved by this audit.
- PR #118 Cloudflare audit is open; do not treat it as merged until CI and merge are verified.
- PR #103 Email OTP is not merged/deployed and remains subject to security and real-delivery gates.
- PR #111 must not be merged as-is: its diff changes production Firebase client/Hosting selection to `jiomart-digital` / staging.
- Other historical open PRs are inventoried in `docs/PHASE_00_LIVE_AUDIT_LOG.md`; do not bulk-merge/close.

## Production and live website

- `js/firebase.js` points to Firebase project `kharchasaathi-main`.
- `.firebaserc` default project remains `kharchasaathi-main`; it also contains a historical staging alias. Do not change production selection.
- Firebase Hosting workflow for current main SHA: run #49815877522 SUCCESS.
- Public `https://kharchasaathi.in/` responds with the KharchaSaathi landing page. This is only a public-page availability check, not authenticated module/financial/mobile QA.

## Firebase / Firestore

- PR #117 records UID-scoped Rules source matching the owner-provided Rules screenshot and passing emulator validation.
- Active browser business data paths are under `users/{uid}`; no evidence supports loosening the default-deny catch-all for legacy root collections.
- Exact live published Rules version/timestamp remains NOT VERIFIED.
- Existing Auth/App Check screenshots were reviewed and recorded; do not ask the owner to resend them. App Check registration/provider hardening remains a Phase 01 follow-up.
- Phase 01 HIGH finding: owner-writable `/users/{uid}` root document may include trusted entitlement/admin fields. Protect these through trusted backend/Rules design.

## Cloudflare / OTP / object storage

- 2026-12-16 owner screenshots show no Worker project and no R2 bucket in the displayed Cloudflare account. R2 plan availability does not mean a bucket exists.
- D1 table screenshots exist, but `PRAGMA integrity_check` returned `SQLITE_AUTH`; integrity is NOT VERIFIED. Do not connect, migrate or clear this D1 database until its purpose and integrity are resolved.
- PR #103 Worker Email OTP is not merged/deployed. Worker URL remains blank; secrets/provider setup and actual email delivery are unverified. Security review must address token revocation/recent-authentication and concurrency/replay concerns.
- R2 is not needed for OTP. D1 stores challenge/rate-limit metadata; Worker provides API; approved email provider sends; Firebase Auth remains identity provider.

## Phase 00 checklist

| Item | Status | Evidence / boundary |
|---|---|---|
| Repository/default branch/main SHA | PASS | GitHub repository and PR base verified |
| Main CI baseline | PASS | Firebase Hosting #49815877522 SUCCESS; Rules and validation evidence above |
| Open PR and branch inventory | PARTIAL | Inventoried; stale PRs need final triage |
| Production Firebase project selection | PASS | Source + .firebaserc point to kharchasaathi-main |
| Firestore Rules source/emulator | PASS | PR #117 and run #49401210574 |
| Exact live Rules publication timestamp | NOT VERIFIED | Screenshot does not expose published version/timestamp |
| Auth/App Check live re-poll | PARTIAL | Existing screenshots reviewed; not current API polling |
| Cloudflare Worker/R2 inventory | PASS (screenshot evidence) | No Worker project / no R2 bucket in displayed account view |
| D1 integrity and binding safety | NOT VERIFIED | SQLite AUTH result; no remote operation attempted |
| Public website availability | PASS | Landing page responds |
| Authenticated module / financial / mobile smoke tests | NOT VERIFIED | Requires controlled authenticated browser session/test account |
| Separate staging, R2 buckets, B2/S3, advanced backup | DEFERRED | Post-launch; not Phase 00 blockers |

## Exit decision

Phase 00 is not marked complete yet. The GitHub baseline and source audits are recorded, but current open-PR triage, exact published Rules evidence boundary, and authenticated live smoke testing remain open. Once those checks are completed or the owner explicitly accepts a documented limitation, update the tracker and move to Phase 01. No Phase 01 implementation is authorized by this audit entry.

## Safety record

No production Firebase Rules/Auth/App Check settings, customer/business data, JioMart resources, Cloudflare resources, secrets, billing settings, R2 buckets, Worker deployments or production configuration were changed during this audit.
