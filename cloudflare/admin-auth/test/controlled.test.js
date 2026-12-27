import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {dashboardModule} from "../dashboard-module.mjs";

const base="https://kharchasaathi.in/api/admin-auth/";
const page=base+"shop-check";
const bundle=dashboardModule("admin-check");
const service=(await import("data:text/javascript;base64,"+Buffer.from(bundle).toString("base64"))).default;
const request=url=>service.fetch(new Request(url),{});
const html=await (await request(page)).text();
const js=await (await request(page+".js")).text();
const config={projectId:"kharchasaathi-main",authDomain:"kharchasaathi-main.firebaseapp.com",
  appId:"1:116390837159:web:a9c45a99d933849f4c9482",apiKey:"public-test"};
test("controlled build isolates setup, denies alternate hosts and forwards normal API traffic",async()=>{
  assert.doesNotMatch(dashboardModule("admin"),/shop-check|shopHtml|shopClient/);
  assert.match(html,/Run five safety checks/);
  assert.doesNotMatch(html,/type="password"|<form/);
  assert.doesNotMatch(js,/signInWith|createUser|firestore|LEASE_WRITER|FIREBASE_WEB_API_KEY|X-KS-Write-Lease|ADMIN_ALLOWLIST/);
  for(const suffix of ["",".js","/config"]){
    for(const other of [page.replace("https:","http:"),page.replace("kharchasaathi.in","demo.workers.dev"),page.replace("kharchasaathi.in","www.kharchasaathi.in")]){
      assert.ok([404,405].includes((await request(other+suffix)).status));
    }
    assert.equal((await request(page+suffix+"?debug=1")).status,405);
  }
  const result=await request(page);
  assert.match(result.headers.get("content-security-policy"),/frame-ancestors 'none'/);
  assert.match(result.headers.get("cache-control"),/no-store/);
  assert.equal((await service.fetch(new Request(base+"authorize",{method:"POST"}),{})).status,401);
  assert.equal((await request(base+"authorize")).status,405);
});
test("public configuration is restricted to the existing Hosting app and excludes private values",async t=>{
  let response;
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    assert.equal(url,"https://kharchasaathi-main.web.app/__/firebase/init.json");
    assert.equal(opts.redirect,"error");
    assert.equal(opts.cache,"no-store");
    assert.equal(opts.headers,undefined);
    assert.equal(opts.body,undefined);
    assert.deepEqual(Object.keys(opts).sort(),["cache","redirect","signal"]);
    return response;
  });
  const read=()=>service.fetch(new Request(page+"/config",{headers:{cookie:"private-test",authorization:"Bearer local-only"}}),{FIREBASE_WEB_API_KEY:"server-test"});
  for(const change of [{appId:"wrong"},{apiKey:null},{projectId:"wrong"},{authDomain:"other.invalid"}]){
    response=Response.json({...config,...change});
    assert.equal((await read()).status,503);
  }
  response=Response.json({...config,otherKey:"private"});
  assert.deepEqual(await (await read()).json(),config);
});
const email="owner@example.test",uid="shopA";
async function client(change={}){
  const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{value:"",textContent:"",replaceChildren(){}}]));
  const el=id=>nodes.get(id);
  const state={reads:0,links:0,decisions:0,allowed:true,requested:[],...change};
  const user={uid,email,emailVerified:true,tenantId:null,providerData:[{providerId:"password",email}],
    reload:async()=>{},getIdToken:async()=>"session",
    getIdTokenResult:async()=>({claims:{auth_time:Math.floor(Date.now()/1000)-(state.age||15)},signInProvider:"password",token:"shop-session"}),
    async linkWithPopup(provider){
      assert.equal(provider.options.login_hint,email);
      assert.equal(provider.options.prompt,"select_account");
      state.links++;
      user.providerData.push({providerId:"google.com",email,uid:"linked-google"});
      return {user};
    }};
  const auth={currentUser:user,onAuthStateChanged(fn){state.observe=fn;fn(this.currentUser);}};
  const api=()=>auth;
  api.GoogleAuthProvider=class{setCustomParameters(options){this.options=options;}};
  const context=vm.createContext({location:new URL(page),atob,TextDecoder,AbortSignal,crypto,
    document:{getElementById:el,createElement:()=>({}),head:{appendChild(tag){tag.onload();}}},
    google:{accounts:{id:{initialize:options=>state.google=options,renderButton(){}}}},
    firebase:{initializeApp(){},auth:api},addEventListener(){},clearTimeout(){},setTimeout(fn){state.timeout=fn;},
    async fetch(path,options){
      assert.equal(options.redirect,"error");
      assert.ok(!path.includes(uid)&&!path.includes("@"));
      state.requested.push(path);
      if(state.redirect)return new Response(null,{status:302});
      if(path.endsWith("/config"))return Response.json(config);
      if(options.headers?.Authorization==="Bearer session"){
        state.decisions++;
        assert.equal(options.body,undefined);
        assert.ok(!options.headers["X-KS-Write-Lease"]);
        if(state.denied)return Response.json({error:"denied"},{status:403});
        return Response.json({uid:state.wrong?"shopB":uid,admin:true,lifetimeFree:true,writeLease:false,
          entitlementSource:"live-admin-allowlist"});
      }
      if(path.endsWith("/ready")&&!options.headers?.Authorization){
        return service.fetch(new Request(new URL(path,base),{...options,headers:{origin:"https://kharchasaathi.in"}}),{});
      }
      if(path.endsWith("/ready")){
        state.reads++;
        assert.equal(options.body,undefined);
        assert.equal(options.headers.Authorization,"Bearer shop-session");
        return Response.json({ready:state.allowed},{status:state.allowed?200:403});
      }
      const headers=new Headers(options.headers);
      headers.set("CF-Connecting-IP","192.0.2.1");
      return service.fetch(new Request(new URL(path,base),{...options,headers}),
        {INVITATION_LIMIT:{limit:async()=>({success:true})}});
    }});
  context.window=context;
  vm.runInContext(js,context);
  await el("probe").onclick();
  const inspect=async(id=uid)=>{el("expected").value=id;await el("inspect").onclick();};
  return {el,state,user,auth,inspect};
}
test("a sign-in redirect stops the checks before initializing any shop action",async()=>{
  const {el,state}=await client({redirect:true});
  assert.equal(state.requested.length,1);
  assert.match(el("results").textContent,/Stopped/);
  assert.equal(state.observe,undefined);
});
test("five public checks pass without a session and a different UID or stale session cannot start linking",async()=>{
  for(const [id,age] of [["shopB",20],[uid,301]]){
    const {el,state,inspect}=await client({age});
    assert.match(el("results").textContent,/5\/5 passed.*Empty POST verified/);
    await inspect(id);
    assert.equal(state.google,undefined);
    assert.equal(state.links+state.decisions+state.reads,0);
    assert.equal(el("expected").value,"");
  }
});
test("a separate consent, unchanged shop and fresh invitation are required before linking",async()=>{
  for(const reason of ["withdraw","cancel","switch","expire","allow"]){
    const {el,state,user,auth,inspect}=await client({allowed:reason!=="withdraw"});
    await inspect();
    if(reason==="withdraw"){assert.ok(!el("link").onclick);assert.equal(state.links,0);continue;}
    assert.equal(state.links,0);
    const confirm=el("link").onclick;
    assert.equal(state.reads,1);
    if(reason==="cancel")el("cancel").onclick();
    if(reason==="switch")auth.currentUser={...user};
    if(reason==="expire")state.timeout();
    await confirm();
    assert.equal(state.links,reason==="allow"?1:0);
    assert.equal(state.decisions,0);
    if(reason==="allow")assert.match(el("status").textContent,/original shop/);
  }
});
test("read-only live decision must match the same linked shop and no write grant",async()=>{
  for(const response of [{denied:true},{wrong:true},{}]){
    const {el,user,state,inspect}=await client(response);
    user.providerData.push({providerId:"google.com",email,uid:"linked-google"});
    await inspect();
    await el("authorize").onclick();
    assert.equal(state.links,0);
    assert.equal(state.decisions,1);
    assert.match(el("status").textContent,response.denied?/denied \(403\)/:response.wrong?/Could not verify/:/confirmed.*200/);
  }
});

