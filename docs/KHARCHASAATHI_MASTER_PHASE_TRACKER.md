# KHARCHASAATHI — MASTER PHASE TRACKER

## 27 December 2026 · No. 10 · Profile protection live, expiry checks pending

**30 of 32 scoped Phase 01 tasks verified.** Phase 00 stays closed. [No. 10](PHASE01_EXECUTION_CHECKLIST.md) remains in progress. No. 32 stays blocked.

- [Live profile policy](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/3b0128a99234c685805b441bc01b1d1f1c2ad4fb/docs/phase01-profile-guard.rules) verified in a fresh console view at 08:06 IST. [Seven simulation results and rollback](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md). Signup allows a bounded numeric free trial. Existing plan, date, verification and admin fields are protected. Client setup completion remains available. The current app still permits business writes without the final deadline check.
- [Draft #143](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/143) isolates the published policy and current signup compatibility tests from the combined candidate. Its [nine emulator cases](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52046144348) and [business modules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52046144321) passed. Keep main and hosting on hold. Check source drift before any automatic or manual Rules deploy.
- [Draft #142](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) retains the full server-time client and Rules, [isolated writer and private inventory tooling](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/50e3d8427c9bf8693d3ddcf600e5dc754c9a9e10). At [3b0128a](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/3b0128a99234c685805b441bc01b1d1f1c2ad4fb), all eight checks passed including [29 emulator cases](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52044864195), [business modules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52044864194) and [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52044862266). Counts from separate suites overlap.
- Next, verify [operator access, backup and controlled activation](PHASE01_WRITE_GRANT_REVIEW.md). The restricted service identity, frozen exclusion list, independent proofs and short write grants still require private activation and recovery checks. Preserve previous accounts. Screenshots cannot establish these authorizations.

## 27 December 2026 · Before publication · Trial, subscription and issuer checks

[No. 10 code](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/866feff2f89795e787cf1a331e00958da14977e0) passed [28 Rules cases](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52043919008), [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52043918972), [UI](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52043918976), four more PR checks and the [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52043916958). The client and Rules now reject mixed proof formats. The Rules and legacy callable match the 100-entry guard in the private tooling. Only the isolated custom provider may issue short grants. The Worker checks its token exchange and commit receipt.

The [operator procedure](PHASE01_WRITE_GRANT_REVIEW.md) adds a private two-pass roster capture and a first-use issuer setup. Validate these changes on their own revision. No live settings, user accounts, credentials, business records, site or Rules were changed in this batch. The current site, Rules and missing issuer prevent a safe independent Rules release. **30 of 32 in scope.** No. 10 requires an authorized operator, verified frozen policy, isolated issuer and live recovery. No. 32 remains blocked.

## 27 December 2026 · Phase 01 · Live Admin API verified

**30 of 32 scoped items complete.** [No. 10 and No. 32](PHASE01_EXECUTION_CHECKLIST.md) remain open. The production website release stays on hold. Phase 00 remains complete.

- **30 · Private access controls.** The existing-shop test confirmed provider linking on the original account, denial before approval, authorization, temporary suspension and recovery. The same session initially retained its earlier decision after suspension. Recheck after [KV propagation](https://developers.cloudflare.com/kv/concepts/how-kv-works/). The exercise covered one session and one observation point. No business write grant was requested.
- **31 · Worker and route.** The [reviewed code](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/febdb53263a3863a89ed50e024a97eb2b16350c0) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52002158481), [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52002158489), [UI](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52002158527), the other four PR checks and the [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52002152977). The live route passed five public checks and the empty POST check. The API-only build replaced the temporary setup build. Setup GET now fails closed. The API-only build passed the suspend and restore test. See [recovery](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md).
- **10 and 32 · Launch gates.** Preserve the current accounts and Spark plan. Verify the private trial policy, restricted issuer and recovery at an approved cutover. The public client, Rules, legacy sign-in flow and billing remain unchanged. Verify the separate Web client origin or a reviewed replacement before general onboarding.

## 26 December 2026 · Controlled route verified · Approval still gated

**28/32 scoped items verified.** The approved [controlled Worker](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/02d512e6e6f67a056952efd626acc767e8c3546d) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955932011), [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955932135), [UI](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955932047), four more PR checks and the [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955925917).

- **31** — Verified the uploaded module and bindings before the scoped route test. The live GET returned 405, OPTIONS returned 204, missing and invalid sessions returned 401, and anonymous invitation lookup returned 401. The protected route was restored and verified after a Google Web origin error. Preserve the tested invitation privacy fix.
- **30** — The separate controlled build now proposes a native Firebase provider popup for existing verified Gmail shops. It does not create a Firebase account. Verify the exact original UID, matching linked providers, owner decision, authorization and withdrawal separately. The regular Google Web client flow still needs a verified JavaScript origin before general release.
- **10 and 32** — No new policy, privileged writer, public client release, Rules deployment or approval of production readiness.

## 26 December 2026 · Phase 01 · Admin route and invitation privacy

**28/32 scoped checks complete. Production on hold.** The [invitation privacy change](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/4ccb4808fda895bf628f2069071a473afd10f50e) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955339449), [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955339487), [responsive UI](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955339516), the other four PR checks and the [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51955334054). The [optional shop check](../cloudflare/admin-auth/README.md#optional-controlled-check-for-an-existing-shop) adds an isolated rehearsal for the same identity. It does not activate an account or change the live Worker. Check its own revision separately.

Use [#142](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) over #139. Its [previous head](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/7924d3785cd3069d0583e6b89e985cff7df20e3d) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51916383375), [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51916383431), [UI](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51916383562) and [history scan](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51916379134). Check every subsequent commit separately.

- **13** — The draft starts with sign-in. Google proof must match the requested address before invitation lookup. The retired callable gives one response without database writes. Bodyless authorization still checks Firebase, the exact UID and live linked providers. See [tests](../cloudflare/admin-auth/test/invitation-privacy.test.js).
- **30** — An invitation alone confers no rights. Confirm both providers on the original shop UID, verify the private binding and exercise denial, approval, removal and re-entry. Keep operator evidence private.
- **31** — All four apex records are proxied. TLS is Full (strict). The HTTPS Admin path is routed with fail-closed behavior. Ordinary requests reach a Cloudflare Access sign-in page. Keep the guard until a reviewed Worker and controlled verification are approved. See the [recovery plan](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md).
- **10 and 32** — The frozen policy, restricted grant issuer and coordinated release tests remain open. Main, Rules and business data are outside this change.

## 26 December 2026 · Cloudflare delegation active · Phase 01 release held

This supersedes the earlier DNS snapshot. **28 of 32** scoped items verified. See the [checklist](PHASE01_EXECUTION_CHECKLIST.md).

- **10** — The [first-launch tool](PHASE01_WRITE_GRANT_REVIEW.md) checks a privately reviewed roster, a real signup and deletion pause, profile versions and existing access records. It has an explicit create-only mode. No policy has been created by the tests. Registration remains open on the existing project. Issuer provisioning and the frozen production check remain open.
- **30** — The reviewed Admin module matched the deployed source. The project-matched Firebase Web key was stored as an encrypted Worker setting. The invitation remains unprivileged. The live provider link, server call permissions, restricted issuer and approval, revoke and re-entry checks remain open.
- **31** — Registrar and zone agree on Cloudflare. All 15 copied entries were DNS only at this check. The universal certificate was active for the root and wildcard. Both HTTPS names reached the original site. All seven provider DNS checks passed. The separate isolated email Worker has an encrypted challenge secret and a verified sender address. Verify the exact public API route and denial behavior before relying on it. DNS verification alone cannot establish mail delivery.
- **32** — Main and published Rules were unchanged at this check. Do not release either stacked PR by itself. [Previous commit](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/9a1b23cbe52097aeb621c3a6a9a01d350c63fe33) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51885767326), [26 Rules tests](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51885767334) and [history scanning](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51885760624). Check the new head separately.

## 26 December 2026 · Phase 01 · DNS copy verified and recovery checks added

The [combined draft](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) still has **28 of 32** scoped items verified. Production remains on hold. This checkpoint supersedes the earlier incomplete import and supplements the [task register](PHASE01_EXECUTION_CHECKLIST.md).

- **10** — A read-only restore verifier compares the original frozen enrollment list against two policy reads. It avoids rebuilding the list from newer customers. Complete the approved freeze, policy creation, real writer setup and private restore verification before rollout.
- **30** — Added emulator coverage for the actual grant serialization, missing writer claim, expiration and session change. Verify linked providers on the same shop identity and exercise revocation and re-entry on the live route. Keep private enrollment decisions out of source control.
- **31** — Two missing mail aliases were staged without changing live delegation. The 15 transferable DNS entries matched after reload. The private Workers have no public route. Follow the [handover procedure](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md) and verify certificates, credentials and routing separately.
- **32** — The current public HTTPS redirect reached the original site. An actual release still requires coordinated approval and protected client, Rules, accounting and recovery tests. No delivery or production grant is inferred from a passing test.

## 25 December 2026 · Phase 01 · Private Worker configuration verified · Release on hold

**28 of 32 scoped checks complete.** The latest [combined draft](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) supersedes the earlier cloud inventory. Compare every final revision with CI. The production site and Rules remain unchanged.

- **10**. The [private comparison](PHASE01_WRITE_GRANT_REVIEW.md) now checks creation and update times on every returned profile, proof and grant between both passes. It fails on changes under the same UID. This is a rehearsal, not a signup freeze. Keep the private pre-launch policy, issuer and recovery verification open.
- **30**. Verified the existing KV target, separate preview namespace and two rate limits on the private Worker. A new [existing-shop enrollment path](../cloudflare/admin-auth/README.md) checks the intended UID before Google linking. It does not give privileges. Confirm the linked identity, lookup configuration, grant issuer, controlled denial and revocation in the real environment.
- **31**. The [uploaded module source](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/707c97e97b3e2153b777bfd411c2dfb6928715f3) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51766288152) and [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51766287949). Its default and preview URLs are off. No public endpoint. An inactive DNS import is not authoritative. Check the registrar inventory, mail records, DNSSEC, TLS and rollback before any approved DNS change.
- **32**. Default tenant checks now apply to the customer and restricted writer in draft Rules. Test two synthetic IDs with one address, a legacy expired trial and a short grant. Release requires an approved coordinated change, version evidence, real recovery and acceptance. Do not merge the stacked reviews independently.

