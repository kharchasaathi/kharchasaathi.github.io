# KharchaSaathi — Phase 01 Deployment & Rollback Plan

## 27 December 2026 · Published profile protection

The owner approved this limited Rules change. The site and its nested business collections continue to use their current contract. No application release, migration, account change, paid resource or Worker deployment accompanied it.

| Check | Evidence |
|---|---|
| Before | The active 8 December source matched [the previous main file](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/6c4c5b422ffa3cac1d7d71d4192871e8b763b3d6/firestore.rules). SHA-256 of the trimmed text was `ed16a2a16e57570b220bd340ba7434872de310c22280948a34e3f80697b866eb`. |
| Candidate | [Reviewed numeric-date Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/3b0128a99234c685805b441bc01b1d1f1c2ad4fb/docs/phase01-profile-guard.rules) passed [the 29-case suite](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52044864195). The staging editor matched the entire source before Publish. |
| After | The default database showed the starred 27 December release at 08:06 IST. An independent console view returned all 3,130 bytes. SHA-256 `9d0231b4c693582547f8eb8e036d913cfa65ab0402ae8c8df235f78b21d00d4e`. The part starting with the storage metadata comment was unchanged. The console timestamp and code hash identify the observed revision. No provider release ID was captured. |
| Rules Playground | The same synthetic owner could read the root and create a normal 14-day profile. Anonymous and cross-account reads were denied. Changing one field at a time denied a 30-day end date, active subscription and self-assigned admin. Seven simulations, no customer record writes. |
| Published client | [Draft #143](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/143) pairs [the same Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/96fc73cd177b538af27f406796d5a5ea285c7dea/firestore.rules) with tests that execute the current signup initializer. [All nine emulator cases passed](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52046144348). No client files changed. |

### Protect the published version

1. Check the active Firebase project, default database, source and release again before any deployment. The main branch at the revision above still holds the older policy. A [CLI Rules deployment](https://firebase.google.com/docs/rules/manage-deploy) can replace console changes. Check all automatic triggers even for test changes. Do not deploy that older tree or deploy the final Rules in isolation. Keep the draft mirror under review. When reconciling the final candidate, preserve the final proof, expiry and grant checks.
2. Use a synthetic owner and another UID for simulation. Repeat the two allowed and five denied outcomes above. In a controlled test verify signup, setup completion, reads and failed-signup cleanup. A successful Rules simulation does not establish end-to-end delivery, session propagation or the behavior of installed old clients.
3. On a confirmed regression, preserve the active source and impact evidence. Prefer a reviewed compatible fix. If immediate rollback is required under the specific approval, first verify no intervening deployment and compare the previous source against the pinned copy. Restoring the former policy reopens owner changes to sensitive fields. Restore only for the accepted incident, verify the active source and affected paths again, and reapply tested protection promptly. Do not erase records or treat old plan values as verified. If the active revision has changed, pause and reconcile it first.
4. For the later combined release retain the appropriate protected recovery version, rehearse the operator procedure and verify real grant expiry and recovery. This limited release does not authorize that cutover.

## 27 December 2026 · Verified API recovery

The controlled API check returned 403 before approval, then 200 after approval. On the standard Worker the same signed-in session returned 200, retained an earlier success briefly after suspension, then returned 403. After restoration it returned 200 again. A synthetic wrong UID failed locally. Separate tests cover two distinct signed identities. This exercise did not use another live account or request a business-write lease.

1. For an approved pause, preserve the original private value and retain the invitation only. A successful KV edit alone cannot prove that denial has propagated. [Cloudflare documents eventual consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/). Record the decision from a fresh authorization request. Do not infer an immediate or global cutoff from a single location.
2. If the dashboard reports an error, read the saved value again before retrying. A recovery save failed once in this test. The private reread still showed a suspended entry. Reapplying the approved value, refreshing the record and verifying a fresh 200 confirmed recovery. Stop on any changed identity or unexpected value.
3. If continued access is unsafe, use the approved Worker Access guard and verify the denial. Keep new grants paused until the actual stored state, identity and route agree. At release, repeat with active write deadlines, separate devices and the final client. A no-write check cannot establish these outcomes.

## 26 December 2026 · Controlled Admin route checks

1. Record the current Worker revision, scope, binding names and route privately. Keep the four proxied apex records, valid origin certificate, Full (strict), DNS-only mail records, fail-closed HTTPS route and disabled alternate URLs. The Access sign-in screen on the ordinary API path prevents app acceptance.
2. Keep Access in place during any approved module update. Verify deployed code and bindings. Confirm the new invitation endpoint denies anonymous valid email requests without reading KV. Retain the separate preview namespace. Do not expose the previous email-only invitation handler.
3. Only with explicit authorization for the specific Admin Worker, change the scope for controlled live tests. Require JSON or empty responses without redirects. Check GET authorization 405, preflight 204, bodyless POST without a token 401, invalid token 401 and anonymous invitation 401. Use synthetic data. Stop on unexpected results, restore Access first and inspect the prior revision before any rollback.
4. Separately verify the existing shop, linked providers, approved UID, a wrong UID, current authorization, denial after removal and recovery. Verify the restricted issuer before any business writes. Never restore email-only privileges. This sequence does not authorize a main merge, Rules release, grant issuance or customer changes.

## 26 December 2026 · DNS handover and recovery order

The initial zone import missed two mail branding aliases. The pending copy was corrected and reread. All 15 transferable names, types and targets matched the authoritative provider in the reviewed snapshot. Exclude provider-managed NS and SOA from the copy. Preserve TXT values exactly. Provider verification covered the domain, both DKIM records, DMARC and all three branding targets. This evidence does not establish message delivery.

1. Before an approved delegation, repeat the comparison and keep the original export and delegation privately. Recheck DNSSEC and any parent DS. Preserve the existing origin, domain configuration, mail aliases and any current forwarding. Record proxy and TTL separately. Stop on drift.
2. During an approved DNS-only transition keep the site pointed directly at its current origin. Leave all mail aliases DNS only. Recheck both HTTPS names and mail after delegation. [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/) can provision after activation while the site stays DNS only.
3. Require certificate coverage, verified origin TLS and the correct [proxy and zone state](https://developers.cloudflare.com/workers/configuration/routing/routes/) before routing. Use the exact reviewed HTTPS paths. Verify redirects, public assets, login and negative responses before dependent clients. A zone, an uploaded module and a working API require separate checks.
4. If routing fails, stop new grants, remove only the affected route under the approved recovery plan and restore the previous proxy state if the origin still serves valid HTTPS. If delegation itself fails, verify the previous provider still has the saved records before restoring its original nameservers. Preserve both copies until caches expire and confirm mail and HTTPS again. Never revert to client-editable plan fields. Follow the [private policy restore check](PHASE01_WRITE_GRANT_REVIEW.md) after a policy recovery.

No production switch is authorized by this document.

## 25 December 2026 · Additional prerequisites for #139

Verify the owner can access the intended profile with a confirmed Firebase UID and linked providers before enabling the protected pages. The [new KV value](../cloudflare/admin-auth/README.md#owner-managed-admin-list) must correspond to that exact identity. An invitation alone cannot authorize access. Verify denial for another UID, for a changed account and for the restricted writer. Preserve private evidence for recovery. Avoid both email-only authorization and a client-side trial override on rollback. The console read did not freeze signup, give anyone access or publish a change.

## Current main integration · 24 December 2026 · Do not release

Use the [current integration review](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Asecurity%2Fphase01-current-main) as the candidate. The earlier writer design was approved in principle. The private launch set and any real access, issuer, binding or deployment require separate approval. Keep Firebase on Spark.

1. Verify current main, protected reviews and successful checks on the exact commit. Preserve last compatible assets, Rules release ID, DNS records and previous Worker state. Rehearse a protected recovery in isolation. A main push can publish Hosting and the Rules changes can trigger a second deployment. Do not test by merging.
2. Obtain approval for private read-only checks. Reconcile actual accounts, profiles, access records and orphan grants. Review Spark capacity and the [cutover controls](PHASE01_WRITE_GRANT_REVIEW.md) including signup freeze, private list coverage, proof provenance, recovery and the limited writer. Keep user data unchanged during review.
3. Resolve the route before making live changes. The selected account did not show a matching zone. The [NS](https://toolbox.googleapps.com/apps/dig/#NS/kharchasaathi.in) and [A](https://toolbox.googleapps.com/apps/dig/#A/kharchasaathi.in) checks indicated GoDaddy DNS with direct GitHub Pages hosting. A [Worker route](https://developers.cloudflare.com/workers/configuration/routing/routes/) requires an active zone and proxied hostname. Preserve the current DNS. Review apex, www, TLS renewal, email, static assets and reversibility before any separately approved routing change. Do not silently enable workers.dev or an alternate origin.
4. After approval verify private configuration, restricted writer and rate limits, matched KV target, actual deployed version and exact path before publishing any dependent UI. Test invitation, authorization, grant renewal, removal and re-addition, disabled sessions and missing configuration. Verify failures block access. Confirm actual propagation delays. Do not enable App Check enforcement during this transition.
5. Coordinate any approved Rules, cutover data, client and hosting releases. Keep signups and incompatible writes paused until the versions agree. Check signup transport, recovery, Google linking, UID preservation, customer deadlines, admin access, export, device and account switches. Exercise onboarding, saved tax, reprints, INR and new USD, JPY and KWD books including Khata and Daily Ledger. Record versions and live evidence separately.
6. On any mismatch pause writes and new grants, revert only the approved changed surfaces to their recorded compatible versions and verify access again. Keep the last protected Rules and export available. Never restore client-editable privileges. Escalate credential revocation if needed. No deletion or automated rollback is part of this draft.

### Earlier planning record

## Current release hold · 19 December 2026

Main hosting at the last refresh used `eba9b7f2284316efd7f2a31b3533806bf16a2afe`. Check live Rules release ID, source, application location, DNS and deployed service versions before any change. The #124 draft protects root fields and the #128 proposal gates direct business writes. Do not deploy either alone. Missing legacy provenance and an unapproved writer remain blockers.

1. Review active profiles by field shape, including admin, trial, expired, verified phone and paid records. Preserve original UIDs, dates and recovery evidence. No migration or edits without separate approval.
2. Inspect the [grant proposal](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128), project permissions and extra read and write usage. Rehearse removal, outage, old clients, pending offline writes and rollback. Keep privileged actions on a new live decision.
3. Prepare the final compatible branch and test that exact head with branch protection. #131 uses pinned component snapshots and cannot authorize release. Check main triggers for both Firebase Hosting and Firestore Rules. Avoid releasing the client and Rules in incompatible order. Require a coordinated owner-approved cutover with a tested rollback and controlled accounts.
4. Verify the active Rules release, Worker version, allowed route, KV binding, hosting SHA, service worker and user journeys separately. If the transition fails, pause incompatible writes and restore the last approved protected version. Do not reinstate owner-editable entitlement fields. No destructive recovery, secret rotation or JioMart work without separate authorization.

No approval or deployment is recorded here. Earlier unchecked steps below describe the original plan. Use the [checklist](PHASE01_EXECUTION_CHECKLIST.md) to find current implementation evidence.

---

## Historical record retained below


Updated: 2026-12-19
Branch: feat/phase01-spark-admin-lifetime-access
Related PR: #124 (OPEN, DRAFT; NOT READY TO MERGE)
Production project: kharchasaathi-main
Firebase plan: Spark only — no Blaze upgrade.
Status: Plan prepared; no deployment authorized or performed.

## 1. Release decision and hard gates

**Current decision: HOLD.** This document defines the release sequence; it is not production approval. PR #124 must remain open and Draft. No production action may begin until the owner explicitly approves the exact change and the relevant gates below are evidenced.

1. Protect server-owned root profile fields (plan, trialStartedAt, trialEndsAt, subscriptionActive, subscriptionEndsAt, accountType, subscriptionExempt, Admin and verification metadata) without breaking legitimate profile/business setup writes. Add exhaustive Firestore Emulator positive/negative tests.
2. Resolve every Admin-only Functions endpoint that still requires request.auth.token.admin; the Cloudflare Worker allowlist does not mint Firebase custom claims. Migrate to a trusted compatible authorization path or retire the operations safely, with tests.
3. Add rate limiting/abuse controls to public Worker invitation checks.
4. Expand Worker JWT and routing tests: signature/JWK rotation, kid, issuer, audience, expiry/not-before, malformed token, missing token, linked Google identity, allowlist revoke/re-add, account switching, and cross-user attempts.
5. Resolve Gitleaks CI policy transparently. Reconfirm all 20 historical detections remain classified; do not suppress broad patterns or hide unreviewed findings merely to make CI green.
6. Pin GitHub Actions and scanner image to verified immutable SHAs/digests; pin Firebase CLI; use lockfile-backed npm ci where valid; add workflow timeouts.
7. Verify production GitHub Environment required reviewers, branch/ruleset protections and OIDC trust conditions from owner-visible settings. The GitHub integration could not verify these.
8. Complete browser/device, Admin lifecycle, trial expiry, storage ownership, and business financial regression tests.
9. Obtain owner approval for each production-impacting action.

## 2. Release architecture and constraints

- Preserve the existing website, Firebase Auth identities/UIDs, Firestore data, ledger calculations and all business modules. No rebuild or data migration is authorized by this plan.
- Firebase project remains kharchasaathi-main; Firebase plan remains Spark.
- Firebase Hosting / Firestore Rules are separate release surfaces and must be treated as separate approvals.
- Cloudflare Worker is a separate dependency for the new Admin UI. Deploy and verify Worker + KV + route before publishing matching frontend changes; otherwise Admin login/dashboard may fail closed.
- Worker KV is eventually consistent. Allowlist removal is not guaranteed to revoke every edge immediately. If immediate global revocation is required, stop rollout until a strongly consistent control-plane design is chosen.
- Firebase Cloud Functions deployment is excluded: current project is Spark and no Blaze upgrade is authorized. Do not attempt to deploy Functions or silently enable billing. Any design relying on a newly deployed Function is blocked until an owner-approved Spark-compatible alternative exists.
- Never put owner email, API keys, service-account JSON, private keys, or tokens in Git, workflow logs, screenshots, or chat.

## 3. Pre-deployment evidence checklist

Before any production rollout, archive:
- Approved PR head SHA and complete changed-file list.
- All required CI results for that exact SHA; explain the known Gitleaks detections with verified fingerprints and classification.
- Firestore Emulator report for default deny, UID isolation, protected root fields, allowed profile/business fields, subcollections, create/update/delete and batch/transaction paths.
- Admin authorization matrix for every dashboard/API/Worker/legacy callable.
- Worker unit + integration test report including JWT negative cases and KV revocation propagation behavior.
- Browser/device test results for signup, email/WhatsApp OTP, verification, login, password reset, account linking/switching, Admin invitation/login/logout, 14-day trial start/expiry, stock/sales/khata/daily ledger, storage and print/PDF.
- Financial reconciliation evidence using test data only; do not alter production business records for QA.
- GitHub production Environment required reviewer / branch protection / OIDC evidence.
- Current Firebase Rules export/revision and Hosting release identifiers; current Cloudflare Worker version, route, KV binding (IDs may be redacted in shared evidence).
- Exact rollback owner, operator, time window, and stop conditions.

## 4. Ordered rollout — only after all gates and explicit approval

### Stage 0 — Freeze and baseline
1. Freeze unrelated changes.
2. Record production Hosting release, published Firestore Rules revision, current Worker state, Firebase Auth provider/domain settings, and current GitHub workflow configuration.
3. Confirm recent backup/export and restore feasibility for any data touched. If restore cannot be demonstrated, do not perform a data migration.
4. Confirm the approved commit SHA matches the tested PR head.

### Stage 1 — Non-production validation
1. Use isolated test accounts and non-production data only.
2. Run the full Firestore Emulator suite and all CI workflows.
3. Validate Worker locally/against a non-production KV namespace and route first.
4. Test rollback procedures without touching production.
5. Do not create a new Firebase project or upgrade the plan without separate owner approval.

### Stage 2 — Cloudflare Admin service
1. Owner creates/validates the production KV namespace and binds it as ADMIN_ALLOWLIST; keep namespace ID in deployment configuration, never commit private values.
2. Apply approved Worker rate limits/WAF and verified route configuration.
3. Deploy the reviewed Worker version only after explicit approval.
4. Verify health, invitation endpoint behavior, authorization with valid/invalid/expired tokens, allowlist denial, revoke/re-add propagation, and error handling.
5. Add owner allowlist entry privately through Cloudflare UI; do not share its value.
6. If any test fails, remove/disable the new route or roll back Worker to the recorded prior version. Do not publish the matching frontend yet.

### Stage 3 — Website / Firebase Hosting
1. Confirm Worker route is live and all Admin end-to-end tests pass.
2. Confirm Firestore Rules change is independently reviewed and Emulator-tested; Rules deployment requires its own explicit approval.
3. Deploy the exact approved Hosting commit through the protected production environment.
4. Smoke-test public landing, signup, OTP, login, reset, existing customer sessions, Admin login, business dashboard, stock/sales/credit khata/daily ledger, and mobile layout.
5. Do not deploy Firebase Functions or change billing as part of this stage.

### Stage 4 — Monitoring / acceptance
1. Observe authentication errors, Worker 4xx/5xx, Firestore permission denials, Hosting errors and business-module regressions.
2. Recheck trial and Admin access with dedicated test identities only; do not alter real customer entitlement or financial data.
3. Obtain owner acceptance before declaring release complete.

## 5. Rollback playbooks

### A. Website / Hosting rollback
- Stop further deployments.
- Redeploy the previously recorded known-good Hosting release using the approved protected workflow.
- Verify public pages and existing customer login/business modules.
- Do not change Firestore Rules as an automatic side effect.

### B. Firestore Rules rollback
- Stop writes/deployments that depend on the new Rules.
- Restore the exact previously recorded published Rules revision through the approved Firebase Console/CLI process.
- Re-run UID isolation and core business-module smoke tests.
- Never use permissive temporary rules such as public read/write. Never delete or rewrite customer data to work around a Rules regression.

### C. Cloudflare Worker rollback
- Restore the previously recorded Worker version or disable only the new route, according to the approved recovery choice.
- Keep Firebase Auth and existing website routes untouched.
- Verify the old Admin access path remains valid before removing any legacy mechanism.
- Do not delete KV entries wholesale; preserve allowlist evidence and owner access.

### D. Data / entitlement rollback
- No schema migration or bulk data rewrite is authorized in this release plan.
- If a protected-field Rules change causes unexpected denials, restore the previous Rules revision; do not mass-edit user profiles.
- If any data migration is later proposed, it needs a separate backup, restore rehearsal, idempotency plan and explicit approval.

### E. Stop conditions
Immediately halt rollout and invoke the relevant rollback if existing users cannot sign in or access their own data; cross-user access is observed; a customer trial or Admin entitlement is incorrectly granted/revoked; ledger, stock, sales, khata, GST, or balance calculations differ; Admin allowlist revocation fails beyond the accepted propagation window; secrets appear in logs or source; CI, emulator, or smoke tests fail; or unexpected billing/Blaze upgrade or production resource change is requested.

## 6. Explicitly out of scope
- Firebase Blaze upgrade or Functions deployment.
- Production Firestore data migration or account deletion.
- Secret rotation/revocation without a confirmed exposed credential and owner approval.
- R2/B2/AWS/Supabase/Appwrite multi-cloud rollout, staging rebuild, subscription billing launch, or Android/Play Store release.
- Any production action not separately approved by the owner.

## 7. Approval record
- Plan authored and committed to PR branch only.
- Owner production approval: NOT GIVEN.
- Production deployment performed: NO.
- Firestore Rules changed in production: NO.
- Cloudflare Worker/KV/route deployed: NO.
- Firebase billing plan changed: NO.
