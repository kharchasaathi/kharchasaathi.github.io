import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import worker from "../src/index.js";
import {dashboardModule} from "../dashboard-module.mjs";

const email="approved@example.test";
const target="https://kharchasaathi.in/api/admin-auth/";
const audience=readFileSync(new URL("../../../js/admin-invitation.js",import.meta.url),"utf8").match(/webClient="([^"]+)"/)[1];
const body=JSON.stringify({email});
const bindings=(get)=>({ADMIN_ALLOWLIST:{get},INVITATION_LIMIT:{limit:async()=>({success:true})}});
const post=(env,token,input=body,service=worker)=>service.fetch(new Request(target+"invitation",{
  method:"POST",body:input,headers:{"CF-Connecting-IP":"192.0.2.1","Content-Type":"application/json",
    ...(token?{authorization:"Bearer "+token}:{})}
}),env);

test("email alone gives identical responses for invited, approved and unknown addresses without a KV read",async()=>{
  let reads=0;
  const env=bindings(async key=>{reads++;return key===email?"enabled:shop-A":null;});
  const expected=[];
  const entry=await import("data:text/javascript;base64,"+Buffer.from(dashboardModule("admin")).toString("base64"));
  for(const service of [worker,entry.default]){
    for(const value of [email,"absent@example.test","invited@example.test"]){
      for(const token of [undefined,"invalid"]){
        const result=await post(env,token,JSON.stringify({email:value}),service);
        assert.equal(result.status,401);
        assert.match(result.headers.get("cache-control"),/no-store/);
        expected.push(await result.text());
      }
    }
  }
  assert.equal(new Set(expected).size,1);
  assert.doesNotMatch(expected[0],/eligible|@|enabled|uid/i);
  assert.equal(reads,0);
});

test("a signed Google credential checks only its own invitation and cannot grant access",async t=>{
  const pair=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",pair.publicKey);
  const now=Math.floor(Date.now()/1000);
  const encode=obj=>Buffer.from(JSON.stringify(obj)).toString("base64url");
  async function proof(extra={},header={}){
    const info={iss:"https://accounts.google.com",aud:audience,sub:"google-subject",iat:now-10,exp:now+300,
      email,email_verified:true,hd:"example.test",...extra};
    const raw=encode({alg:"RS256",kid:"google-fixture",...header})+"."+encode(info);
    const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,Buffer.from(raw));
    return raw+"."+Buffer.from(sig).toString("base64url");
  }
  let reads=0,record="enabled",outage=true;
  const env=bindings(async key=>{assert.equal(key,email);reads++;return record;});
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.equal(String(url),"https://www.googleapis.com/oauth2/v3/certs");
    assert.equal(options.redirect,"error");
    assert.ok(!options.headers && !options.body);
    if(outage)throw Error("offline");
    return Response.json({keys:[{...jwk,kid:"google-fixture",use:"sig"}]},{headers:{"Cache-Control":"public, max-age=600"}});
  });
  const valid=await proof();
  assert.equal((await post(env,valid)).status,503);
  outage=false;
  for(const token of [valid.slice(0,-5)+"wrong",await proof({},{alg:"none"}),await proof({},{kid:"unknown"}),
    ...await Promise.all([{email:"other@example.test"},{email_verified:false},{iss:"other"},{sub:""},
      {azp:"wrong"},{aud:"wrong"},{exp:now-5},{iat:now+60},{iat:now-600},{nbf:now+60},{hd:undefined}].map(x=>proof(x)))]){
    assert.equal((await post(env,token)).status,401);
  }
  assert.equal((await post(env,valid,JSON.stringify({email:"another@example.test"}))).status,401);
  assert.equal(reads,0);
  for(record of ["enabled","enabled:shop-A",null]){
    const answer=await post(env,valid);
    assert.equal(answer.status,record?200:403);
    assert.deepEqual(await answer.json(),{eligible:!!record,verified:true});
  }
  assert.equal(reads,3);
  const otherProof=await proof({email:"user@gmail.com",hd:undefined});
  const gmail=await post(bindings(async key=>key==="user@gmail.com"?"enabled":null),otherProof,JSON.stringify({email:"USER@gmail.com"}));
  assert.equal(gmail.status,200);
  assert.equal((await post(bindings(async()=>{throw Error("offline")}),valid)).status,503);
  const auth=await worker.fetch(new Request(target+"authorize",{method:"POST",headers:{Authorization:"Bearer "+valid}}),env);
  assert.equal(auth.status,401);
  assert.equal(reads,3);
});
