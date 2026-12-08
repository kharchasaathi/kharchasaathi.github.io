"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeIndianMobile, phoneKey, generateOtp, hashOtp, safeEqualHex, isExpired, buildWhatsAppTemplateComponents } = require("./phone-otp");

test("normalizes Indian mobile numbers to country code 91", () => {
  assert.equal(normalizeIndianMobile("9876543210"), "919876543210");
  assert.equal(normalizeIndianMobile("+91 98765-43210"), "919876543210");
  assert.throws(() => normalizeIndianMobile("12345"));
});
test("OTP is six digits and hash is phone-bound", () => {
  const otp = generateOtp();
  assert.match(otp, /^\d{6}$/);
  const digest = hashOtp("919876543210", otp, "test-pepper");
  assert.equal(safeEqualHex(digest, hashOtp("919876543210", otp, "test-pepper")), true);
  assert.equal(safeEqualHex(digest, hashOtp("919876543211", otp, "test-pepper")), false);
  assert.equal(safeEqualHex(digest, "not-a-hash"), false);
});
test("expiry handles timestamps and Firestore Timestamp values", () => {
  assert.equal(isExpired(Date.now() - 1), true);
  assert.equal(isExpired(Date.now() + 60000), false);
  assert.equal(isExpired({ toMillis: () => 1 }), true);
});

test("WhatsApp authentication template includes body and copy-code button parameters", () => {
  const components = buildWhatsAppTemplateComponents("123456");
  assert.deepEqual(components, [
    { type: "body", parameters: [{ type: "text", text: "123456" }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "123456" }] }
  ]);
  assert.throws(() => buildWhatsAppTemplateComponents("12345"));
});
