/**
 * KharchaSaathi Admin Authorization Worker
 *
 * Firebase Authentication remains the identity provider. This Worker checks
 * the live owner-managed Cloudflare KV allowlist on every Admin authorization.
 * It does not issue or trust client-supplied Admin flags or Firebase custom claims.
 *
 * Route: /api/admin-auth/*
 * Required binding: ADMIN_ALLOWLIST (Cloudflare KV namespace)
 * KV key: normalized email address; value: "enabled"
 */
const FIREBASE_PROJECT_ID = "kharchasaathi-main";
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_CERTS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_ORIGIN = "https://kharchasaathi.in";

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
    "access-control-allow-headers": "Authorization, Content-Type",
    "access-control-max-age": "600"
  };
}

function withCors(response, request) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

async function isAllowedAdmin(env, email) {
  const normalized = normalizeEmail(email);
  if (!validEmail(normalized) || !env.ADMIN_ALLOWLIST) return false;
  const value = await env.ADMIN_ALLOWLIST.get(normalized);
  return value === "enabled";
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getSigningKeys() {
  const now = Date.now();
  if (cachedKeys && now < cachedKeysUntil) return cachedKeys;
  const response = await fetch(FIREBASE_CERTS_URL, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!response.ok) throw new Error("Firebase signing keys unavailable");
  const data = await response.json();
  cachedKeys = data.keys || [];
  cachedKeysUntil = now + 5 * 60 * 1000;
  return cachedKeys;
}

async function verifyFirebaseIdToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Invalid Firebase ID token");
  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token signature");
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== FIREBASE_PROJECT_ID || claims.iss !== FIREBASE_ISSUER ||
      !claims.sub || claims.sub.length > 128 || !claims.exp || claims.exp <= now ||
      !claims.iat || claims.iat > now + 60 || !claims.email_verified) {
    throw new Error("Invalid or expired Firebase identity");
  }
  const key = (await getSigningKeys()).find(item => item.kid === header.kid);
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

async function readJson(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 4096) throw new Error("Request too large");
  return request.json();
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  let body;
  try { body = await readJson(request); }
  catch (_) { return json({ error: "Invalid request." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "Invalid request." }, 400);
  }

  if (url.pathname === "/api/admin-auth/invitation") {
    const email = normalizeEmail(body.email);
    if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400);
    const eligible = await isAllowedAdmin(env, email);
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
    if (!(await isAllowedAdmin(env, email))) {
      return json({ error: "Your email is no longer on the Admin allowlist. Admin access has been revoked." }, 403);
    }
    return json({
      admin: true,
      lifetimeFree: true,
      entitlementSource: "live-admin-allowlist"
    });
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const response = await handle(request, env);
    return withCors(response, request);
  }
};

export {
  normalizeEmail,
  validEmail,
  isAllowedAdmin,
  hasVerifiedGoogleIdentity,
  verifyFirebaseIdToken
};
