import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";

const pages=["/tools/business-dashboard.html","/tools/daily-ledger.html"];
test("the production mirrors begin access on the Worker origin without passing session material",()=>{
  const source=readFileSync("js/firebase.js","utf8");
  for (const hostname of ["kharchasaathi-main.web.app","kharchasaathi-main.firebaseapp.com",
      "kharchasaathi.github.io","www.kharchasaathi.in"]){
    for (const pathname of [...pages,"/login.html","/signup.html","/admin.html","/verify-email.html","/reset-password.html"]){
      const targets=[];
      const location={hostname,pathname,search:"?lang=te&next=invalid&code=fixture",hash:"#fixture",
        replace:url=>targets.push(url)};
      const document={body:{}};
      vm.runInNewContext(source,{window:{},console:{log(){}},location,document,URLSearchParams});
      assert.deepEqual(targets,["https://kharchasaathi.in"+pathname+"?lang=te"]);
      assert.equal(document.body.inert,true);
    }
  }
});
const live={admin:true,uid:"A",lifetimeFree:true,writeLease:true,entitlementSource:"live-admin-allowlist"};
function boot(pathname,{currency="KWD",missing=false,proofMeta={},role,proofEnd,decision=()=>({}),onRead,empty=false}={}){
  const user={uid:"A",email:"owner@example.test",emailVerified:true,getIdToken:async()=>"fixture"};
  const auth={currentUser:user,onAuthStateChanged(fn){this.init=fn;},signOut:async()=>{auth.currentUser=null;}};
  const end=Date.now()+600000;
  const profile=role?{accountType:role}:{plan:"free_trial",trialEndsAt:end};
  const calls=[],reads=[],events=[],intervals=new Map(),timeouts=new Map(),listeners={};
  const ref=(path="")=>({
    collection:n=>ref(path+"/"+n),doc:n=>ref(path+"/"+n),
    async get(opts){
      assert.equal(opts.source,"server");
      reads.push(path);
      const custom=onRead?.(path,auth);
      if(custom)return custom;
      if(path==="/_customerAccess/A")return {exists:!missing,metadata:proofMeta,data:()=>({kind:"legacyTrial",end:proofEnd??end})};
      if(path.endsWith("/businessProfile"))return {exists:true,data:()=>currency?{currency}:{}};
      if(!empty&&path.endsWith("/sales"))return {exists:true,data:()=>({value:[{currency:currency||"INR",total:10}]})};
      if(path.endsWith("/gstSettings"))return {exists:true,data:()=>({value:{enabled:true}})};
      return {exists:false};
    }
  });
  const db={collection:n=>ref("/"+n),runTransaction:fn=>fn({get:async()=>({exists:true,data:()=>profile})})};
  const document={body:{inert:true,replaceChildren(){}},getElementById:()=>null,querySelectorAll:()=>[],
    addEventListener:(k,fn)=>listeners[k]=fn,removeEventListener:k=>delete listeners[k],
    createElement:()=>({setAttribute(){},style:{},append(){}})};
  const w={document,location:{pathname,replace:p=>w.redirect=p,reload:()=>w.reloaded=true},alert(){},
    localStorage:{removeItem(){}},console:{log(){},warn(){},error(){}},Event,CustomEvent,AbortSignal,
    dispatchEvent:e=>events.push(e),firebase:{apps:[{}],auth:()=>auth,firestore:()=>db},
    fetch:async(url,options)=>{calls.push([url,options]);return Response.json(await decision(calls.length,auth));},
    setInterval:(fn,t)=>intervals.set(t,fn),clearInterval:()=>intervals.clear(),
    setTimeout:(fn,t)=>timeouts.set(t,fn),clearTimeout:()=>timeouts.clear()};
  w.window=w;
  vm.createContext(w);
  for(const src of ["currency","firebase"])vm.runInContext(readFileSync("js/"+src+".js","utf8"),w);
  return {w,auth,reads,calls,events,intervals,listeners,start:()=>auth.init(user)};
}

