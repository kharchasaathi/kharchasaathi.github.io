import { writerSettings, issueLimitedRecord } from "./limited-writer.js";
import { verifiedInvitationEmail } from "./invitation-identity.js";
import { FIREBASE_PROJECT_ID, normalizeEmail, verifyFirebaseIdToken, lookupActiveAccount } from "./firebase-identity.js";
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
const ALLOWED_ORIGIN = "https://kharchasaathi.in";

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
  return JSON.parse(new TextDecoder("utf-8", {fatal:true,ignoreBOM:false}).decode(bytes.subarray(0,size)));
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
    const requested = normalizeEmail(body.email);
    if (!validEmail(requested)) return json({error:"Invalid email."},400);
    // No KV lookup on an email alone, a mismatched identity or stale proof.
    // Never use the submitted string as the lookup key.
    const email = await verifiedInvitationEmail(request.headers.get("Authorization"));
    if (!email || email !== requested) return json({error:"Verify your Google account."},401);
    if (!env.ADMIN_ALLOWLIST) return json({error:"Invitation check unavailable."},503);
    const eligible = await isInvited(env, email);
    return json({eligible,verified:true}, eligible ? 200 : 403);
  }

  if (url.pathname === "/api/admin-auth/trial-admission") {
    // No client UID, email, signup date or entitlement fields are accepted.
    const auth=request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ") || !auth.slice(7)) return json({error:"Sign in first."},401);
    if (url.origin!==ALLOWED_ORIGIN || url.search || request.headers.get("Origin")!==ALLOWED_ORIGIN)
      return json({error:"Origin denied."},403);
    if (request.body !== null) {
      const reader=request.body.getReader();
      while (true) {
        const {value,done}=await reader.read();
        if (done) break;
        if (value?.length) { await reader.cancel(); return json({error:"No body expected."},400); }
      }
    }
    let claims;
    try { claims=await verifyFirebaseIdToken(auth.slice(7)); }
    catch { return json({error:"Invalid sign-in."},401); }
    const p=writerSettings(env);
    const denied=()=>json({error:"Trial unavailable."},403);
    if (!validAdminUid(claims.sub) || claims.sub===p.uid || claims.sub===p.owner ||
        claims.admin===true || claims.ksLeaseWriter===true || claims.tenant_id!=null ||
        claims.firebase?.tenant!=null || !validEmail(claims.email)) return denied();
    if (!env.LEASE_LIMIT || !await withinLimit(env.LEASE_LIMIT,"trial:"+claims.sub))
      return json({error:"Try later."},429);
    const user=await lookupActiveAccount(env,auth.slice(7),claims);
    if (!user || !/^[0-9]{13}$/.test(String(user.createdAt)) ||
        Number(user.createdAt)<p.since || Number(user.createdAt)>Date.now() ||
        Number(user.createdAt)>claims.auth_time*1000+999) return denied();
    await issueLimitedRecord(env,claims,Number(user.createdAt));
    return json({eligible:true,uid:claims.sub});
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
      if (env.KS_LIMITED_WRITER !== undefined) await issueLimitedRecord(env,claims);
      else await recordWriteLease(env,claims,FIREBASE_PROJECT_ID);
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
  verifyFirebaseIdToken,
  lookupActiveAccount
};
