import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
function page(file,auth,fetch){
  const html=readFileSync(file,"utf8");
  const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{value:"",style:{},checkValidity:()=>true,
    addEventListener(type,fn){this[type]=fn;}}]));
  const el=id=>nodes.get(id);
  const authApi=()=>auth;
  authApi.GoogleAuthProvider=class {setCustomParameters(){}};
  authApi.EmailAuthProvider={credential:(email,password)=>({email,password})};
  const calls=[];
  const context=vm.createContext({auth,fetch,location:{pathname:"/"+file,origin:"https://app.test"},
    firebase:{apps:[{}],auth:authApi},console:{log(){},warn(){}},AbortSignal,
    document:{getElementById:el,querySelector:s=>el(s.slice(1)),addEventListener:(_,cb)=>cb()},
    ksEnsureRestrictedProfile:async user=>calls.push(user.uid),
    clearTimeout(){},setTimeout(fn){fn();},addEventListener(){}});
  context.window=context;
  if(file==="reset-password.html"){
    for(const f of ["js/firebase.js","js/login-utils.js"])vm.runInContext(readFileSync(f,"utf8"),context);
  }
  for(const [,code] of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi))vm.runInContext(code,context);
  return {el,context,calls};
}
test("password reset initializes with the supplied Auth SDK and discloses no account membership",async()=>{
  const states=[];
  for(const exists of [true,false]){
    const auth={onAuthStateChanged(){},sendPasswordResetEmail:async()=>{if(!exists)throw Object.assign(Error("private error"),{code:"auth/user-not-found"});}};
    const {el}=page("reset-password.html",auth);
    el("email").value="user@example.test";
    await el("resetBtn").click();
    states.push(el("msg").textContent);
    assert.match(states.at(-1),/If .*account/i);
  }
  assert.equal(states[0],states[1]);
});
test("admin invitation, Google linking and authorization retain exactly the signed-in UID",async()=>{
  const account={uid:"uid-A",email:"admin@example.test",emailVerified:true,reload:async()=>{},getIdToken:async()=>"fixture"};
  let linked;
  account.linkWithCredential=async c=>{linked=c;return {user:account};};
  const auth={currentUser:account,signInWithPopup:async()=>({user:account})};
  const {el,context,calls}=page("admin.html",auth,async(url,options)=>{
    assert.equal(options.redirect,"error");
    if(url.endsWith("/invitation"))return Response.json({eligible:true});
    return Response.json({uid:"uid-A",admin:true,lifetimeFree:true,entitlementSource:"live-admin-allowlist"});
  });
  el("inviteEmail").value=account.email;await el("checkBtn").onclick();
  await el("googleBtn").onclick();
  el("newPassword").value=el("confirmPassword").value="  local-only-fixture  ";
  await el("createBtn").onclick();
  assert.equal(linked.email,account.email);
  assert.equal(linked.password,"  local-only-fixture  ");
  assert.deepEqual(calls,["uid-A"]);assert.equal(context.location.href,"/tools/business-dashboard.html");
});
test("a stale admin response cannot sign out a replacement account",async()=>{
  let exits=0;
  const user={uid:"uid-A",getIdToken:async()=>"fixture"};
  const auth={currentUser:user,signInWithEmailAndPassword:async()=>({user}),signOut:async()=>{exits++;}};
  const {el,context,calls}=page("admin.html",auth,async()=>{
    auth.currentUser={uid:"uid-B"};return Response.json({uid:"uid-A",admin:true,lifetimeFree:true,entitlementSource:"live-admin-allowlist"});
  });
  el("loginEmail").value="admin@example.test";el("loginPassword").value="temporary";
  await el("loginBtn").onclick();
  assert.equal(exits,0);assert.deepEqual(calls,[]);assert.equal(context.location.href,undefined);
});
test("admin login and recovery never display provider errors or reveal unknown accounts",async()=>{
  const auth={signInWithEmailAndPassword:async()=>{throw Error("private error");},
    sendPasswordResetEmail:async()=>{throw Object.assign(Error("private error"),{code:"auth/user-not-found"});}};
  const {el}=page("admin.html",auth);
  el("loginEmail").value="admin@example.test";el("loginPassword").value="temporary";
  await el("loginBtn").onclick();assert.doesNotMatch(el("msg").textContent,/private error/);
  await el("forgotLink").onclick({preventDefault(){}});
  const first=el("msg").textContent;
  auth.sendPasswordResetEmail=async()=>{};
  await el("forgotLink").onclick({preventDefault(){}});
  assert.equal(first,el("msg").textContent);
});
test("customer login preserves password spaces and returns a generic failure",async()=>{
  let passed;
  const {el}=page("login.html",{signInWithEmailAndPassword:async(e,p)=>{passed=p;throw Error("private error");}});
  el("email").value="test@example.test";el("password").value="  local fixture  ";
  await el("loginForm").submit({preventDefault(){}});
  assert.equal(passed,"  local fixture  ");assert.doesNotMatch(el("msg").textContent,/private error/);
});
test("legacy signup helper cannot create accounts on an unverified channel",async()=>{
  const auth={onAuthStateChanged(){},createUserWithEmailAndPassword:()=>assert.fail("unexpected creation")};
  const {context}=page("reset-password.html",auth);
  assert.equal((await context.signupUser("person@example.test","fixture")).success,false);
});

