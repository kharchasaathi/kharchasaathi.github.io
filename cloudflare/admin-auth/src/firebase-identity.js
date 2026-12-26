// Shared identity checks. No invitation, admin or write-lease operations.
const FIREBASE_PROJECT_ID = "kharchasaathi-main";
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_CERTS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

let nextRefresh = 0;
let cachedKeys = null;
let cachedKeysUntil = 0;

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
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

// A signed ID token can outlive the Google link, disabled account or session.
async function lookupActiveAccount(env, token, claims) {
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

export { FIREBASE_PROJECT_ID, normalizeEmail, verifyFirebaseIdToken, lookupActiveAccount };