## 25 December 2026 · Cloud setup and recovery rehearsal · No public rollout

This checkpoint supersedes the earlier empty resource inventory. The site, Firebase project, Rules, identities and active nameservers remain unchanged. Keep the production release on hold.

- **01**. Free zone added for review. The registrar still serves DNS. Before changing delegation, compare all 13 imported records with the authoritative inventory, including mail, verification records and any records missed by the scan. Check DNSSEC and rollback first. The admin Worker was provisioned without a site route. Its default and preview URLs are disabled. The existing KV identifier matches the reviewed configuration. Use an independent empty preview namespace. A provisioned Worker or a matching name does not establish a working authorization service. Verify bindings, source version, rate limits, live linked owner UID, restricted writer, cutover policy and revocation independently. Firebase App Check remains in Monitoring with no provider on either app.
- **03**. A separate staging Worker has the isolated D1 database bound as `DB`. Confirmed the two table definitions, expiry index and successful quick checks on both targets. No real mail, legacy binding, retention job, domain, credentials or public deployment. The new ingress tests reject default hosts before binding access and reject malformed or excessive requests before processing.
- **06**. Private Standard R2 storage was provisioned in Asia-Pacific. Confirmed public access off and no browser CORS policy. No link to the live app or upload. Real transfer, recovery and access checks remain.
- **02, 08, 09, 10**. A synthetic same-owner emulator rehearsal exercises the actual export and validation functions, nested archive, currency, timestamp, restoration, cross-user denial and replay of a previously posted credit receipt. Verify CI on this commit. This fixture does not enable real restores, provide a consistent multi-device snapshot or cover unknown legacy paths.

Do not expose account details, user identifiers, credentials, TXT contents or provider secrets in review artifacts.

## 25 December 2026 · [Combined review #142](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) · release held

