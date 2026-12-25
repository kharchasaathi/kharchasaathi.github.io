import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

class MemoryD1 {
  challenges = new Map();
  limits = new Map();
  prepare(sql) {
    const db = this;
    return {
      values: [],
      bind(...values) { this.values = values; return this; },
      async first() {
        const v = this.values;
        if (sql.includes("INSERT INTO otp_rate_limits")) {
          const [key, now, windowStart, resetBefore] = v;
          const old = db.limits.get(key);
          const row = !old || old.window_start < resetBefore
            ? { window_start: now, hits: 1 }
            : { window_start: old.window_start, hits: old.hits + 1 };
          db.limits.set(key, row);
          return { hits: row.hits };
        }
        if (sql.includes("INSERT INTO email_otp_challenges")) {
          const [email, otp_hash, created_at, expires_at, threshold] = v;
          const old = db.challenges.get(email);
          if (old && old.created_at > threshold) return null;
          db.challenges.set(email, { email, otp_hash, created_at, expires_at, attempts: 0,
            delivery: "pending", verified_at: null, claimed_uid: null });
          return { email, created_at };
        }
        if (sql.startsWith("SELECT * FROM email_otp_challenges")) {
          const row = db.challenges.get(v[0]);
          return row ? { ...row } : null;
        }
        if (sql.includes("SET claimed_uid=?")) {
          const row = db.challenges.get(v[1]);
          if (!row || row.verified_at !== v[6] || row.expires_at <= v[2] || row.created_at !== v[4] || row.otp_hash !== v[5] || row.claimed_uid !== null) return null;
          row.claimed_uid = v[0];
          return { email: row.email };
        }
        if (sql.includes("SET verified_at=?")) {
          const row = db.challenges.get(v[1]);
          if (!row || row.verified_at !== null || row.expires_at <= v[2] || row.attempts >= 5) return null;
          row.verified_at = v[0];
          return { email: row.email };
        }
        return null;
      },
      async run() {
        const v = this.values;
        if (sql.includes("SET delivery='failed'") || sql.includes("SET delivery='accepted'")) {
          const row = db.challenges.get(v[0]);
          if (row && row.created_at === v[1] && row.otp_hash === v[2]) {
            row.delivery = sql.includes("failed") ? "failed" : "accepted";
          }
        } else if (sql.includes("SET attempts=attempts+1")) {
          const row = db.challenges.get(v[0]);
          if (row && row.verified_at === null && row.attempts < 5) row.attempts++;
        } else if (sql.includes("DELETE FROM email_otp_challenges")) {
          for (const [key, row] of db.challenges) if (row.expires_at <= v[0]) db.challenges.delete(key);
        } else if (sql.includes("DELETE FROM otp_rate_limits")) {
          for (const [key, row] of db.limits) if (row.window_start < v[0]) db.limits.delete(key);
        }
        return { success: true };
      }
    };
  }
}

const envFor = (DB) => ({
  DB, OTP_HASH_SECRET: "test-only-secret-with-at-least-32-bytes",
  BREVO_API_KEY: "test-api-key", EMAIL_FROM: "verified@example.test",
  FIREBASE_SERVICE_ACCOUNT_JSON: "{}", FIREBASE_PROJECT_ID: "staging-project",
  ALLOWED_ORIGIN: "https://staging.example.test"
});
const req = (path, body) => new Request("https://worker.test" + path, {
  method: "POST", headers: { Origin: "https://staging.example.test", "content-type": "application/json" },
  body: JSON.stringify(body)
});

test("send creates a short-lived challenge and returns no OTP in response", async () => {
  const originalFetch = globalThis.fetch;
  let deliveredCode = "";
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    deliveredCode = payload.textContent.match(/code is (\d{6})/)[1];
    return new Response("{}", { status: 201 });
  };
  try {
    const DB = new MemoryD1();
    const response = await worker.fetch(req("/send", { email: " Test@Example.com " }), envFor(DB));
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.otp, undefined);
    assert.match(deliveredCode, /^\d{6}$/);
    assert.equal(DB.challenges.get("test@example.com").delivery, "accepted");
    const concurrent = await Promise.all([
      worker.fetch(req("/verify", { email: "test@example.com", otp: deliveredCode }), envFor(DB)),
      worker.fetch(req("/verify", { email: "test@example.com", otp: deliveredCode }), envFor(DB))
    ]);
    assert.deepEqual(concurrent.map(x => x.status).sort(), [200, 409]);
    const replay = await worker.fetch(req("/verify", { email: "test@example.com", otp: deliveredCode }), envFor(DB));
    assert.equal(replay.status, 409);
    assert.equal((await replay.json()).error, "CODE_ALREADY_USED");
  } finally { globalThis.fetch = originalFetch; }
});

test("wrong codes are capped at five attempts", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    const actual = payload.textContent.match(/code is (\d{6})/)[1];
    globalThis.__testWrongCode = actual === "000000" ? "000001" : "000000";
    return new Response("{}", { status: 201 });
  };
  try {
    const DB = new MemoryD1(), env = envFor(DB);
    await worker.fetch(req("/send", { email: "wrong@example.com" }), env);
    for (let i = 0; i < 5; i++) {
      const response = await worker.fetch(req("/verify", { email: "wrong@example.com", otp: globalThis.__testWrongCode }), env);
      assert.equal(response.status, 400);
    }
    const blocked = await worker.fetch(req("/verify", { email: "wrong@example.com", otp: globalThis.__testWrongCode }), env);
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).error, "TOO_MANY_ATTEMPTS");
  } finally { globalThis.fetch = originalFetch; }
});

