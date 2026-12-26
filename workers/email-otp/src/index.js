const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const corsHeaders = (origin, env) => ({
  "access-control-allow-origin": (env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN) ? origin : "null",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "vary": "Origin"
});
function response(data, status, origin, env) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...corsHeaders(origin, env) } });
}
// Enforce the wire limit even for streamed bodies without a Content-Length.
async function readInput(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error("Missing payload");
  const data = new Uint8Array(4096);
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > data.length) {
        await reader.cancel();
        throw Error("Payload too large");
      }
      data.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const payload = JSON.parse(new TextDecoder("utf-8", {fatal:true,ignoreBOM:false}).decode(data.subarray(0, size)));
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) throw Error("Invalid payload");
  return payload;
}

function normalizeEmail(value) {
  if (typeof value !== "string") throw Error("INVALID_EMAIL");
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("INVALID_EMAIL");
  return email;
}
function base64url(bytes) {
  let s = ""; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromBase64url(s) {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}
async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function secureEqual(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  if (x.length !== y.length) return false;
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
function otpCode() {
  let sample;
  do { sample = crypto.getRandomValues(new Uint32Array(1))[0]; } while (sample >= 4294000000);
  return sample % 1000000;
}
function signupProof(row, secret) {
  return hmac(JSON.stringify(["signup",row.email,row.created_at,row.otp_hash,row.verified_at]),secret);
}
async function verifyFirebaseIdToken(token, env) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("UNAUTHENTICATED");
  const header = JSON.parse(new TextDecoder().decode(fromBase64url(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(fromBase64url(parts[1])));
  if (header.alg !== "RS256" || !header.kid) throw new Error("UNAUTHENTICATED");
  const keysResponse = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",{redirect:"error",signal:AbortSignal.timeout(5000)});
  if (!keysResponse.ok) throw new Error("AUTH_KEYS_UNAVAILABLE");
  const jwks = await keysResponse.json();
  const jwk = jwks.keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error("UNAUTHENTICATED");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromBase64url(parts[2]), signed)) throw new Error("UNAUTHENTICATED");
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== env.FIREBASE_PROJECT_ID || claims.iss !== "https://securetoken.google.com/" + env.FIREBASE_PROJECT_ID ||
      typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128 || (claims.user_id && claims.user_id !== claims.sub) ||
      claims.firebase?.tenant != null || claims.tenant_id != null || claims.ksLeaseWriter === true ||
      typeof claims.email !== "string" || !claims.email || !Number.isFinite(claims.exp) || !Number.isFinite(claims.iat) ||
      !Number.isFinite(claims.auth_time) || claims.exp <= now || claims.iat > now || claims.auth_time > now) {
    throw new Error("UNAUTHENTICATED");
  }
  return claims;
}
async function googleAccessToken(env) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!sa.project_id || sa.project_id !== env.FIREBASE_PROJECT_ID) throw new Error("WRONG_PROJECT");
  const now = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const header = base64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = base64url(enc.encode(JSON.stringify({
    iss: sa.client_email, sub: sa.client_email,
    aud: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/identitytoolkit",
    iat: now, exp: now + 3600
  })));
  const unsigned = header + "." + claim;
  const pem = sa.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", fromBase64url(btoa(String.fromCharCode(...Uint8Array.from(atob(pem), c => c.charCodeAt(0))))), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(unsigned));
  const assertion = unsigned + "." + base64url(signature);
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", redirect:"error", signal:AbortSignal.timeout(5000),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
  });
  if (!tokenResponse.ok) throw new Error("GOOGLE_TOKEN_FAILED");
  const token=(await tokenResponse.json()).access_token;
  if(typeof token!=="string" || !token) throw new Error("GOOGLE_TOKEN_FAILED");
  return token;
}
async function markFirebaseEmailVerified(uid, email, claims, env) {
  const accessToken = await googleAccessToken(env);
  const lookup = await fetch("https://identitytoolkit.googleapis.com/v1/projects/" +
    encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/accounts:lookup", {
      method:"POST", redirect:"error", signal:AbortSignal.timeout(5000),
      headers:{authorization:"Bearer "+accessToken,"content-type":"application/json"},
      body:JSON.stringify({localId:[uid]})
    });
  if (!lookup.ok) throw new Error("FIREBASE_LOOKUP_FAILED");
  const account = (await lookup.json()).users?.[0];
  if (!account || account.localId !== uid || account.disabled || account.tenantId != null || normalizeEmail(account.email) !== email ||
      !Number.isSafeInteger(Number(account.validSince)) || claims.auth_time < Number(account.validSince)) {
    throw new Error("UNAUTHENTICATED");
  }
  const result = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:update", {
    redirect:"error",signal:AbortSignal.timeout(5000),
    method: "POST",
    headers: { authorization: "Bearer " + accessToken, "content-type": "application/json" },
    // Never copy custom claims from an ID token: they may be stale and can
    // overwrite newer trusted claims when sent as customAttributes.
    body: JSON.stringify({ localId: uid, emailVerified: true })
  });
  if (!result.ok) throw new Error("FIREBASE_UPDATE_FAILED");
  const updated=await result.json();
  if(updated?.localId!==uid || updated.emailVerified!==true) throw new Error("FIREBASE_UPDATE_UNCONFIRMED");
}
async function incrementLimit(db, key, limit, windowMs) {
  const now = Date.now(), windowStart = now - windowMs;
  const row = await db.prepare(`INSERT INTO otp_rate_limits (rate_key, window_start, hits) VALUES (?, ?, 1)
    ON CONFLICT(rate_key) DO UPDATE SET
    hits = CASE WHEN otp_rate_limits.window_start < ? THEN 1 ELSE otp_rate_limits.hits + 1 END,
    window_start = CASE WHEN otp_rate_limits.window_start < ? THEN excluded.window_start ELSE otp_rate_limits.window_start END
    RETURNING hits`).bind(key, now, windowStart, windowStart).first();
  return Number(row?.hits || 0) <= limit;
}
async function sendOtp(request, env, body) {
  const email = normalizeEmail(body.email);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!await incrementLimit(env.DB, "ip:" + await hmac(ip, env.OTP_HASH_SECRET), 20, 3600000)) return [429, { error: "RATE_LIMITED" }];
  if (!await incrementLimit(env.DB, "email:" + await hmac(email, env.OTP_HASH_SECRET), 3, 3600000)) return [429, { error: "RATE_LIMITED" }];
  const code = String(otpCode()).padStart(6, "0");
  const now = Date.now();
  const digest = await hmac(JSON.stringify(["signup",email,now,code]), env.OTP_HASH_SECRET);
  // Conditional UPSERT enforces the resend cooldown atomically under concurrency.
  const challenge = await env.DB.prepare("INSERT INTO email_otp_challenges (email, otp_hash, created_at, expires_at, attempts, delivery, verified_at, claimed_uid) " +
    "VALUES (?, ?, ?, ?, 0, 'pending', NULL, NULL) " +
    "ON CONFLICT(email) DO UPDATE SET otp_hash=excluded.otp_hash, created_at=excluded.created_at, " +
    "expires_at=excluded.expires_at, attempts=0, delivery='pending', verified_at=NULL, claimed_uid=NULL " +
    "WHERE email_otp_challenges.created_at <= ? AND (email_otp_challenges.delivery <> 'claiming' OR email_otp_challenges.expires_at <= excluded.created_at) RETURNING email, created_at")
    .bind(email, digest, now, now + 300000, now - 60000).first();
  if (!challenge) return [429, { error: "RESEND_WAIT" }];
  const mail = await fetch("https://api.brevo.com/v3/smtp/email", {
    redirect:"error",signal:AbortSignal.timeout(10000),
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", "accept": "application/json" },
    body: JSON.stringify({
      sender: { name: "KharchaSaathi", email: env.EMAIL_FROM },
      to: [{ email }],
      subject: "Your KharchaSaathi verification code",
      textContent: "Your KharchaSaathi verification code is " + code + ". It expires in 5 minutes. Do not share this code with anyone."
    })
  }).catch(() => null);
  if (!mail?.ok) {
    await env.DB.prepare("UPDATE email_otp_challenges SET delivery='failed' WHERE email=? AND created_at=? AND otp_hash=?")
      .bind(email, challenge.created_at, digest).run();
    return [503, { error: "DELIVERY_UNAVAILABLE" }];
  }
  const accepted = await env.DB.prepare("UPDATE email_otp_challenges SET delivery='accepted' WHERE email=? AND created_at=? AND otp_hash=?")
    .bind(email, challenge.created_at, digest).run();
  if (accepted.meta?.changes === 0) return [409, {error:"CHALLENGE_REPLACED"}];
  return [200, { success: true, expiresInSeconds: 300, resendAfterSeconds: 60 }];
}
async function verifyOtp(body, env) {
  const email = normalizeEmail(body.email), code = typeof body.otp === "string" ? body.otp.trim() : "";
  if (!/^\d{6}$/.test(code)) return [400, { error: "INVALID_CODE_FORMAT" }];
  const row = await env.DB.prepare("SELECT * FROM email_otp_challenges WHERE email=?").bind(email).first();
  if (!row || row.delivery !== "accepted") return [400, { error: "CODE_NOT_AVAILABLE" }];
  if (Number(row.expires_at) <= Date.now()) return [400, { error: "CODE_EXPIRED" }];
  if (row.verified_at) return [409, { error: "CODE_ALREADY_USED" }];
  if (Number(row.attempts) >= 5) return [429, { error: "TOO_MANY_ATTEMPTS" }];
  const match = await secureEqual(row.otp_hash, await hmac(JSON.stringify(["signup",email,row.created_at,code]), env.OTP_HASH_SECRET));
  if (!match) {
    await env.DB.prepare("UPDATE email_otp_challenges SET attempts=attempts+1 WHERE email=? AND verified_at IS NULL AND attempts<5 AND created_at=? AND otp_hash=? AND delivery='accepted' AND expires_at>?")
      .bind(email,row.created_at,row.otp_hash,Date.now()).run();
    return [400, { error:"INCORRECT_CODE" }];
  }
  const verifiedAt = Date.now();
  const updated = await env.DB.prepare("UPDATE email_otp_challenges SET verified_at=? WHERE email=? AND verified_at IS NULL AND expires_at>? AND attempts<5 AND created_at=? AND otp_hash=? AND delivery='accepted' RETURNING email")
    .bind(verifiedAt,email,verifiedAt,row.created_at,row.otp_hash).first();
  if (!updated) return [409, {error:"CODE_ALREADY_USED"}];
  const claimProof = await signupProof({...row,verified_at:verifiedAt},env.OTP_HASH_SECRET);
  return [200, {success:true,verified:true,claimProof}];
}
async function claimOtp(request, env, {claimProof}) {
  const authorization = request.headers.get("authorization") || "";
  if (!/^Bearer [^ ]+$/.test(authorization)) throw new Error("UNAUTHENTICATED");
  const claims = await verifyFirebaseIdToken(authorization.slice(7),env);
  const email = normalizeEmail(claims.email);
  const denied=[409,{error:"CODE_NOT_AVAILABLE_OR_CLAIMED"}];
  if (typeof claimProof !== "string" || claimProof.length !== 43) return denied;
  const row=await env.DB.prepare("SELECT * FROM email_otp_challenges WHERE email=?").bind(email).first();
  if (!row?.verified_at || row.expires_at<=Date.now() ||
      !await secureEqual(claimProof,await signupProof(row,env.OTP_HASH_SECRET))) return denied;
  // Compare the exact generation. Only the same UID can retry a failed provider call.
  const reserved=await env.DB.prepare(
    "UPDATE email_otp_challenges SET claimed_uid=?, delivery='claiming' WHERE email=? AND expires_at>? AND ((claimed_uid IS NULL AND delivery='accepted') OR (claimed_uid=? AND delivery='retry')) AND created_at=? AND otp_hash=? AND verified_at=? RETURNING email"
  ).bind(claims.sub,email,Date.now(),claims.sub,row.created_at,row.otp_hash,row.verified_at).first();
  if(!reserved) return denied;
  const finish = status=>env.DB.prepare(
    "UPDATE email_otp_challenges SET delivery=? WHERE email=? AND claimed_uid=? AND created_at=? AND otp_hash=? AND delivery='claiming'"
  ).bind(status,email,claims.sub,row.created_at,row.otp_hash).run();
  try {
    await markFirebaseEmailVerified(claims.sub,email,claims,env);
  } catch(error) {
    await finish("retry");
    throw error;
  }
  await finish("claimed");
  return [200,{success:true,emailVerified:true}];
}
export default {
  async scheduled(_controller, env, ctx) {
    // Keep only unexpired challenges and the last 24 hours of rate-limit state.
    // The predicates deliberately preserve every active challenge.
    ctx.waitUntil(Promise.all([
      env.DB.prepare("DELETE FROM email_otp_challenges WHERE expires_at <= ?").bind(Date.now()).run(),
      env.DB.prepare("DELETE FROM otp_rate_limits WHERE window_start < ?").bind(Date.now() - 86400000).run()
    ]));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/(^|\.)workers\.dev\.?$/i.test(url.hostname)) {
      return Response.json({error:"NOT_FOUND"},{status:404,headers:JSON_HEADERS});
    }
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    if (request.method !== "POST") return response({ error: "METHOD_NOT_ALLOWED" }, 405, origin, env);
    if (!env.DB || typeof env.OTP_HASH_SECRET !== "string" ||
        new TextEncoder().encode(env.OTP_HASH_SECRET).byteLength < 32 || !env.BREVO_API_KEY || !env.EMAIL_FROM || !env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_PROJECT_ID || !env.ALLOWED_ORIGIN) {
      return response({ error: "SERVICE_NOT_CONFIGURED" }, 503, origin, env);
    }
    if (origin !== env.ALLOWED_ORIGIN) return response({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin, env);
    const route = url.pathname;
    const path = route.startsWith("/api/email-otp/") ? route.slice("/api/email-otp".length) : route;
    if (!["/send","/verify","/claim"].includes(path)) return response({error:"NOT_FOUND"},404,origin,env);
    let body;
    try { body = await readInput(request); }
    catch { return response({error:"INVALID_REQUEST"},400,origin,env); }
    try {
      const result = path === "/send" ? await sendOtp(request,env,body) :
        path === "/verify" ? await verifyOtp(body,env) : await claimOtp(request,env,body);
      return response(result[1], result[0], origin, env);
    } catch (error) {
      const status = error.message === "INVALID_EMAIL" ? 400 : error.message === "UNAUTHENTICATED" ? 401 : 503;
      return response({ error: status === 400 ? "INVALID_EMAIL" : status === 401 ? "UNAUTHENTICATED" : "OTP_SERVICE_UNAVAILABLE" }, status, origin, env);
    }
  }
};
