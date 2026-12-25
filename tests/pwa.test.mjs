import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync as read} from "node:fs";
import {runInNewContext} from "node:vm";
import {execFileSync} from "node:child_process";
function boot(){
  const handlers={}, deletes=[], requests=[];
  const self={location:{origin:"https://app.test"},clients:{claim:async()=>{}},
    addEventListener:(n,fn)=>handlers[n]=fn};
  const caches={keys:async()=>["ks-cache-v8","other-app","ks-cache-v7"],delete:async k=>deletes.push(k)};
  runInNewContext(read("service-worker.js","utf8"),{self,caches,Response,URL,fetch:async req=>{
    requests.push(req.url);throw Error("offline");
  }});
  return {handlers,deletes,requests};
}
test("offline navigations disclose no account, return link or passcodes",async()=>{
  const {handlers}=boot();
  for(const path of ["/admin.html","/login.html?oobCode=PRIVATE","/tools/business-dashboard.html"]){
    let response;
    handlers.fetch({request:{url:"https://app.test"+path,method:"GET",mode:"navigate"},respondWith:p=>response=p});
    const res=await response;
    assert.equal(res.status,503);
    assert.equal(res.headers.get("cache-control"),"no-store");
    const body=await res.text();
    assert.match(body,/offline/i);assert.doesNotMatch(body,/PRIVATE|<form|<script/);
  }
});
test("private APIs, cross-origin, scripts and mutations bypass the service worker",()=>{
  const {handlers}=boot();
  for(const [url,method,mode] of [
    ["https://app.test/api/admin-auth/check","GET","cors"],["https://app.test/js/core.js","GET","no-cors"],
    ["https://app.test/login","POST","navigate"],["https://accounts.example.org/","GET","navigate"]]){
    handlers.fetch({request:{url,method,mode},respondWith:()=>assert.fail(url)});
  }
});
test("activation retires only our numbered legacy caches",async()=>{
  const {handlers,deletes}=boot();let work;
  handlers.activate({waitUntil:p=>work=p});await work;
  assert.deepEqual(deletes.sort(),["ks-cache-v7","ks-cache-v8"]);
});
test("launcher references a registered worker and correctly sized local PNG icons",()=>{
  const manifest=JSON.parse(read("manifest.json"));
  const index=read("index.html","utf8");
  assert.match(index,/rel="manifest" href="\/manifest\.json"/);
  assert.match(index,/serviceWorker\.register\("\/service-worker\.js"/);
  assert.equal(manifest.scope,"/");assert.equal(manifest.display,"standalone");
  const start=new URL(manifest.start_url,"https://app.test");
  assert.equal(start.origin,"https://app.test");assert.equal(start.pathname,"/index.html");
  assert.deepEqual(manifest.icons.map(i=>i.sizes).sort(),["192x192","512x512"]);
  for(const icon of manifest.icons){
    const b=read("."+icon.src);
    assert.equal(b.readUInt32BE(0),0x89504e47);
    assert.equal(b.readUInt32BE(12),0x49484452);
    assert.equal(b.readUInt32BE(16)+"x"+b.readUInt32BE(20),icon.sizes);
  }
});
test("Android signing association requires explicit package and SHA-256 certificate",()=>{
  const args=["scripts/android-links.mjs"], fp=Array(32).fill("AB").join(":");
  const render=(...params)=>execFileSync(process.execPath,[...args,...params],{stdio:"pipe"});
  for(const params of [[],["x","AB"],["a.b","11:22"],["a..b",fp],["a.b",fp+":00"]]){
    assert.throws(()=>render(...params));
  }
  assert.deepEqual(JSON.parse(render("test.only",fp)),[{relation:["delegate_permission/common.handle_all_urls"],
    target:{namespace:"android_app",package_name:"test.only",sha256_cert_fingerprints:[fp]}}]);
});
test("direct API navigations and Firebase auth redirects are outside the fallback",()=>{
  const {handlers}=boot();
  for(const path of ["/api/admin-auth/check","/api","/__/auth/handler?code=dummy"]){
    const request={url:"https://app.test"+path,method:"GET",mode:"navigate"};
    handlers.fetch({request,respondWith:()=>assert.fail(path)});
  }
});
test("online navigation keeps the original HTTP status and never stores a response",async()=>{
  const handlers={};
  const self={location:{origin:"https://app.test"},addEventListener:(name,fn)=>handlers[name]=fn};
  const request={url:"https://app.test/tools/daily-ledger.html",method:"GET",mode:"navigate"};
  const blocked=new Response("Denied",{status:403});
  let response;
  runInNewContext(read("service-worker.js","utf8"),{self,Response,URL,fetch:async(req,opts)=>{
    assert.equal(req,request);
    assert.equal(opts.cache,"no-store");
    return blocked;
  }});
  handlers.fetch({request,respondWith:p=>response=p});
  assert.equal(await response,blocked);
});
