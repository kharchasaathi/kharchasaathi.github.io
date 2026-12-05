"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeOtpEmail, emailOtpKey, generateEmailOtp, hashEmailOtp, emailOtpExpired } = require("./email-otp");
test("normalizes and validates email addresses", () => {
  assert.equal(normalizeOtpEmail(" User@Example.COM "), "user@example.com");
  assert.throws(() => normalizeOtpEmail("not-an-email"));
});
test("email OTP is numeric, six digits, and email-bound", () => {
  const code = generateEmailOtp();
  assert.match(code, /^\\d{6}$/);
  const digest = hashEmailOtp("user@example.com", code, "test-secret");
  assert.equal(digest, hashEmailOtp("USER@example.com", code, "test-secret"));
  assert.notEqual(digest, hashEmailOtp("other@example.com", code, "test-secret"));
  assert.notEqual(emailOtpKey("user@example.com", "pepper"), emailOtpKey("other@example.com", "pepper"));
});
test("expiry handles milliseconds and Firestore timestamps", () => {
  assert.equal(emailOtpExpired(Date.now() - 1), true);
  assert.equal(emailOtpExpired(Date.now() + 60000), false);
  assert.equal(emailOtpExpired({ toMillis: () => 1 }), true);
});
