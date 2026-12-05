"use strict";
const crypto = require("node:crypto");
function normalizeOtpEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  return email;
}
function emailOtpKey(email, pepper) {
  return crypto.createHmac("sha256", pepper).update("email:" + normalizeOtpEmail(email)).digest("hex");
}
function generateEmailOtp() { return crypto.randomInt(0, 1000000).toString().padStart(6, "0"); }
function hashEmailOtp(email, otp, pepper) {
  return crypto.createHmac("sha256", pepper).update(normalizeOtpEmail(email) + ":" + otp).digest("hex");
}
function emailOtpExpired(expiresAt, now = Date.now()) {
  const millis = expiresAt && typeof expiresAt.toMillis === "function" ? expiresAt.toMillis() : Number(expiresAt || 0);
  return !millis || millis <= now;
}
module.exports = { normalizeOtpEmail, emailOtpKey, generateEmailOtp, hashEmailOtp, emailOtpExpired };