for(const page of pages){
  test(page+" blocks unproven access before any books are read or marked ready",async()=>{
    for(const options of [{missing:true},{proofMeta:{fromCache:true}},{proofMeta:{hasPendingWrites:true}},{proofEnd:1}]){
      const {start,w,reads,events}=boot(page,options);
      await start();
      assert.equal(w.__cloudReady,false);
      assert.equal(w.redirect,"/subscribe.html");
      assert.ok(reads.every(p=>!p.startsWith("/users/")));
      assert.ok(!events.some(e=>e.type==="firebase-auth-ready"||e.type==="cloud-data-loaded"));
    }
  });
  test(page+" loads the verified shop currency before its books and keeps legacy INR",async()=>{
    for(const currency of ["KWD","JPY","USD",null]){
      const {start,w,events,reads}=boot(page,{currency});
      await start();
      assert.equal(w.__cloudReady,true);
      assert.equal(w.KSMoney.code,currency||"INR");
      assert.equal(w.document.body.inert,false);
      assert.ok(reads.indexOf("/users/A/settings/businessProfile")<reads.indexOf("/users/A/data/sales"));
      assert.equal(events.filter(e=>e.type==="firebase-auth-ready").length,1);
      assert.equal(events.filter(e=>e.type==="gst-settings-loaded").at(-1).detail.enabled,true);
    }
  });
  test(page+" requires live admin proof and blocks expired or revoked renewal",async()=>{
    for(const invalid of [{...live,uid:"B"},{...live,writeLease:false},{...live,entitlementSource:"stale"},{}]){
      const denied=boot(page,{role:"admin",decision:()=>invalid});
      await denied.start();
      assert.equal(denied.w.__cloudReady,false);
      assert.equal(denied.reads.length,0);
    }
    const {start,w,calls,intervals}=boot(page,{role:"admin",decision:n=>n===1?live:{}});
    await start();
    assert.equal(w.__cloudReady,true);
    await intervals.get(60000)();
    assert.equal(calls.length,2);
    for(const [url,opts] of calls){
      assert.equal(url,"/api/admin-auth/authorize");
      assert.equal(opts.method,"POST");
      assert.equal(opts.headers.Authorization,"Bearer fixture");
      assert.equal(opts.headers["X-KS-Write-Lease"],"1");
      assert.equal(opts.body,undefined);
      assert.equal(opts.redirect,"error");
    }
    assert.equal(w.__cloudReady,false);
    assert.ok(w.redirect);
  });
}
test("replaced session or unconfirmed currency cannot finish a pull",async()=>{
  for(const stage of ["admin","proof","cached","pending","mixed","tax"]){
    const {w,start,events}=boot(pages[0],{
      decision:(count,auth)=>{
        if(stage==="admin"){auth.currentUser={...auth.currentUser};return live;}
        return {};
      },
      onRead:(path,auth)=>{
        if(stage==="proof"&&path==="/_customerAccess/A")auth.currentUser={...auth.currentUser};
        if(["cached","pending"].includes(stage)&&path.endsWith("/businessProfile"))
          return {exists:true,data:()=>({currency:"KWD"}),metadata:{fromCache:stage==="cached",hasPendingWrites:stage==="pending"}};
        if(stage==="mixed"&&path.endsWith("/sales"))return {exists:true,data:()=>({value:[{currency:"USD"}]})};
        if(stage==="tax"&&path.endsWith("/gstSettings"))throw Error("offline");
      }
    });
    await start();
    assert.equal(w.__cloudReady,false,stage);
    assert.ok(!events.some(e=>e.type==="cloud-data-loaded"),stage);
  }
});

test("public and sign-in pages never hydrate private books or start a write session",async()=>{
  for(const path of ["/signup.html","/admin.html","/reset-password.html","/verify-email.html"]){
    const {w,auth,reads,calls,events}=boot(path);
    assert.equal(w.db,undefined,path);
    assert.equal(auth.init,undefined,path);
    assert.equal(w.cloudPullAll,undefined,path);
    assert.deepEqual([reads,calls,events],[[],[],[]]);
    assert.equal(w.redirect,undefined);
  }
  for(const path of ["/","/index.html","/login.html"]){
    const {w,reads,calls,events,start}=boot(path);
    await start();
    assert.deepEqual(reads,[],path);
    assert.deepEqual(calls,[],path);
    assert.equal(w.__cloudReady,false,path);
    assert.equal(w.__cloudPulled,false,path);
    assert.equal(w.redirect,path==="/login.html"?pages[0]:undefined);
    assert.ok(!events.some(e=>e.type==="cloud-data-loaded"));
  }
});

test("a late renewal cannot redirect a replacement session with the same UID",async()=>{
  const started=Promise.withResolvers(), response=Promise.withResolvers();
  const {w,auth,intervals,start}=boot(pages[0],{
    role:"admin",decision:n=>{
      if(n===1)return live;
      started.resolve();
      return response.promise;
    }
  });
  await start();
  const pending=intervals.get(60000)();
  await started.promise;
  auth.currentUser={...auth.currentUser};
  response.resolve({});
  await pending;
  assert.equal(w.redirect,undefined);
});

test("returning browsers request the released access, currency and setup scripts together",()=>{
  for(const path of [...pages,"/","/login.html","/signup.html","/reset-password.html","/admin.html","/verify-email.html","/subscribe.html"]){
    const html=readFileSync(path==="/"?"index.html":path.slice(1),"utf8");
    const scripts=Array.from(html.matchAll(/<script\b[^>]*\bsrc="(?:\.\.)?\/js\/(firebase|currency|business-setup)\.js([^"]*)"/g));
    const expected=pages.includes(path)?["currency","firebase"]:["firebase"];
    if(path===pages[0])expected.push("business-setup");
    assert.deepEqual(scripts.map(m=>m[1]),expected,path);
    const revision=name=>"?v="+createHash("sha256").update(readFileSync("js/"+name+".js")).digest("hex").slice(0,12);
    for(const [,name,version] of scripts)assert.equal(version,name==="firebase"?revision(name):"?v=fcb51e7d",path+" "+name);
    if(path===pages[0] || path==="/reset-password.html")
      assert.ok(html.includes('src="/js/login-utils.js'+revision("login-utils")+'"'));
  }
});
