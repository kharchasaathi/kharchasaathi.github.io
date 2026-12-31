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
  return String(sample % 1000000).padStart(6, "0");
}

export {base64url, fromBase64url};
const HOUR = 3600000;
const PILOT_LIMIT = 3;
const tag = (env, ...parts) => hmac(JSON.stringify(parts), env.OTP_HASH_SECRET);
const minute = 60000;

export function ready(env) {
  return env.DB && typeof env.OTP_HASH_SECRET === "string" && env.OTP_HASH_SECRET.length >= 32 &&
    env.EMAIL_FROM === "no-reply@kharchasaathi.in" && !!env.BREVO_API_KEY;
}

// Temporary, named staging entry only. Confirm the operator entered the address
// already held by this Worker without exposing it or accepting a new recipient.
// This acknowledgement authorizes no verification, delivery or account writes.
export async function enrollmentReady(request, env) {
  const key=env.OTP_PILOT_ENROLL_KEY;
  const recipient=env.TEST_RECIPIENT;
  const now=Date.now();
  if(env.OTP_MODE!=="pilot" || env.OTP_GOOGLE_LIVE!==undefined ||
     env.FIREBASE_SERVICE_ACCOUNT_JSON!==undefined || env.FIREBASE_PROJECT_ID!=="kharchasaathi-main" ||
     typeof env.OTP_GOOGLE_PILOT?.fetch!=="function" || !env.FIREBASE_WEB_API_KEY || !ready(env) ||
     typeof key!=="string" || !/^[a-f0-9]{64}$/.test(key) ||
     typeof recipient!=="string" || !/^[^@\s]+\+ks03@gmail\.com$/.test(recipient) ||
     !/^[1-9]\d{12}$/.test(env.OTP_PILOT_UNTIL) || Number(env.OTP_PILOT_UNTIL)-now<60000 ||
     Number(env.OTP_PILOT_UNTIL)-now>1200000 ||
     request.method!=="POST" || request.url!=="https://kharchasaathi.in/api/email-otp/check" ||
     request.headers.get("Origin")!=="https://kharchasaathi.in" ||
     request.headers.has("Authorization") || request.body!==null) return false;
  const proof=request.headers.get("X-KS-Enrollment");
  if(!proof || !await secureEqual(proof,await hmac("ks03-enroll:"+recipient,key)))return false;
  if(!await databaseReady(env,true))return false;
  // Enrollment is restricted to the original probe's single delivery. A
  // prior account run must be investigated or resumed with the existing UID.
  const row=await env.DB.prepare(`
    SELECT COUNT(*) AS sends, (SELECT COUNT(*) FROM email_otp_challenges
      WHERE email GLOB 'p3.*') AS outstanding
    FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*'
  `).first();
  return row?.sends===1 && row?.outstanding===0;
}

const DAY = 86400000;
function liveLimit(env) {
  // Production has no implicit daily allowance. The owner provisions a
  // separate DB and reserves part of the shared free quota for this service.
  const input = env.OTP_DAILY_SEND_LIMIT;
  return typeof input === "string" && /^[1-9][0-9]{0,2}$/.test(input) && Number(input)<=300 ? Number(input) : 0;
}

// Include even partial evidence from the private connectivity check. Reuse
// this fixed SQL predicate when reserving quota so a changed DB fails closed.
const stagingEvidence = "(rate_key GLOB 'p3.check.*' OR rate_key GLOB 'p3.pilot.*' OR rate_key GLOB 'p3.private.*')";

