import fs from "node:fs";
import assert from "node:assert/strict";

const worker = fs.readFileSync("cloudflare/admin-auth/src/index.js", "utf8");
const workerTests = fs.readFileSync("cloudflare/admin-auth/test/index.test.js", "utf8");
const adminPage = fs.readFileSync("admin.html", "utf8");
const firebase = fs.readFileSync("js/firebase.js", "utf8");
const dashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");

assert.match(worker, /ADMIN_ALLOWLIST/);
assert.match(worker, /securetoken@system\.gserviceaccount\.com/);
assert.match(worker, /crypto\.subtle\.verify/);
assert.match(worker, /claims\.aud !== FIREBASE_PROJECT_ID/);
assert.match(worker, /claims\.iss !== FIREBASE_ISSUER/);
assert.match(worker, /hasVerifiedGoogleIdentity\(claims\)/);
assert.match(worker, /lifetimeFree: true/);
assert.match(worker, /value === "enabled"/);
assert.match(workerTests, /deleting a KV key revokes access/);
assert.match(workerTests, /requires a verified linked Google identity/);
assert.match(adminPage, /Your email is not on the Admin allowlist/);
assert.match(adminPage, /fetch\(adminApi\+"\/invitation"/);
assert.match(adminPage, /linkWithCredential\(credential\)/);
assert.match(adminPage, /sendPasswordResetEmail\(/);
assert.match(adminPage, /adminAccessSource: "live-cloudflare-allowlist"/);
assert.doesNotMatch(adminPage, /functions\(\)\.httpsCallable/);
assert.match(firebase, /window\.__ksAdminEnrollmentPending === true/);
assert.match(firebase, /14\*24\*60\*60\*1000/);
assert.match(dashboard, /fetch\("\/api\/admin-auth\/authorize"/);
assert.match(dashboard, /window\.setInterval\(recheckLiveAdmin, 60 \* 1000\)/);
assert.match(dashboard, /visibilitychange/);
assert.match(dashboard, /data\.accountType === "admin"/);
assert.doesNotMatch(dashboard, /DEV_MODE\s*=\s*true/);
assert.match(dashboard, /Free trial expired\. Please subscribe\./);

console.log("KharchaSaathi Spark-compatible Admin authorization source checks passed.");
