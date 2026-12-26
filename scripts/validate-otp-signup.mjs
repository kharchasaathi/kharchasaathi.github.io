import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("../signup.html", import.meta.url), "utf8");
const firebaseAuth = readFileSync(new URL("../js/firebase.js", import.meta.url), "utf8");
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

const config=readFileSync(new URL("../js/email-otp-config.js",import.meta.url),"utf8");
assert.match(html,/src="\/js\/email-otp-config\.js"/);
assert.match(config,/const approvedOrigin = ""/);
assert.match(config,/KS_WHATSAPP_OTP_ENABLED = false/);
assert.doesNotMatch(controller,/httpsCallable\(["'](?:send|verify)EmailOtp/);
assert.doesNotMatch(firebaseAuth,/httpsCallable\(["']claimVerifiedEmail/);
assert.match(controller,/["']\/send["']/);
assert.match(controller,/["']\/verify["']/);
assert.match(controller,/claimProof=result\.claimProof/);
assert.match(firebaseAuth,/endpoint\+"\/claim"/);
assert.match(firebaseAuth,/JSON\.stringify\(\{claimProof\}\)/);
assert.match(firebaseAuth,/user\.emailVerified!==true/);
assert.match(controller,/httpsCallable\(["']sendPhoneOtp["']\)/);
assert.match(controller,/httpsCallable\(["']verifyPhoneOtp["']\)/);
assert.match(firebaseAuth,/claims\?\.phoneVerified === true/);
assert.match(firebaseAuth,/Boolean\(verifiedEmail\) === Boolean\(verifiedPhone\)/);
assert.doesNotMatch(firebaseAuth,/await user\.delete\(|await user\.sendEmailVerification\(/);
assert.ok(firebaseAuth.lastIndexOf("await ensureUserDoc(user)") > firebaseAuth.lastIndexOf("await user.getIdToken(true)"));
console.log("Worker delivery, verification, claim, account refresh and disabled-provider gates passed.");
