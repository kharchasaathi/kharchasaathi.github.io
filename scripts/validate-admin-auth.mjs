import fs from "node:fs";
import assert from "node:assert/strict";

const worker = fs.readFileSync("cloudflare/admin-auth/src/index.js", "utf8");
const identity = fs.readFileSync("cloudflare/admin-auth/src/firebase-identity.js", "utf8");
const workerTests = fs.readFileSync("cloudflare/admin-auth/test/index.test.js", "utf8");
const adminPage = fs.readFileSync("admin.html", "utf8");
const firebase = fs.readFileSync("js/firebase.js", "utf8");
const dashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");

assert.match(worker, /ADMIN_ALLOWLIST/);
assert.match(identity, /securetoken@system\.gserviceaccount\.com/);
assert.match(identity, /crypto\.subtle\.verify/);
assert.match(identity, /claims\.aud !== FIREBASE_PROJECT_ID/);
assert.match(identity, /claims\.iss !== FIREBASE_ISSUER/);
assert.match(worker, /hasVerifiedGoogleIdentity\(claims\)/);
assert.match(worker, /lifetimeFree: true/);
assert.match(worker, /const eligible = await isInvited\(env, email\)/);
assert.match(worker, /isAllowedAdmin\(env, email, claims\.sub\)/);
assert.match(worker, /=== "enabled:" \+ uid/);
assert.match(workerTests, /deleting a KV key revokes access/);
assert.match(workerTests, /requires a verified linked Google identity/);
const link = fs.readFileSync("js/admin-invitation.js","utf8");
assert.doesNotMatch(adminPage,/Check invitation|\/invitation|signInWithPopup/);
assert.match(link,/Authorization:"Bearer "\+token/);
assert.match(link,/result\.verified===true && result\.eligible===true/);
assert.match(worker,/verifiedInvitationEmail\(request.headers.get\("Authorization"\)\)/);
assert.match(adminPage, /linkWithCredential\(credential\)/);
assert.match(adminPage, /sendPasswordResetEmail\(/);
assert.match(adminPage, /Already registered\? Login with password/);
assert.match(adminPage, /I have an invitation/);
assert.match(adminPage, /Create your password/);
assert.match(adminPage, /id="forgotLink"/);
assert.match(adminPage, /auth\.signInWithEmailAndPassword\(email,password\)/);
assert.match(adminPage, /Google verification is not required again/);
assert.match(adminPage, /await window\.ksEnsureRestrictedProfile\(user\)/);
assert.doesNotMatch(adminPage, /subscriptionExempt|accountType|adminAccessSource|adminAccessVerifiedAt/);
assert.doesNotMatch(firebase, /accountData\.(plan|accountType|trialEndsAt|subscriptionActive|subscriptionExempt)/);
assert.match(firebase, /accountData\.trialStartedAt = firebase\.firestore\.FieldValue\.serverTimestamp\(\)/);
assert.doesNotMatch(adminPage, /functions\(\)\.httpsCallable/);
assert.match(firebase, /window\.__ksAdminEnrollmentPending === true/);
assert.match(firebase, /14\*24\*60\*60\*1000/);
assert.match(firebase, /fetch\("\/api\/admin-auth\/authorize"/);
assert.match(firebase, /window\.setInterval\(recheckLiveAdmin, 60 \* 1000\)/);
assert.match(firebase, /visibilitychange/);
assert.match(firebase, /profile\.accountType === "admin"/);
for (const page of [dashboard,fs.readFileSync("tools/daily-ledger.html","utf8")]) {
  assert.match(page, /<body[^>]* inert>/);
  assert.match(page, /currency\.js[\s\S]+firebase\.js/);
}
assert.match(firebase,/await authorizeWorkspace[\s\S]+await window\.KSMoney\.load[\s\S]+await cloudPullAll/);
assert.doesNotMatch(dashboard+firebase, /DEV_MODE\s*=\s*true/);
assert.match(firebase, /Free trial expired\. Please subscribe\./);

console.log("KharchaSaathi Spark-compatible Admin authorization source checks passed.");
