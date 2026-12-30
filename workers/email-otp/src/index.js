import {fromBase64url, ready, databaseReady, allowIp, sendCode, consumeCode, cleanup} from "./challenges.js";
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
      !Number.isFinite(claims.auth_time) || claims.email_verified !== false || claims.firebase?.sign_in_provider !== "password" || claims.auth_time <= 0 || claims.auth_time > claims.iat || claims.iat >= claims.exp || claims.exp <= now || claims.iat > now || claims.auth_time > now) {
    throw new Error("UNAUTHENTICATED");
  }
  return claims;
}
// The binding authenticates only the fixed verification request. Account lookups
// and applying the action continue to use the unprivileged Firebase web API.
function verificationBinding(env) {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON !== undefined) return null;
  if (env.OTP_MODE === "pilot" && env.TEST_RECIPIENT && env.OTP_GOOGLE_LIVE === undefined)
    return env.OTP_GOOGLE_PILOT;
  if (env.OTP_MODE === "live" && env.TEST_RECIPIENT === undefined && env.OTP_GOOGLE_PILOT === undefined)
    return env.OTP_GOOGLE_LIVE;
  return null;
}
const base = "https://identitytoolkit.googleapis.com/v1/";
async function identity(path, body) {
  const res = await fetch(base + path, {
    method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body),
    redirect:"error", signal:AbortSignal.timeout(6000)
  });
  if (!res.ok) throw Error("IDENTITY_FAILED");
  return res.json();
}

async function issueVerification(binding, email) {
  const res = await binding.fetch(base + "projects/kharchasaathi-main/accounts:sendOobCode", {
    method:"POST", headers:{"content-type":"application/json"},
    body:JSON.stringify({requestType:"VERIFY_EMAIL", email, returnOobLink:true}),
    redirect:"error", signal:AbortSignal.timeout(10000)
  });
  if (!res.ok) throw Error("VERIFICATION_UNAVAILABLE");
  return res.json();
}

export async function lookup(env, token, claims, verified = false) {
  const data = await identity("accounts:lookup?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {idToken:token});
  const user = data.users?.[0];
  if (data.users?.length !== 1 || !user || user.disabled || user.tenantId != null ||
      user.localId !== claims.sub || user.emailVerified !== verified ||
      user.email !== claims.email || !Number.isSafeInteger(Number(user.validSince)) ||
      Number(user.validSince) > claims.auth_time || Number(user.validSince) < 1) throw Error("STALE");
  return {email:normalizeEmail(user.email), uid:user.localId};
}

async function confirmEmail(env, token, claims, binding) {
  const {email, uid} = await lookup(env, token, claims);
  if (env.OTP_MODE === "pilot" && email !== env.TEST_RECIPIENT) throw Error("ACCOUNT_CHANGED");
  const issued = await issueVerification(binding, email);
  const url = new URL(issued.oobLink);
  const oobCode = url.searchParams.get("oobCode");
  if (url.protocol !== "https:" || url.searchParams.getAll("mode").length !== 1 || url.searchParams.get("mode") !== "verifyEmail" ||
      url.searchParams.getAll("oobCode").length !== 1 || !oobCode ||
      (issued.email && normalizeEmail(issued.email) !== email)) throw Error("INVALID_LINK");
  // The link never reaches a browser, D1 or logs. Recheck for an account
  // change across issuance. Apply the same action a native link would use.
  await lookup(env, token, claims);
  const applied = await identity("accounts:update?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {oobCode});
  if ((applied.localId && applied.localId !== uid) ||
      (applied.email && normalizeEmail(applied.email) !== email)) throw Error("ACCOUNT_CHANGED");
  await lookup(env, token, claims, true);
}

function reply(status) {
  return Response.json({ok:status === 200}, {
    status, headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
      ...(status === 429 ? {"Retry-After":"60"} : {})}
  });
}

async function handle(request, env) {
  const url = new URL(request.url);
  const isSend = url.pathname === "/api/email-otp/send";
  const isCheck = env.OTP_MODE === "pilot" && url.pathname === "/api/email-otp/check";
  if ((!isSend && !isCheck && url.pathname !== "/api/email-otp/verify") || url.search || url.hash) return reply(404);
  if (request.method !== "POST") return reply(405);
  if (url.origin !== "https://kharchasaathi.in" || request.headers.get("Origin") !== url.origin) return reply(403);
  const binding = verificationBinding(env);
  if (typeof binding?.fetch !== "function" || !ready(env) ||
      env.FIREBASE_PROJECT_ID !== "kharchasaathi-main" || !env.FIREBASE_WEB_API_KEY) return reply(503);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return reply(415);
  let input;
  try { input = await readInput(request); } catch { return reply(400); }
  if ((isSend || isCheck) ? Object.keys(input).length !== 0 :
    (Object.keys(input).length !== 1 || typeof input.otp !== "string" || !/^[0-9]{6}$/.test(input.otp))) return reply(400);
  const bearer = request.headers.get("Authorization") || "";
  if (bearer.length > 8192 || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(bearer)) return reply(401);
  const token = bearer.slice(7);
  let user, claims;
  try {
    claims = await verifyFirebaseIdToken(token, env);
    user = await lookup(env, token, claims);
  } catch { return reply(401); }
  if (env.OTP_MODE === "pilot" && user.email !== env.TEST_RECIPIENT) return reply(403);
  if (!await databaseReady(env, isSend || isCheck)) return reply(503);
  if (isCheck) return reply(200);
  if (isSend) {
    // A private service call may not have an end-user IP. Give the entire
    // isolated pilot one shared bucket. The public service still requires an IP.
    const ip = env.OTP_MODE === "pilot" ? "private-pilot" : request.headers.get("CF-Connecting-IP");
    if (!await allowIp(env, ip)) return reply(429);
    return reply(await sendCode(env, user));
  }
  if (!await consumeCode(env, user, input.otp)) return reply(400);
  await confirmEmail(env, token, claims, binding);
  return reply(200);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); } catch { return reply(503); }
  },
  async scheduled(_event, env) {
    if (typeof verificationBinding(env)?.fetch === "function" && ready(env) &&
        await databaseReady(env)) await cleanup(env);
  }
};
