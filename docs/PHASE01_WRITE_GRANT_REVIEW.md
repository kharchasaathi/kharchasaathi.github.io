# Business write authorization proposal

This is an isolated review above #124. Production remains on hold. The candidate changes the trust boundary. No identity, secret, binding, custom claim, account or permission has been provisioned.

## Required decision

The owner must approve or decline the proposed writer and the additional Firestore read and write usage. The alternative is to hold release pending an approved trusted server that can issue equivalent short grants. Do not enable direct customer ownership of grant records. Do not give a service account unrestricted database rights for this purpose.

* Use request time for existing numeric trial and subscription deadlines and new immutable 14-day trial anchors. A verified owner retains read access for data export after expiry. Existing customer entitlements require a read-only inventory and provenance check before adoption because the earlier client could set them.
* An authorized admin with no paid or trial access needs a narrow write grant. Renew on the existing 60-second and foreground checks. A grant expires 75 seconds after its last server commit. KV propagation, request latency and this final interval affect removal. A successful renewal depends on the active linked account, email, server ID token signature, allowlist and edge limiter. Privileged APIs still require a new live decision. A grant never authorizes those APIs.
* The proposed private Firebase Auth writer needs the dedicated ksLeaseWriter claim only. It must have no other role, interactive use, public credentials or access to business data. Validate its denial across all deployed non-Firestore services too. Treat the refresh credential as sensitive and rotate or revoke it after any suspected compromise. Rehearse revocation and claim propagation. A leaked writer could enable owner-scoped writes for another session. It cannot sign in as that owner via these rules.
* Keep LEASE_WRITER_REFRESH, LEASE_WRITER_UID and FIREBASE_WEB_API_KEY private. Validate token exchange, key restrictions, limiter namespaces, IAM and grant commits with controlled identities only after approval. One authorized dashboard renewal currently means a token exchange and a Firestore write. Rules lookups add read usage. Check Spark headroom before approval. Timers can pause in background tabs. Failed or delayed renewal must leave writes blocked until reauthorization. Confirm UX, pending receipts and recovery on a real device.
* Freeze any release until account, onboarding, concurrent payment, expired plan, reset, owner export, admin entry, removal and failure recovery work in combination. Test original and combined drafts. Check that all source rules and host releases are the reviewed versions.

## Rollout and rollback

Identify current deployed rules and hosted assets. Retain a versioned recovery point. Prepare coordinated release, review triggers on main, then obtain explicit deployment approval. Never merge just to test. Stop writes during transition if clients and rules are incompatible. Roll back to an approved protected rules revision and compatible UI. Suspend grant renewal and revoke the writer if compromised. Keep exports and read access available. Never revert to globally writable root entitlements to recover availability.

References include the [Firestore authorization guide](https://firebase.google.com/docs/firestore/security/rules-conditions), [REST authentication](https://firebase.google.com/docs/firestore/use-rest-api), [server timestamp transform](https://firebase.google.com/docs/firestore/reference/rest/v1/Write) and [Firebase token exchange](https://firebase.google.com/docs/reference/rest/auth).
