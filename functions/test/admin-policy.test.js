const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeEmail,
  parseAllowlist,
  isGoogleVerified,
  hasRequiredProviders,
  buildAdminClaims
} = require("../admin-policy");

test("normalizes email addresses and rejects malformed allowlist entries", () => {
  assert.equal(normalizeEmail("  AbidAli@GMAIL.com "), "abidali@gmail.com");
  assert.deepEqual(parseAllowlist('[" AbidAli@GMAIL.com ","bad","abidali@gmail.com",null]'), ["abidali@gmail.com"]);
  assert.deepEqual(parseAllowlist("{not-json"), []);
  assert.deepEqual(parseAllowlist('"abidali@gmail.com"'), []);
});

test("requires a verified fresh Google sign-in and matching identity", () => {
  const good = { token: { email: "abidali@gmail.com", email_verified: true, firebase: { sign_in_provider: "google.com", identities: { "google.com": ["123"] } } } };
  assert.equal(isGoogleVerified(good, "ABIDALI@gmail.com"), true);
  assert.equal(isGoogleVerified({ ...good, token: { ...good.token, email_verified: false } }, "abidali@gmail.com"), false);
  assert.equal(isGoogleVerified({ ...good, token: { ...good.token, firebase: { ...good.token.firebase, sign_in_provider: "password" } } }, "abidali@gmail.com"), false);
  assert.equal(isGoogleVerified({ ...good, token: { ...good.token, email: "other@gmail.com" } }, "abidali@gmail.com"), false);
  assert.equal(isGoogleVerified({ ...good, token: { ...good.token, firebase: { sign_in_provider: "google.com", identities: {} } } }, "abidali@gmail.com"), false);
});

test("requires both matching Google and password providers", () => {
  assert.equal(hasRequiredProviders([{ providerId: "google.com", email: "abidali@gmail.com" }, { providerId: "password" }], "abidali@gmail.com"), true);
  assert.equal(hasRequiredProviders([{ providerId: "google.com", email: "other@gmail.com" }, { providerId: "password" }], "abidali@gmail.com"), false);
  assert.equal(hasRequiredProviders([{ providerId: "google.com", email: "abidali@gmail.com" }], "abidali@gmail.com"), false);
});

test("preserves existing claims while setting the normalized Admin claim", () => {
  assert.deepEqual(buildAdminClaims({ featureFlag: true, admin: false }, " AbidAli@GMAIL.com "), {
    featureFlag: true, admin: true, adminEmail: "abidali@gmail.com"
  });
  assert.deepEqual(buildAdminClaims(null, "ABIDALI@gmail.com"), { admin: true, adminEmail: "abidali@gmail.com" });
});
