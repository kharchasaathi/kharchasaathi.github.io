import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../signup.html", import.meta.url), "utf8");
const firebaseAuth = readFileSync(new URL("../js/firebase.js", import.meta.url), "utf8");
const emailOtpConfig = readFileSync(new URL("../js/email-otp-config.js", import.meta.url), "utf8");
const requiredIds = [
  "email", "phone", "phonePanel", "sendOtpBtn", "phoneOtp", "verifyOtpBtn", "phoneMsg",
  "emailOtpPanel", "sendEmailOtpBtn", "emailOtp", "verifyEmailOtpBtn", "emailMsg",
  "password", "signupBtn", "pwEye", "msg"
];
for (const id of requiredIds) {
  assert.ok(html.includes('id="' + id + '"'), "Missing signup control: " + id);
}
assert.match(html, /name=["']verificationChannel["'][^>]*value=["']whatsapp["']/);
assert.match(html, /name=["']verificationChannel["'][^>]*value=["']email["'][^>]*checked/);
assert.match(html, /id=["']emailOtpPanel["'][^>]*hidden/);
assert.match(html, /<script src=["']\/js\/email-otp-config\.js["']><\/script>/,
  "Cloudflare Email OTP public endpoint configuration must be loaded by signup.");

const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(inlineScripts.length, "Signup page must contain its inline controller.");
for (const match of inlineScripts) {
  // Parse only; never execute browser code in CI.
  new Function(match[1]);
}
const controller = inlineScripts.map(x => x[1]).join("\n");
for (const match of controller.matchAll(/qs\(["']#([A-Za-z0-9_-]+)["']\)/g)) {
  assert.ok(requiredIds.includes(match[1]), "Untracked signup selector: #" + match[1]);
}

// Email OTP is served by the Cloudflare Worker + D1 backend, not Firebase
// callable functions. Keep the WhatsApp OTP callables unchanged.
assert.match(emailOtpConfig, /window\.KS_EMAIL_OTP_WORKER_URL\s*=/);
assert.match(controller, /endpoint\.replace\([^)]*\)\s*\+\s*["']\/send["']/ ,
  "Signup must call the Cloudflare Worker /send route.");
assert.match(controller, /endpoint\.replace\([^)]*\)\s*\+\s*["']\/verify["']/ ,
  "Signup must call the Cloudflare Worker /verify route.");
assert.match(firebaseAuth, /endpoint\.replace\([^)]*\)\s*\+\s*["']\/claim["']/ ,
  "Account creation must claim the verified D1 challenge through the Worker.");
assert.match(firebaseAuth, /claim\.emailVerified/,
  "Firebase Auth emailVerified must only be set after a successful Worker claim.");
assert.match(controller, /httpsCallable\(["']sendPhoneOtp["']\)/);
assert.match(controller, /httpsCallable\(["']verifyPhoneOtp["']\)/);
assert.match(firebaseAuth, /claims\?\.phoneVerified === true/);
assert.match(controller,/claimProof=result\.claimProof/);
assert.match(firebaseAuth,/JSON\.stringify\(\{claimProof\}\)/);
assert.doesNotMatch(firebaseAuth,/await user\.delete\(|await user\.sendEmailVerification\(/);
console.log("Signup Cloudflare Email OTP / WhatsApp OTP UI validation passed.");
assert.match(firebaseAuth, /Boolean\(verifiedEmail\) === Boolean\(verifiedPhone\)/);
assert.ok(firebaseAuth.lastIndexOf("await ensureUserDoc(user)") > firebaseAuth.lastIndexOf("await user.getIdToken(true)"));
assert.match(emailOtpConfig,/KS_WHATSAPP_OTP_ENABLED = false/);
