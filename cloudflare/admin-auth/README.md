# KharchaSaathi Admin Auth Worker (Firebase Spark compatible)

## 27 December 2026 · API-only Worker active

The standard `admin` module is active on the reviewed route. Access protects previews. The temporary setup page was removed after the approved live check and GET now receives the normal method denial. Keep the optional build out of regular releases. The [rollout record](../../docs/PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md) describes the propagation delay and recovery. Hold general client release pending the trial policy, restricted writer and final acceptance.

The [Firebase popup](https://firebase.google.com/docs/auth/web/account-linking) verified an existing shop while preserving its UID. This exercises a separate path from general Google Web onboarding. Verify the latter's JavaScript origin independently. The earlier route and setup entries below are historical.

## 26 December 2026 · Protected route and invitation privacy

The site route now exists. Cloudflare Access intercepts ordinary requests before the Worker. Use the [live test and rollback sequence](../../docs/PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md) before changing that guard. The changes below apply to the draft module and client. The public site still uses the legacy flow.

The sign-in page offers setup to invited users. Entering an address only selects the next local step. A verified [Google ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) for the configured Web client must prove ownership of the same address before any invitation read. Require an authoritative Gmail address or verified Workspace domain. Do not infer authority over other third-party email addresses from Google sign-in. A Google credential cannot authorize a workspace. Only a Firebase ID token can enter that separate path. Do not log request headers, bodies, private IDs or invitation outcomes.

### Optional controlled check for an existing shop

The normal `admin` build excludes this page. A separate `node cloudflare/admin-auth/dashboard-module.mjs admin-check` build adds three exact HTTPS GET paths under `/api/admin-auth/shop-check`. It adds one same-origin POST at `/api/admin-auth/shop-check/ready` and leaves the other endpoints with the normal API handler. Use it only during an approved test. Review the deployed version and bindings before opening traffic. Restore the approved API-only build afterwards. Do not expose the old email-only version.

1. On the canonical domain open `/api/admin-auth/shop-check` and run the five anonymous checks. A redirect, HTML response, unexpected status or extra field stops the flow. The client then loads the original [public Hosting metadata](https://firebase.google.com/docs/hosting/reserved-urls). A project, auth domain or app mismatch blocks setup. Keep the server lookup key and privileged bindings separate.
2. Use the original site's login page in the same browser. Verify the intended UID privately in Firebase. The comparison stays on the device. A password login within five minutes is required before adding Google. The optional check supports an already verified Gmail login. A same-origin, bodyless password-session check verifies the current Firebase record, the rate limit and a pending invitation. It cannot grant access. Use [Firebase account linking](https://firebase.google.com/docs/auth/web/account-linking) with the original user and choose only the displayed address in the account chooser. The login hint does not force Google to select it. Cancel on mismatch. The popup can add a provider before the final checks, so verify both providers and the original UID again before approval. Recheck the original Firebase account if the response is lost.
3. After independently approving the linked identity, repeat the shop check. The authorization button requests a current decision without asking for a write grant. Check denial and recovery separately. A pass covers only this identity check. The main client, business-write issuer and Firestore Rules still need coordinated release approval.

## 25 December 2026 · Private provisioning and existing shops

The private Worker uses the reviewed [module](https://github.com/kharchasaathi/kharchasaathi.github.io/commit/707c97e97b3e2153b777bfd411c2dfb6928715f3). Verified the target for `ADMIN_ALLOWLIST`, independent preview storage, invitation limit of eight per minute per IP and business-write limit of twelve per minute per UID. Default and version URLs are off. No site route is active. Do not treat stored configuration as a successful live request. Older provisioning notes below describe historical checkpoints.

For an invited, existing password account use the **existing shop** choice in the proposed Admin screen. The account owner must privately match the intended shop UID to Firebase Authentication. A local UID comparison guards against accidentally choosing a different login that displays the same email. It does not confer privileges. Never copy the UID into a ticket, logs or a URL.

1. Check that the approved origin is configured for the project's public [Google Web client](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Keep OAuth secrets out of the browser and repository. The new flow runs only on the intended HTTPS origin. Test in a controlled release before general access.
2. Use an isolated, memory-only Firebase session to verify the existing password. Compare UID, provider, tenant and email before showing the Google button. No new user is created. Require an unexpired, matching Google response, the original session and a fresh invitation before asking Firebase to [link the credential](https://firebase.google.com/docs/auth/web/account-linking). Firebase validates it. Confirm both providers after reload and close the temporary session.
3. If linking fails or the response is lost, inspect the original account privately. Do not merge, unlink or repeat a change blindly. Check the original profile, both providers, recovery and the unchanged UID before any separate owner approval. A successful link does not call authorization, create a profile, write a trial, grant access or redirect to the dashboard.

## 25 December 2026 · Draft UID requirement

An email is an invitation lookup key. Privileged decisions now require the [owner-approved UID](#owner-managed-admin-list). This supersedes all earlier email-only activation instructions. No live setup is included.

## 24 December 2026 · Owner console checkpoint · Release on hold

The latest owner view of Workers & Pages showed an empty search and **No projects found**. The account subdomain alone does not establish a Worker, KV binding or route. A later view confirmed the name of the existing `KHARCHASAATHI_ADMIN_ALLOWLIST` under [Workers KV](https://dash.cloudflare.com/?to=/:account/workers/kv/namespaces). Compare identifiers privately. Do not recreate the namespace or share its entries. No binding has been verified. The selected account showed no matching zone. The public apex pointed to GitHub Pages via GoDaddy DNS. The proposed route is blocked. Preserve DNS until the owner reviews and approves a route and recovery plan.

The proposed name is `kharchasaathi-admin-auth` and the Worker root is `cloudflare/admin-auth`. Main at `6c4c5b4` has no Worker source at that path. Do not use the prior repository-root setup form or enable automatic builds. Any connection, token, provisioning, deployment or route change needs explicit owner approval.

The draft disables [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) and [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) separately. Requests addressed to workers.dev hosts are rejected before checking bindings. Disable preview builds separately if Workers Builds is considered. Verify actual URLs, trigger settings and the approved site route at rollout. No live route is declared here. Both rate limiters require a boolean decision. A refusal returns 429. A failed or malformed response returns 503 without issuing access.

## Before any deployment

The owner supplied the namespace ID from Cloudflare. No route, credentials or live changes are included in this draft. Keep the app on Spark. The UI and all privileged callers must receive a current authorization response for the same UID. The Worker checks Firebase signature and project, verified email, live linked providers, disabled status, validSince and the current KV value. A provider outage denies admin access. Observe revocation after KV propagation, including background tabs. The 60-second foreground loop is not a guaranteed global deadline.

Required configuration pending review includes ADMIN_ALLOWLIST, the INVITATION_LIMIT edge binding and a private FIREBASE_WEB_API_KEY for the correct Firebase project. Verify API restrictions and permitted server calls without revealing values. The invitation limit uses eight checks per 60 seconds by connecting IP at the edge. Reserve a unique rate-limit namespace in the actual account. A missing binding must deny the request. Do not enable App Check enforcement during setup.

The optional business-write lease in #128 adds a separate trust decision. The owner approved its design on 20 December 2026. Provisioning and deployment still require approval. Use the [rollout plan](../../docs/PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md). Treat older steps below as conditional on approval.

## Purpose
Firebase Authentication remains the identity provider. This Cloudflare Worker validates Firebase ID-token signatures and checks the live Admin allowlist on each protected workspace authorization. Admin lifetime-free access requires a current entry that matches both the normalized email and the verified Firebase UID.

## Owner-managed allowlist
Use the existing `KHARCHASAATHI_ADMIN_ALLOWLIST` namespace. The [Wrangler configuration](wrangler.toml) uses `ADMIN_ALLOWLIST` to match `env.ADMIN_ALLOWLIST`. The example binding `KV` is ignored. Keep development local and use only synthetic keys for tests. Never use the live namespace for previews.

In Cloudflare Dashboard → Workers & Pages → KV, manage one key per Admin:
- Key: normalized lowercase email, e.g. `owner@example.com`
- Invitation only — `enabled`. This may start Google linking. It cannot authorize Admin access, create a grant or prove ownership.
- Approved access — `enabled:<UID>`. Replace the placeholder privately with the exact, case-sensitive Firebase Authentication UID in this project’s default tenant. The UID must contain 1–128 ASCII letters, digits, hyphens or underscores. A record has one approved UID. Do not use a display name, an email, an ID from a caller or an unverified account.
- Missing or malformed entry — no access. Deleting the key removes eligibility after propagation. To suspend access while retaining the invitation, revert to the invitation-only value.

A first-time invitee can link credentials before approval. The page signs out that enrollment session if authorization fails. Have the owner confirm the UID independently in Firebase Authentication using the intended linked providers and account ownership evidence. Only after private approval should the operator set the exact entry. Then sign in with the existing credentials. Never link, merge, reset, delete or approve a user based on a matching address alone.

This is a draft format change. Existing invitation-only values must be reviewed before rollout. Do not infer approval from first login or fall back to email-only permissions. Check the approved account, a different UID with the same displayed address, revocation, a missing binding, the restricted writer and grant expiry. During rollback, keep access blocked until a compatible Worker and allowlist are available.

To revoke an Admin, delete that key or change its value. The Worker checks KV on each authorization request; do not rely on an old Firebase custom claim. The dashboard and daily ledger both re-check an active Admin session every 60 seconds and when the tab returns to the foreground. KV propagation is eventually consistent, so removal may take a short time to reach every edge location; measure the actual delay during controlled testing. For a strict immediate-revocation requirement, replace KV with a strongly consistent control-plane store before production rollout.

Do not place email addresses, private keys or credentials in GitHub source.

## Firebase Spark compatibility
This Worker uses Cloudflare Workers + KV and Firebase's public signing keys. It does not call Firebase Cloud Functions, does not require Firebase Admin SDK, does not need a service-account private key, and does not require upgrading Firebase from Spark.

## Deployment prerequisites
1. Confirm the account and compare the existing namespace ID privately with the draft. Check for an existing Worker before creating anything.
2. After approval, verify the deployed binding on `kharchasaathi-admin-auth` is `ADMIN_ALLOWLIST` and targets that exact namespace.
3. Configure the Worker route `kharchasaathi.in/api/admin-auth/*` in the zone that serves the website.
4. After approval, coordinate the private owner entry with the Worker release and verify `POST /api/admin-auth/invitation` and `POST /api/admin-auth/authorize`.
5. Only after the Worker route is live, deploy the matching website changes. Do not deploy website changes first: Admin login/dashboard would otherwise fail closed.
6. Recheck authorization and revocation after release. Never commit identity values.

## API
- `POST /api/admin-auth/invitation`: Send JSON `{ "email": "..." }` with `Authorization: Bearer <Google ID token>`. An unverified request returns 401 for any well-formed email. A verified match receives 200 or 403 for its own invitation only. Keep the existing IP limit and fail closed on outages.
- `POST /api/admin-auth/authorize`: requires `Authorization: Bearer <Firebase ID token>`; verifies token signature, issuer, audience, expiry, verified email, linked Google identity and current allowlist membership. Returns `admin: true` and `lifetimeFree: true` only while currently allowlisted.

## Security boundaries and remaining production gates
- The Worker currently validates Admin identity for the dashboard gate; it does not issue Firebase custom claims. Any other backend endpoint that still requires `request.auth.token.admin` must be separately migrated before those Admin-only actions are advertised as working.
- Configure Cloudflare rate limiting/WAF for both endpoints before public rollout.
- Test Firebase token refresh, account switching, revoked email, removed/re-added email, and cross-user isolation.
- KV is eventually consistent; deletion is not guaranteed to be globally instantaneous.
- A private upload has been verified. Confirm reachability and real authorization separately before rollout.

## Standalone dashboard review

The three dashboard modules can be reproduced from this checkout. Run `node cloudflare/admin-auth/dashboard-module.mjs admin` for the authorization entry point, replacing the last argument with `email` or `files` for the others. The tool reads only the listed source modules. It does not deploy, access cloud accounts or copy configuration. Test the generated entry points before considering an upload. Never supply credentials in the editor.

The file adapter imports identity checks from a shared module. Its standalone build excludes admin entry checks and lease issuance. Confirm that default and preview URLs stay off, that no build or scheduled trigger exists, and that there are no production routes. Private provisioning does not authorize a site rollout. Verify each runtime binding independently in the console. No production namespace should be inherited by a preview.
