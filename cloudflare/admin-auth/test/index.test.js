import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEmail, validEmail, isAllowedAdmin, hasVerifiedGoogleIdentity } from "../src/index.js";

test("normalizes Admin email consistently", () => {
  assert.equal(normalizeEmail("  Owner@GMAIL.com "), "owner@gmail.com");
  assert.equal(validEmail("owner@gmail.com"), true);
  assert.equal(validEmail("not-an-email"), false);
});

test("allowlist is live and exact; deleting a KV key revokes access", async () => {
  const records = new Map([["owner@gmail.com", "enabled"], ["disabled@gmail.com", "disabled"]]);
  const env = { ADMIN_ALLOWLIST: { get: async key => records.get(key) ?? null } };
  assert.equal(await isAllowedAdmin(env, " OWNER@gmail.com "), true);
  assert.equal(await isAllowedAdmin(env, "disabled@gmail.com"), false);
  assert.equal(await isAllowedAdmin(env, "other@gmail.com"), false);
  records.delete("owner@gmail.com");
  assert.equal(await isAllowedAdmin(env, "owner@gmail.com"), false);
});

test("requires a verified linked Google identity", () => {
  const valid = {
    email: "owner@gmail.com",
    email_verified: true,
    firebase: { identities: { "google.com": ["google-user-id"], email: ["owner@gmail.com"] } }
  };
  assert.equal(hasVerifiedGoogleIdentity(valid), true);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, email_verified: false }), false);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, firebase: { identities: { email: ["owner@gmail.com"] } } }), false);
  assert.equal(hasVerifiedGoogleIdentity({ email: "x", email_verified: true, firebase: { identities: { "google.com": ["id"], email: ["x"] } } }), false);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, firebase: { identities: { "google.com": ["google-user-id"] } } }), false);
});

test("only the configured ADMIN_ALLOWLIST binding can authorize an exact enabled entry", async () => {
  const email = "admin@example.test";
  const example = { get: async () => "enabled" };
  assert.equal(await isAllowedAdmin({}, email), false);
  assert.equal(await isAllowedAdmin({ KV: example }, email), false);
  for (const value of [null, "Enabled", "enabled ", "true", "1"]) {
    const env = { KV: example, ADMIN_ALLOWLIST: { get: async () => value } };
    assert.equal(await isAllowedAdmin(env, email), false);
  }
  const seen = [];
  const env = { ADMIN_ALLOWLIST: { get: async key => { seen.push(key); return "enabled"; } } };
  assert.equal(await isAllowedAdmin(env, " ADMIN@EXAMPLE.TEST "), true);
  assert.deepEqual(seen, [email]);
});
