// Existing CI entry point. The live signup method is a Firebase verification link.
import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const read=path=>fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("js/firebase.js");
const signup=read("signup.html"), verify=read("verify-email.html");
assert.doesNotMatch(signup+verify,/httpsCallable|firebase-functions|phoneOtp|emailOtp|verificationChannel/);
assert.doesNotMatch(source,/user\.delete\(|deleteUser\(|httpsCallable/);
assert.doesNotMatch(read("login.html"),/pwEl\.value\.trim/);
assert.match(source,/protectedPage && user.emailVerified[\s\S]*?await ensureUserDoc\(user\)/);

function page(path,html,{mode="",search="",verified=false}={}){
  const nodes={}, calls=[], redirects=[], timers=new Map();
  for(const [,id] of html.matchAll(/ id="(\w+)"/g))
    nodes[id]={value:"",focus(){},checkValidity(){return true;}};
  const user={uid:"uid",email:"fixture@example.test",emailVerified:verified,
    async sendEmailVerification(){
      calls.push("mail");
      if(mode==="lost")throw Error("offline");
      if(mode==="switched")auth.currentUser={...user};
    },
    async reload(){
      calls.push("reload");
      if(mode==="verified" || mode==="refresh" || mode==="stale") user.emailVerified=true;
      if(mode==="stale")auth.currentUser={...user};
    },
    async getIdToken(fresh){
      calls.push(fresh?"fresh":"cached");
      if(mode==="refresh")throw Error("offline");
      return "fixture";
    }
  };
  const auth={
    currentUser:path==="/signup.html" && !verified?null:user,
    onAuthStateChanged(fn){this.notify=fn;fn(this.currentUser);},
    async signOut(){this.notify(this.currentUser=null);},
    async createUserWithEmailAndPassword(email,password){
      calls.push(["create",email,password]);
      if(mode==="duplicate") throw Error();
      this.notify(this.currentUser=user);
      return {user};
    }
  };
  const w={document:{getElementById:id=>nodes[id]},console:{log(){}},URLSearchParams,
    firebase:{apps:[{}],auth:()=>auth},location:{pathname:path,search,replace:url=>redirects.push(url)},
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms;},clearTimeout:key=>timers.delete(key)};
  w.window=w;
  vm.createContext(w);
  vm.runInContext(source,w);
  vm.runInContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],w);
  assert.equal(w.db,undefined);
  return {w,nodes,auth,calls,redirects,timers};
}
const submit={preventDefault(){}};
for(const mode of ["ok","lost","switched","duplicate","existing"]){
  const {w,nodes,auth,calls,redirects}=page("/signup.html",signup,{mode,verified:mode==="existing"});
  nodes.email.value="fixture@example.test";
  nodes.password.value=" sample ";
  await assert.rejects(w.fsSignUp(nodes.email.value,nodes.password.value,true,false));
  await Promise.all([nodes.signupForm.onsubmit(submit),nodes.signupForm.onsubmit(submit)]);
  const expected=mode==="existing"?[]:[["create",nodes.email.value," sample "]];
  if(mode!=="existing" && mode!=="duplicate")expected.push("mail");
  assert.deepEqual(calls,expected,mode);
  const next={existing:"/tools/business-dashboard.html",ok:"/verify-email.html?sent=1",lost:"/verify-email.html?retry=1"}[mode];
  assert.deepEqual(redirects,next?[next]:[],mode);
  assert.ok(!w.__ksSignupInProgress);
  if(mode==="lost")assert.equal(auth.currentUser.uid,"uid");
}
for(const mode of ["pending","verified","stale","refresh","lost"]){
  const {nodes,calls,auth,redirects,timers}=page("/verify-email.html",verify,{mode,search:"?sent=1&verified=true"});
  assert.equal(nodes.resendBtn.disabled,true);
  await nodes.checkBtn.onclick();
  assert.deepEqual(redirects,mode==="verified"?["/tools/business-dashboard.html"]:[],mode);
  assert.deepEqual(calls,["verified","refresh"].includes(mode)?["reload","fresh"]:["reload"]);
  if(mode==="pending" || mode==="lost"){
    timers.get(60000)();
    await Promise.all([nodes.resendBtn.onclick(),nodes.resendBtn.onclick()]);
    assert.deepEqual(calls,["reload","reload","mail"]);
    assert.equal(nodes.resendBtn.disabled,true);
    assert.equal(nodes.msg.textContent.includes("successfully"),mode==="pending");
    await nodes.logoutLink.onclick(submit);
    assert.equal(auth.currentUser,null);
    assert.deepEqual(redirects,["/login.html"]);
  }
}
for(const code of ["ok","auth/user-not-found","auth/network-request-failed"]){
  const window={auth:{async sendPasswordResetEmail(){if(code!=="ok")throw {code};}}};
  vm.runInNewContext(read("js/login-utils.js"),{window});
  const result=await window.resetPassword("fixture@example.test");
  assert.equal(result.success,code!=="auth/network-request-failed");
  assert.equal(result.error,undefined);
}
console.log("Spark signup, email verification, session and recovery checks passed.");
