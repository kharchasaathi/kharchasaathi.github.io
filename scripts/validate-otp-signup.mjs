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
assert.match(controller, /httpsCallable\(["']sendEmailOtp["']\)/);
assert.match(controller, /httpsCallable\(["']sendPhoneOtp["']\)/);
assert.match(controller, /httpsCallable\(["']verifyEmailOtp["']\)/);
assert.match(controller, /httpsCallable\(["']verifyPhoneOtp["']\)/);
assert.match(firebaseAuth, /claims\?\.phoneVerified === true/);
assert.match(firebaseAuth, /if\(verifiedPhone && auth\.currentUser===user && !user\.emailVerified\)await user\.sendEmailVerification\(\)/);
assert.doesNotMatch(firebaseAuth, /user\.delete\(|deleteUser\(/, "A lost response cannot roll back an account");
const signup=firebaseAuth.slice(firebaseAuth.indexOf("window.fsSignUp ="),firebaseAuth.indexOf("window.fsSendPasswordReset ="));
assert.ok(signup.startsWith("window.fsSignUp ="));
for (const mode of ["neither","both","denied","lost","phone","email"]){
  const calls=[], phone=mode==="phone"||mode==="both", email=mode!=="neither"&&mode!=="phone";
  const window={};
  const user={
    emailVerified:false,
    reload:async()=>{calls.push("reload");user.emailVerified=email;},
    getIdToken:async refresh=>{assert.equal(refresh,true);calls.push("refresh");},
    sendEmailVerification:async()=>calls.push("verify")
  };
  const auth={currentUser:user,createUserWithEmailAndPassword:async()=>{calls.push("create");return {user};},
    signOut:async()=>calls.push("exit")};
  const firebase={app:()=>({functions:()=>({httpsCallable:name=>async()=>{
    calls.push(name);
    return {data:{emailVerified:mode!=="denied",phoneVerified:phone}};
  }})})};
  const trial=async current=>{
    assert.equal(current,user);assert.equal(user.emailVerified,true);
    calls.push("trial");
    if(mode==="lost")throw Error("No receipt");
  };
  new Function("window","auth","firebase","ensureUserDoc",signup)(window,auth,firebase,trial);
  const submit=window.fsSignUp("fixture@example.test","fixture",phone,email);
  if(mode==="neither"||mode==="both"){
    await assert.rejects(submit,/one verification/);assert.deepEqual(calls,[]);
  }else if(mode==="denied"){
    await assert.rejects(submit,/could not be linked/);
    assert.deepEqual(calls,["create","claimVerifiedEmail","exit"]);
  }else{
    if(mode==="lost")await assert.rejects(submit,/No receipt/);else await submit;
    assert.deepEqual(calls,["create",phone?"claimVerifiedPhone":"claimVerifiedEmail","reload","refresh",
      phone?"verify":"trial",...(mode==="lost"?["exit"]:[])]);
  }
  assert.ok(!window.__ksSignupInProgress);
}
console.log("Signup Email/WhatsApp OTP UI validation passed.");
