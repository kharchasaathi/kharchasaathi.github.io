import { recordWriteLease } from "./write-lease.js";
/**
 * KharchaSaathi Admin Authorization Worker
 *
 * Firebase Authentication remains the identity provider. This Worker checks
 * the live owner-managed Cloudflare KV allowlist on every Admin authorization.
 * It does not issue or trust client-supplied Admin flags or Firebase custom claims.
 *
 * Route: /api/admin-auth/*
 * Required binding: ADMIN_ALLOWLIST (Cloudflare KV namespace)
 * A normalized email selects the invitation. Approval also requires the exact Firebase UID.
 */
const FIREBASE_PROJECT_ID = "kharchasaathi-main";
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_CERTS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGIN = "https://kharchasaathi.in";

let nextRefresh = 0;
let cachedKeys = null;
let cachedKeysUntil = 0;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "vary": "Origin"
    }
  });
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = origin === ALLOWED_ORIGIN || origin === "https://www.kharchasaathi.in" || origin === "http://localhost:5000";
  return {
    "access-control-allow-origin": allowed ? origin : ALLOWED_ORIGIN,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type, X-KS-Write-Lease",
    "access-control-max-age": "600"
  };
}

function withCors(response, request) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

// A bare invitation may start Google linking. Never bind the first caller,
// infer the owner from an email, or return the approved UID to an invitee.
const validAdminUid = uid => typeof uid === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(uid);

async function adminEntry(env, email) {
  const normalized = normalizeEmail(email);
  if (!validEmail(normalized) || !env.ADMIN_ALLOWLIST) return null;
  return env.ADMIN_ALLOWLIST.get(normalized);
}

async function isInvited(env, email) {
  const value = await adminEntry(env, email);
  return value === "enabled" || (typeof value === "string" && value.startsWith("enabled:") &&
    validAdminUid(value.slice("enabled:".length)));
}

async function isAllowedAdmin(env, email, uid) {
  if (!validAdminUid(uid) || uid === env.LEASE_WRITER_UID) return false;
  return (await adminEntry(env, email)) === "enabled:" + uid;
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getSigningKeys(refresh = false) {
  const now = Date.now();
  if (!refresh && cachedKeys && now < cachedKeysUntil) return cachedKeys;
  const response = await fetch(FIREBASE_CERTS_URL, { signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!response.ok) throw new Error("Firebase signing keys unavailable");
  const data = await response.json();
  cachedKeys = data.keys || [];
  cachedKeysUntil = now + 5 * 60 * 1000;
  return cachedKeys;
}

async function verifyFirebaseIdToken(token) {
  if (typeof token !== "string" || token.length > 16384) throw new Error("Invalid token");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid Firebase ID token");
  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid || header.kid.length > 128) throw new Error("Unsupported token signature");
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== FIREBASE_PROJECT_ID || claims.iss !== FIREBASE_ISSUER ||
      typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128 ||
      (claims.user_id !== undefined && claims.user_id !== claims.sub) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      !Number.isSafeInteger(claims.iat) || claims.iat > now ||
      !Number.isSafeInteger(claims.auth_time) || claims.auth_time > now ||
      (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
      claims.email_verified !== true || typeof claims.email !== "string") {
    throw new Error("Invalid or expired Firebase identity");
  }
  const findKey = keys => keys.find(item => item.kid === header.kid);
  let key = findKey(await getSigningKeys());
  // At most one refresh per isolate per interval when the current key set changes.
  if (!key && Date.now() >= nextRefresh) {
    nextRefresh = Date.now() + 30000;
    key = findKey(await getSigningKeys(true));
  }
  if (!key) throw new Error("Unknown Firebase signing key");
  const publicKey = await crypto.subtle.importKey(
    "jwk", key, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", publicKey, decodeBase64Url(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  if (!valid) throw new Error("Invalid Firebase token signature");
  return claims;
}

function hasVerifiedGoogleIdentity(claims) {
  const identities = claims.firebase?.identities || {};
  const googleIds = identities["google.com"];
  const email = normalizeEmail(claims.email);
  const passwordEmails = identities.email;
  return claims.email_verified === true &&
    validEmail(email) &&
    Array.isArray(googleIds) && googleIds.length > 0 &&
    Array.isArray(passwordEmails) && passwordEmails.map(normalizeEmail).includes(email);
}

// A signed ID token can outlive the Google link, disabled account or session.
export async function lookupActiveAccount(env, token, claims) {
  if (!env.FIREBASE_WEB_API_KEY) throw new Error("Account lookup unavailable");
  const url = new URL("https://identitytoolkit.googleapis.com/v1/accounts:lookup");
  url.searchParams.set("key", env.FIREBASE_WEB_API_KEY);
  const response = await fetch(url.href, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: {"Content-Type":"application/json"}, body: JSON.stringify({idToken:token})
  });
  if (response.status === 400 || response.status === 401) return false;
  if (!response.ok) throw new Error("Account lookup unavailable");
  const {users} = await response.json();
  const user = users?.length === 1 ? users[0] : null;
  if (!user || user.localId !== claims.sub || user.disabled || user.emailVerified !== true ||
      normalizeEmail(user.email) !== normalizeEmail(claims.email) ||
      !/^\d+$/.test(String(user.validSince)) || claims.auth_time < Number(user.validSince)) return false;
  if (user.tenantId != null || claims.firebase?.tenant != null || claims.tenant_id != null ||
      claims.ksLeaseWriter === true || claims.sub === env.LEASE_WRITER_UID) return false;
  return user;
}

async function activeAccount(env, token, claims) {
  const user=await lookupActiveAccount(env, token, claims);
  if (!user) return false;
  const providers = user.providerUserInfo;
  return Array.isArray(providers) &&
    providers.some(p => p.providerId === "password" && normalizeEmail(p.email) === normalizeEmail(claims.email)) &&
    providers.some(p => p.providerId === "google.com" && normalizeEmail(p.email) === normalizeEmail(claims.email) &&
      claims.firebase.identities["google.com"].includes(p.rawId));
}

async function readJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const bytes = new Uint8Array(4096);
  let size = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    if (size + value.length > bytes.length) {
      await reader.cancel();
      throw new Error("Request too large");
    }
    bytes.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes.subarray(0,size)));
}

