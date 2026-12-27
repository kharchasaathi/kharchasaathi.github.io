# Private file candidate

## 25 December 2026 · Private storage only

A private Standard bucket now exists in Asia-Pacific. Its public development URL is disabled, with no custom domain or CORS policy. No object transfer or application access was enabled. The prerequisites below still apply. Do not attach a production bucket to a preview or enable unauthenticated delivery.

This is a disabled, independent adapter for new private file objects. The historical Cloud Functions adapter and storageObjects metadata are untouched. No bucket, public hostname, credential, route, lifecycle rule, subscription change or migration is included. Run the Node suite against the in-memory bucket and SDK doubles.

Before considering enablement, review the actual account, R2 configuration, usage and costs. Require an owner-approved private PRIVATE_FILES bucket binding with public access off, FILE_LIMIT edge limiter, a dedicated random FILE_LINK_SECRET of at least 32 bytes and restricted project-specific FIREBASE_WEB_API_KEY for account lookup. Check service origin and Worker route coverage for both the collection and object paths. Use a controlled deployment with separate rollback approval. No service-account key or bucket key belongs in the browser.

Each GET, POST and DELETE needs a current verified account. Uploads also need a matching pair of profile and protected customer proof, or fresh UID-specific approval via the optional private ADMIN_AUTH service binding. Do not activate before the protected root profile migration and provenance review. Owner list, ticket, read and removal are separate operations. Listings include up to 50 records and a continuation cursor. A 60-second path also requires a matching signed-in owner. Suppress request query, ticket, identity and filename logging. The browser receives a Blob, never a permanent public URL.

New objects use a client-generated UUIDv4 under the verified account. Only the server chooses the owner prefix. Download as attachments only. Header and suffix validation is limited to JPEG, PNG, WebP and PDF. This is not a malware scan. Before release repeat the isolated retry checks against approved R2 conditions. Test missing Content-Length, traffic limits, a maximum 25 MiB body under concurrent memory pressure, console billing, deletion confirmation, failure recovery and UI behavior. Block real customer files until the protection, private export, support and recovery process is tested. Deleting a file is destructive and requires explicit confirmation. Do not wire it to reset.

## Combined branch

* Require `x-upload-id` on each upload. A retry with that ID, matching bytes, size, name and type returns the existing ID. Conflicting content is rejected by a conditional create. Retain a stable ID across retries after a reload if the caller can reselect and verify the same file. An upload with a different ID is a separate intent. A deleted object has no tombstone. Do not automatically retry an old request after removal.
* The browser adapter reuses a reference only for the same selected file and account session. An owner-confirmed removal must explicitly repeat the selected ID. This helps prevent misclicks. It does not authenticate the caller. Authentication and an owner-scoped path remain mandatory.
* Reads require an active account and do not confer upload rights. The upload check reads the caller's own profile and customer proof. A missing proof does not grant an upload. If admin uploads are needed, supply the private service binding after review. Admin verification never requests a write lease.
* No R2 binding, traffic, access secret, domain or customer action has been enabled. Recheck Spark read costs and Worker memory before any live test.