test("a linked invitation awaiting owner approval clears the session and creates no profile",async()=>{
  let exits=0;
  const user={uid:"invited",email:"invited@example.test",emailVerified:true,reload:async()=>{},
    getIdToken:async()=>"fixture",linkWithCredential:async()=>({user})};
  const auth={currentUser:user,signInWithPopup:async()=>({user}),signOut:async()=>{exits++;auth.currentUser=null;}};
  const {el,context,calls}=page("admin.html",auth,async url=>url.endsWith("/invitation")?
    Response.json({eligible:true}):Response.json({error:"private provider details"},{status:403}));
  el("inviteEmail").value=user.email;
  await el("checkBtn").onclick();
  await el("googleBtn").onclick();
  el("newPassword").value=el("confirmPassword").value="local-only-fixture";
  await el("createBtn").onclick();
  assert.equal(exits,1);
  assert.equal(auth.currentUser,null);
  assert.deepEqual(calls,[]);
  assert.equal(context.location.href,undefined);
  assert.equal(context.__ksAdminEnrollmentPending,false);
  assert.equal(el("loginPanel").hidden,false);
  assert.equal(el("newPassword").value,"");
  assert.equal(el("confirmPassword").value,"");
  assert.match(el("msg").textContent,/owner/i);
  assert.doesNotMatch(el("msg").textContent,/private|invited@example/i);
});

test("late Admin approval cannot provision a replacement session even for the same UID",async()=>{
  const old={uid:"admin-session",getIdToken:async()=>"fixture"};
  const replacement={...old};
  let exits=0;
  const auth={currentUser:old,signInWithEmailAndPassword:async()=>({user:old}),signOut:async()=>{exits++;}};
  const {el,calls,context}=page("admin.html",auth,async()=>{
    auth.currentUser=replacement;
    return Response.json({uid:old.uid,admin:true,lifetimeFree:true,entitlementSource:"live-admin-allowlist"});
  });
  el("loginEmail").value="manager@example.test";el("loginPassword").value="local-only";
  await el("loginBtn").onclick();
  assert.equal(auth.currentUser,replacement);
  assert.equal(exits,0);
  assert.deepEqual(calls,[]);
  assert.equal(context.location.href,undefined);
});

