# Business write authorization proposal

## 27 December 2026 · Trusted launch procedure for No. 10

The [published profile policy](phase01-profile-guard.rules) protects existing top-level entitlement, verification and role fields. It accepts the current numeric-date signup shape, permits setup completion and preserves a short failed-signup cleanup path. New numeric dates must start within the five-minute clock window, with up to one second between adjacent client time calls. Incorrect device time can block setup. The historical admin creation payload is denied. A verified existing admin decision remains separate from the profile.

The policy does not establish the original Auth creation date, verify old subscription values or gate nested business writes on plan expiry. An identity without a root can still create a correctly formed numeric profile. Do not derive trusted legacy access from that record. The [release record](PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md) describes the active version and rollback. The draft's root `firestore.rules` is for the coordinated cutover.

The public client still saves legacy dates. The separately deployed API proved a read-only Admin decision. It has no configured writer pair. Publishing the final Rules alone now could interrupt legitimate writes. Keep enrollment open until the release window has all prerequisites. Never treat a legacy plan field or a screenshot as authorization.

### Confirm the environment before changing anything

1. Use a trusted operator environment with the reviewed code, supported Node version and installed Functions dependencies. Test the exact Worker and deployment separately. Confirm Spark headroom, user impact, non-Firestore service access, a private backup and an approved recovery revision. Get explicit permission for the production actions and their scope. Keep all identity and operator evidence private.
2. The [isolated writer command](../scripts/provision-lease-writer.mjs) uses Application Default Credentials on the operator host only. It needs Firebase Auth user management and the ability to sign for the intended Firebase project. Review [signing risk](https://firebase.google.com/docs/auth/admin/create-custom-tokens) before use. Never grant a project-wide token creator role, export service account keys or send privileged Google credentials to a Worker. Use a separate identity for the policy steps. Keep tracing, web debug tools and CI off.
3. Supply the project Web key in `FIREBASE_WEB_API_KEY`, a new private `ksw-` followed by a lowercase UUID in `KS_NEW_WRITER_UID`, a freshly reviewed full deployment UUID in `KS_APPROVED_WORKER_VERSION`, and the approved `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` from the operator's protected environment. Scope the Cloudflare token to the intended account and Workers operations. The tool targets only the Admin Worker. No values belong in chat, repository files or workflow logs. Keep the account inactive in any other service. Use one operator and pause concurrent deployments throughout. The read checks cannot make the subsequent edits atomic across providers.
4. Preview checks that the UID is unused, the approved Worker version handles all traffic, the Web key binding exists and both writer bindings are absent. It cannot establish write permission, the content of an encrypted setting, or service access. Inspect both systems privately.

```sh
node scripts/provision-lease-writer.mjs --preview=kharchasaathi-main --worker=kharchasaathi-admin-auth
```

### First creation of the isolated writer

After specific approval, before capturing the frozen Auth roster, run the installer exactly once on the trusted host. It starts with a new disabled principal. It requires exactly the dedicated claim and no interactive identity. It verifies the custom sign-in and an actual refresh, then rechecks the Worker version before one [bulk secret update](https://developers.cloudflare.com/changelog/post/2026-06-03-bulk-secrets-api/) that changes only the two issuer settings. This changes the live Worker version. The installer cannot create a role for an existing shop, deploy Rules, alter billing, sign in to a shop or issue a business grant.

```sh
node scripts/provision-lease-writer.mjs --install=kharchasaathi-main --worker=kharchasaathi-admin-auth
```

- Keep a private record of the new principal and deployment. Review the installed code and exact binding names again. A successful install alone cannot establish that Firestore accepts a grant.
- On an incomplete install, stop. The command attempts disablement and refresh-token revocation only for a confirmed new principal it still recognizes. A timeout can leave a partial install. Check the intended UID, disabled state, claim, active sessions and both settings privately. Keep renewal closed until verified. Do not delete accounts, reuse a customer UID, retry blindly or assume existing ID tokens have expired.
- All issuer and cutover CLI tests use injected synthetic services. A trusted host, credentials and approval are required for real actions. Never deploy the operator scripts as a service or run them from a site page.

### Capture the private roster and rehearse recovery

1. Prepare the matching protected release and a safe recovery point before pausing anything. During the approved window pause registration, deletion, privileged account creation and all legacy profile writers. Confirm the actual controls on the right project. The reviewed operator commands check the two Auth flags and do not set them. Record the original settings privately.
2. The optional capture command is read-only toward Firebase. Connect a dedicated pipe on file descriptor 3 to the approved private backup writer. The exact UID list flows through that pipe. Standard output only reports aggregate counts. Terminal output, ordinary files and duplicate standard streams are rejected. Ensure the receiver is trusted, has stored the copy successfully and can return it privately. There is no default backup path.

```sh
node scripts/prepare-launch-policy.mjs --capture=kharchasaathi-main --writes-paused
```

3. The snapshot includes every frozen identity, including the service user if present. Never hard-code an earlier account total. The preview, create-only and recovery commands below take the original copy back through standard input. Verify the current member set, document versions and all pre-existing exceptions. Confirm expiration and paid-plan provenance independently. On discrepancies stop, preserve originals and follow the approved recovery plan.
4. The registration list is capped at 100 consistent with the existing operator safeguards. The web client and Rules accept one exact proof format at a time. Server trial timestamps and customer deadlines remain unchanged. The grant path requires a custom sign-in with no linked user provider, a session-bound server timestamp and an unambiguous receipt. A missing or stale receipt cannot unlock the UI.
5. At coordinated activation validate new and pre-launch users, trial expiry, restricted enrollment, customer proof, owner export and denial after grant expiry. Test the authorized real issuer with a controlled shop, stop renewals, verify denial after propagation and expiry, then restore and recheck. Preserve the original policy for recovery. Check the final client and Rules together before reopening registration. Never restore public control of protected fields.

## 26 December 2026 · Initial policy creation

[prepare-launch-policy.mjs](../scripts/prepare-launch-policy.mjs) is a private operator command for the first launch only. The CI suite exercises it with synthetic data and an injected transport. It does not provision an issuer, assign privileges, change Auth settings, deploy Rules, erase records or open registration.

1. Use a protected operator environment with the existing Functions dependencies and approved Application Default Credentials. Limit permissions to project config and account reads, required document reads and creation on the reviewed database. Never put a service-account file or bearer token in a Worker, a chat or the repository. Keep request and shell tracing off.
2. Keep signup, account deletion, other privileged account creation and legacy profile writes paused through comparison and activation. Verify protected Rules, IAM and the recovery procedure independently. Obtain and retain the original private three-field roster before creation. Include the identities without a shop. Have the protected reader pipe that same JSON into each invocation. Do not use credentials or identifiers in command arguments.
3. First run the preview below. It requires both client restrictions in the [project configuration](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/Config#Permissions), and two matching inventory reads. Reconcile the aggregate counts privately. An existing grant or customer proof, missing parent, orphan profile, changed account set, denied read or malformed roster stops creation. No client setting is changed by these commands.

```sh
node scripts/prepare-launch-policy.mjs --preview=kharchasaathi-main --writes-paused
```

4. Only at the approved first cutover, repeat with the following arguments. This repeats the preview checks. It makes a single [createDocument](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/createDocument) request with the fixed ID `_trialPolicy/launch`. An existing policy cannot be overwritten. The tool verifies the returned version with two policy reads, compares both full inventories again, checks exact pre/post profile versions and verifies the freeze once more.

```sh
node scripts/prepare-launch-policy.mjs --create-only=kharchasaathi-main --writes-paused
```

5. If any step fails, maintain the pause. A failed response can follow a successful write. Inspect the existing policy privately with the read-only verification commands below. Never rerun creation to repair a policy. Record only aggregate results. Even a successful check cannot guarantee atomicity across two services. Keep the separate writer, approval and release checks in place before reopening registration. Restore the reviewed user-action settings only as part of a compatible rollout or rollback.

## 26 December 2026 · Verify recovery after registration reopens

The frozen comparison and restoration answer different questions. The initial comparison must cover the complete pre-launch Auth inventory, even accounts with no profile. After launch, new customers must stay out of that list. Rebuilding it from current Auth could disqualify legitimate new customers.

For an approved restoration, pause registration and preserve the current database state. Use the original independently protected, operator-reviewed copy. Have the private backup reader pipe just the original three-field document (plain JSON, without a Firestore REST envelope) to the following read-only command on the approved host.

```sh
node scripts/reconcile-account-counts.mjs --read-only=kharchasaathi-main --verify-policy-recovery
```

- Keep the input out of terminal arguments, logs, the repository and chat. The tool requires noninteractive standard input and rejects CI. It makes two GET requests to the single default-database policy document. It never lists current Auth users in this mode. The existing 100-account cutover limit and a 64 KiB input ceiling apply.
- Expect only an aggregate `recoveryMatched` count after exact, case-sensitive membership, boolean values, state, count and both update versions agree. Exit 2 means verification failed. Keep issuance paused on any mismatch, missing copy, lost access or changed version. Independently verify the protected copy's provenance and the release versions. The tool cannot write, restore or attest to the authority of the supplied copy.
- The synthetic emulator rehearsal removes the policy, checks denied issuance and retained book access, detects a same-count substitution, then restores the original set. It checks both a pre-launch account without a profile and a post-launch customer. A separate exercise maps the actual Worker write payload to the emulator, including writer claim loss, a changed session, expiration and recovery. The exchange and transport are simulated. Real writer provisioning, token exchange, propagation and the live recovery drill remain separate.

## 25 December 2026 · Read-only console comparison in #139

The owner authorized an inventory. The default project and database were checked through Authentication and Firestore. Compared the full displayed UID sets, checked actual root fields and trial durations twice, and ran bounded collection queries for customer proofs, grants and trial policy. No new access follows from a historical plan or the absence of a grant. Keep identity evidence private. No accounts were altered. The console comparison does not replace a fresh comparison at the frozen cutover.

The Worker requires the verified UID to match an owner-approved entry before granting access. See the [private approval procedure](../cloudflare/admin-auth/README.md#owner-managed-admin-list). Review the exact principal independently, including provider links, any ambiguous account records and the excluded writer. Keep the trial policy, approved issuer setup and owner recovery test pending. No root or account may be deleted to resolve mismatches.

This is an isolated review above #124. Production remains on hold. The candidate changes the trust boundary. No identity, secret, binding, custom claim, account or permission has been provisioned.

## No. 10 · 24 December 2026 · Manual comparison complete, rollout on hold

The [owner approved the design](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128#issuecomment-7879348194) and reconfirmed that all existing accounts are test accounts. There is no reported customer plan to import. Keep legacy records unchanged and unprivileged by default. No deletion, migration, issuer provisioning or rollout is authorized.

The owner showed four visible rows under `users` and a selected profile with numeric trial fields. The displayed collection list did not show `_customerAccess` or `_accessGrants`. This captures one view. [Firestore can display a missing parent](https://firebase.google.com/docs/firestore/using-console#non-existent_parent_documents), so a row alone cannot prove an existing profile. The legacy `business_data` path remains outside the client allowlist. Keep it intact for separate review.

1. The owner checked all four displayed Firestore IDs in Authentication. Each returned one matching user. All four were distinct. Of 12 test accounts, eight have no corresponding row in that view. No more identity screenshots are needed. A private release inventory must still verify the complete set of actual root documents and any missing parents, including changes since this observation.
2. Check the access and grant collections for orphan records. Review any exceptions privately. Never convert an old plan, exemption flag or test status into live privileges. Preserve trial dates and do not reset users.
3. Ordinary login now reads the profile without initializing it. A missing or unavailable profile keeps sync disabled. Explicit verified signup retains the 14-day trial. Restricted enrollment gets no trial. Rules reject attaching existing access or grant records to a new profile and require a profile on grant issuance and renewal. The legacy verification transaction also checks for a grant before creation. Account for the additional dependent reads in Spark usage estimates.
4. A login time is not an Auth creation date. A pre-launch identity with no root or proof must not be able to claim a new trial by submitting a matching pair directly. The proposed check below addresses this for the reviewed set. Browser checks alone cannot establish account age.

The tests use synthetic profiles, stale sessions and isolated grants. Preserve the original #128 trial and grant tests. Recheck the combined UI, Rules and onboarding on the final revision before any release.

### Comparing the current test accounts privately

The [earlier comparison revision](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/059e0478bb30609b36c8b347165c4e25e35bb314) passed [Business](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51502134840), [Rules](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51502134811) and [Gitleaks](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51502128947). Those tests used synthetic data. Matching identifiers convey no plan, age or privileges.

### Proposed exclusion of pre-launch identities from first trials

This draft adds one dependency. It is separate from the prior design approval. There is no new live configuration, roster generation command or automatic database write. Do not publish, create or deploy the list in this review.

* At an approved cutover, pause new signups and profile issuance, including legacy paths. Keep existing records and trial dates. Obtain the private full set of all pre-launch Auth UIDs from the correct project, including identities without profiles. Recheck existing proof and grant provenance independently. Never use an email, login timestamp, screenshot or fixed count for this decision.
* The proposed private document `_trialPolicy/launch` has exactly three fields. `state` is `sealed-v1`, `authCount` is the positive integer count of all pre-launch identities and `prelaunch` is a map from each exact UID to boolean true. Only an approved trusted operator may provision it under protected Rules and restricted IAM. Keep it out of client data, code, exports, logs and chat. Client access is denied, including the lease writer. Preserve an approved recovery copy privately. Do not add new customers to this frozen set after opening signup.
* A missing or malformed policy stops new trial issuance. Eligible verified customers retain the atomic server-time pair and 14 days. Existing access checks and restricted enrollment without a trial continue independently. The legacy Admin SDK transaction checks the policy too. Budget one additional dependent document lookup per first trial attempt, including denied attempts. No change to business write lookups. Review actual usage before enabling.
* Before opening registration, verify exact membership privately while signup remains paused. A structurally valid but incomplete or wrong set can omit a pre-launch identity. An unexpected member can deny a genuine signup. Use the read-only command below only after approval and provisioning. It adds two private policy reads, checks the same version twice and requires equality with both frozen Auth snapshots. Mismatch, changed version or denied access suppresses all output counts. `prelaunchMatched` records only coverage. The existing exit status still flags Auth-only or unmatched rows for review. This mode is strictly for the frozen cutover window.
* If the comparison fails, keep new signup closed, preserve existing access and reconcile before proceeding. Do not relax Rules, delete accounts or restore a writable entitlement field. An approved release also needs a recovery test and protection against changes between comparison and activation.
* Eligible new profiles set the immutable integer `currencySetupVersion` to 1 for the #138 setup UI. A legacy client may omit this marker. Restricted profiles cannot opt in and existing accounts cannot change it. This covers the root field only. Test currency load, profile writes, print and ledger behavior with current main separately.

```sh
node scripts/reconcile-account-counts.mjs --read-only=kharchasaathi-main --check-launch-policy
```

The [Rules access guide](https://firebase.google.com/docs/firestore/security/rules-conditions) describes dependent lookups and the separate Admin SDK trust boundary. The [map reference](https://firebase.google.com/docs/reference/rules/rules.Map) documents key membership.

### Optional read-only inventory without the proposed policy

An optional alternative for an authorized operator is [reconcile-account-counts.mjs](../scripts/reconcile-account-counts.mjs). It is separate from the offline profile classifier. Use only in a trusted private environment with existing, approved read access, the existing Functions dependencies and Application Default Credentials. Review allowed reads and Spark usage before running. No new roles, keys, CLI tokens, deployments or account changes are part of this review. Never run against a different project.

```sh
node scripts/reconcile-account-counts.mjs --read-only=kharchasaathi-main
```

- The CLI is opt-in. Tests use injected synthetic responses and never invoke the operator's credentials. There is no automatic live job. The command targets the default Auth tenant and default Firestore database only.
- [Auth](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/batchGet) requests only local IDs and pagination. [Firestore](https://docs.cloud.google.com/firestore/docs/reference/rest/v1/projects.databases.documents/list) requests document names and timestamps for the three top-level collections only. No profile fields, account emails, business records or plans are required. Full IDs stay in memory. Do not enable network debug logging.
- Compare two passes during a quiet window. Each pass is capped at four pages of 25 rows per source. Firestore reads count against usage. A changing set, malformed response, request failure, unexpected fields or unfinished pagination aborts with no partial report. Two observations do not guarantee a synchronized snapshot across services.
- `authOnly` and `profileOnly` are independent counts. Orphan proofs and grants lack a corresponding Auth identity or profile. `missingParents` counts paths without a document across all three collections. Such paths can overlap other counts. Review exceptions privately.
- Exit 2 means the comparison was not completed. Exit 1 means the comparison returned discrepancies or empty Auth. Exit 0 only indicates no structural discrepancies were detected. No exit status validates legacy rights, authorizes a rollout or changes the database.

The owner has finished the manual check. Neither operator mode has run on live data in this review. The integration fixture must carry the reconciliation script, updated session tests, new currency marker assertion and the revised signup failure handling when combining the OTP branch.

## No. 10 · 20 December 2026 · Original proposal

This draft reconciles the earlier #128 proposal with #124 at f682dda. The main source allowed the owner to write root profile fields. A future deadline on its own cannot establish who authorized it. Live rule history and legacy record provenance remain unverified.

### Customer decision

* New customer signup writes the profile and a minimal top-level `_customerAccess/{uid}` record in one atomic transaction. Both require matching server timestamps. The sole client creation case is `kind=trial` with `start` during that UID's first profile creation. No client can edit, delete, backfill, extend or grant paid access. Restricted enrollment creates no trial. The existing callable source uses create-only transactions for the same pair, with no assumption it runs on Spark.
* For existing accounts, review independent signup or purchase history privately. Before rollout, each entitled customer needs an approved matching access record. Timestamp trials retain the exact original Timestamp as `start` and 14 days. Numeric legacy trials use `kind=legacyTrial` and the exact approved integer `trialEndsAt` in `end`. Active paid accounts use `kind=paid` and the independently verified `subscriptionEndsAt` in `end`. All numeric deadlines use epoch milliseconds. No plan renewal, data reset or date changes are part of this review.
* An existing profile without a matching proof will lose business writes under this draft. Do not deploy until every valid account is covered. Keep verified owner read access for export. The UI routes an unconfirmed customer to the subscription page, which depends on the separate #127 work. The Rules gate new writes, including deletes, independently of the browser clock. Active admin grants remain separate. This is not a lock on local UI, downloaded copies or reads.
* The new top-level collection must be absent or proven trusted before initial use. Confirm the actual deployed Rules deny untrusted access to it and to grants. Reconcile Auth UIDs without root profiles and any orphan records. Do not provision or infer a fresh trial for them during rollout. A missing root and missing proof look like a new account to the application. Do not enable until that inventory is reconciled.

### Private review before any change

No production records were accessed. Use a read-only, authorized projection locally outside the repository. Do not export business data, credentials, UIDs or emails. Keep one JSON object per line with only the present fields among `accountType, subscriptionExempt, subscriptionActive, plan, trialStartedAt, trialEndsAt, subscriptionEndsAt`. Represent timestamp anchors as objects with integer seconds and nanoseconds. Preserve numeric values unchanged. Run `node scripts/entitlement-inventory.mjs < /private/path/redacted.ndjson` locally. The offline helper prints counts only. It cannot prove provenance, match identities or authorize writes. Invalid, missing, inconsistent and unverified cases require review. Never approve a batch from a count. No backfill or production credentials in this PR.

### Usage and operational limits

* One extra access write per new trial and one proof read for an eligible customer dashboard entry. A business write can consult the profile, proof and an admin grant. Budget dependent reads even on denials. Check access-call limits for multi-write transactions and large resets. Review actual [usage and quotas](https://firebase.google.com/docs/firestore/quotas) and [Rules billing](https://firebase.google.com/docs/firestore/pricing) before deciding.
* One active admin tab for 8 hours with an initial grant and one renewal every minute uses about 480 writes before foreground events or retries. A 24-hour tab is about 1,440. Multiply by concurrent tabs. These are estimates against the Firestore free allowance of 20,000 writes and 50,000 reads per day, shared with normal application traffic. Worker, KV and Auth limits also apply. No actual headroom or charges were measured.
* Keep #128 draft. Before approval verify freeze and recovery procedures, locked signup and legacy write paths, read-only reconciliation, issuer isolation and complete consumer support. No unreviewed privilege changes, no live writes. If the writer is declined, keep rollout on hold and evaluate a trusted backend separately.

## Admin writer decision

The restricted writer design has owner approval in principle. Actual usage, dependent reads, identity provisioning and production configuration require separate review. Do not enable direct customer ownership of grant records. Do not give a service account unrestricted database rights for this purpose.

* Use request time for existing numeric trial and subscription deadlines and new immutable 14-day trial anchors. A verified owner retains read access for data export after expiry. Existing customer entitlements require a read-only inventory and provenance check before adoption because the earlier client could set them.
* An authorized admin with no paid or trial access needs a narrow write grant. Renew on the existing 60-second and foreground checks. A grant expires 75 seconds after its last server commit. KV propagation, request latency and this final interval affect removal. A successful renewal depends on the active linked account, email, server ID token signature, allowlist and edge limiter. Privileged APIs still require a new live decision. A grant never authorizes those APIs.
* The proposed private Firebase Auth writer needs the dedicated ksLeaseWriter claim only. It must have no other role, interactive use, public credentials or access to business data. Validate its denial across all deployed non-Firestore services too. Treat the refresh credential as sensitive and rotate or revoke it after any suspected compromise. Rehearse revocation and claim propagation. A leaked writer could enable owner-scoped writes for another session. It cannot sign in as that owner via these rules.
* Keep LEASE_WRITER_REFRESH, LEASE_WRITER_UID and FIREBASE_WEB_API_KEY private. Validate token exchange, key restrictions, limiter namespaces, IAM and grant commits with controlled identities only after approval. One authorized dashboard renewal currently means a token exchange and a Firestore write. Rules lookups add read usage. Check Spark headroom before approval. Timers can pause in background tabs. Failed or delayed renewal must leave writes blocked until reauthorization. Confirm UX, pending receipts and recovery on a real device.
* Freeze any release until account, onboarding, concurrent payment, expired plan, reset, owner export, admin entry, removal and failure recovery work in combination. Test original and combined drafts. Check that all source rules and host releases are the reviewed versions.

## Rollout and rollback

Identify current deployed rules and hosted assets. Retain a versioned recovery point. Prepare coordinated release, review triggers on main, then obtain explicit deployment approval. Never merge just to test. Stop writes during transition if clients and rules are incompatible. Roll back to an approved protected rules revision and compatible UI. Suspend grant renewal and revoke the writer if compromised. Keep exports and read access available. Never revert to globally writable root entitlements to recover availability.

References include the [Firestore authorization guide](https://firebase.google.com/docs/firestore/security/rules-conditions), [REST authentication](https://firebase.google.com/docs/firestore/use-rest-api), [server timestamp transform](https://firebase.google.com/docs/firestore/reference/rest/v1/Write) and [Firebase token exchange](https://firebase.google.com/docs/reference/rest/auth).
