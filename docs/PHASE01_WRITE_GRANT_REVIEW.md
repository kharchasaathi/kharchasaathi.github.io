# Business write authorization proposal

This is an isolated review above #124. Production remains on hold. The candidate changes the trust boundary. No identity, secret, binding, custom claim, account or permission has been provisioned.

## No. 10 · 24 December 2026 · Private reconciliation in progress

The [owner approved the design](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/128#issuecomment-7879348194) and reconfirmed that all existing accounts are test accounts. There is no reported customer plan to import. Keep legacy records unchanged and unprivileged by default. No deletion, migration, issuer provisioning or rollout is authorized.

The owner showed four visible rows under `users` and a selected profile with numeric trial fields. The displayed collection list did not show `_customerAccess` or `_accessGrants`. This captures one view. [Firestore can display a missing parent](https://firebase.google.com/docs/firestore/using-console#non-existent_parent_documents), so a row alone cannot prove an existing profile. The legacy `business_data` path remains outside the client allowlist. Keep it intact for separate review.

1. Compare each actual Auth UID privately with the root document of the same UID in both directions. Report only totals for Auth identities, actual profiles, matches, Auth-only identities, profiles without Auth and unresolved rows. Equal counts alone do not establish matches. No screenshots with identifiers or record contents are needed.
2. Check the access and grant collections for orphan records. Review any exceptions privately. Never convert an old plan, exemption flag or test status into live privileges. Preserve trial dates and do not reset users.
3. Ordinary login now reads the profile without initializing it. A missing or unavailable profile keeps sync disabled. Explicit verified signup retains the 14-day trial. Restricted enrollment gets no trial. Rules reject attaching existing access or grant records to a new profile and require a profile on grant issuance and renewal. The legacy verification transaction also checks for a grant before creation. Account for the additional dependent reads in Spark usage estimates.
4. The browser check cannot establish when an Auth identity was created. A verified identity with neither profile nor proof can still submit an otherwise valid first-creation pair directly. Resolve any such identities before rollout. Do not infer completion from the sign-in test. Review the live Rules revision and issuer permissions separately.

The tests use synthetic profiles, stale sessions and isolated grants. Preserve the original #128 trial and grant tests. Recheck the combined UI, Rules and onboarding on the final revision before any release.

### Comparing the current test accounts privately

The owner captured 12 identities in Firebase Authentication and four visible rows under Firestore `users`. Four full matches would mean eight Auth-only accounts if the list is complete and all four documents exist. Truncated names cannot establish this. No active plan, account age or privilege follows from matching keys.

For this small set, open each of the four Firestore rows locally and confirm the document exists. Use the full document ID in the Authentication Users search and compare the entire User UID exactly, including case. Check the list is complete and filters are clear. Report just the number of exact matches and any missing parents. Record any unresolved rows separately. Without a complete comparison, leave No. 10 open. Do not paste identifiers into chat, issues or external tools.

An optional alternative for an authorized operator is [reconcile-account-counts.mjs](../scripts/reconcile-account-counts.mjs). It is separate from the offline profile classifier. Use only in a trusted private environment with existing, approved read access, the existing Functions dependencies and Application Default Credentials. Review allowed reads and Spark usage before running. No new roles, keys, CLI tokens, deployments or account changes are part of this review. Never run against a different project.

```sh
node scripts/reconcile-account-counts.mjs --read-only=kharchasaathi-main
```

- The CLI is opt-in. Tests use injected synthetic responses and never invoke the operator's credentials. There is no automatic live job. The command targets the default Auth tenant and default Firestore database only.
- [Auth](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/batchGet) requests only local IDs and pagination. [Firestore](https://docs.cloud.google.com/firestore/docs/reference/rest/v1/projects.databases.documents/list) requests document names and timestamps for the three top-level collections only. No profile fields, account emails, business records or plans are required. Full IDs stay in memory. Do not enable network debug logging.
- Compare two passes during a quiet window. Each pass is capped at four pages of 25 rows per source. Firestore reads count against usage. A changing set, malformed response, request failure, unexpected fields or unfinished pagination aborts with no partial report. Two observations do not guarantee a synchronized snapshot across services.
- `authOnly` and `profileOnly` are independent counts. Orphan proofs and grants lack a corresponding Auth identity or profile. `missingParents` counts paths without a document across all three collections. Such paths can overlap other counts. Review exceptions privately.
- Exit 2 means the comparison was not completed. Exit 1 means the comparison returned discrepancies or empty Auth. Exit 0 only indicates no structural discrepancies were detected. No exit status validates legacy rights, authorizes a rollout or changes the database.

The owner comparison is still pending. This change was tested with mock data only. The prior [sign-in revision](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/dd4c6d206ff7c11d57734901b4e27f94c116a33a) passed [business validation](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51500188460), [16 emulator cases](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51500188321) and [history scanning](https://github.com/kharchasaathi/kharchasaathi.github.io/actions/runs/51500182120). When refreshing #131, include the new script with its tests.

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
