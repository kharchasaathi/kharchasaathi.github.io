"use strict";
const crypto = require("node:crypto");

function normalizeIndianMobile(value) {
  const digits = String(value || "").replace(/\D/g, "");
  const national = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(national)) throw new Error("Enter a valid 10-digit Indian mobile number.");
  return "91" + national;
}
function phoneKey(phone, pepper) {
  return crypto.createHmac("sha256", pepper).update(phone).digest("hex");
}
function generateOtp() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, "0");
}
function hashOtp(phone, otp, pepper) {
  return crypto.createHmac("sha256", pepper).update(phone + ":" + otp).digest("hex");
}
function safeEqualHex(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || !/^[a-f0-9]{64}$/.test(left) || !/^[a-f0-9]{64}$/.test(right)) return false;
  return crypto.timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}
function buildWhatsAppTemplateComponents(otp) {
  const code = String(otp || "");
  if (!/^\\d{6}$/.test(code)) throw new Error("WhatsApp OTP must be six digits.");
  return [
    { type: "body", parameters: [{ type: "text", text: code }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] }
  ];
}
function isExpired(expiresAt, now = Date.now()) {
  const millis = expiresAt && typeof expiresAt.toMillis === "function" ? expiresAt.toMillis() : Number(expiresAt || 0);
  return !millis || millis <= now;
}
module.exports = { normalizeIndianMobile, phoneKey, generateOtp, hashOtp, safeEqualHex, isExpired, buildWhatsAppTemplateComponents };