test("temporary grant verification checks expiry and recovery without any business data",async()=>{
  const code=dashboardModule("grant-check");
  const live=(await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"))).default;
  const root=base+"grant-check",visit=path=>live.fetch(new Request(path),{});
  const screen=await visit(root);
  assert.equal(screen.status,200);
  assert.match(screen.headers.get("content-security-policy"),/frame-ancestors 'none'/);
  assert.match(await screen.text(),/Check expiry and renewal/);
  assert.equal((await visit(page)).status,405);
  assert.equal((await visit(root+"?x=1")).status,405);
  assert.doesNotMatch(dashboardModule("admin"),/grant-check|shopClient/);
  const source=await (await visit(root+".js")).text();
  assert.doesNotMatch(source,/users\/|signInWith|createUser|ADMIN_ALLOWLIST|KS_LIMITED_WRITER|localStorage/);
  for(const fail of ["","grant","stale","blocked"]){
    let checks=0,issued=0;
    const button={},log={},who={uid:"current",getIdToken:async()=>"test"};
    const auth={currentUser:who,onAuthStateChanged(cb){queueMicrotask(cb);return ()=>{};}};
    const win={};
    win.self=win.top=win;
    const urls=[];
    vm.runInNewContext(source,{window:win,location:{href:root},AbortSignal,
      setTimeout:(cb,ms)=>{assert.equal(ms,80000);cb();},document:{getElementById:k=>k==="verify"?button:log},
      firebase:{initializeApp(){},auth:()=>auth},fetch:async(url,opt)=>{
        assert.equal(opt.redirect,"error");urls.push(url);
        if(url==="/api/admin-auth/grant-check/config")return Response.json(config);
        if(url==="/api/admin-auth/trial-admission")return Response.json({},{status:opt.headers.Authorization?403:401});
        if(url==="/api/admin-auth/authorize"){
          const pending=!!opt.headers["X-KS-Write-Lease"];
          if(pending)issued++;
          return Response.json({uid:who.uid,writeLease:pending,admin:true,lifetimeFree:true,
            entitlementSource:"live-admin-allowlist"},{status:pending&&fail==="grant"?503:200});
        }
        assert.ok(url.endsWith("/_grantChecks/current"));
        const denied=[true,fail==="blocked",fail!=="stale",false][checks++];
        return Response.json({error:{status:denied?"PERMISSION_DENIED":"NOT_FOUND"}},{status:denied?403:404});
      }});
    await button.onclick();
    assert.equal(log.textContent.includes("PASS"),!fail);
    assert.equal(issued,fail?1:2);
    assert.equal(checks,fail==="grant"?1:fail==="blocked"?2:fail==="stale"?3:4);
  }
});
