import {base64url, fromBase64url, ready, allowIp, sendCode, consumeCode, cleanup} from "./challenges.js";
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
function serviceAccount(env) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!sa.project_id || sa.project_id !== env.FIREBASE_PROJECT_ID || !sa.private_key ||
      sa.client_email !== "ks-otp-verifier@" + env.FIREBASE_PROJECT_ID + ".iam.gserviceaccount.com")
    throw new Error("WRONG_PROJECT");
  return sa;
}
async function googleAccessToken(env) {
  const sa = serviceAccount(env);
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
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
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

const base = "https://identitytoolkit.googleapis.com/v1/";
async function identity(path, body, bearer) {
  const headers = {"content-type":"application/json"};
  if (bearer) headers.authorization = "Bearer " + bearer;
  const res = await fetch(base + path, {
    method:"POST", headers, body:JSON.stringify(body),
    redirect:"error", signal:AbortSignal.timeout(6000)
  });
  if (!res.ok) throw Error("IDENTITY_FAILED");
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

async function confirmEmail(env, token, claims) {
  const access = await googleAccessToken(env);
  const {email, uid} = await lookup(env, token, claims);
  const issued = await identity("projects/" + env.FIREBASE_PROJECT_ID + "/accounts:sendOobCode",
    {requestType:"VERIFY_EMAIL", email, returnOobLink:true}, access);
  const url = new URL(issued.oobLink);
  const oobCode = url.searchParams.get("oobCode");
  if (url.protocol !== "https:" || url.searchParams.get("mode") !== "verifyEmail" ||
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
  if ((!isSend && url.pathname !== "/api/email-otp/verify") || url.search || url.hash) return reply(404);
  if (request.method !== "POST") return reply(405);
  if (url.origin !== "https://kharchasaathi.in" || request.headers.get("Origin") !== url.origin) return reply(403);
  // Do not permit a mode flip alone to promote a test binding into a live sender.
  if ((env.OTP_MODE === "live" && env.TEST_RECIPIENT !== undefined) ||
      !["pilot","live"].includes(env.OTP_MODE) || !ready(env) ||
      env.FIREBASE_PROJECT_ID !== "kharchasaathi-main" || !env.FIREBASE_WEB_API_KEY ||
      !env.FIREBASE_SERVICE_ACCOUNT_JSON || (env.OTP_MODE === "pilot" && !env.TEST_RECIPIENT)) return reply(503);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return reply(415);
  let input;
  try { input = await readInput(request); } catch { return reply(400); }
  if (isSend ? Object.keys(input).length !== 0 :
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
  if (isSend) {
    serviceAccount(env);
    if (!await allowIp(env, request.headers.get("CF-Connecting-IP"))) return reply(429);
    return reply(await sendCode(env, user));
  }
  if (!await consumeCode(env, user, input.otp)) return reply(400);
  await confirmEmail(env, token, claims);
  return reply(200);
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); } catch { return reply(503); }
  },
  async scheduled(_event, env) {
    if (["pilot","live"].includes(env.OTP_MODE) && ready(env)) await cleanup(env);
  }
};