// Only an explicit boolean success passes. Unknown responses or outages
// are service failures and must never result in a grant.
async function withinLimit(binding, key) {
  const result = await binding.limit({key});
  if (typeof result?.success !== "boolean") throw Error("Rate limit unavailable");
  return result.success;
}

async function handle(request, env) {
  const url = new URL(request.url);
  // Reject alternate public Worker hosts even if a dashboard setting drifts.
  if (/(^|\.)workers\.dev\.?$/i.test(url.hostname)) return json({error:"Not found."},404);
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  if (url.pathname === "/api/admin-auth/invitation") {
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip || !env.INVITATION_LIMIT) return json({error:"Invitation check unavailable."}, 503);
    if (!await withinLimit(env.INVITATION_LIMIT, ip)) return json({error:"Please try again later."}, 429);
    let body;
    try { body = await readJson(request); }
    catch (_) { return json({error:"Invalid request."}, 400); }
    if (typeof body?.email !== "string" || body.email.length > 254) return json({error:"Invalid email."},400);
    const email = normalizeEmail(body.email);
    if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400);
    const eligible = await isInvited(env, email);
    return json(eligible ? { eligible: true } : {
      eligible: false,
      message: "Your email is not on the Admin allowlist. Contact the owner."
    }, eligible ? 200 : 403);
  }

  if (url.pathname === "/api/admin-auth/authorize") {
    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return json({ error: "Sign in to continue." }, 401);
    let claims;
    try { claims = await verifyFirebaseIdToken(token); }
    catch (_) { return json({ error: "Your sign-in session is invalid or expired. Please sign in again." }, 401); }

    const email = normalizeEmail(claims.email);
    if (!email || !hasVerifiedGoogleIdentity(claims)) {
      return json({ error: "Admin access requires a verified Google identity linked to this account." }, 403);
    }
    // This project uses the default tenant. Exclude the restricted writer
    // even if a private entry for it was configured by mistake.
    if (claims.firebase?.tenant != null || claims.ksLeaseWriter === true ||
        !(await isAllowedAdmin(env, email, claims.sub))) {
      return json({ error: "Admin access is unavailable for this account. Contact the owner." }, 403);
    }
    if (!(await activeAccount(env, token, claims))) {
      return json({error:"Please verify your account and sign in again."},403);
    }
    const writeLease = request.headers.get("X-KS-Write-Lease") === "1";
    if (writeLease) {
      if (!env.LEASE_LIMIT) throw Error("Write limit unavailable");
      if (!await withinLimit(env.LEASE_LIMIT, claims.sub)) return json({error:"Try again later."},429);
      await recordWriteLease(env,claims,FIREBASE_PROJECT_ID);
    }
    return json({
      writeLease,
      uid: claims.sub,
      admin: true,
      lifetimeFree: true,
      entitlementSource: "live-admin-allowlist"
    });
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    try {
      return withCors(await handle(request, env), request);
    } catch {
      return withCors(json({error:"Authorization unavailable."},503),request);
    }
  }
};

export {
  normalizeEmail,
  validEmail,
  isInvited,
  isAllowedAdmin,
  hasVerifiedGoogleIdentity,
  verifyFirebaseIdToken
};