test("resend cooldown is enforced", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 201 });
  try {
    const env = envFor(new MemoryD1());
    assert.equal((await worker.fetch(req("/send", { email: "cooldown@example.com" }), env)).status, 200);
    const second = await worker.fetch(req("/send", { email: "cooldown@example.com" }), env);
    assert.equal(second.status, 429);
    assert.equal((await second.json()).error, "RESEND_WAIT");
  } finally { globalThis.fetch = originalFetch; }
});

test("scheduled cleanup deletes only expired challenges and old rate-limit rows", async () => {
  const DB = new MemoryD1(), now = Date.now();
  DB.challenges.set("active@example.com", { expires_at: now + 60000 });
  DB.challenges.set("expired@example.com", { expires_at: now - 1 });
  DB.limits.set("old", { window_start: now - 90000000, hits: 1 });
  DB.limits.set("recent", { window_start: now - 1000, hits: 1 });
  const waits = [];
  await worker.scheduled({}, { DB }, { waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  assert.equal(DB.challenges.has("active@example.com"), true);
  assert.equal(DB.challenges.has("expired@example.com"), false);
  assert.equal(DB.limits.has("old"), false);
  assert.equal(DB.limits.has("recent"), true);
});

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

test("claim validates Firebase token and never restores caller custom claims", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  jwk.kid = "test-key";
  const privateDer = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const privatePem = "-----BEGIN PRIVATE KEY-----\n" +
    Buffer.from(privateDer).toString("base64").match(/.{1,64}/g).join("\n") +
    "\n-----END PRIVATE KEY-----";
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: "staging-project", iss: "https://securetoken.google.com/staging-project",
    sub: "test-uid", user_id: "test-uid", email: "claim@example.com",
    iat: now, exp: now + 3600, auth_time: now, admin: true, customRole: "revoked-admin"
  };
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "test-key" }));
  const payload = b64url(JSON.stringify(claims));
  const unsigned = header + "." + payload;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(unsigned));
  const token = unsigned + "." + Buffer.from(signature).toString("base64url");
  const DB = new MemoryD1();

  const env = { ...envFor(DB), FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
    project_id: "staging-project", client_email: "staging-worker@example.iam.gserviceaccount.com", private_key: privatePem
  }) };
  const originalFetch = globalThis.fetch;
  let updateBody,code;
  globalThis.fetch = async (url, options = {}) => {
    if (String(url).includes("brevo.com")) {
      code=JSON.parse(options.body).textContent.match(/code is (\d{6})/)[1];
      return Response.json({});
    }
    if (String(url).includes("accounts:lookup")) return Response.json({users:[{localId:claims.sub,email:claims.email,validSince:"1"}]});
    if (String(url).includes("/jwk/")) return Response.json({ keys: [jwk] });
    if (String(url).includes("oauth2.googleapis.com/token")) return Response.json({ access_token: "test-access-token" });
    if (String(url).includes("accounts:update")) {
      updateBody = JSON.parse(options.body);
      return Response.json({ localId: "test-uid", emailVerified: true });
    }
    throw new Error("Unexpected external request");
  };
  try {
    await worker.fetch(req("/send",{email:claims.email}),env);
    const verified=await worker.fetch(req("/verify",{email:claims.email,otp:code}),env);
    const {claimProof}=await verified.json();
    const claim=(proof,bearer=token)=>worker.fetch(new Request("https://worker.test/claim",{
      method:"POST",headers:{Origin:env.ALLOWED_ORIGIN,Authorization:"Bearer "+bearer},
      body:JSON.stringify({claimProof:proof})
    }),env);
    for(const extra of [{firebase:{tenant:"other"}},{tenant_id:"other"},{ksLeaseWriter:true}]){
      const body=header+"."+b64url(JSON.stringify({...claims,...extra}));
      const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,new TextEncoder().encode(body));
      assert.equal((await claim(claimProof,body+"."+Buffer.from(signature).toString("base64url"))).status,401);
    }
    assert.equal((await claim("A".repeat(43))).status,409);
    assert.equal(updateBody,undefined);
    const response=await claim(claimProof);
    assert.equal((await claim(claimProof)).status,409);
    assert.equal(response.status, 200);
    assert.deepEqual(updateBody, { localId: "test-uid", emailVerified: true });
    assert.equal("customAttributes" in updateBody, false);
  } finally { globalThis.fetch = originalFetch; }
});

test("expired codes cannot be verified", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 201 });
  try {
    const DB = new MemoryD1(), env = envFor(DB);
    await worker.fetch(req("/send", { email: "expired@example.com" }), env);
    DB.challenges.get("expired@example.com").expires_at = Date.now() - 1;
    const response = await worker.fetch(req("/verify", { email: "expired@example.com", otp: "123456" }), env);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "CODE_EXPIRED");
  } finally { globalThis.fetch = originalFetch; }
});
