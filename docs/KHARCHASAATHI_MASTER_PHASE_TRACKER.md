# KHARCHASAATHI — MASTER PHASE TRACKER

## 31 December 2026 · Phase 03 · Private deployment, public activation pending

| Scope | Last verified result |
| --- | --- |
| 1. Private connection | The deployed loopback test returned 403, 403 and 204. Staging is back on its closed version. An authenticated operator session remains part of the pilot. |
| 2. Google binding | Google trust checks and Wrangler dry run passed. At 11:51 IST four Cloudflare reads succeeded. The [owner run](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/106ff09cac05b01600da21b9fbd0b85d6376165a) reached `KS_STAGING_METADATA_OK` then `KS_STOP_REMOTE_SESSION` before pilot approval. Staging remained closed on `3f6ac0b0`. A separate editor request redirected to Cloudflare Access. This does not prove the exact terminal error. The [operator client](../workers/email-otp/README.md#cloud-shell-login) now supports interactive owner login and distinguishes Access from API failures. A follow-up attempt on [c45d52c1](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/c45d52c12c4d3a9245f591cbc0b2c47135603b64) stopped earlier at the first Google project read with no active CLI account, before any Cloudflare inputs. [Temporary selection](../workers/email-otp/README.md#google-account-in-cloud-shell) is limited to an already signed-in account and Google reads. A successful session, deployed Google binding and real exchange are still unverified. |
| 3. Real verification | The earlier delivery test reached the mailbox. The approved test user was still absent at the latest Auth check. No new account, code, verified claim or Google exchange was observed. |
| 4. Isolated D1 cleanup | Previously completed. Original delivery evidence preserved. The separate release database remains unbound. |
| 5. Security and release tests | All three [checks on the source revision](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/23ffc15cb9a1e45fd6acb6d96cb94be518a1e774/checks) passed. The dashboard build rejected all 48 unconfigured requests locally and four scheduled calls made no network requests. The editor HTTP test returned a Cloudflare 302. That redirect gives no evidence of a live application response. Live identity, budget, sender, logging and recovery still require verification. |
| 6. Deployment | At 00:04:53 UTC on 31 December, Cloudflare reported `d6e4af23` at 100% Ready on `kharchasaathi-email-otp-live`. Members-only protection was used for creation. The standard URL and previews were confirmed off after deployment. No route, domain, binding, runtime variable, secret or cron. Logs remain on and traces off. No customer traffic, website merge or change to the Firebase link. |

See the [reproducible dashboard build](../workers/email-otp/README.md#private-release-worker) and [current checks](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156/checks). The private rollout percentage refers to the active version of that one Worker.

### 30 December 2026 · Phase 03 · Email verification in progress

Continue on [#156](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156) after the Phase 02 reconciliation in [#154](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/154) and site update [#155](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/155). Phase 01 remains complete within its accepted limits in [#152](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/152). Newer email verification evidence below supersedes the earlier draft status of #103 and #142. Do not merge those older signup implementations into this branch.

| Item | Evidence and limits |
| --- | --- |
| Private delivery | The staging service used only its isolated D1 database, verified domain sender and encrypted test recipient. A restricted test key expires 5 January 2027. The closed [probe source](https://github.com/kharchasaathi/kharchasaathi.github.io/tree/3189a947fd9efa6da56e7a291a6c6fbb903968f1/workers/email-otp) ran once. The test inbox received one message at 13:18 IST on 29 December. No public URL was enabled. |
| D1 evidence | Both stage statuses were 200. All eight simulation flags, all four delivery checks, start and finish were recorded. The database showed one external attempt and one completed run. Wrong code, correct code, reuse and resend were checked server-side. Expiry, five attempts and the hourly mailbox and IP limits used synthetic values. The trigger was removed and confirmed absent on reload. |
| Application tests | [Business, Rules and demo Auth](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52595147986) and [responsive Chrome](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52595148064) passed on `725bfc0`. The latter checks five widths, a Telugu mobile form and the existing link fallback. Check [the current revision](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156/checks) after each change. |
| Google IAM | The owner confirmed the post-grant check documented in [#156](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156) after [14ee342](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/14ee34210c7496813b2c95e6c26c1f4a98dfe7be). One deployed-only provider, one direct Worker delegate, the single `firebaseauth.users.sendEmail` project role and no user-managed keys. Inherited access and the deployed exchange remain separate checks. Do not recreate the Google resources. |
| Phase 03 · Email | Email remains primary. Keep the Firebase link available. New trials require a verified email. No phone number is required. SMS and Firebase Phone Authentication remain out of scope. |
| Phase 04 · WhatsApp backup | [Planned second option](OTP_AUTHENTICATION_DESIGN.md#optional-whatsapp-backup) for missed email, including a full mailbox. The user must select it. For an existing account use only a previously verified number on the same UID. It cannot verify an email address. No paid activation, approved spend or live delivery yet. Keep report sharing independent. |
| Private Worker connection | At 14:26:21 UTC on 30 December Cloudflare recorded a successful event on the private staging service. The temporary [connectivity check](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/f0eaa0f2eb4bd693279af09305879fc9a3983997/workers/email-otp/src/private-connection.js) ran as version `38ead765`. The ordinary request and a named call without trusted properties returned 403. The named call through a Cloudflare loopback Service binding with a per-event ticket returned 204. This demonstrates the internal connection. The external operator session, production handler, account and Google exchange are separate. |
| Google binding | The dashboard binding catalogue did not include Google. The [staging helper](../workers/email-otp/private-stage.py) checks the existing IAM setup, permanent identity, isolated database, hidden endpoints, versions and binding names. The [Wrangler dry run](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52705892020) passed with fixture IDs. A temporary credential has not been issued in this batch. Real deployment and token exchange still require an authorized owner terminal. |
| Account verification | [f2c49f2](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/f2c49f2150c769c4d35e1fe97d3a4a53c5ce76ab) adds password login, reset, replay and mock Google sign-in checks. Demo Firebase Auth passed with a wrong code, concurrent submissions, replay rejection and fresh verified claims on the same UID. Brevo and the Google binding are simulated. No live Firebase account was verified in this batch. |
| Isolated D1 retention | After a recovery bookmark, the [guarded maintenance](../workers/email-otp/retire-probe.sql) retired two expired challenges and 24 old limits from the 29 December probe. The before, intermediate and final counts were 2/24, 0/24 and 0/0. All 16 markers remained valid, including the original lock. The outbound count stayed one with zero errors. This was a one-time console operation. The old sender was never scheduled again. |
| Release checks | [d44102b](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/d44102baa4279b9d18b203d2eb3821cdfdb7c0e9) added the rolling delivery ceiling and private operator test. [Business and demo Auth](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52705892020), [Firestore](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52705892004) and [responsive Chrome](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52705892013) passed. Verify the [latest revision](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156/checks) after subsequent changes. |
| Interrupted test | [Owner procedure](../workers/email-otp/README.md#owner-terminal-for-the-private-pilot) adds a 15-minute staging deadline, exact federation checks and return to the original closed version after a test. Recovery reuses an unexpired delivery without sending another. A verified account after a lost response is partial evidence. Deployment drift requires manual review. These are source changes and simulations. |
| Release rehearsal | The dedicated [live entry](../workers/email-otp/src/live.js) blocks a pilot configuration. Local checks cover turning it off with a pending code, pausing scheduled work, retaining the budget and accepting the code only once after restoring the live fixture. That rehearsal used a fixture. The later database setup is recorded below. |
| First account | The owner authorized one test identity for the previously delivered mailbox. A read-only Auth check found no matching user. The [operator enrollment path](../workers/email-otp/README.md#owner-terminal-for-the-private-pilot) confirms the locked recipient before using the Firebase SDK. Creation, OTP dispatch and verified refresh each require separate evidence. |
| Staging restored | Removed and saved the temporary trigger, confirmed no cron after a reload and restored `3f6ac0b0` at 100%. Confirmed no custom route, both public and preview URLs off, logs and traces disabled and only the isolated D1 binding. The [aggregate result](../workers/email-otp/private-status.sql) remained 403 / 403 / 204 / 1 / 1 / 16 / 0. No additional delivery or active challenge. Preserve the original lock and the four connection records. |
| Independent live database | Created `ks-email-otp-live` with the Asia Pacific placement hint within the free account allowance. Verified an empty namespace before [schema](../workers/email-otp/schema.sql) setup. The [live aggregate](../workers/email-otp/live-status.sql) returned 8 / 3 / 1 / 0 / 0 / 0. Both tables and the expiry index exist. No challenge, limit row, activation marker or live binding. The legacy database was left alone. Never reuse its ID. |
| Release isolation | Live requests and retention reject staging evidence. A final atomic quota reservation also rejects probe, pilot or connection markers, even if the preflight happened earlier. The console queries have read-only fixture tests. A deployment credential for the full account was not created. |
| Public release | The owner requested deployment. Complete the Google binding, authenticated account and inbox test before routing traffic. The live service still requires a separate identity, sender credentials, bounded budget, binding to the verified new database, schedule and post-deployment checks. Keep native email links working. No main merge, public Worker route, paid upgrade, new R2 use or hosting deployment in this batch. |

See [setup and recovery](../workers/email-otp/README.md). Keep private addresses, codes, account identifiers and keys out of this log.


## 29 December 2026 · Phase 02 · Financial and customer Khata integrity

This entry supersedes the earlier Phase 02 planning notes below. The owner accepted the scoped Phase 01 review in [#152](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/152). [#153](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/153) aligned receipt order on screen and in CSV. [#154](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/154) contains the financial changes. See [checks for the exact revision](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/154/checks) and the hosting runs linked from the merge commit for release status.

| Scope | Behavior and regression evidence |
| --- | --- |
| Customer Khata | Match mobile numbers, search, preserve opening debts, allocate oldest debt first, protect paid lines from edits and carry balances across printed statement pages. Manual debt receipts stay separate from sales income. |
| Sales and Collections | Compare the shop's original snapshots inside each transaction. Commit the related stock, sale, customer entries, collection and ledger changes together. Reject a stale view and reload before retrying. Keep historical tax and currency values. |
| Daily Ledger | Track each sale's paid amount and each posted receipt. Use the actual posting date for a late receipt, recognize a service advance once and close against the server balance with the next opening in the same transaction. |
| Reconciliation | Compare cash and UPI receipts to ledger inflow after separate debt payments, advances and posting timing. Report unresolved links and differences on screen and in exports. Preserve closed days. |
| Regression and recovery | Run `node scripts/validate-business-modules.mjs` for allocation, failures, retries, multiple days, expenses, withdrawals and simulated reset. CI also exercises two clients with the Firestore emulator and isolated Chrome with print and CSV fixtures. |

**Release limits.** Merge only after passing checks. Verify the existing test shop's receipts, closed balance and following opening read-only after both hosts publish. No live reset, historical repair, Rules change, new billing or public launch. Reset requires zero outstanding debt, settled postings, a fresh backup download for the same user and an unchanged book, then the owner enters `RESET KHATA`. Keep the saved file. Customer details cleared by the owner cannot be reconstructed from the ledger.

**Recovery.** If a release check fails, pause the affected action, compare the stored receipt and day before resubmission and revert the application change through the normal deployment process if needed. Do not roll back financial documents or replay payments automatically. Older open tabs must refresh. Phase 03 covers email OTP.

## 27 December 2026 · Phase 01 · No. 10 subscription and trial protection

[PR #143](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/143) released [the application and policy](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/fcb51e7d3843852826e4f43fc80f5a714fc93aa5) after [26 checks covering the client and emulator](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119182485), [business validation](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119182489) and [isolated Chrome](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119182501) passed. [Pages](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119534962), [Firebase Hosting](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119536138) and [Firestore Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/52119536331) succeeded. A fresh view of the default database matched all 9,269 bytes of the [tested Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/fcb51e7d3843852826e4f43fc80f5a714fc93aa5/firestore.rules).

A verified, eligible first signup creates one server-timed 14-day trial. Missing legacy profiles cannot restart the clock. An expired owner retains read and export access. Business writes require independent proof or a matching short-lived admin grant. The limited issuer cannot read books, change a paid plan or assign an admin. No billing changes or customer data migration.

The live check found an older script in a returning browser even after the new dashboard arrived. The asset revision on the affected pages must match the released scripts. Verify renewal in a returning session and keep [the protected rollback policy](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/22af60afc054fa0d67d6937463a71466a2d02071/docs/phase01-issuer-stage.rules) separate from the former client. See [the release record](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/143) for the final outcome. Phase 00 remains closed. Phase 01 task 32 and general launch approval remain on hold.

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
