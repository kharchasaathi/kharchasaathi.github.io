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
// The Spark page can inspect the current session only. It cannot enroll,
// look up an email, request a write lease or trust a stored role.
assert.doesNotMatch(adminPage,/httpsCallable|firebase-functions|inviteEmail|claimVerified|<input|X-KS-Write-Lease|signInWithPopup|linkWithCredential|localStorage/);
assert.match(adminPage,/href="\/reset-password.html"/);
assert.match(fs.readFileSync("js/login-utils.js","utf8"),/await a.sendPasswordResetEmail\(email\)/);
const script=adminPage.match(/<script>([\s\S]+?)<\/script>/)[1];
for(const mode of ["signed-out","unverified","allowed","denied","offline","mismatched","stale","lease","cached","expired","signout"]){
  const nodes={}, events={}, requests=[];
  const el=id=>nodes[id]??={};
  const user={uid:"shop",emailVerified:mode!=="unverified",getIdToken:async fresh=>{
    assert.equal(fresh,true);
    if(mode==="expired")throw Error();
    return "fixture";
  }};
  const auth={currentUser:mode==="signed-out"?null:user,onAuthStateChanged(fn){this.notify=fn;fn(this.currentUser);}};
  const fetch=async(path,options)=>{
    requests.push(path);
    assert.equal(path,"/api/admin-auth/authorize");
    assert.equal(options.method,"POST");
    assert.equal(options.redirect,"error");
    assert.equal(options.credentials,"omit");
    assert.equal(options.cache,"no-store");
    assert.equal(options.body,undefined);
    assert.deepEqual(options.headers,{Authorization:"Bearer fixture"});
    if(mode==="offline")throw Error();
    if(mode==="stale") auth.notify(auth.currentUser={...user});
    return Response.json({uid:mode==="mismatched"?"other":user.uid,admin:true,lifetimeFree:true,
      writeLease:mode==="lease",entitlementSource:mode==="cached"?"legacy":"live-admin-allowlist"},
      {status:mode==="denied"?403:200});
  };
  let expire;
  new Function("window","auth","document","fetch","setTimeout","clearTimeout",script)(
    {auth,addEventListener:(name,fn)=>events[name]=fn},auth,{getElementById:el},fetch,fn=>{expire=fn;},()=>{});
  await el("checkBtn").onclick();
  assert.equal(requests.length,["signed-out","unverified","expired"].includes(mode)?0:1,mode);
  assert.equal(el("openShop").hidden,!["allowed","signout"].includes(mode),mode);
  if(mode==="allowed"){expire();assert.equal(el("openShop").hidden,true);}
  if(mode==="denied")assert.match(el("msg").textContent,/unavailable/);
  if(mode==="signout"){
    auth.notify(auth.currentUser=null);
    assert.equal(el("openShop").hidden,true);
    assert.equal(el("checkBtn").hidden,true);
  }
}
assert.match(firebase, /14\*24\*60\*60\*1000/, "Ordinary customer 14-day trial must remain unchanged");
assert.match(dashboard, /id="ksAdminEntry"/, "Dashboard floating Admin entry point is missing");
assert.doesNotMatch(dashboard, /DEV_MODE|claims\?\.admin/, "No cached role or trial bypass in the dashboard");
assert.match(firebase, /result\?\.uid === user\.uid && result\.admin === true/, "Require the current UID and an admin decision");
assert.match(firebase, /result\.writeLease === true &&\s*result\.entitlementSource === "live-admin-allowlist"/, "Require the live allowlist and an issued lease");
assert.match(firebase, /await authorizeWorkspace\(user, data, active\)[\s\S]*?await cloudPullAll\(\)/, "Gate book reads on authorization");
assert.equal(firebaseConfig.functions?.runtime, "nodejs22", "Cloud Functions runtime must remain Node.js 22");

console.log("KharchaSaathi Admin authentication source checks passed.");
