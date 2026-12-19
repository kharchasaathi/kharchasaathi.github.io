import {test} from "node:test";
import assert from "node:assert/strict";
import {handleFiles} from "../src/worker.mjs";
const origin="https://kharchasaathi.in";
function suite(){
  const objects=new Map();
  const env={FILE_LINK_SECRET:"local fixture only ".repeat(3),FILE_LIMIT:{limit:async()=>({success:true})},
    PRIVATE_FILES:{
      async put(key,bytes,opts){objects.set(key,{key,body:bytes,size:bytes.byteLength,...opts});return {key};},
      async list({prefix}){return {objects:[...objects.values()].filter(o=>o.key.startsWith(prefix))};},
      async get(key){return objects.get(key)||null;},
      async head(key){return objects.get(key)||null;},
      async delete(key){objects.delete(key);}
    }};
  const call=(uid,method,path="",body,headers={},active=true,now=1000)=>handleFiles(
    new Request(origin+"/api/files"+path,{method,body,headers:{authorization:"Bearer local",...headers}}),
    env,async()=>uid?{uid,canUpload:active}:null,now);
  const bytes=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13]);
  const headers={"content-type":"image/png","content-length":String(bytes.byteLength),"x-file-name":"photo.png"};
  const upload=(uid="A",active=true)=>call(uid,"POST","",bytes,headers,active);
  return {env,objects,call,bytes,headers,upload};
}
test("files stay in one verified UID, including listing, ticket creation and removal",async()=>{
  const {objects,call,upload,bytes}=suite();
  assert.equal((await upload(null)).status,401);
  assert.equal((await upload("A",false)).status,403);
  const {id}=await (await upload()).json();
  assert.match(id,/^[0-9a-f-]{36}$/);
  assert.equal(objects.size,1);
  assert.equal((await (await call("B","GET")).json()).files.length,0);
  const files=(await (await call("A","GET")).json()).files;
  assert.deepEqual(files,[{id,name:"photo.png",type:"image/png",size:bytes.length}]);
  assert.equal((await call("B","POST","/"+id+"/ticket")).status,404);
  assert.equal((await call("B","DELETE","/"+id)).status,404);
  assert.equal(objects.size,1);
  assert.equal((await call("A","DELETE","/"+id)).status,204);
  assert.equal(objects.size,0);
});
test("a link expires, is UID-bound, and forces a private attachment",async()=>{
  const {call,upload,bytes}=suite();
  const {id}=await (await upload()).json();
  const {path}=await (await call("A","POST","/"+id+"/ticket")).json();
  const suffix=path.slice("/api/files".length);
  const r=await call("A","GET",suffix);
  assert.equal(r.status,200);assert.match(r.headers.get("content-disposition"),/^attachment/);
  assert.equal(r.headers.get("cache-control"),"private, no-store");
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes);
  assert.equal((await call("B","GET",suffix)).status,403);
  assert.equal((await call("A","GET",suffix+"9")).status,403);
  assert.equal((await call("A","GET",suffix,undefined,{},true,61000)).status,403);
});
test("file validation rejects invalid types, unsafe names, deceptive and oversized bodies",async()=>{
  const {objects,call,headers,bytes}=suite();
  for(const invalid of [{"content-length":"0"},{"content-length":"26214401"},{"content-length":"3"},
    {"x-file-name":"../bad.png"},{"x-file-name":"evil.html"},{"content-type":"application/pdf"},{"content-type":"image/svg+xml"}]){
    assert.equal((await call("A","POST","",bytes,{...headers,...invalid})).status,400);
  }
  assert.equal((await call("A","POST","",new Uint8Array(bytes.length),headers)).status,400);
  assert.equal(objects.size,0);
});
test("no binding, limited requests and storage failures never fall back to public files",async()=>{
  const {env,objects,call,upload}=suite();
  env.FILE_LIMIT.limit=async()=>({success:false});
  assert.equal((await upload()).status,429);
  env.FILE_LIMIT.limit=async()=>({success:true});
  env.PRIVATE_FILES.put=async()=>{throw Error("sensitive test")};
  const r=await upload();assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/sensitive/);
  delete env.PRIVATE_FILES;
  assert.equal((await call("A","GET")).status,503);assert.equal(objects.size,0);
});

test("real identity path rejects disabled and expired accounts before touching storage",async t=>{
  const {env,upload,bytes,headers,objects}=suite();
  const {default:worker}=await import("../src/worker.mjs");
  env.FIREBASE_WEB_API_KEY="test";
  const pair=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",pair.publicKey);
  const now=Math.floor(Date.now()/1000),email="test@example.test";
  const enc=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const input=enc({alg:"RS256",kid:"local"})+"."+enc({sub:"A",email,email_verified:true,iat:now-1,auth_time:now-2,
    exp:now+3600,iss:"https://securetoken.google.com/kharchasaathi-main",aud:"kharchasaathi-main"});
  const token=input+"."+Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,Buffer.from(input))).toString("base64url");
  let disabled=true,expiry=Date.now()-100;
  t.mock.method(globalThis,"fetch",async url=>{
    switch(new URL(url).hostname){
      case "www.googleapis.com":return Response.json({keys:[{...jwk,kid:"local"}]});
      case "identitytoolkit.googleapis.com":return Response.json({users:[{localId:"A",email,disabled,emailVerified:true,validSince:String(now-100)}]});
      case "firestore.googleapis.com":return Response.json({fields:{plan:{stringValue:"free_trial"},trialEndsAt:{integerValue:String(expiry)}}});
      case "kharchasaathi.in":return new Response(null,{status:403});
      default:throw Error();
    }
  });
  const run=value=>worker.fetch(new Request(origin+"/api/files",{method:"POST",headers:{...headers,authorization:"Bearer "+value},body:bytes}),env);
  assert.equal((await run("invalid")).status,401);
  assert.equal((await run(token)).status,401);
  disabled=false;
  assert.equal((await run(token)).status,403);
  assert.equal(objects.size,0);
  expiry=Date.now()+100000;
  assert.equal((await run(token)).status,201);
  assert.equal(objects.size,1);
});

test("browser waits for an owner-matched response and never follows off-site tickets",async()=>{
  const {privateFiles}=await import("../../../js/private-files.mjs");
  const owner={getIdToken:async()=>"fixture"};
  const auth={currentUser:owner};
  const id=crypto.randomUUID();
  let calls=0;
  const adapter=privateFiles(auth,async(path,opts)=>{
    calls++;
    assert.equal(opts.redirect,"error");
    assert.equal(opts.credentials,"omit");
    if(path.endsWith("/ticket"))return Response.json({path:"https://foreign.test"});
    auth.currentUser=null;
    return Response.json({files:[]});
  });
  await assert.rejects(adapter.download(id),/Invalid download/);
  assert.equal(calls,1);
  await assert.rejects(adapter.list(),/Account changed/);
  await assert.rejects(adapter.list(),/Sign in/);
  assert.equal(calls,2);
});
