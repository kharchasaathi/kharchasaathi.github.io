import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEmail, validEmail, isInvited, isAllowedAdmin, hasVerifiedGoogleIdentity } from "../src/index.js";

test("normalizes Admin email consistently", () => {
  assert.equal(normalizeEmail("  Owner@EXAMPLE.TEST "), "owner@example.test");
  assert.equal(validEmail("owner@example.test"), true);
  assert.equal(validEmail("not-an-email"), false);
});

test("allowlist is live and exact; deleting a KV key revokes access", async () => {
  const records = new Map([["owner@example.test", "enabled:account-A"], ["disabled@example.test", "disabled"]]);
  const env = { ADMIN_ALLOWLIST: { get: async key => records.get(key) ?? null } };
  assert.equal(await isAllowedAdmin(env, " OWNER@example.test ", "account-A"), true);
  assert.equal(await isAllowedAdmin(env, "disabled@example.test", "account-A"), false);
  assert.equal(await isAllowedAdmin(env, "other@example.test", "account-A"), false);
  records.delete("owner@example.test");
  assert.equal(await isAllowedAdmin(env, "owner@example.test", "account-A"), false);
});

test("requires a verified linked Google identity", () => {
  const valid = {
    email: "owner@example.test",
    email_verified: true,
    firebase: { identities: { "google.com": ["google-user-id"], email: ["owner@example.test"] } }
  };
  assert.equal(hasVerifiedGoogleIdentity(valid), true);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, email_verified: false }), false);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, firebase: { identities: { email: ["owner@example.test"] } } }), false);
  assert.equal(hasVerifiedGoogleIdentity({ email: "x", email_verified: true, firebase: { identities: { "google.com": ["id"], email: ["x"] } } }), false);
  assert.equal(hasVerifiedGoogleIdentity({ ...valid, firebase: { identities: { "google.com": ["google-user-id"] } } }), false);
});

test("only the configured ADMIN_ALLOWLIST binding can authorize an exact approved pair", async () => {
  const email = "admin@example.test", uid = "account-A";
  const example = { get: async () => "enabled:" + uid };
  assert.equal(await isAllowedAdmin({}, email, uid), false);
  assert.equal(await isAllowedAdmin({ KV: example }, email, uid), false);
  for (const value of [null, "Enabled", "enabled ", "true", "1", "enabled:", "enabled: account-A",
      "enabled:account-A ", "enabled:account-A:more", "enabled:a/b", "enabled:"+"x".repeat(129), {}, true]) {
    const env = { KV: example, ADMIN_ALLOWLIST: { get: async () => value } };
    assert.equal(await isInvited(env, email), false);
    assert.equal(await isAllowedAdmin(env, email, uid), false);
  }
  const seen = [];
  const env = { ADMIN_ALLOWLIST: { get: async key => { seen.push(key); return "enabled:" + uid; } } };
  assert.equal(await isAllowedAdmin(env, " ADMIN@EXAMPLE.TEST ", uid), true);
  assert.deepEqual(seen, [email]);
  assert.equal(await isAllowedAdmin(env, email), false);
  assert.equal(await isAllowedAdmin({...env,LEASE_WRITER_UID:uid}, email, uid), false);
  assert.equal(await isAllowedAdmin(env, email, uid.toLowerCase()), false);
  assert.equal(await isInvited(env, email), true);
});