// Neither database can create or repair its own approval markers. An exact
// database copy still needs independent ID verification before deployment.
export async function databaseReady(env, sending = false) {
  const row = await env.DB.prepare(`
    SELECT COUNT(CASE WHEN rate_key <> 'p3.live.dispatch' THEN 1 END) AS markers,
      COUNT(CASE WHEN rate_key='p3.live.dispatch' THEN 1 END) AS live,
      COUNT(CASE WHEN rate_key='p3.live.dispatch' AND hits=0 AND window_start=0 THEN 1 END) AS enabled,
      COUNT(CASE WHEN rate_key GLOB 'p3.pilot.*' THEN 1 END) AS attempts,
      COUNT(CASE WHEN
        (rate_key IN ('p3.check.1.started','p3.check.1.finished') AND hits=1)
        OR (rate_key IN ('p3.check.1.simulation.status','p3.check.1.delivery.status') AND hits=200)
      THEN 1 END) AS passed,
      COUNT(CASE WHEN rate_key='p3.check.1.error' THEN 1 END) AS errors
    FROM otp_rate_limits
    WHERE ${stagingEvidence} OR rate_key='p3.live.dispatch'
  `).first();
  if (env.OTP_MODE === "live") return row?.markers === 0 && row.enabled === 1 && liveLimit(env)>0;
  return env.OTP_MODE === "pilot" && row?.live === 0 && row.passed === 4 && row.errors === 0 &&
    row.attempts > 0 && row.attempts <= PILOT_LIMIT && (!sending || row.attempts < PILOT_LIMIT);
}

// Group Gmail aliases for throttling only. The challenge always belongs to the
// exact email and Firebase UID. Never normalize an alias to choose an account.
function mailbox(email) {
  const [name, domain] = email.toLowerCase().split("@");
  return ["gmail.com", "googlemail.com"].includes(domain)
    ? name.split("+")[0].replaceAll(".", "") + "@gmail.com" : email.toLowerCase();
}

async function takeSlot(env, prefix, cap, now, since) {
  const result = await env.DB.prepare(`
    INSERT INTO otp_rate_limits(rate_key,window_start,hits)
    SELECT ?,?,1 WHERE
      (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB ? AND window_start>?) < ?
    RETURNING hits
  `).bind(prefix + crypto.randomUUID(), now, prefix + "*", since, cap).first();
  return !!result;
}

export async function allowIp(env, ip, now = Date.now()) {
  if (!ip) return false;
  return takeSlot(env, "p3.ip." + await tag(env, "ip", ip) + ".", 20, now, now - HOUR);
}

export async function deliver(env, email, code) {
  if (env.OTP_MODE === "live") {
    const limit = liveLimit(env);
    if (!limit || env.TEST_RECIPIENT !== undefined || env.OTP_GOOGLE_PILOT !== undefined) return false;
    // A rolling day avoids a burst across the provider's reset boundary.
    // Count uncertain delivery as spent. Retention never removes the opt-in.
    const now = Date.now();
    const slot = await env.DB.prepare(`
      INSERT INTO otp_rate_limits(rate_key,window_start,hits)
      SELECT ?,?,1 WHERE EXISTS (
        SELECT 1 FROM otp_rate_limits WHERE rate_key='p3.live.dispatch' AND window_start=0 AND hits=0
      ) AND NOT EXISTS (SELECT 1 FROM otp_rate_limits WHERE ${stagingEvidence})
        AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.budget.*' AND window_start>?) < ?
      RETURNING hits
    `).bind("p3.budget."+crypto.randomUUID(),now,now-DAY,limit).first();
    if (!slot) return false;
  } else {
    if (email !== env.TEST_RECIPIENT || !/^[^@\s]+\+ks03@gmail\.com$/.test(email)) return false;
    // Absolute ceiling shared across the isolated console probe and pilot.
    // Count attempts even if Brevo times out. Cleanup never resets this counter.
    if (!await takeSlot(env, "p3.pilot.", PILOT_LIMIT, Date.now(), 0)) return false;
  }
  const result = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: {"content-type":"application/json", "api-key":env.BREVO_API_KEY},
    body: JSON.stringify({
      sender: {name:"KharchaSaathi", email:env.EMAIL_FROM}, to: [{email}],
      subject: "Your KharchaSaathi email verification code",
      textContent: "Enter " + code + " in KharchaSaathi to verify your email. It expires in 5 minutes. " +
        "Never share this code. If you did not request it, ignore this message."
    })
  });
  if (result.status !== 201) return false;
  const payload = await result.json();
  return typeof payload.messageId === "string" && !!payload.messageId;
}

const addressKey = async (env, email) => "p3." + await tag(env, "address", email);
const digest = (env, address, uid, nonce, code) => tag(env, "challenge", address, uid, nonce, code);

