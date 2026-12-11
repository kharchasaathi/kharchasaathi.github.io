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
    const verified = await worker.fetch(req("/verify", { email: "test@example.com", otp: deliveredCode }), envFor(DB));
    assert.equal(verified.status, 200);
    const replay = await worker.fetch(req("/verify", { email: "test@example.com", otp: deliveredCode }), envFor(DB));
    assert.equal(replay.status, 409);
    assert.equal((await replay.json()).error, "CODE_ALREADY_USED");
  } finally { globalThis.fetch = originalFetch; }
});

test("wrong codes are capped at five attempts", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    const actual = payload.textContent.match(/code is (\\d{6})/)[1];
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
