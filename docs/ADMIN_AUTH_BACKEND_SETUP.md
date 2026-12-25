# KharchaSaathi Admin Authentication — Spark-compatible backend

## 25 December 2026 · Draft owner approval by UID

Follow the [current Worker instructions](../cloudflare/admin-auth/README.md#owner-managed-admin-list) instead of the historical email-only setup. A bare `enabled` value supports invitation only. A privileged decision requires the owner to approve one exact Firebase UID privately for that normalized address. If account ownership or linkage is ambiguous, decline activation. No automatic mapping, account changes or production rollout are authorized.

## Candidate update · 20 December 2026

The [Worker README](../cloudflare/admin-auth/README.md) lists the actual bindings. Require current account lookup, exact verified Google identity, password linkage and an enabled KV email on each privileged request. Existing custom claims alone confer no authority. The owner approved the #128 design only. Live issuer configuration remains pending. Never configure its secrets as part of basic sign-in. Do not deploy these drafts independently.

No. 30 update supersedes the historical creation instructions below. The owner supplied the existing namespace ID. The draft maps it to `ADMIN_ALLOWLIST`. Check the intended account, existing Worker and bindings before any approved provisioning. Do not create another namespace, reuse a live namespace for preview or copy Cloudflare’s example `KV` binding.

---

## Historical record retained below


## Approved access policy
- Admin registration is invitation-only.
- Only an email currently present in the owner-managed Cloudflare KV allowlist can register or use Admin access.
- Signup sequence: allowlist check → Google identity verification → personal password creation/linking → backend authorization.
- Admins receive lifetime-free access only while their email remains enabled in the live allowlist.
- Removing an Admin email revokes Admin/lifetime-free entitlement on the next authorization check after KV propagation.
- Ordinary customer 14-day trial and paid subscription rules remain separate and unchanged.
- The owner may add their own email and other approved emails privately in Cloudflare KV. Never commit those addresses to GitHub.

## Spark-compatible architecture
Firebase Authentication remains the user identity system. The Cloudflare Worker validates Firebase ID-token signatures against Google's published Firebase signing keys, checks issuer/audience/expiry/email verification, requires both linked Google and password identities, then checks the current email key in Cloudflare KV.

This avoids Firebase Cloud Functions and Firebase Admin SDK deployment, which require Blaze. No Firebase plan upgrade, service-account private key, or Firebase custom-claim mutation is used by this Worker.

## Owner-managed Admin list
Create a Cloudflare KV namespace named `KHARCHASAATHI_ADMIN_ALLOWLIST`, bind it to the Worker as `ADMIN_ALLOWLIST`, then manage entries in Cloudflare Dashboard → Workers & Pages → KV.

For each allowed Admin:
- Key: lowercase normalized email address.
- Value: `enabled`.

To revoke an Admin, delete their email key. The dashboard records an Admin profile marker after successful authorization and blocks that account from falling back to customer trial if live Admin authorization later fails. Re-adding the key restores eligibility after the next successful login/check.

**KV consistency limitation:** Cloudflare KV is eventually consistent. A deletion may take a short time to propagate globally. Every new dashboard access checks the Worker, but this is not guaranteed instantaneous revocation at every edge. If strict immediate revocation is mandatory, use a strongly consistent control-plane store in a later reviewed design.

## Cloudflare setup and deployment order
1. In the correct Cloudflare account, create the KV namespace `KHARCHASAATHI_ADMIN_ALLOWLIST`.
2. Bind it to the Worker using binding name `ADMIN_ALLOWLIST`.
3. Replace the placeholder KV namespace ID in `cloudflare/admin-auth/wrangler.toml` with the ID shown by Cloudflare.
4. Deploy the Worker with route `kharchasaathi.in/api/admin-auth/*` on the website's Cloudflare zone.
5. Add the owner's email privately as a KV key with value `enabled`.
6. Test invitation eligibility, Google+password linked Admin authorization, non-allowlisted denial, and allowlist removal/re-addition.
7. Only after the Worker route is live, merge/deploy the frontend changes. The Admin UI and dashboard use same-origin `/api/admin-auth` endpoints and intentionally fail closed for Admin access when the Worker is unavailable.

No Worker, KV namespace, DNS route, Cloudflare secret, or production deployment is created by this source-only PR. These require access to the owner's Cloudflare account and post-review deployment.

## Endpoints
- `POST /api/admin-auth/invitation` with JSON `{ "email": "..." }`: returns eligibility only; never returns the allowlist.
- `POST /api/admin-auth/authorize` with `Authorization: Bearer <Firebase ID token>`: validates the signed-in identity and current allowlist. Returns `admin: true` and `lifetimeFree: true` only when currently eligible.

## Existing Firebase Functions
The older `checkAdminInvitation` and `activateAdminAccount` callable functions remain in `functions/index.js` as historical source but are no longer called by `admin.html` or the dashboard in this branch. Do not deploy them on Spark. Other existing privileged Functions/callables that still depend on Firebase custom claims are not migrated by this Admin UI change and remain a Phase 01 blocker until separately audited and migrated or retired.

## Security and test boundaries
- Worker verifies the Firebase ID-token RS256 signature and standard project claims; it does not trust email or Admin flags supplied in the request body.
- Google and password provider identities must both be linked to the same verified email.
- The Worker checks the current KV entry for every authorization request; no long-lived Admin session token is issued.
- Cloudflare rate limiting/WAF configuration remains required before public rollout.
- Existing user UIDs and business data are preserved. Admin profile metadata is merged into the signed-in user's own UID document only after Worker authorization; this metadata is not itself the authority.
- The dashboard removes the global `DEV_MODE = true` trial bypass. Customer trial expiry is enforced again.
- Automated source checks and Worker unit tests are included in CI; do not call them PASS until the exact PR run succeeds.
- No production Firestore Rules, Auth provider settings, App Check enforcement, user data, Worker, KV, or DNS configuration is changed by the PR.


## Admin registration, password login and recovery UX
- New Admin registration is a one-time flow: invitation allowlist check → Google identity verification → personal password setup and linking to the same Firebase UID.
- After setup, the Admin uses email + password directly. Normal login does not open Google sign-in again; the Worker verifies the already-linked Google identity from the signed Firebase ID token and checks the live allowlist.
- The Admin login screen exposes a Forgot Password link using Firebase Authentication's password reset email flow. The UI uses a generic confirmation message to avoid revealing whether an email is registered.
- The login screen and registration screen have explicit navigation links so returning Admins do not have to repeat invitation/Google verification.
