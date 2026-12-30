// Existing CI entry point. The live signup method is a Firebase verification link.
import fs from "node:fs";
import {execFileSync,spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import vm from "node:vm";
import {join} from "node:path";

const read=path=>fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("js/firebase.js");
const client=read("js/email-code.js");
const signup=read("signup.html"), verify=read("verify-email.html");
assert.doesNotMatch(signup+verify,/httpsCallable|firebase-functions|phoneOtp|emailOtp|verificationChannel/);
// Phase 03 registers by email. The optional Phase 04 channel must never
// activate through client hints or an undelivered email.
const registration=source.match(/window\.fsSignUp\s*=[\s\S]*?\n};/);
assert.ok(registration,"Missing signup function");
const identityPages=[signup,verify,read("login.html"),read("reset-password.html"),client,registration[0]].join("\n");
assert.doesNotMatch(identityPages,/sendPhoneOtp|verifyPhoneOtp|[Ww]hats[Aa]pp|[Pp]honeAuthProvider|signInWithPhoneNumber|phoneVerified|type=["']tel["']|graph\.facebook\.com|sms:/i);
assert.match(source,/db\.collection\("users"\)\.doc\(user\.uid\)/);
assert.match(read("firestore.rules"),/request\.auth\.uid == uid/);
assert.match(read("firestore.rules"),/function startTrial[\s\S]*?request\.auth\.token\.email_verified == true/);
console.log("Email-only registration and UID ownership checks passed.");
assert.doesNotMatch(source,/user\.delete\(|deleteUser\(|httpsCallable/);
assert.doesNotMatch(read("login.html"),/pwEl\.value\.trim/);
assert.match(source,/protectedPage && user.emailVerified[\s\S]*?await ensureUserDoc\(user\)/);

function page(path,html,{mode="",search="",verified=false,enable=false,origin="https://kharchasaathi.in"}={}){
  let confirmed=false;
  const requests=[];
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
      if(confirmed)user.emailVerified=true;
      if(mode==="verified" || mode==="refresh" || mode==="stale") user.emailVerified=true;
      if(mode==="stale")auth.currentUser={...user};
    },
    async getIdTokenResult(fresh){
      calls.push("claims");
      return {claims:{email_verified:fresh && mode!=="unconfirmed",email:user.email,sub:mode.includes("mismatch")?"another":user.uid}};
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
    firebase:{apps:[{}],auth:()=>auth},location:{origin,pathname:path,search,replace:url=>redirects.push(url)},
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms;},clearTimeout:key=>timers.delete(key)};
  w.AbortController=AbortController;
  w.fetch=async (url,opt)=>{
    requests.push({url,opt});
    if(mode==="lost")throw Error("offline");
    if(mode==="changed")auth.currentUser={...user};
    if(mode==="limited")return Response.json({ok:false},{status:429});
    if(url.endsWith("/verify")){
      if(JSON.parse(opt.body).otp!=="012345")return Response.json({ok:false},{status:400});
      confirmed=mode!=="stale-server";
      if(mode.startsWith("reply-lost"))throw Error("offline");
      if(mode==="applied-unconfirmed")return Response.json({ok:false},{status:503});
    }
    return Response.json({ok:true});
  };
  w.window=w;
  vm.createContext(w);
  vm.runInContext(enable?client.replace("const released = false;","const released = true;"):client,w);
  vm.runInContext(source,w);
  vm.runInContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],w);
  assert.equal(w.db,undefined);
  return {w,nodes,auth,calls,redirects,timers,requests};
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

// Run the real login page script with the OTP path on and off. Neither a
// stale sign-in nor a change while saving the language may open the dashboard.
for(const enable of [false,true]){
  for(const scenario of ["verified","pending","changed","late-change","failed"]){
    const nodes={email:{value:" fixture@example.test "},password:{value:" spaced secret "},
      togglePw:{},msg:{style:{}},loginForm:{addEventListener(name,fn){this.submit=fn;}}};
    const routes=[];
    const user={emailVerified:scenario!=="pending"};
    const w={location:{origin:"https://kharchasaathi.in",replace:path=>routes.push(path)},
      document:{addEventListener(event,fn){fn();},querySelector:id=>nodes[id.slice(1)]},
      auth:{async signInWithEmailAndPassword(mail,password){
        if(scenario==="failed")throw Error("no session");
        assert.equal(mail,"fixture@example.test");
        assert.equal(password," spaced secret ");
        this.currentUser=scenario==="changed"?{...user}:user;
        return {user};
      }},
      KSLanguage:{async saveChoice(){if(scenario==="late-change")w.auth.currentUser=null;}}};
    w.window=w;
    vm.createContext(w);
    vm.runInContext(enable?client.replace("const released = false;","const released = true;"):client,w);
    vm.runInContext(read("login.html").match(/<script>([\s\S]+?)<\/script>/)[1],w);
    await nodes.loginForm.submit(submit);
    const destination={verified:"/tools/business-dashboard.html",pending:"/verify-email.html"}[scenario];
    assert.deepEqual(routes,destination?[destination]:[],scenario);
    assert.equal(Boolean(nodes.msg.textContent.match(/Login failed/)),scenario==="failed");
  }
}
console.log("Password login redirects and account changes passed with either email-code setting.");

const revision=createHash("sha256").update(client).digest("hex").slice(0,12);
for(const html of [signup,verify])assert.ok(html.includes('/js/email-code.js?v='+revision+'"'));
assert.doesNotMatch(client,/localStorage|sessionStorage|URLSearchParams|innerHTML|console\./);
for(const enabled of [false,true]){
  const {nodes,requests}=page("/verify-email.html",verify,{enable:enabled,origin:enabled?"https://unapproved.test":undefined,search:"?code=1&enable=1"});
  assert.equal(nodes.codeForm.hidden,true);
  await nodes.sendDigits.onclick();
  assert.equal(requests.length,0);
}
for(const mode of ["ok","lost","limited","changed"]){
  const {nodes,calls,redirects,requests}=page("/signup.html",signup,{mode,enable:true});
  nodes.email.value="fixture@example.test";
  nodes.password.value=" sample ";
  await Promise.all([nodes.signupForm.onsubmit(submit),nodes.signupForm.onsubmit(submit)]);
  assert.equal(requests.length,1);
  const [{url,opt}]=requests;
  assert.equal(url,"/api/email-otp/send");
  assert.equal(opt.body,"{}");
  assert.equal(opt.redirect,"error");
  assert.equal(opt.credentials,"omit");
  assert.equal(opt.headers.Authorization,"Bearer fixture");
  assert.ok(!calls.includes("mail"));
  assert.deepEqual(redirects,mode==="changed"?[]:[mode==="ok"?"/verify-email.html?code=1":"/verify-email.html?retryCode=1"]);
}
// Provider acceptance is not proof of inbox receipt. A full mailbox, an
// ambiguous response or a rate limit must not dispatch on a second channel.
for(const mode of ["ok","lost","limited"]){
  const {nodes,auth,calls,requests,redirects}=page("/verify-email.html",verify,{
    enable:true,mode,search:"?channel=whatsapp&phoneVerified=true&verified=1"
  });
  const original=auth.currentUser;
  assert.equal(requests.length,0);
  await Promise.all([nodes.sendDigits.onclick(),nodes.sendDigits.onclick()]);
  await nodes.checkBtn.onclick();
  assert.deepEqual(requests.map(r=>[r.url,r.opt.body]),[["/api/email-otp/send","{}"]],mode);
  assert.equal(calls.includes("mail"),false);
  assert.equal(auth.currentUser,original);
  assert.equal(original.emailVerified,false);
  assert.deepEqual(redirects,[],mode);
}
console.log("Missing email preserves the pending UID without automatic fallback or access.");
for(const mode of ["ok","lost","changed","stale-server","mismatch","unconfirmed","incorrect"]){
  const {nodes,redirects,requests}=page("/verify-email.html",verify,{mode,enable:true,search:"?code=1&verified=1"});
  assert.equal(nodes.codeForm.hidden,false);
  assert.equal(nodes.sendDigits.disabled,true);
  nodes.digits.value="123";
  await nodes.codeForm.onsubmit(submit);
  assert.equal(requests.length,0);
  assert.equal(redirects.length,0);
  nodes.digits.value=mode==="incorrect"?"999999":"012345";
  await Promise.all([nodes.codeForm.onsubmit(submit),nodes.codeForm.onsubmit(submit)]);
  assert.equal(requests.length,1);
  assert.equal(requests[0].url,"/api/email-otp/verify");
  assert.deepEqual(JSON.parse(requests[0].opt.body),{otp:mode==="incorrect"?"999999":"012345"});
  assert.deepEqual(redirects,mode==="ok"?["/tools/business-dashboard.html"]:[],mode);
}
for(const mode of ["reply-lost","applied-unconfirmed","reply-lost-mismatch","lost","incorrect"]){
  const {nodes,calls,requests,redirects}=page("/verify-email.html",verify,{mode,enable:true});
  nodes.digits.value=mode==="incorrect"?"000000":"012345";
  await nodes.codeForm.onsubmit(submit);
  assert.equal(requests.length,1,mode);
  assert.equal(nodes.digits.value,"",mode);
  assert.equal(calls.filter(x=>x==="reload").length,mode==="incorrect"?1:2,mode);
  assert.equal(calls.includes("mail"),false);
  const ok=mode==="reply-lost" || mode==="applied-unconfirmed";
  assert.deepEqual(redirects,ok?["/tools/business-dashboard.html"]:[],mode);
  if(!ok && mode!=="incorrect")assert.equal(nodes.linkHelp.open,true);
}
console.log("Six-digit pilot, origin restrictions, session changes, lost verification replies and link fallback passed.");
execFileSync(process.execPath,["--test","workers/email-otp/test/worker.test.mjs"],{stdio:"inherit"});
// The existing business validation job already installs the Firebase CLI and web SDK.
if(process.env.GITHUB_ACTIONS==="true" || process.env.KS_AUTH_EMULATOR==="1"){
  execFileSync("python3",["workers/email-otp/test/iam_setup_test.py"],{stdio:"inherit"});
  if(process.env.GITHUB_ACTIONS==="true"){
    // Exercise the owner command from clean sources without any deployment
    // credential or the dependencies installed with lifecycle scripts earlier.
    const copy=fs.mkdtempSync(join(process.cwd(),".otp-offline-"));
    try{
      fs.copyFileSync("package.json",join(copy,"package.json"));
      const target=join(copy,"workers","email-otp");
      fs.mkdirSync(target,{recursive:true});
      for(const file of ["src","owner-pilot.sh","private-stage.py","iam-setup.py","wrangler.toml"]){
        fs.cpSync(join("workers/email-otp",file),join(target,file),{recursive:true});
      }
      const result=execFileSync("bash",["workers/email-otp/owner-pilot.sh"],{
        cwd:copy,encoding:"utf8",timeout:120000,stdio:["ignore","pipe","pipe"],
        env:{PATH:process.env.PATH,HOME:copy,CI:"true",npm_config_prefer_offline:"true",
          npm_config_cache:join(process.env.HOME,".npm")}
      });
      assert.match(result,/Wrangler dry run passed for private staging\./);
      console.log("Clean owner launcher with installation scripts disabled and Wrangler dry run passed.");
    }finally{
      fs.rmSync(copy,{recursive:true,force:true});
    }
  }else{
    execFileSync("python3",["workers/email-otp/private-stage.py","offline"],{stdio:"inherit"});
  }
  execFileSync(process.execPath,["workers/email-otp/test/binding-harness.mjs"],{
    stdio:"inherit",timeout:60000,env:{...process.env,WRANGLER_SEND_METRICS:"false"}
  });
  // The CLI prints local action links even when the test does not log them.
  // Publish only known test outcomes or source locations, including on error.
  const result=spawnSync("firebase",["emulators:exec","--config","workers/email-otp/test/firebase.json",
    "--project","demo-ks-email-otp","--only","auth","node workers/email-otp/test/auth-emulator.mjs"],
    {encoding:"utf8",stdio:["ignore","pipe","pipe"]});
  const output=(result.stdout||"")+"\n"+(result.stderr||"");
  if(result.status!==0 || !output.includes("Demo Worker and Auth integration passed.") ||
     !output.includes("Demo approved mailbox, first account and duplicate protection passed.") ||
     !output.includes("Demo private recovery confirmed without a second send.") ||
     !output.includes("Demo password recovery and Google sign-in passed.")){
    const lines=[...new Set(output.match(/auth-emulator\.mjs:\d+:\d+/g)||[])];
    throw Error("Demo Auth tests failed (exit "+result.status+"). "+lines.join(", "));
  }
  console.log("Demo password sign-in, single-use password reset and simulated Google provider passed.");
  console.log("Demo Auth lifecycle and Worker integration passed.");
  console.log("Demo approved mailbox, first account and duplicate protection passed.");
  console.log("Demo private recovery confirmed without a second send.");
}