This branch combines [security #139](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/139), [financial reconciliation #140](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/140) and [mobile preflight #141](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/141) with the email work from [#103](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/383fcab01f505deed73da2932890c576e98e90e0). The older PRs remain independent evidence. Do not merge the same changes twice.

- **01** remains at 28/32. The new signup path verifies a refreshed account before creating its profile and proof. Verify the locked roster, restricted writer, account ownership, Worker routes, recovery and production approvals before release.
- **02, 08, 10** use #140's transaction checkpoint, currency-aware splits and validation. [Emulator results](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51724405892) cover two concurrent clients and owner isolation. The application still needs end-to-end recovery of separately saved module data.
- **03, 04** retain [email first](../workers/email-otp/README.md) with a disabled same-origin configuration. WhatsApp stays off. No live identity, D1 binding, scheduled cleanup or mail dispatch. A lost response requires recovery review. Confirm sender, the least-privilege service identity, provider behavior, rate limits and sign-in on a controlled account before rollout.
- **05, 11** use the existing mobile layout. [Offline and launcher checks](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51724737173) ran with fake authentication. See [device checks](PWA_LAUNCH_CHECKS.md). No application identifier, signing, association or Play release.
- **06** adapts the isolated [#130 private file service](../cloudflare/private-files/README.md) to require a protected customer proof or live, UID-specific admin approval. Test conditional retries, account isolation, ticket expiry, MIME checks and explicit removal in memory. The owner console showed no R2 buckets. No storage migration or provisioning.
- **07, 09** remain subject to entitlement and recovery decisions. Preserve the existing free-trial length and export after expiry. No checkout or restore.
- **20 on the security checklist.** The [review](../.github/security/README.md) covers an additional occurrence of generated test material in the port from #103. Test rejection of all unreviewed occurrences. Do not weaken the scan or carry the old totals forward.

All new work is for isolated review. Check CI for this exact branch after each change. The dated notes below record earlier versions.

## 25 December 2026 · Finance integration on [the security candidate](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/91003358a7beb3a7ed3b995d0d860d03fa22fd1f) · Draft, release held

Phase 01 stays at 28/32. Console review confirmed the existing KV target. Do not create a second namespace. A deployed Worker, its bindings and an active route on the intended domain remain unverified. Keep the current hosting, DNS and App Check mode. An inventory outside an enrollment freeze is a point-in-time comparison. Nos. 10 and 30–32 remain open.

Phase 02 builds on #125 and the currency-aware rounding already in #138. Keep Khata, the Collection mirror and the Daily Ledger distinct. The browser checks all linked debits before applying a payment. Sales and Stock validate the complete FIFO selection before deduction. A receipt can only be retried against matching terms. Preserve the posted split for daily reporting. Legacy INR receipts without a prior field retain their original split.

* **Concurrency.** One transaction reads the receipt, one progress row per linked sale and the open ledger before writing them together. The progress row is `users/{uid}/ledgerPostings/credit-progress-{saleId}`, with source `credit-progress`. It is a balance checkpoint, never a receipt. Client reports count payments only. For N linked sales budget N extra document reads and N writes for a new posting, plus contention retries. A matching retry reads just the original receipt. Reassess the Spark budget before rollout.
* **Boundaries.** A missing checkpoint accepts the recorded prior as the opening balance. No historic amounts are backfilled. Reconcile historical and pending records before cutover. The transaction protects ledger postings from competing clients using this revision. It does not make client-managed Khata, Collection and sales arrays one atomic write, stop a manually modified client or repair old duplicate collections. A conflict remains pending for review. Never collect a second time to clear a pending receipt.
* **Test scope.** Run `node --test tests/financial-integrity.test.mjs`, the business and currency validators and `npm run test:rules` in the emulator. Include competing client sessions, another UID, duplicate payments, loss sales, historical receipts, closed days and 0/2/3-decimal shops. Live financial verification and Phase 02 sign-off remain open. No production or account changes.

## 25 December 2026 · [Draft #139](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/139) · HOLD

The authorized Firebase console inventory and published Rules comparison have been performed. The nonblank Rules lines matched the published baseline. The launch roster, restricted issuer, owner identity confirmation and controlled release are still separate steps. The candidate now treats an invitation and UID-specific approval separately. See [private setup](../cloudflare/admin-auth/README.md#owner-managed-admin-list) and the [checklist](PHASE01_EXECUTION_CHECKLIST.md). The count stays at 28 of 32. No production changes.

## 24 December 2026 · Phase 01 integration on the published currency baseline

This [current integration review](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Asecurity%2Fphase01-current-main) starts from [main 6c4c5b4](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/6c4c5b422ffa3cac1d7d71d4192871e8b763b3d6). Review the final SHA and CI there. Earlier snapshots and check counts below apply only to the cited revisions.

* Integrated [#124](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/124) through [#128 at 0b0cab2](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/0b0cab221f6e696a38f15f7e3bf50a794e9cd172). Reconciled the 15 shared paths with #138. Kept 33 guide languages, configurable tax, currency selection, invoice history, account isolation and safe row actions.
* Included the read-only account and export dependency from #127 at 7c1d9df and the existing storage adapter and identity checks from #130 at d0b4ba1. No new storage or OTP provider was activated. Keep #103, #125, #126, #129 and the new private file service separate. The production signup still references callable verification. Real verification on Spark must be proven before opening enrollment. Do not assume a Functions deploy.
* The dashboard and daily ledger share one access decision before hydration. Require a matching customer record or a current admin lease, then verify the business currency and load server records. Retain read-only account export after expiry. Tests run with fake users, local Firestore or intercepted browser requests.
* [32 items](PHASE01_EXECUTION_CHECKLIST.md) remain at 28 verified or tested in scope. The private inventory, binding, route, approvals, live verification and [recovery rehearsal](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md) remain outstanding. Phase 00 is closed.

## Launch-first register · v4.2 · 27 December 2026

**24 December baseline for #128.** Main is now [6c4c5b4](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/6c4c5b422ffa3cac1d7d71d4192871e8b763b3d6) after [#138](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/138). [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50965843338) and [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50965841251) succeeded for the currency release. The integrated draft is now [#142](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/142) on [#139](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/139). Keep #124 as historical evidence. The older #131 run cannot validate this revision.

No. 10 manual UID comparison complete. The owner confirmed four of four displayed Firestore IDs against 12 Auth identities. Eight test logins have no corresponding row in that view. No additional identity screenshots are needed. The [proposed launch check](PHASE01_WRITE_GRANT_REVIEW.md) prevents a listed account with no profile from acquiring another trial and preserves the new-shop currency marker on eligible signup. It requires a private verified inventory before enabling new trials. Test identities only. The policy document has not been created. Review actual roots, proof and grant records, Spark usage, the proposed guard and current-main compatibility before rollout. Keep App Check monitoring. Nos. 10 and 32 remain open.

**Historical setup for Nos. 30–31 · 24 December.** The owner showed “No projects found” in Workers & Pages. The prior Git setup screen did not establish a deployment. The reviewed main revision lacks the Admin Worker. The [#128 draft](../cloudflare/admin-auth/README.md) keeps the original KV target, disables the default public host and Version URLs, and checks both rate limiter decisions. Verify the existing namespace under the same account before any provisioning. No credentials, bindings, routes or deployments were changed. Keep the rollout on hold.

**Phase 00 completed on 16 December. Phase 01 is in progress. Release HOLD.** The owner requested independent GitHub work across phases before manual console steps. The detailed [numbered checklist](PHASE01_EXECUTION_CHECKLIST.md) retains IDs 1–32. Its count is 30 verified for their specific scope including No. 29 review and Nos. 30–31 live checks. Two remain open. This count measures checklist progress only. Do not compute a pre-launch percentage before the complete task denominator is approved.

Main at the 20 December refresh was [eba9b7f](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/eba9b7f2284316efd7f2a31b3533806bf16a2afe). The branch metadata reports protection and required `validate-business-modules`. The connector did not expose the full protection settings. GitHub shows [Firebase Hosting 49854435970](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49854435970) and [Pages 49854432406](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49854432406) successful for that baseline. No draft results below imply deployment, live UI or a published Rules revision.

### Scope and exit criteria

| Phase | Status | Verified scope and work required to exit |
|---|---|---|
| 00 | COMPLETED | #121 and #122 merged. [Closeout log](PHASE_00_LIVE_AUDIT_LOG.md) records the baseline, screenshots, #119 footer and deferrals. Do not repeat it. |
| 01 | IN_PROGRESS | #123 audit preserved. #124 candidate identity, access, storage permissions, Rules, session and scanner work. #128 adds protected write deadlines. Nos. 30 and 31 passed their live API scope. No. 10 and No. 32 still require trial protection, a restricted issuer, protected release and live acceptance. |
| 02 | TESTED subset | #125 covers paise allocation, retries, unmatched identifiers, posting failure, unavailable ledgers and stock shortfalls. Complete simultaneous-device and historical reconciliation, full cash/credit/collection/return journeys and recovery. Keep Khata and Daily Ledger separate. |
| 03 | TESTED subset | #103 includes 13 simulated Worker, D1-compatible SQLite and form tests. No deployed Worker, D1 integrity result, approved origin or real delivery. Keep provider settings blank. Preserve the original database and UIDs. |
| 04 | DEFERRED for delivery | Historical #98, #100 and #102 retained. #103 disables unconfigured methods. After email readiness verify Meta authorization, template, opt-in, phone ownership, duplicate protection and real delivery. No SMS or MSG91. |
| 05 | TESTED subset | #126 private navigation, English business prompts and auth card sizing. #131 isolated Chrome coverage. Remaining work includes full authenticated business journeys, accessible mobile controls, long data, print output and physical Android testing. |
| 06 | IMPLEMENTED subset | #130 private file Worker, ownership, size/type, rate binding, short-lived signed access and legacy safeguards. Private R2 account state, real transfer, duplicate handling, admin UI, usage and recovery remain. No approved bucket or migration. |
| 07 | IMPLEMENTED subset | #127 supplies the missing account and renewal page with no checkout. #128 entitlement design approved. Provisioning and rollout remain on hold. Preserve current 14-day customers. A future seven-day trial and ₹49/month in India are targets. No billing integration, refunds or payment-policy approval recorded. |
| 08 | TESTED preview | #129 currency and additive tax preview supports integer units and 0, 2 and 3 decimal formats. Existing sales stay untouched. Country setup, persisted sale-time snapshots and local compliance remain. |
| 09 | Basic export TESTED subset | #127 exports verified owner records, preserving timestamps and nested archives. Local file check is an in-memory preview. No live restore. A controlled restore and recovery rehearsal is required before real data. Enterprise backup, B2 and S3 deferred. |
| 10 | Basic limits TESTED subset | Export reads 100 documents per page, stops at 5,000 documents or 16 MiB and keeps cloud writes locked after failed reads. Concurrent edits can span pages. Test large records and device conflicts before real use. Advanced quotas and multi-cloud controls deferred. |
| 11 | Preflight only | #126 tests manifest, icons and generates association data from supplied public signing metadata. No application ID, signing, AAB, published association or store listing. Confirm legal documents, support, deletion, recovery, Play account, billing and current review requirements before distribution. |

### No. 10 owner decision and evidence · 20 December 2026

[Owner decision](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128#issuecomment-7879348194) approves the security policy in [#128 at a35d37a](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/a35d37a17448c308d1eddd59dc9c73f5387c856c/docs/PHASE01_WRITE_GRANT_REVIEW.md), including the restricted writer design and expected usage. This decision supersedes the pending design question in that snapshot. Existing accounts and data are test-only according to the owner, who accepts possible test data loss. No cleanup is needed. Preserve identities, profiles, settings, financial records and trial dates. No automatic conversion of legacy roles or plans.

Before rollout privately reconcile Auth accounts, user roots, independent entitlement evidence and any orphan proofs. Report counts only. Review actual Spark usage, issuer isolation, recovery and controlled trials before requesting separate production approval. No credential, permission, binding, destructive operation, paid resource, deployment or merge was authorized by this decision.

- #128 [a35d37a](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/a35d37a17448c308d1eddd59dc9c73f5387c856c) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50572422060) and [14 Rules cases](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50572421996).
- #131 [b4bdf90](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/b4bdf90915122b9b410f62c530c81b7ad138628d) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50572458680) and [combined verification](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50572458702) with 78 Node tests, 14 emulator cases, zero skips and three Chrome checks. Synthetic fixtures only.

### Historical source snapshots and successful CI · 19 December 2026

All entries below are open drafts. Each SHA is the tested component revision. Later documentation commits must be checked separately on GitHub. The checkout and test fixture never merge branches.

| PR | Branch | Tested SHA | Successful runs |
|---|---|---|---|
| [#103](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/103) | `feat/cloudflare-worker-email-otp` | [383fcab01f](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/383fcab01f505deed73da2932890c576e98e90e0) | [Business 50447030317](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50447030317) · [Cloudflare Email OTP Worker Validation 50447030232](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50447030232) |
| [#123](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/123) | `docs/phase01-live-security-audit-2026-12-17` | [891f0b1a67](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/891f0b1a670af0e8d453c0655ce122f077125d4a) | [Business 49877420796](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49877420796) |
| [#124](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/124) | `feat/phase01-spark-admin-lifetime-access` | [050ecba06a](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/050ecba06aaf47833992a058ca7cd6868b57971e) | [Git History Secret Scan 50511160868](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511160868) · [Firestore Security Rules 50511160900](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511160900) · [Business 50511160859](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511160859) |
| [#125](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/125) | `fix/credit-instalment-rounding-stock-guard` | [74070087f8](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/74070087f849fe8e2812bc890d0babebb31e6787) | [Credit and stock integrity 50445869202](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50445869202) · [Business 50445869131](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50445869131) |
| [#126](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/126) | `fix/online-only-pwa-and-mobile-preflight` | [a0e3e81d52](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/a0e3e81d520c912a9f15bf85f41141b3640224c3) | [PWA and Android preflight 50511516759](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511516759) · [Business 50511516799](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511516799) |
| [#127](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/127) | `feat/owner-record-export-and-access-page` | [7c1d9dfbd1](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/7c1d9dfbd1340dd513dc889cdefd2eec701e47f0) | [Account data portability 50446532144](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50446532144) · [Business 50446532000](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50446532000) |
| [#128](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128) | `security/owner-write-window` | [77f4be1b57](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/77f4be1b57e84663a9ced3e87b29c65adfa4c3b7) | [Firestore Security Rules 50446846314](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50446846314) · [Business 50446846292](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50446846292) |
| [#129](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/129) | `feat/sandbox-currency-tax-preview` | [dad5f18747](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/dad5f187478df78632456c4fcde10b4f307e5a30) | [Business 50447159986](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50447159986) · [Currency and tax preview 50447160064](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50447160064) |
| [#130](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/130) | `feat/private-r2-owner-adapter` | [d0b4ba1f03](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/d0b4ba1f0324fcc02bab30e9a71b65948fab4c72) | [Private file isolation 50510965944](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50510965944) · [Business 50510965931](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50510965931) |
| [#131](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/131) | `test/phase-integration-snapshots` | [ccfa4fdd5b](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/ccfa4fdd5b2ea7411b36775c95e67fe19b16e52c) | [Business 50511542356](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511542356) · [Combined 50511542271](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511542271) |

### Historical combined evidence and release decision · 19 December 2026

The [combined run](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511542271) passed 73 Node tests and 12 Firestore emulator cases with zero skipped in either suite. It also ran three isolated Chrome scripts. Widths were 360, 390, 412, 768 and 1366 px. Coverage includes the launcher, disconnect and recovery, the owner download and account change, four auth pages and an isolated stock tax preview. These were simulated identities and provider responses. One prior run measured 376 px on a 360 px login viewport. #126 fixed box sizing and #131 passed without relaxing the assertion. See the [failed job](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50511254326).

The integration job reconstructs code using immutable commits. It combines #124, its dependents #128 and #130, then #125, #126, #127, #129 and #103. Shared paths are merged in a disposable directory. The signup splice keeps the #124 profile initializer and imports the #103 verified claim handler and validation. Preserve both sets of tests. Do not replace a whole shared file with a stale branch copy. The fixture excludes workflow and documentation merges. Refresh actual dependencies, retest the final proposed tree and obtain approvals before any rollout.

### Historical work and next action

- #95 and #96 remain older security references. #97, #98, #100 and #102 merged. #101 and #104 closed unmerged. #103 is open and behind main. #111 is closed unmerged and must remain out of production. #113 is a manual staging path only. #119–122 merged. #123 is preserved in [the dated audit](PHASE01_FIREBASE_SECURITY_AUDIT.md). Do not close evidence PRs before review.
- No. 10 policy approved. Live inventory pending. No. 30 updated on 20 December 2026. The owner confirmed [the full namespace name](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/124#issuecomment-7879781135) and supplied the complete ID after the [Connect preview](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/124#issuecomment-7879802411). The [draft config](../cloudflare/admin-auth/wrangler.toml) maps KHARCHASAATHI_ADMIN_ALLOWLIST to ADMIN_ALLOWLIST. The initial namespace list was empty and the last KV Pairs capture showed no entries. Confirm the account and existing Worker before provisioning. Live binding, allowlist contents and enforcement remain unverified. Admin checks remain separate from the 75-second owner write grant.
- External evidence queue stays last. No. 29 verified the kharchasaathi-web match and documented monitoring with no provider. Keep enforcement off. Review the existing Cloudflare account for No. 30. No. 31 and No. 32 require explicit deployment decisions with actual recovery and live behavior evidence.
- The Firebase Hosting workflow runs on a main push, even for documentation. The Rules deployment watches `firestore.rules`, `firebase.json` and `tests/firestore.rules.test.mjs`. No merge, live migration, destructive operation, paid resource, OTP dispatch or permission change was performed for these drafts.

---

## Historical notes and superseded status snapshots
## 2026-12-22 · One currency per business

Phase 00 is complete. Phase 01 is in progress. The owner brought forward the currency display portion of Phase 08. The Tax change in [#137](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/137) is merged at [218af78](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/218af7816d5c7b3ceeb19bee7a66181caedb25d6) with successful [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50931367877) and [GitHub Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50931366050) runs. That revision is the base for this batch.

| Task | Status on `feat/shop-currency` | Evidence and remaining work |
|---|---|---|
| P08-CURRENCY · Business currency | Implemented for review. Extends the formatting approach in [#129](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/129) and uses cumulative component rounding from [#125](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/125) on new, currency-stamped sales. | `node scripts/validate-currency.mjs` covers 40 supported codes, setup conflicts, ISO minor units, tax payments, split receipts and historical invoice printing. Full Phase 02 reconciliation remains open. |
| P05-L10N · Currency controls | Local checks passed for 514 labels per language. | `node scripts/validate-shop-copy.mjs` and `node scripts/validate-language-switch.mjs`. Native merchant wording review remains open. |
| P05-GUIDE · Currency examples | Local coverage across 33 languages and 16 topics. | Profile explains when to choose. Credit examples use the shop currency and omit currency before sign-in. See `scripts/check-counter.py` for isolated Chrome checks. |

New shops created by this version choose one currency before saving Business Profile. The root setup marker, empty profile and history checks distinguish first-time setups from legacy accounts. The existing UID-scoped profile stores the code. The app compares the saved profile in a Firestore transaction and keeps the choice fixed across edits and language switches. Older profiles and unstamped bills use INR. No historical rewrite, currency exchange, location inference or change to subscription pricing is included.

**Release gate.** See the [branch PR and checks](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Afeat%2Fshop-currency) for revision-specific results. Merge triggers hosting. Get owner approval before release and check setup, a bill reprint and both ledger views with controlled accounts. Existing owner-writable Firestore settings still require Phase 01 review for direct writes. No rules, credentials or deployment settings changed. Avoid downgrading a shop with non-INR records to a rupee-only client. Pause affected writes and use a currency-aware build for recovery.

### Historical record of the tax rollout

## 2026-12-21 · Configurable sales tax and merchant guides

Phase 00 is complete. Phase 01 remains in progress. The owner brought forward the sales tax portion of Phase 08 before further Phase 01 work. The 33-language baseline [#136](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/136) merged at [e90aec1](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/e90aec1d30f7d19253cfd9e04264bf21097e927d). Its [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50845269846) and [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50845268153) runs succeeded.

| Task | Status on `feat/global-tax-rates` | Acceptance and evidence |
|---|---|---|
| P08-TAX · Sales tax | Implemented for review. Builds on existing Stock, Sales, invoices, credit and daily ledger data. Uses the rounding approach explored in [#129](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/129). | Local tests cover 18,876 combinations of amount, rate, pricing mode and breakdown, plus invalid input, failed settings reads, invoice snapshots and account changes. See [tax checks](../scripts/validate-global-tax.mjs) and the [business regressions](../scripts/validate-business-modules.mjs). |
| P05-L10N · Tax controls | Implemented for review. Uses the existing 33 choices and language codes. | Local checks cover 512 label keys per language, protected values and language changes. |
| P05-GUIDE · Tax topic | Implemented for review. The guide is accessible from Stock. | Local checks cover 16 topics in each language, 528 total. Merchant wording review is still open. [Browser checks](../scripts/check-counter.py) use synthetic data for settings, sale review, posting, printing and language switches. |

**Use.** New shops start with tax off. In Stock, enable Tax, optionally name it and enter a nonnegative rate with up to six whole digits and six decimal places. Use a decimal point or comma without grouping. Choose included or extra. A blank product rate inherits the default, and 0 sets no tax. An optional rate at checkout affects that sale only. Exempt products remain untaxed. When batches have different effective rates, sell them separately. A single sales line can record one rate. Tax details include a single amount by default and the existing split options. For a price of ₹100 plus 8.875%, the tax is ₹8.88 and the customer pays ₹108.88.

**Compatibility.** Preserve the UID-scoped `gstSettings` document and existing fields for product rates, sales, collections, withdrawals and ledger entries. Legacy bill reprints use the original labels and saved amounts. New sales retain their label, tax ID, rate, price mode and amounts. There is no migration, historical rewrite or change to Firestore rules. Keep INR and two-decimal money. Country rules, other currencies, multi-rate compounding and the separate [installment rounding work](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/125) remain outside this change.

**Release.** Follow the [branch PR and checks](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Afeat%2Fglobal-tax-rates) for revision-specific evidence. Hold the merge for passing checks and explicit release approval because main publishes both hosting targets. Verify each deployment and smoke-test a controlled account separately. If an issue appears, pause affected sales and roll back through a reviewed compatibility fix. Retain the tax reader for new bills and all saved data. No production test or Phase 08 closeout is recorded here.

### Historical record of the 33-language rollout

## 2026-12-21 · Bilingual language choices and nine Indian language packs

The last published language release is [#135](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/135) at [a06d182](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/a06d1829781f75f63ca0016e444387eaf0a3ba6e). [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50755947446) and [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50755945089) succeeded for that release of 24 languages. Phase 00 remains complete. Phase 01 remains in progress.

| Task | Scope on `feat/indian-languages-and-bilingual-picker` | Review and evidence |
|---|---|---|
| P05-L10N | Show the native and English names together in each picker and on the home page. Keep the saved codes and existing order. Append Dogri, Konkani, Maithili, Sanskrit and Bodo in Devanagari, Kashmiri and Sindhi in Arabic script, Manipuri in Bengali script and Santali in Ol Chiki. This covers the 22 Indian languages in the original registry, English and 10 other languages. | Local checks passed for the 501 shared keys in each new pack, protected amounts and terms, switching, network retry, saved codes and account isolation. Only the selected pack downloads. |
| P05-GUIDE | Each of the 33 choices covers the same 15 topics with three steps each. Changing help language leaves the shop preference unchanged. | Local checks passed for 495 topics and the partial payment example. Check phone layouts, picker text, right-to-left navigation, signed amounts and unchanged business records in the isolated Chrome job. |

New translations are AI drafts with internal review. Fluent merchants have yet to verify the wording. Some dynamic prompts, provider messages and exports can still use English. Script coverage depends on device fonts. This work leaves account permissions, financial calculations, data and currency unchanged.

See the [pull request for this branch](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Afeat%2Findian-languages-and-bilingual-picker) for the latest revision and CI. A main merge publishes hosting automatically. Obtain release approval first. Verify both deployments and both live sites after merge. If needed, revert this isolated UI change through a reviewed PR and retain saved language codes.

### Historical scope of the 24-language release

Phase 00 remains complete. Phase 01 remains in progress. This independent Phase 05 language change builds on the 12-language release in [#134](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/134), merged at [4a894a4](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/4a894a44c180b0bfcdd4264bbbd099dd36180714). The earlier release has separate [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50748232037) and [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50748230691) evidence.

| Work | Changes on `feat/merchant-guides-24` | Validation and release |
|---|---|---|
| P05-L10N | Gujarati, Punjabi (Gurmukhi), Odia, Assamese, Nepali, Urdu, Arabic, German, Italian, Turkish, Malay and Vietnamese. Each has 501 shared UI strings. Load only the requested pack. Urdu and Arabic use right-to-left navigation. | Local checks passed for all label keys, protected terms, language selection, account changes, retry and legacy preferences. Test phone layouts and signed amounts in Chrome. |
| P05-GUIDE | Each language has 15 topics covering 11 dashboard tabs, first use, profile, Daily Ledger and admin. Each topic explains its purpose and gives three steps. Guide language and direction are independent of account settings. | Local checks passed for 360 topics including the credit example. Check all topics, both reading directions and keyboard navigation in the isolated browser workflow. |

Use the [branch pull request](https://github.com/kharchasaathi/kharchasaathi.github.io/pulls?q=head%3Afeat%2Fmerchant-guides-24) for the exact commit, check results and release evidence. Production publication requires approval for this batch. After merge verify both hosting runs, the live language picker and guide assets separately. No changes to currency, tax calculations, authentication, security rules or financial records. Some dynamic prompts, third-party messages and exports can retain the original wording. AI review only. In-person merchant feedback and physical Android checks remain open.

### Historical scope of the twelve-language release

Phase 00 remains complete. Phase 01 is in progress. This owner-requested Phase 05 batch builds on [#133](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/133), merged at [772f944](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/772f944d7c344f989599500df7a4d0caabef7f1a). The earlier six-language release has separate [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50706747314) and [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/50706745875) evidence.

| Work | Branch scope | Verification |
|---|---|---|
| P05-L10N | Kannada, Malayalam, Marathi, Bengali, Brazilian Portuguese and Indonesian join English (default), Telugu, Hindi, Tamil, Spanish and French. Each added language has 501 shared UI strings in a same-origin file loaded on selection. | Run `node scripts/validate-shop-copy.mjs` and `node scripts/validate-language-switch.mjs`. Check preference isolation, failure and retry, amounts and confirmation words. |
| P05-GUIDE | 15 topics per language cover the 11 dashboard tabs, first use, profile, daily ledger and admin. Help can be read in another language without changing the shop. | The isolated Chrome workflow checks 180 topic selections, navigation and synthetic records. |

Branch `feat/twelve-shop-languages` carries the implementation. Use its pull request for head, checks and release evidence. Production publication requires separate approval. Changing language does not convert currency, change taxation or migrate records. Some dynamic messages, third-party errors and exports retain their source wording. AI review only. Local merchant feedback and physical-device testing remain open.

### Earlier six-language scope and decision

Phase 00 remains complete with #121 and #122. Phase 01 remains in progress. The owner requested this independent Phase 05 application-quality change while external security work is pending. The earlier English-only direction below is historical. English remains the default, with a choice of Telugu, Hindi, Tamil, Spanish and French. No currency, country, tax, access or account migration follows a language change.

| Work | Evidence | Scope and decision |
|---|---|---|
| P05-L10N · Shop copy and language preference | [#133](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/133) on `feat/plain-language-guide`, from `424fd106aada1e47f62d2f721e4e709bb99c96fb` | Use plain terms for credit, receipts, withdrawals, costs and cash balances. The six complete help languages appear by default. Existing saved Indian language codes remain readable with legacy translations where available and English help. |
| P05-GUIDE · Contextual help | [Guide and synthetic checks](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/133/checks) | 11 dashboard modules plus getting started, Business Profile, Daily Ledger and admin access. Guide language is independent of the account. Navigation inside help performs no business operations. |

**Validation and release.** Run `node scripts/validate-shop-copy.mjs` and the isolated Chrome workflow in addition to business validation. Review the checks for the PR head and the merge, hosting and live results separately. This historical scope was released through #133. Local merchant feedback and physical-device checks remain open. AI review covers the guide, common labels and selected messages. Some dynamic prompts, provider messages, reports and exports can still use their original wording. Keep product names, user text, identifiers, reset confirmation tokens and amounts unchanged.

## Historical tracker snapshot

Last updated: 2026-12-10 (post-merge refresh)
Current verified main baseline: `c6fb66693c45146e71cc6fd0c982ec86c64a468d` (post PR #105 merge; 2026-12-10)
Roadmap: `docs/LAUNCH_ROADMAP_PRODUCTION_READINESS.md`

## Status definitions
NOT_STARTED | AUDITING | PLANNED | IN_PROGRESS | TESTING | BLOCKED | APPROVAL_REQUIRED | COMPLETED | DEPLOYED

Only evidence-backed work counts as completed. NOT_TESTED, BLOCKED and APPROVAL_REQUIRED do not count as completed. Merge and deployment are separate.

## Phase summary
| Phase | Priority | Status | Verified progress | Next action |
|---|---|---|---:|---|
| 00 Project audit & baseline | P0 | AUDITING / BLOCKED | Main SHA and three main workflows verified 2026-12-10; PR #105 audit evidence updated; D1 schema screenshots inspected | Remaining: live Firebase Console, Worker/R2 account inventory, JioMart staging inventory, PR disposition and final exit review |
| 01 Firebase security & backend | P0 | AUDITING | Storage metadata server-write-only Rules added in feature branch; emulator tests PASS; no production deploy | Complete entitlement/App Check review and obtain approval before any production Rules or Functions deployment |
| 02 Financial & Customer Khata integrity | P0 | NOT_STARTED | 0% | Define isolated end-to-end reconciliation tests |
| 03 Admin & storage management | P0/P1 | IN_PROGRESS | R2/B2/AWS S3 adapters, signed URLs, UID isolation, selective backup/restore and browser client added in PR #102; real provider tests NOT_TESTED | Configure owner-controlled staging buckets/secrets, run upload/restore tests and add usage/cost monitoring |
| 04 Backup & disaster recovery | P1 | NOT_STARTED | 0% | Review PR #58/#59/#87 and test restore plan |
| 05 Firestore scalability & reliability | P1 | NOT_STARTED | 0% | Audit document sizes, sync and concurrency |
| 06 English-only UI & mobile UX | P1 | NOT_STARTED | 0% | Reproduce mobile Stock/Sales/Khata/Ledger issues |
| 07 Global currency & tax | P1 | NOT_STARTED | 0% | Audit amount model and historical tax snapshots |
| 08 OTP & fake-account protection | P1 | IN_PROGRESS | Brevo numeric Email OTP + Meta WhatsApp OTP signup routes and UI wired in PR #102 stacked on draft PR #100; CI code tests PASS; provider delivery NOT_TESTED | Configure staging SMTP/Meta secrets, verify sender/template, run real delivery and abuse tests; no SMS fallback |
| 09 SaaS subscription & billing | P1 | NOT_STARTED | 0% | Audit existing trial and entitlement model |
| 10 Legal, privacy & production QA | P0/P1 | NOT_STARTED | 0% | Inventory policy, deletion and QA gaps |
| 11 Private beta, Android & Play Store | Final | NOT_STARTED | 0% | Audit Android packaging and current Play Console requirements |

## Phase 00 — dated completion evidence (2026-12-05)
| Task | Status | Evidence |
|---|---|---|
| Latest main SHA and PR state fetched | COMPLETED | Main `f8687b091c5612801ea21a0f7234c31fd0a613e9`; PR #93 merged; PR #92 and #91 open at baseline check |
| Existing module inventory and roadmap reviewed | COMPLETED | Master roadmap and prior module inventory |
| Business Modules Validation | COMPLETED | Run #47490668833 PASS |
| Firebase Hosting deployment | DEPLOYED | Run #47490700367 PASS |
| GitHub Pages deployment | DEPLOYED | Run #47490699621 PASS |
| Live website availability | COMPLETED | https://kharchasaathi.in opened on 2026-12-05 |
| Phase 00 baseline notes refreshed | IN_PROGRESS | This tracker and continuation update are being committed in this docs PR |

Note: Phase 00 completion is for the 2026-12-05 baseline cycle, not a promise that every module has undergone full manual functional QA. Repeat Phase 00 baseline verification at the start of every new work cycle.

## Phase 01 — Firebase Security & Backend audit evidence
| Task | Status | Evidence / observation | Remaining work |
|---|---|---|---|
| Repository UID-scoped Firestore Rules | COMPLETED (source audit) | `firestore.rules` at baseline; emulator run #47290599993 PASS | Re-test protected fields and all real nested paths |
| Live Firestore Rules screenshot | COMPLETED (screenshot observation) | User screenshot shows authenticated UID path and default-deny catch-all; no public `allow true` shown | Confirm project/version and re-check before production change |
| Subscription/trial field protection | BLOCKED | Client can write own root user document fields including plan/trial/subscription | Inventory legitimate fields; move entitlements to trusted backend; test Rules |
| Admin authorization | BLOCKED | No server-trusted custom claims/Admin SDK authorization found in repository audit | Design trusted Admin identity, claims and server enforcement |
| App Check API status | COMPLETED (screenshot observation) | Firestore and Authentication Monitoring; 0% verified / 100% unverified at capture | Register correct Web App(s), test valid/invalid requests, staged enforcement |
| App Check Web Apps | BLOCKED | Two Web Apps listed, both show Register and no provider | Match Firebase App IDs with repository config; register correct app(s) |
| Authentication providers | COMPLETED (screenshot observation) | Email/Password and Google enabled; Phone provider not shown enabled | Verify app code and provider configuration for planned phone verification |
| Test account inventory | COMPLETED (owner clarification) | 12 visible accounts are testing-only; owner says they may be removed | Do not delete automatically; verify project and get explicit cleanup confirmation |
| Account linking | COMPLETED (screenshot observation) | “Link accounts that use the same email” selected | Implement secure authenticated provider-linking; never trust email-string matching alone |
| Authorized domains | COMPLETED (screenshot observation) | localhost, kharchasaathi-main.firebaseapp.com, kharchasaathi-main.web.app, kharchasaathi.in | No www domain needed now; Android OAuth config is separate |
| Remaining Auth settings | NOT_STARTED | Password policy, User actions, Blocking functions, activity logging, signup quota, SMS region, Fraud Defense not yet inspected | Inspect screenshots and record current values |
| Storage/API restrictions/backend | NOT_STARTED | Repository audit did not evidence Storage Rules/App Check integration/trusted backend; live config not yet fully checked | Inspect Storage, API key restrictions, Functions/Workers and secrets |
| Production Rules/settings change | APPROVAL_REQUIRED | No production configuration changed | Present exact diff and test evidence; obtain explicit approval |

## Task evidence log
| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-05 | 00 | Live baseline, PRs and deployments | COMPLETED | main `f8687b091c5612801ea21a0f7234c31fd0a613e9` | #93 merged | Business validation #47490668833 PASS; Firebase Hosting #47490700367 PASS; Pages #47490699621 PASS | Live website opened; repeat baseline next cycle |
| 2026-12-05 | 01 | Repository Firebase/Auth security audit | AUDITING | baseline `b601379f8553e4c53878778b24e8795ec395b582` | #93 merged audit docs | Rules Emulator #47290599993 PASS | High risk: own-root entitlement fields client-writable; Admin backend missing |
| 2026-12-05 | 01 | Firebase Console screenshot review | AUDITING | User-provided screenshots | — | Screenshot evidence only | Rules UID-scoped; App Check Monitoring 0/100; both Web Apps unregistered; Email/Password and Google enabled; domains recorded |
| 2026-12-05 | 01 | Phase 01 production security changes | APPROVAL_REQUIRED | — | — | Not run | Do not publish/deploy until exact proposal and explicit approval |

## Current work cycle — 2026-12-07
| 2026-12-07 | 00 | New-cycle main baseline and PR state | AUDITING | main `587c50097832a40289a5ba8a51256c9a7adb0a21` | #100 draft; #102 open | GitHub branch and PR state fetched | Re-check remaining baseline docs, deploy and staging state before marking Phase 00 complete |
| 2026-12-07 | 01 | Server-managed storage metadata Rules | TESTING | `feature/otp-email-whatsapp-storage-r2-b2-s3` | #102 | Firestore Rules Emulator 6/6 PASS in run #47863278806 | No production Rules deployment; review App Check and entitlement protections separately |
| 2026-12-07 | 03 | R2/B2/AWS S3 adapter and client implementation | IN_PROGRESS | `feature/otp-email-whatsapp-storage-r2-b2-s3` head `f60db17cd9f3771e5f2c7a3646bcf5c8358cf05d` | #102 open, stacked on OTP branch | Provider configuration, UID keys, signed URLs, finalize, delete, selective backup and verified restore implemented; latest CI #47863394740 in progress | External accounts/buckets/secrets not provisioned; no live provider upload/restore |
| 2026-12-07 | 08 | Numeric Email OTP + WhatsApp OTP alternative signup | IN_PROGRESS | `feature/otp-email-whatsapp-storage-r2-b2-s3` | #100 draft; #102 open | OTP primitives, signup UI validator, business module validation passed in #47863278806; latest CI #47863394740 in progress | Meta OTP body+copy-code button payload fixed; real Brevo/Meta delivery and App Check remain untested |

## Rules
- Update task rows when work starts, tests pass/fail, PR opens/merges, deployment succeeds or a blocker/approval is discovered.
- Record exact SHA, PR and run URLs; do not reuse stale evidence.
- Define the task denominator before calculating progress.
- Keep external dependencies visibly BLOCKED or APPROVAL_REQUIRED.
- Do not mark a phase COMPLETED until its exit criteria in the master roadmap pass.
- Screenshot observations are not the same as code-level verification or production tests.

## Current work cycle — 2026-12-09 (Phase 00 refresh)

| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-09 | 00 | Current main ref, repository config and open PR inventory | AUDITING | main 7c6eeee18013feb3c539e8630c9c2eb228c3dcf5 | #105 audit log | Main Rules/Hosting workflows PASS; PR #105 validation run #48365841984 PASS | 10 open PRs found; #101 stale/dirty; #104 clean but docs overlap review required |
| 2026-12-09 | 00 | Cloudflare D1 screenshot evidence | COMPLETED (screenshot observation) | — | — | Owner screenshots | Database kharchasaathi-email-otp-prod, ID 95bb478f-458a-42d8-b7b5-4cd7405fa444, tables email_otp_challenges and otp_rate_limits; 7 queries, 36 rows read, 7 written, 32.77 KB, $0.00 in selected 24-hour view |
| 2026-12-09 | 00 | Firebase project/deployment target source audit | COMPLETED (repository source) | main 7c6eeee18013feb3c539e8630c9c2eb228c3dcf5 | — | .firebaserc, firebase.json, deployment workflows | Default project kharchasaathi-main; main pushes can automatically deploy Hosting and Firestore Rules to production |
| 2026-12-09 | 00 | Firestore Rules source risk review | BLOCKED / HIGH RISK | main 7c6eeee18013feb3c539e8630c9c2eb228c3dcf5 | — | firestore.rules source review | Owner can write entire own root user document; trusted entitlement fields need Phase 01 schema inventory/backend protection |
| 2026-12-09 | 00 | PR #103 Worker/schema audit | BLOCKED | PR #103 head 1afa8c7dcfd15758632babe97cfd2fe21fa0a0db | #103 | CI syntax/schema checks pass; local SQLite schema syntax check passes | Live D1 schema parity, Worker deployment/secrets, JWT revocation/auth_time, claim race, frontend signup integration and E2E tests unresolved |
| 2026-12-09 | 00 | Firebase/Cloudflare Console and staging inventory | PENDING | — | — | Not yet verified | Live Firebase Rules/Auth/App Check; Cloudflare Worker/R2; JioMart staging inventory and isolation still require console evidence |

**Phase 00 current status: BLOCKED / AUDITING — NOT COMPLETED.** See docs/PHASE_00_LIVE_AUDIT_LOG.md for the detailed evidence log. Do not begin Phase 01 implementation until the Phase 00 exit review is complete; Phase 01 risk findings are recorded for handoff only.

| 2026-12-09 | 00 | Branch protection and staging validation audit | PARTIAL | main unprotected; staging branch chore/staging-environment-bootstrap | #101 runbook | Staging validation #47756271933 PASS (target isolation + Rules Emulator only) | 108 branches inventoried; all returned protected=false; live JioMart resource inventory and staging deployment not verified |

| 2026-12-10 | 00 | Cloudflare Workers & Pages Console check | PASS (screenshot observation) | Account context shown in owner screenshots | — | Workers & Pages says "No projects found"; requests 0/100,000; observability 0/200,000 | No Worker deployment evidenced in this account; verify account selector; R2 and D1 schema checks remain |

| 2026-12-10 | 00 | Cloudflare R2 bucket and usage audit | PASS (screenshot observation) | R2 Overview in displayed account | — | No bucket; 9 Class A, 0 Class B, 0 B storage, $0.00 billable usage (Dec 9–Jan 9) | Bucket creation, API tokens, access policy and lifecycle remain pending design; no changes made |


## Current work cycle — 2026-12-10 (GitHub + Cloudflare evidence refresh)

| Date | Phase | Task | Status | Branch / SHA | PR | CI / deployment evidence | Notes / next action |
|---|---|---|---|---|---|---|---|
| 2026-12-10 | 00 | Live main baseline | PASS | main `7c6eeee18013feb3c539e8630c9c2eb228c3dcf5` | — | Main Firestore Rules Deployment #48106666111 PASS; Firebase Hosting #48106666158 PASS; Firestore Security Rules #48106666124 PASS | These workflows ran on main; not a manual live-module QA result |
| 2026-12-10 | 00 | Current open PR inventory | PARTIAL | main baseline above | #105, #103, #104, #101, #99, #96, #95, #92, #91, #65 | PR metadata fetched live | #105 is Phase 00 evidence docs; #103 is OTP implementation and blocked; #104 is service architecture docs; #101 is stale/dirty; remaining docs PRs need duplicate/overlap disposition |
| 2026-12-10 | 00 | PR #105 Phase 00 evidence log | TESTING | `docs/phase-00-live-audit-log-2026-12-09` | #105 | Business Modules Validation run #48381525676 PASS; all 12 listed job steps completed | Updated with D1 schema, row-count and SQLITE_AUTH observations; PR remains open; do not merge without explicit production-boundary approval because main pushes trigger deployment workflows |
| 2026-12-10 | 00 | D1 schema inspection from owner screenshots | PARTIAL | Cloudflare D1 owner console screenshots | — | Two tables, columns and expiry index observed; both tables currently 0 rows | Integrity check blocked by SQLITE_AUTH; empty-table SUM result is NULL, so null-key count is inconclusive |
| 2026-12-10 | 00 | PR #103 Worker implementation | BLOCKED | `feat/cloudflare-worker-email-otp` head `1afa8c7dcfd15758632babe97cfd2fe21fa0a0db` | #103 | Worker validation #48110713231 PASS; Business Modules Validation #48110713136 PASS | CI only checks JS syntax/schema file existence plus repository validation; claim race, revocation/freshness, missing frontend integration, D1 config mismatch and no deployed secrets/provider E2E remain |
| 2026-12-10 | 00 | D1 integrity and production connection | NOT VERIFIED / NOT APPROVED | — | — | Console PRAGMA integrity_check returned SQLITE_AUTH | No D1 changes; do not connect the database named with prod to live signup until purpose, environment and security are approved |

**Phase 00 remains AUDITING / BLOCKED — NOT COMPLETED.** GitHub-side baseline and documentation evidence have been refreshed. Remaining exit blockers are external Console verification (Firebase Auth/Rules/App Check, Cloudflare account/Worker/R2, JioMart staging inventory/isolation), plus final PR overlap/disposition review. No production code, Firebase configuration, Cloudflare resource, secret, database row or deployment was changed by this documentation update.


## 2026-12-10 — GitHub PR triage update
- PR #105 exact head `b30d1232a5fe91fd14089a02496831a8edb65d00`: Business Modules Validation run [#48385260021](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48385260021) PASS; all listed steps completed, including Rules Emulator, OTP primitives/signup wiring and Admin authorization tests. This is CI only, not live provider delivery or production deployment.
- Documentation PR content review completed for #104, #101, #99, #96, #95, #92, #91 and #65. Detailed disposition is recorded in `docs/PHASE_00_LIVE_AUDIT_LOG.md` section 12.
- #104 is useful but its tracker/continuation edits are stale; #101/#99/#95/#92/#91/#65 are stale, conflicting or superseded; #96 is useful Phase 01 design reference but not Phase 00 exit work. No PR was merged or closed.
- PR #105 remains open/mergeable. Merge is APPROVAL_REQUIRED because `.github/workflows/firebase-hosting.yml` deploys to production `kharchasaathi-main` on every push to `main`, including docs-only changes.
- Phase 00 remains AUDITING / BLOCKED: live Firebase Console, complete Cloudflare inventory, JioMart staging resource inventory and final exit review remain open.


## Current work cycle — 2026-12-10 post-merge refresh

- Current verified `main` SHA: `c6fb66693c45146e71cc6fd0c982ec86c64a468d`.
- PR #105 is MERGED and CLOSED. Its merge commit triggered Firebase Hosting run [#48386605740](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48386605740) SUCCESS and GitHub Pages run [#48386605070](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48386605070) SUCCESS on the exact current main SHA.
- Current open PRs: #104, #103, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91, #65. #100 and #102 are merged; #105 is merged. PR inventory is complete for this API query; no bulk merge/close.
- Owner screenshots now verify D1 table columns for `email_otp_challenges` and `otp_rate_limits`, expiry index `idx_email_otp_expiry`, and 0 rows in each table at capture. `PRAGMA integrity_check` is NOT VERIFIED because Cloudflare Console returned `SQLITE_AUTH`.
- Cloudflare Worker is not evidenced as deployed in the displayed account; R2 has no bucket in the displayed account. Keep D1 disconnected from production.
- GitHub/documentation/deployment portion of this Phase 00 cycle: COMPLETED. Overall Phase 00: BLOCKED / AUDITING — NOT COMPLETED.
- Remaining exit gates: live Firebase Rules/Auth/App Check; full Cloudflare account context/inventory; complete non-destructive JioMart staging resource inventory and isolation; live website functional QA; final evidence review.
- Detailed evidence: `docs/PHASE_00_LIVE_AUDIT_LOG.md` section 18.


## Firebase Console evidence refresh — 2026-12-10
- Owner screenshots now confirm the correct Firebase project `kharchasaathi-main`, Owner access, and existing Firestore collections are visible after correcting the Google account/session.
- The Rules editor displays UID-scoped user ownership, server-write-only `storageObjects` metadata, and default-deny catch-all rules; no public `allow true` is visible. Exact published Rules version/timestamp remains NOT VERIFIED from the screenshot.
- Root `/users/{userId}` remains owner-writable as a whole document. Entitlement/admin field protection is a Phase 01 finding; do not weaken UID isolation or modify production Rules during Phase 00.
- Phase 00 remains BLOCKED: Firebase Auth/App Check and deployed Rules version still need evidence; Cloudflare account-wide inventory, JioMart staging resource inventory/isolation, and live website functional QA remain open.
- See `docs/PHASE_00_LIVE_AUDIT_LOG.md` section 19. No production configuration or data was changed.


## Current verified baseline — 2026-12-10 (latest GitHub API refresh)

- Current `main` SHA: `70cac7a67d29bdfe071cb4a0cde19a41cffcc143`.
- Firebase Hosting run [#48446849902](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48446849902): SUCCESS on exact current main SHA.
- GitHub Pages run [#48446848387](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/48446848387): SUCCESS on exact current main SHA.
- Current open PRs: #104, #103, #101, #99, #96 (draft), #95 (draft), #92 (draft), #91, #65. Existing per-PR triage remains authoritative; do not bulk-merge/close.
- Main branch protection: NOT ENABLED (`protected=false` in current GitHub API response). The connected GitHub integration is read-only for this setting; owner must configure it in repository Settings.
- Owner screenshots confirm Firebase project `kharchasaathi-main`, Owner access, Firestore collections visible, and UID-scoped Rules source in the editor. Exact published Rules version remains unverified. Auth/App Check and live functional QA remain pending.
- Inspect root-level Firestore collection usage against app code before any Rules change: current source denies paths outside `/users/{uid}`, while the Console screenshot shows several root collections. This is a Phase 01 compatibility/security audit item, not permission to alter production Rules now.

**Phase 00 status: AUDITING / BLOCKED — NOT COMPLETED.** GitHub baseline refresh is PASS; branch protection needs owner action; external Firebase/Cloudflare/JioMart and live functional verification remain open. See `docs/PHASE_00_LIVE_AUDIT_LOG.md` section 20.


## Owner-confirmed GitHub branch protection — 2026-12-10

- Owner completed the `main` branch protection rule in GitHub Settings and supplied the success screenshot (“Branch protection rule settings saved”).
- Follow-up live GitHub API verification for `branches/main` now reports `protected: true`.
- Required status check is `validate-business-modules` (GitHub Actions app ID 15368); branch protection API reports enforcement level `everyone`.
- The owner screenshot shows PR required, required status check selected, branch up-to-date requirement enabled, conversation resolution required, bypass disabled, force pushes disabled and deletions disabled.
- This supersedes the earlier `protected=false` observation in the preceding baseline section. Branch protection is now PASS. Required check was confirmed present by the exact-head run #429 (workflow run 48448070639) and the saved owner screenshot.
- Phase 00 remains AUDITING / BLOCKED because Firebase deployed Rules/Auth/App Check, root-collection compatibility, Cloudflare inventory, JioMart staging inventory and live functional QA remain open.


## Current work cycle — 2026-12-15 post PR #113 merge

- Latest verified main SHA: `6db84b6def4b83c23108d65131c0cbcaa0c6e23d`.
- PR #113 (isolated, manual Firebase Hosting staging workflow) was marked ready and squash-merged: https://github.com/kharchasaathi/kharchasaathi.github.io/pull/113. Merge commit is the current main SHA above.
- PR #113 head `7940a04c0ca5cfefbbca9700598c61e684b0408b`; Business Modules Validation run [#49393505419](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49393505419) PASS.
- Exact-main Firebase Hosting run [#49398862916](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49398862916) COMPLETED / SUCCESS. GitHub Pages run [#49398860258](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49398860258) COMPLETED / SUCCESS. These prove workflow deployment jobs succeeded; a post-deploy live functional UI check is still NOT VERIFIED.
- Source audit confirms main `js/firebase.js` still selects `kharchasaathi-main`; `.firebaserc` default remains `kharchasaathi-main`; production `firebase.json` remains the existing un-targeted Hosting config. PR #113 adds a separate `firebase.staging.json` and `workflow_dispatch` staging workflow.
- PR #111 remains OPEN and must NOT be merged: it changes main app `js/firebase.js` to `jiomart-digital` and changes production `firebase.json` Hosting target to `staging`. That would redirect the production app / interfere with production deployment. Use a separate staging build/configuration; do not merge this PR as-is.
- PR #112 (staging Hosting documentation) and PR #110 (Phase 00 checkpoint) remain open; their notes were reviewed and are not yet merged into main.
- Staging deployment remains BLOCKED / NOT RUN: staging WIF secrets are not verified, and a staging frontend must not connect to legacy JioMart Firestore/Auth data. The owner-provided PR #111 notes identify legacy `pages/home` data and broad legacy read Rules; complete non-destructive resource inventory and backend isolation first. No staging deployment, data cleanup, Rules change, Auth change, or secret change was performed.
- Phase 00 remains AUDITING / BLOCKED — NOT COMPLETED. Remaining exit gates include live Firebase Auth/deployed Rules/App Check verification, full Cloudflare account/Worker/R2 inventory, JioMart staging resource and data isolation, staging build safety, and post-deploy live functional QA.


## 2026-12-16 — Firebase Audit and Firestore Compatibility code audit

| Date | Phase | Task | Status | Branch / SHA | PR / CI evidence | Findings / boundary |
|---|---|---|---|---|---|---|
| 2026-12-16 | 00 | Firebase project + Rules source/screenshot audit | COMPLETED (audit); live published version NOT VERIFIED | main `3c9297e8b51d326a794a679293d26e0f04b635c4` | Firestore Security Rules run [#49401210574](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/49401210574) SUCCESS; `npm run test:rules` PASS | Project config matches `kharchasaathi-main`; screenshot matches UID-scoped Rules and default deny; Auth/App Check screenshots recorded. Do not ask owner to resend. Exact live Rules publication timestamp remains unverified. |
| 2026-12-16 | 00 | Firestore active-path compatibility audit | COMPLETED (code audit) | main `3c9297e8b51d326a794a679293d26e0f04b635c4` | Source audit: `js/firebase.js`, `js/firestore-listeners.js`, `js/ledger-engine.js`, `js/credit-payment-accounting.js`, `js/reset-engine.js`, `functions/index.js` | Active browser business data is under `users/{uid}`; visible top-level business collections are not referenced by current browser code and appear legacy. Admin SDK underscore-prefixed collections are server-managed. Do not loosen Rules or alter legacy data. |

**Important carry-forward to Phase 01:** protect trusted entitlement/admin fields on the owner-writable `users/{uid}` root document. Exact deployed Rules version and provenance/retention of legacy top-level collections remain explicitly unverified; neither blocks the completed source-compatibility audit, but both remain security/data-governance follow-ups. No production settings or data changed.


## Authoritative Phase 00 closeout — 2026-12-16

**Status: COMPLETED for the 2026-12-16 launch-first audit cycle.** This closeout supersedes earlier dated notes in this file that still describe the same cycle as open or blocked. It does not claim that later-phase implementation or post-launch infrastructure is complete.

### Exit checklist and evidence
| Phase 00 task | Final status | Evidence / boundary |
|---|---|---|
| Latest main SHA, branch protection and repository identity | PASS | Main SHA d2288b96dfb6bae1b3ff1c2f0a8169f157ea66ba; default branch main; branch protection enabled with required validate-business-modules. |
| Open PR inventory and disposition | PASS | Live inventory: #103 Draft (Email OTP; not merge/deploy approved), #95 and #96 Draft (Phase 01 references). Superseded PRs closed; unsafe #111 closed. |
| GitHub CI and deployment workflow review | PASS | Main SHA Firebase Hosting #49837098683 SUCCESS; GitHub Pages #49837096535 SUCCESS. Firestore Rules Emulator #49401210574 PASS on its tested commit. |
| Firebase project/config and active Firestore paths | PASS | Source remains kharchasaathi-main; active browser paths are UID-scoped; legacy top-level collections preserved. |
| Published Firestore Rules release evidence | PASS — owner-console evidence | Owner confirmed latest published release Dec 8, 2026, 10:00 PM in PR #120 comment 7777206512. Screenshot evidence only; no independently fetched Firebase Rules API revision/hash. No Rules were edited or republished. |
| Firebase Auth / App Check evidence review | PASS — evidence recorded | Previously supplied screenshots reviewed and recorded. No settings changed. App Check registration/enforcement and trusted entitlement/Admin protection remain Phase 01 work. |
| Cloudflare account/resource inventory | PASS — owner screenshot evidence | No Worker project and no R2 bucket in the displayed account at capture. D1 integrity returned SQLITE_AUTH; it is unused/unbound to production signup and explicitly deferred to OTP work. |
| Public website and authenticated core-module smoke test | PASS — bounded manual evidence | Public landing page responded. Owner screenshots show Categories, Stock, Sales, Customer Khata and Financial Overview loading. PR #119 Sales Pending Credit All Dates fix merged and owner-confirmed live at ₹375.00. Not full accounting or responsive QA. |
| Staging / R2 / B2 / S3 / advanced DR | DEFERRED by launch-first scope | Not Phase 00 exit blockers under the latest owner decision. No JioMart resources altered. |

### Final carry-forward (not Phase 00 blockers)
- Phase 01: Firebase security implementation, entitlement/admin field protection, App Check registration decision and trusted backend design. PRs #95/#96 remain drafts.
- Phase 02: financial reconciliation across Sales, Khata, FIFO, GST and Daily Ledger. Keep Daily Ledger and Customer Khata separate.
- OTP: PR #103 remains draft; no Worker deployment, D1 binding/migration, secrets setup or real Brevo delivery is evidenced. D1 integrity remains NOT VERIFIED and deferred until isolated OTP work is authorized.
- Phase 05: responsive mobile QA.
- Post-launch: separate staging, R2 bucket, B2/S3, multi-cloud and advanced disaster recovery.

**Decision:** Phase 00 exit criteria for this audit cycle are satisfied. Do not reopen Phase 00 for tasks explicitly owned by later phases or deferred by the launch-first scope. Start Phase 01 as a new phase with its own audit, implementation, tests and approval gates.


## 2026-12-16 handoff — Phase 00 closed

- **PHASE 00: COMPLETED** for the 2026-12-16 audit cycle. PR #121 merged/closed; merge/current Main SHA `d7fca3d59125755febd7980777a23d5a54f78889`.
- PR #121 required validation passed. Main branch protection enabled; required check `validate-business-modules`.
- Firebase Hosting #49847610158 SUCCESS and GitHub Pages #49847606329 SUCCESS on current Main SHA.
- Owner mobile screenshot confirms `https://kharchasaathi.github.io/` landing page rendered (English selector and Business Manager card); landing page only, not full authenticated module verification. Owner PR screenshot confirms #121 merged and closed.
- Owner Rules Release History screenshot confirms latest published release Dec 8, 2026 10:00 PM; recorded in PR #120 comment 7777206512. Screenshot evidence only, not an independent Rules API fetch. Rules editor screenshot showed UID-scoped rules and catch-all deny; no broad allow-all rule visible in that capture.
- Phase 00 GitHub/PR/CI/deployment baseline, existing module inventory, Firebase/Auth/Firestore review, Cloudflare/R2/D1/Worker status capture, OTP baseline, documentation review, blocker/deferred classification and tracker synchronization are recorded in audit log sections 25–26 and PR #121.
- Open PRs at handoff: #103 Draft (OTP; no real delivery/deployment proof, not approved for merge/deploy), #95 Draft and #96 Draft (Phase 01). #111 closed/not merged as unsafe JioMart/staging production config.
- D1 integrity NOT VERIFIED (`SQLITE_AUTH`); no Worker deployment or production signup binding. Phase 03 follow-up, not Phase 00 blocker. R2 bucket not evidenced in captured console; reverify in Phase 06. PR #119 live owner-confirmed ₹375 pending credit is bounded UI evidence, not financial reconciliation.
- Phase 02 financial reconciliation, Phase 05 mobile responsive QA, Phase 03 OTP delivery and post-launch infrastructure remain in their owning phases. Dedicated staging, B2/S3, multi-cloud, advanced backup/DR and quotas are deferred.
- **Next: PHASE 01 — Firebase Security & Backend Foundation.** Do not reopen Phase 00 or ask for screenshots already documented. No production Rules/Auth/App Check change without explicit approval after exact diff, tests and rollback plan.


## 2026-12-17 — Admin lifetime-free policy implementation checkpoint

| Item | Status | Evidence / boundary |
|---|---|---|
| Owner policy: allowlist-controlled lifetime-free Admin | APPROVED | Owner confirmed Admins remain free only while their email stays in the Admin list; removal revokes access. |
| Spark-compatible Worker source | IMPLEMENTED IN BRANCH | `cloudflare/admin-auth/`; not deployed. |
| Admin signup/login UI wiring | IMPLEMENTED IN BRANCH | `admin.html` calls same-origin Worker API; no Firebase Functions callable. |
| Dashboard Admin entitlement check | IMPLEMENTED IN BRANCH | Live Worker check; Admin profile marker; global DEV_MODE bypass removed. |
| Customer trial rule | SOURCE UPDATED | Existing 14-day trial duration preserved; expired trial blocks access. Requires regression CI and live test. |
| Worker unit tests + source validation + CI | PASS | Business Modules Validation #49889983282 and Firestore Rules #49889983355 SUCCESS on tested PR head `bb9da40baa72d576f2c080e24515e46e1a45c706`. |
| Cloudflare KV namespace, binding, route and private allowlist | NOT CONFIGURED | Requires owner Cloudflare account action; no resources changed. |
| Other privileged custom-claim endpoints | BLOCKED / AUDIT REQUIRED | Must migrate or retire before Phase 01 completion. |
| Production Rules/Auth/App Check rollout | NOT STARTED | Exact diff, test evidence, rollback plan and explicit owner approval required. |

Branch: `feat/phase01-spark-admin-lifetime-access`. Source-only PR is not a live deployment. Do not merge/deploy frontend before Worker route is verified.


## Phase 01 execution split — 2026-12-17

The authoritative numbered execution checklist is now `docs/PHASE01_EXECUTION_CHECKLIST.md`. It separates assistant-owned GitHub source/audit/test/documentation work from owner-required Firebase/Cloudflare Console and production-approval steps. Work through the GitHub section first; present the owner screenshot/Console list at the end. Phase 01 remains IN_PROGRESS; no Phase 02 work may begin until all Phase 01 exit criteria pass. PR #124 remains Draft and is not deployed.


## Mandatory Phase 01 reply tracking format — 2026-12-17
Every Phase 01 progress reply must end with the same complete 32-item numbered checklist, split into assistant-owned GitHub work and owner Console/screenshot work. Each reply must show verified completed count, remaining/blocked count, Phase 01 status, and exact next task number/title. Keep numbering stable and update statuses only with evidence. The authoritative detailed checklist is `docs/PHASE01_EXECUTION_CHECKLIST.md`.

## Phase 01 next-task progress — root field ownership
Initial source inventory added to `docs/PHASE01_EXECUTION_CHECKLIST.md`: `js/firebase.js::ensureUserDoc` writes new user profile and 14-day customer trial fields; legacy Admin claim path writes Admin metadata; `js/business-setup.js::saveProfile` updates onboarding flags; `functions/index.js` Admin SDK callables write Admin and phone verification metadata. Dashboard reads trial/subscription/Admin fields. This is partial progress only; exhaustive writer/reader/caller search and trusted-field ownership validation remain open. No Firestore Rules changes made.


## Phase 01 task 9 — exhaustive root profile caller inventory completed (2026-12-17)
- Scanned the complete tracked source tree on `feat/phase01-spark-admin-lifetime-access` (103 tracked files; all JS/HTML/JSON/Rules/MJS/YAML source/config files) for root `users/{uid}` reads, writes, deletes and entitlement fields.
- Identified all six direct root-write callsites across four files: `js/firebase.js::ensureUserDoc`; `admin.html::authorizeAdmin`; `js/business-setup.js::saveProfile`; and three Admin SDK callables in `functions/index.js` (`activateAdminAccount`, `claimVerifiedPhone`, `claimVerifiedEmail`). No further root-profile writer was found in the tracked source tree.
- Root readers/consumers include `ensureUserDoc`, `tools/business-dashboard.html` and `js/storage-usage.js`. Dashboard consumes accountType, plan, trialEndsAt, subscriptionActive and subscriptionEndsAt; live Worker authorization remains the actual Admin gate.
- Inventory includes 18 root fields and UID-scoped data/settings/ledger/ledgerPostings/resetArchives/storageObjects paths. Full evidence and field ownership table: `docs/PHASE01_EXECUTION_CHECKLIST.md`.
- Important unresolved finding: `subscriptionEndsAt` is read by dashboard but no writer was found in this branch. Trusted fields remain client-writable under current root Rules. No Rules changes made. Next task: A2 field ownership separation and trace all entitlement writers/data migration compatibility.


## 2026-12-17 — Phase 01 Task No. 10: entitlement/trial ownership audit

| Task | Status | Evidence / finding | Next action |
|---|---|---|---|
| Root profile ownership and entitlement writer trace | COMPLETED (source audit/design) | PR #124 branch: browser `ensureUserDoc` creates 14-day trial fields; Dashboard reads `plan`, `trialEndsAt`, `subscriptionActive`, `subscriptionEndsAt`; no `subscriptionEndsAt` writer found. Admin UI client-writes `accountType`/`subscriptionExempt`, which are not authority. Legacy Functions use Admin SDK/custom claims but cannot be assumed deployable under Spark. | Task No. 11: draft minimal Rules field-diff protection and emulator tests; preserve existing root profiles and onboarding. |

Decision: retain Firebase Spark. Do not rely on browser clocks or client-written entitlement/Admin/verification fields. Evaluate Cloudflare Worker + D1 for subscription state only with a clear boundary: D1 does not automatically become a Firestore Rules trust source. If Firestore Rules must enforce entitlement state, assess a least-privilege trusted Firestore writer or a separate billing-plan decision. No Rules, production data, billing, Worker or deployment changes were made.

`subscriptionEndsAt` remains an unresolved lifecycle gap: source reader exists, source writer was not found. Do not infer or fabricate its writer.