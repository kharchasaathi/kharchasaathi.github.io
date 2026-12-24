# KharchaSaathi Admin Auth Worker (Firebase Spark compatible)

## 24 December 2026 · Owner console checkpoint · Release on hold

The latest owner view of Workers & Pages showed an empty search and **No projects found**. The account subdomain alone does not establish a Worker, KV binding or route. A later view confirmed the name of the existing `KHARCHASAATHI_ADMIN_ALLOWLIST` under [Workers KV](https://dash.cloudflare.com/?to=/:account/workers/kv/namespaces). Compare identifiers privately. Do not recreate the namespace or share its entries. No binding has been verified. The selected account showed no matching zone. The public apex pointed to GitHub Pages via GoDaddy DNS. The proposed route is blocked. Preserve DNS until the owner reviews and approves a route and recovery plan.

The proposed name is `kharchasaathi-admin-auth` and the Worker root is `cloudflare/admin-auth`. Main at `6c4c5b4` has no Worker source at that path. Do not use the prior repository-root setup form or enable automatic builds. Any connection, token, provisioning, deployment or route change needs explicit owner approval.

The draft disables [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) and [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) separately. Requests addressed to workers.dev hosts are rejected before checking bindings. Disable preview builds separately if Workers Builds is considered. Verify actual URLs, trigger settings and the approved site route at rollout. No live route is declared here. Both rate limiters require a boolean decision. A refusal returns 429. A failed or malformed response returns 503 without issuing access.

## Before any deployment

The owner supplied the namespace ID from Cloudflare. No route, credentials or live changes are included in this draft. Keep the app on Spark. The UI and all privileged callers must receive a current authorization response for the same UID. The Worker checks Firebase signature and project, verified email, live linked providers, disabled status, validSince and the current KV value. A provider outage denies admin access. Observe revocation after KV propagation, including background tabs. The 60-second foreground loop is not a guaranteed global deadline.

Required configuration pending review includes ADMIN_ALLOWLIST, the INVITATION_LIMIT edge binding and a private FIREBASE_WEB_API_KEY for the correct Firebase project. Verify API restrictions and permitted server calls without revealing values. The invitation limit uses eight checks per 60 seconds by connecting IP at the edge. Reserve a unique rate-limit namespace in the actual account. A missing binding must deny the request. Do not enable App Check enforcement during setup.

The optional business-write lease in #128 adds a separate trust decision. The owner approved its design on 20 December 2026. Provisioning and deployment still require approval. Use the [rollout plan](../../docs/PHASE01_DEPLOYMENT_ROLLBACK_PLAN.md). Treat older steps below as conditional on approval.

## Purpose
Firebase Authentication remains the identity provider. This Cloudflare Worker validates Firebase ID-token signatures and checks the live Admin allowlist on each protected workspace authorization. Admin lifetime-free access exists only while the normalized email key remains present and set to `enabled` in the bound Cloudflare KV namespace.

## Owner-managed allowlist
Use the existing `KHARCHASAATHI_ADMIN_ALLOWLIST` namespace. The [Wrangler configuration](wrangler.toml) uses `ADMIN_ALLOWLIST` to match `env.ADMIN_ALLOWLIST`. The example binding `KV` is ignored. Keep development local and use only synthetic keys for tests. Never use the live namespace for previews.

In Cloudflare Dashboard → Workers & Pages → KV, manage one key per Admin:
- Key: normalized lowercase email, e.g. `owner@example.com`
- Value: `enabled`

To revoke an Admin, delete that key or change its value. The Worker checks KV on each authorization request; do not rely on an old Firebase custom claim. The dashboard and daily ledger both re-check an active Admin session every 60 seconds and when the tab returns to the foreground. KV propagation is eventually consistent, so removal may take a short time to reach every edge location; measure the actual delay during controlled testing. For a strict immediate-revocation requirement, replace KV with a strongly consistent control-plane store before production rollout.

Do not place email addresses, private keys or credentials in GitHub source.

## Firebase Spark compatibility
This Worker uses Cloudflare Workers + KV and Firebase's public signing keys. It does not call Firebase Cloud Functions, does not require Firebase Admin SDK, does not need a service-account private key, and does not require upgrading Firebase from Spark.

## Deployment prerequisites
1. Confirm the account and compare the existing namespace ID privately with the draft. Check for an existing Worker before creating anything.
2. After approval, verify the deployed binding on `kharchasaathi-admin-auth` is `ADMIN_ALLOWLIST` and targets that exact namespace.
3. Configure the Worker route `kharchasaathi.in/api/admin-auth/*` in the zone that serves the website.
4. Deploy Worker source and verify `POST /api/admin-auth/invitation` and `POST /api/admin-auth/authorize`.
5. Only after the Worker route is live, deploy the matching website changes. Do not deploy website changes first: Admin login/dashboard would otherwise fail closed.
6. Add the owner's email through the KV dashboard, not source code.

## API
- `POST /api/admin-auth/invitation`: JSON `{ "email": "..." }`; checks allowlist without disclosing its contents.
- `POST /api/admin-auth/authorize`: requires `Authorization: Bearer <Firebase ID token>`; verifies token signature, issuer, audience, expiry, verified email, linked Google identity and current allowlist membership. Returns `admin: true` and `lifetimeFree: true` only while currently allowlisted.

## Security boundaries and remaining production gates
- The Worker currently validates Admin identity for the dashboard gate; it does not issue Firebase custom claims. Any other backend endpoint that still requires `request.auth.token.admin` must be separately migrated before those Admin-only actions are advertised as working.
- Configure Cloudflare rate limiting/WAF for both endpoints before public rollout.
- Test Firebase token refresh, account switching, revoked email, removed/re-added email, and cross-user isolation.
- KV is eventually consistent; deletion is not guaranteed to be globally instantaneous.
- This source has not been deployed to Cloudflare. A source PR is not a live Admin service.
