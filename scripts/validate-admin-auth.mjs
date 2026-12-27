import fs from "node:fs";
import assert from "node:assert/strict";

const functions = fs.readFileSync("functions/index.js", "utf8");
const policy = fs.readFileSync("functions/admin-policy.js", "utf8");
const adminPage = fs.readFileSync("admin.html", "utf8");
const firebase = fs.readFileSync("js/firebase.js", "utf8");
const dashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");
const firebaseConfig = JSON.parse(fs.readFileSync("firebase.json", "utf8"));

assert.match(functions, /defineSecret\("ADMIN_EMAIL_ALLOWLIST"\)/, "Admin allowlist must be stored as a private Secret Manager secret");
assert.match(functions, /isGoogleVerified\(request\.auth, email\)/, "Admin activation must use the Google verification policy");
assert.match(policy, /email_verified === true/, "Admin activation must require a verified email");
assert.match(policy, /sign_in_provider === "google\.com"/, "Admin activation must require a fresh Google sign-in");
assert.match(policy, /identities.*google\.com/, "Admin activation must verify a linked Google identity");
assert.match(functions, /setCustomUserClaims\(uid, buildAdminClaims\(user\.customClaims, email\)\)/, "Only trusted backend code may grant the Admin claim");
assert.match(policy, /providerId === "google\.com"/, "Admin account must retain the approved Google provider");
assert.match(policy, /providerId === "password"/, "Admin account must have its personal password provider");
assert.match(adminPage, /Your email is not registered as an admin\./, "Unapproved email message must remain exact");
assert.match(adminPage, /signInWithPopup\(provider\)/, "Admin enrollment must use Google Sign-In");
assert.match(adminPage, /linkWithCredential\(credential\)/, "Admin password must be linked to the verified Google UID");
assert.match(adminPage, /sendPasswordResetEmail\(/, "Forgot password must use Firebase email reset link");
assert.match(firebase, /window\.__ksAdminEnrollmentPending === true/, "Admin enrollment must not start a customer trial");
assert.match(firebase, /14\*24\*60\*60\*1000/, "Ordinary customer 14-day trial must remain unchanged");
assert.match(dashboard, /id="ksAdminEntry"/, "Dashboard floating Admin entry point is missing");
assert.doesNotMatch(dashboard, /DEV_MODE|claims\?\.admin/, "No cached role or trial bypass in the dashboard");
assert.match(firebase, /result\?\.uid === user\.uid && result\.admin === true/, "Require the current UID and an admin decision");
assert.match(firebase, /result\.writeLease === true &&\s*result\.entitlementSource === "live-admin-allowlist"/, "Require the live allowlist and an issued lease");
assert.match(firebase, /await authorizeWorkspace\(user, data, active\)[\s\S]*?await cloudPullAll\(\)/, "Gate book reads on authorization");
assert.equal(firebaseConfig.functions?.runtime, "nodejs22", "Cloud Functions runtime must remain Node.js 22");

console.log("KharchaSaathi Admin authentication source checks passed.");
