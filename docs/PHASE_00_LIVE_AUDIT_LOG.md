# KharchaSaathi — Phase 00 Live Audit Log

**Audit date:** 2026-12-09 (IST)  
**Repository:** `kharchasaathi/kharchasaathi.github.io`  
**Baseline main SHA at audit start:** `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5`  
**Status:** IN PROGRESS — do not mark Phase 00 complete until every required item has evidence.

This file is the running evidence log for Phase 00. Record each newly verified screenshot, repository state, console observation, test, and outstanding item here so the owner is not repeatedly asked to provide the same evidence. Distinguish owner-provided screenshot evidence from independently verified live configuration.

## 1. GitHub baseline

- Default branch: `main`.
- Main SHA verified during this audit: `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5`.
- Main Actions observed successful:
  - Firebase Firestore Rules Deployment — run [48106666111](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666111).
  - Firebase Hosting — run [48106666158](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666158).
  - Firestore Security Rules — run [48106666124](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48106666124).
- Hosting workflow deploys to Firebase project `kharchasaathi-main` on pushes to `main`.
- Successful workflow runs prove those jobs completed; they do not prove all live application modules or Firebase Console settings are correct.

## 2. Open PR inventory — 2026-12-09

- PR #103 — Cloudflare Worker backend for numeric email OTP — OPEN, not deployed. Head observed: `1afa8c7dcfd15758632babe97cfd2fe21fa0a0db`.
- PR #104 — Firebase, R2 and B2 service responsibility documentation — OPEN.
- PR #101 — Phase 00 / staging baseline documentation — OPEN.
- PR #99 — OTP design documentation — OPEN.
- PR #96 and #95 — Phase 01 security design/audit documentation — DRAFT.
- Other historical open documentation PRs require review before any merge. Do not bulk-merge.

## 3. PR #103 audit notes

- CI run [48110713231](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48110713231) passed syntax validation and D1 schema-file existence checks only.
- `workers/email-otp/wrangler.toml` still contains a placeholder D1 database ID and a database name that differs from the Cloudflare database shown by the owner.
- Signup frontend integration to `/send`, `/verify`, and `/claim` is not included in this PR.
- Worker secrets and real provider delivery have not been verified.
- Security review and automated tests for replay, concurrency, claim races, token freshness/revocation, and signup integration are still required.
- Therefore PR #103 is NOT READY TO MERGE/DEPLOY based only on the current evidence. Preserve it and resolve blockers before production use.

## 4. Cloudflare D1 — owner-provided dashboard evidence

The following facts were confirmed from screenshots shared by the owner on 2026-12-09:

- Database name: `kharchasaathi-email-otp-prod`.
- Database ID: `95bb478f-458a-42d8-b7b5-4cd7405fa444`.
- D1 overview showed 2 tables.
- Explore Data table list showed:
  - `email_otp_challenges`
  - `otp_rate_limits`
- Overview for the selected last-24-hours period showed:
  - Total queries: 7
  - Rows read: 36
  - Rows written: 7
  - Current storage used: 32.77 KB
  - Billable usage: $0.00
  - Region shown: Asia Pacific (APAC)

**Evidence classification:** owner-provided Cloudflare dashboard screenshots; recorded as observed UI values, not independently queried account telemetry.

**Safety note:** The database name includes `prod`, but this does NOT authorize connecting it to production. Existing rows/queries indicate the database is not empty. Do not clear, alter, rename, or repurpose it during this audit. First identify the origin and purpose of existing activity and confirm schema compatibility.

## 5. D1 configuration mismatch

- Cloudflare dashboard database: `kharchasaathi-email-otp-prod`.
- PR #103 Wrangler config database name: `kharchasaathi-email-otp`.
- PR #103 Wrangler config database ID: placeholder `REPLACE_WITH_D1_DATABASE_ID`.
- Do not update config or deploy until the target environment (isolated staging vs production) is explicitly decided, existing database contents are understood, and the Worker security review passes.

## 6. Cloudflare R2 / Worker status

- Prior owner-provided dashboard evidence indicated R2 subscription active, no bucket created, and no object-storage usage. Reconfirm before relying on this as current.
- PR #103 README states the Worker is not deployed and requires account-owner setup.
- No live deployed Worker has been verified in this audit yet.
- R2 is for private object/file storage; D1 is for OTP challenge and rate-limit metadata. R2 is not the OTP database or email delivery service.

## 7. Phase 00 checklist

| Audit item | Status | Evidence / next action |
|---|---|---|
| GitHub repository and main SHA | PASS | Live repository audit; SHA recorded above |
| Main Actions baseline | PASS | Three successful run links above |
| Open PR inventory | PARTIAL | Key PRs recorded; review all remaining PRs before merge |
| PR #103 code and CI review | PARTIAL | CI scope and blockers recorded; deeper security/test review pending |
| Cloudflare D1 identity and tables | PASS (screenshot evidence) | Name, ID, table names recorded above |
| Cloudflare D1 existing activity | PARTIAL | Usage metrics recorded; source/purpose of existing rows/queries unknown |
| Cloudflare Worker deployment | PENDING | Verify Workers & Pages deployment list |
| Worker secrets/configuration | PENDING | Never request or store secret values in GitHub notes |
| Cloudflare R2 bucket and settings | PENDING | Reconfirm bucket, region/location, access, usage and billing |
| Firebase deployed Rules/Auth/App Check | PENDING | Verify live Firebase Console, not repository source alone |
| JioMart staging resource inventory | PENDING | Inventory only; do not reset/delete or change JioMart resources |
| Production/staging separation | PENDING | Confirm project IDs, origins, credentials and data boundaries |
| Final Phase 00 evidence review | PENDING | Complete only when all required checks have PASS evidence |

## 8. Non-negotiable safety rules

1. Do not rebuild KharchaSaathi. Preserve existing code, modules, financial logic, user identities, business data and history.
2. Do not change production Firebase data, Rules, Auth, billing, hosting, or secrets during Phase 00.
3. Do not delete/reset JioMart resources. Existing JioMart users, data, hosting, rules, billing and files must remain untouched.
4. Do not deploy a Worker or connect D1 to production until security, environment isolation, provider credentials, and tests pass.
5. No paid-plan upgrade, paid resource, or spending commitment without explicit owner approval.
6. Never put API keys, SMTP keys, service-account JSON, private keys, OTPs, passwords, or tokens in GitHub notes.
7. Keep evidence statuses precise: PASS, PARTIAL, PENDING, BLOCKED. Do not mark a phase complete based on screenshots or CI checks that do not prove the full criterion.
8. Append future Phase 00 findings to this file rather than asking the owner to repeat already recorded evidence.

## 9. Next Phase 00 actions

1. Inspect the two D1 table schemas without exposing or copying personal row data.
2. Verify the Worker list/deployment status in Cloudflare.
3. Verify R2 bucket inventory and settings.
4. Verify live Firebase project identity, deployed Rules, Auth settings and App Check.
5. Inventory the proposed JioMart staging resources without modifying them.
6. Reconcile findings, update the master phase tracker, and only then decide whether Phase 00 completion criteria are met.