async function shopLink(){
  const email="manager@example.test",uid="ShopAccountA",original={uid:"current-session"};
  const main={currentUser:original};
  const state={links:0,cleanup:0,checks:0,allow:true,loads:0};
  const p=page("admin.html",main,async(url,options)=>{
    assert.equal(url,"/api/admin-auth/invitation");
    assert.equal(options.redirect,"error");
    assert.deepEqual(JSON.parse(options.body),{email});
    state.checks++;
    return Response.json({eligible:state.allow});
  });
  const {el,context:c}=p;
  const user={uid,email,emailVerified:true,providerData:[{providerId:"password",email}],
    reload:async()=>{},
    async linkWithCredential(credential){
      state.links++;
      assert.deepEqual(credential,{token:state.issued});
      if(state.conflict)throw Object.assign(Error("private details"),{code:"auth/credential-already-in-use"});
      if(!state.missing)user.providerData.push({providerId:"google.com",uid:"google-id",email});
      return {user};
    }};
  const isolated={currentUser:null,setPersistence:async mode=>{assert.equal(mode,"none");state.memory=true;},
    signInWithEmailAndPassword:async(e,pwd)=>{
      assert.equal(state.memory,true);
      assert.equal(e,email);
      assert.equal(pwd,"  fixture with spaces  ");
      isolated.currentUser=user;
      return {user};
    },signOut:async()=>{isolated.currentUser=null;}};
  c.crypto=crypto;c.atob=atob;c.TextDecoder=TextDecoder;
  c.location.origin="https://kharchasaathi.in";
  c.firebase.app=()=>({options:{projectId:"kharchasaathi-main"}});
  c.firebase.initializeApp=(opts,name)=>{
    assert.equal(opts.projectId,"kharchasaathi-main");
    assert.ok(name && name!=="[DEFAULT]");
    return {auth:()=>isolated,delete:async()=>{state.cleanup++;}};
  };
  c.firebase.auth.Auth={Persistence:{NONE:"none"}};
  c.firebase.auth.GoogleAuthProvider.credential=token=>({token});
  c.setTimeout=fn=>{state.timeout=fn;return 1;};
  c.document.createElement=tag=>{assert.equal(tag,"script");return {};};
  c.document.head={appendChild:s=>{
    assert.equal(s.src,"https://accounts.google.com/gsi/client");
    state.loads++;
    c.google={accounts:{id:{initialize:o=>{state.options=o;},renderButton:()=>{state.ready=true;}}}};
    s.onload();
  }};
  vm.runInContext(readFileSync("js/admin-link.js","utf8"),c);
  el("linkGoogle").replaceChildren=()=>{};
  el("inviteEmail").value=email;
  await el("checkBtn").onclick();
  await el("existingShopBtn").onclick();
  async function start(){
    el("linkUid").value=uid;
    el("linkPassword").value="  fixture with spaces  ";
    await el("verifyShopBtn").onclick();
    assert.equal(el("linkPassword").value,"");
    assert.equal(el("linkUid").value,"");
  }
  async function finish(change={}){
    const {nonce,client_id,callback}=state.options;
    const body={nonce,aud:client_id,iss:"https://accounts.google.com",sub:"google-id",email,
      email_verified:true,exp:Math.floor(Date.now()/1000)+60,...change};
    state.issued="synthetic."+Buffer.from(JSON.stringify(body)).toString("base64url")+".fixture";
    await callback({credential:state.issued});
  }
  function safe(){
    assert.equal(main.currentUser,original);
    assert.equal(isolated.currentUser,null);
    assert.equal(state.cleanup,1);
    assert.deepEqual(p.calls,[]);
    assert.equal(c.location.href,undefined);
    assert.doesNotMatch(el("msg").textContent,/private details|manager@|ShopAccountA|synthetic/);
  }
  return {...p,user,state,isolated,start,finish,safe};
}

test("existing shop links only once in temporary Auth without authorizing or creating a profile",async()=>{
  const a=await shopLink();
  await a.start();
  assert.equal(a.state.ready,true);
  await a.finish();
  assert.equal(a.state.checks,2);
  assert.equal(a.state.links,1);
  assert.match(a.el("msg").textContent,/linked/i);
  await a.finish();
  assert.equal(a.state.links,1);
  a.safe();
});
test("same email on another UID, wrong provider and tenant never open Google",async()=>{
  for(const variant of [{uid:"shopaccounta"},{email:"other@example.test"},{tenantId:"nondefault"},
    {providerData:[]},{providerData:[{providerId:"password",email:"manager@example.test"},{providerId:"google.com"}]}]){
    const a=await shopLink();
    Object.assign(a.user,variant);
    await a.start();
    assert.equal(a.state.loads,0);
    assert.equal(a.state.links,0);
    a.safe();
  }
});
test("mismatched or unverified Google account, stale response and wrong client stop before linking",async()=>{
  for(const mismatch of [{email:"other@example.test"},{email_verified:false},{aud:"other"},{nonce:"different"},
      {exp:1},{iss:"https://example.test"},{sub:""}]){
    const a=await shopLink();
    await a.start();await a.finish(mismatch);
    assert.equal(a.state.links,0);
    a.safe();
  }
});
test("cancel, expired check, session replacement, withdrawn invitation and provider conflicts grant nothing",async()=>{
  for(const mode of ["cancel","expire","swap","revoked","conflict","missing"]){
    const a=await shopLink();
    await a.start();
    if(mode==="cancel")await a.el("cancelLinkBtn").onclick();
    if(mode==="expire")await a.state.timeout();
    if(mode==="swap")a.isolated.currentUser={...a.user};
    if(mode==="revoked")a.state.allow=false;
    a.state.conflict=mode==="conflict";a.state.missing=mode==="missing";
    await a.finish();
    assert.equal(a.state.links,["conflict","missing"].includes(mode)?1:0,mode);
    assert.doesNotMatch(a.el("msg").textContent,/successfully linked/i);
    a.safe();
  }
});