export async function sendCode(env, {email, uid}, send = deliver, now = Date.now()) {
  const address = await addressKey(env, email);
  const owner = await tag(env, "uid", uid);
  const prefix = "p3.mail." + await tag(env, "mailbox", mailbox(email)) + ".";
  const nonce = crypto.randomUUID();
  const old = await env.DB.prepare("SELECT otp_hash FROM email_otp_challenges WHERE email=?")
    .bind(address).first();
  let code;
  // A newly issued code must not accidentally be the previous six digits.
  do { code = otpCode(); }
  while (old && await secureEqual(old.otp_hash.split(".")[1],
    await digest(env, address, owner, old.otp_hash.split(".")[0], code)));
  const hash = nonce + "." + await digest(env, address, owner, nonce, code);
  // Batch is transactional. Reserve the address only when both limits permit,
  // and write exactly one event for the winning reservation.
  const [reservation, event] = await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO email_otp_challenges(email,otp_hash,created_at,expires_at,attempts,delivery,verified_at,claimed_uid)
      SELECT ?,?,?,?,0,'pending',NULL,?
      WHERE (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB ? AND window_start>?) < 3
      ON CONFLICT(email) DO UPDATE SET otp_hash=excluded.otp_hash, created_at=excluded.created_at,
        expires_at=excluded.expires_at, attempts=0, delivery='pending', verified_at=NULL,
        claimed_uid=excluded.claimed_uid
      WHERE created_at<=?
      RETURNING email
    `).bind(address, hash, now, now + 5 * minute, owner, prefix + "*", now - HOUR, now - minute),
    env.DB.prepare(`
      INSERT INTO otp_rate_limits(rate_key,window_start,hits)
      SELECT ?,?,1 WHERE EXISTS (SELECT 1 FROM email_otp_challenges WHERE email=? AND otp_hash=?)
      RETURNING hits
    `).bind(prefix + nonce, now, address, hash)
  ]);
  if (!reservation.results.length || !event.results.length) return 429;
  let accepted = false;
  try { accepted = await send(env, email, code) === true; } catch { /* Uncertain delivery burns the slot. */ }
  const row = await env.DB.prepare(`
    UPDATE email_otp_challenges SET delivery=? WHERE email=? AND otp_hash=? AND delivery='pending'
    RETURNING email
  `).bind(accepted ? "accepted" : "failed", address, hash).first();
  return row && accepted ? 200 : 503;
}

export async function consumeCode(env, {email, uid}, code, clock = Date.now) {
  if (typeof code !== "string" || !/^[0-9]{6}$/.test(code)) return false;
  const address = await addressKey(env, email);
  const owner = await tag(env, "uid", uid);
  const row = await env.DB.prepare(`
    SELECT otp_hash FROM email_otp_challenges
    WHERE email=? AND claimed_uid=? AND delivery='accepted' AND verified_at IS NULL
      AND attempts<5 AND expires_at>?
  `).bind(address, owner, clock()).first();
  if (!row) return false;
  const [nonce, stored] = row.otp_hash.split(".");
  const ok = await secureEqual(stored, await digest(env, address, owner, nonce, code));
  const now = clock();
  // Check again inside the mutation. Resend, concurrent failures or another
  // verifier may have won while the HMAC was being computed.
  const updated = await env.DB.prepare(`
    UPDATE email_otp_challenges SET attempts=attempts+1, verified_at=?
    WHERE email=? AND claimed_uid=? AND otp_hash=? AND delivery='accepted'
      AND verified_at IS NULL AND attempts<5 AND expires_at>? RETURNING attempts
  `).bind(ok ? now : null, address, owner, row.otp_hash, now).first();
  return ok && !!updated;
}

export async function cleanup(env, now = Date.now()) {
  return env.DB.batch([
    env.DB.prepare("DELETE FROM email_otp_challenges WHERE email GLOB 'p3.*' AND expires_at<=?").bind(now),
    env.DB.prepare("DELETE FROM otp_rate_limits WHERE rate_key GLOB 'p3.budget.*' AND window_start<=?").bind(now-DAY),
    env.DB.prepare(`DELETE FROM otp_rate_limits WHERE
      (rate_key GLOB 'p3.mail.*' OR rate_key GLOB 'p3.ip.*') AND window_start<=?`).bind(now-HOUR)
  ]);
}
