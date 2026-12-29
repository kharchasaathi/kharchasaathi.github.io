import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "../src/index.js";
import probe from "../src/probe.js";
import {sendCode,consumeCode,allowIp,deliver,cleanup,base64url} from "../src/challenges.js";

const address = {email:"fixture+ks03@gmail.com",uid:"synthetic"};
const project = "kharchasaathi-main";
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec(readFileSync(new URL("../schema.sql",import.meta.url),"utf8"));
  const DB = {
    prepare(sql) {
      const stmt=db.prepare(sql);
      return {bind:(...args)=>({
        first:async()=>stmt.get(...args), all:()=>({results:stmt.all(...args)})
      })};
    },
    async batch(stmts) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const rows=stmts.map(stmt=>stmt.all());
        db.exec("COMMIT");return rows;
      } catch (e) {db.exec("ROLLBACK");throw e;}
    }
  };
  const env={DB,TEST_RECIPIENT:address.email,OTP_HASH_SECRET:crypto.randomUUID(),
    OTP_MODE:"pilot",EMAIL_FROM:"no-reply@kharchasaathi.in",BREVO_API_KEY:"fake",
    FIREBASE_PROJECT_ID:project,FIREBASE_WEB_API_KEY:"fake",
    OTP_GOOGLE_PILOT:{async fetch(){throw Error("Unexpected privileged call");}}};
  t.mock.method(globalThis,"fetch",async()=>{throw Error("network not allowed");});
  return {db,env};
}

test("staging trigger stays closed to HTTP, locks before dispatch and never runs twice",async t=>{
  const {env,db}=fixture(t);
  await probe.scheduled({},env);
  assert.equal(db.prepare("SELECT count(*) AS n FROM otp_rate_limits").get().n,0);
  delete env.OTP_MODE;
  await probe.scheduled({},env);
  assert.equal(db.prepare("SELECT count(*) AS n FROM otp_rate_limits").get().n,0);
  delete env.OTP_GOOGLE_PILOT;
  assert.equal((await probe.fetch(new Request("https://example.invalid/stage/mail",{method:"POST"}),env)).status,403);
  fetch.mock.mockImplementation(async()=>Response.json({messageId:"accepted"},{status:201}));
  await Promise.all([probe.scheduled({},env),probe.scheduled({},env)]);
  await probe.scheduled({},env);
  const flags=db.prepare("SELECT * FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*'").all();
  assert.equal(flags.length,16);
  assert.ok(flags.every(row=>row.hits===(row.rate_key.endsWith(".status") ? 200 : 1)));
  assert.equal(fetch.mock.callCount(),1);
});
test("leading zeros, opaque database, exact identity, one atomic winner", async t=>{
  const {env,db}=fixture(t);
  t.mock.method(crypto,"getRandomValues",a=>{a[0]=17;return a;});
  let code;
  assert.equal(await sendCode(env,address,async(_,__,c)=>{code=c;return true;}),200);
  assert.equal(code,"000017");
  assert.equal(await allowIp(env,"192.0.2.1"),true);
  for(const table of ["email_otp_challenges","otp_rate_limits"])
    assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM "+table).all()),/@gmail|synthetic|192\.0\.2\.1/);
  assert.notEqual(db.prepare("SELECT otp_hash FROM email_otp_challenges").get().otp_hash, code);
  for (const other of [{...address,uid:"other"},{...address,email:"fixture@gmail.com"}])
    assert.equal(await consumeCode(env,other,code),false);
  const attempts=await Promise.all(Array.from({length:8},()=>consumeCode(env,address,code)));
  assert.equal(attempts.filter(Boolean).length,1);
});
test("concurrent wrong attempts cannot exceed five or unlock a later correct submission",async t=>{
  const {env,db}=fixture(t);
  let code;
  await sendCode(env,address,async(_,__,c)=>{code=c;return true;});
  await Promise.all(Array.from({length:16},()=>consumeCode(env,address,code==="999999"?"000000":"999999")));
  assert.equal(db.prepare("SELECT attempts FROM email_otp_challenges").get().attempts,5);
  assert.equal(await consumeCode(env,address,code),false);
});
test("concurrent sends, last send wins, sliding hourly limits include Gmail aliases",async t=>{
  const {env}=fixture(t);
  const codes=[],send=async(_,__,c)=>{codes.push(c);return true;};
  const start=Date.now();
  const results=await Promise.all([1,2,3].map(()=>sendCode(env,address,send,start)));
  assert.deepEqual(results.sort(),[200,429,429]);
  assert.equal(codes.length,1);
  assert.equal(await sendCode(env,address,send,start+60000),200);
  assert.equal(await consumeCode(env,address,codes[0],()=>start+61000),false);
  assert.equal(await sendCode(env,{...address,email:"f.ixture+shop@googlemail.com"},send,start+120000),200);
  assert.equal(await sendCode(env,address,send,start+3599999),429);
  assert.equal(await sendCode(env,address,send,start+3600000),200);
});
test("a late provider result cannot revive an old generation",async t=>{
  const {env}=fixture(t);
  let resolve, started;
  const pending=new Promise(r=>{started=r;});
  let code;
  const now=Date.now();
  const first=sendCode(env,address,async()=>new Promise(r=>{resolve=r;started();}),now);
  await pending;
  assert.equal(await sendCode(env,address,async(_,__,c)=>{code=c;return true;},now+61000),200);
  resolve(true);
  assert.equal(await first,503);
  assert.equal(await consumeCode(env,address,code,()=>now+62000),true);
});
test("unknown delivery stays unusable, pilot ceiling persists after cleanup", async t=>{
  const {env,db}=fixture(t);
  let sent;
  fetch.mock.mockImplementation(async(_,options)=>{
    sent=JSON.parse(options.body).textContent.match(/\d{6}/)[0];throw Error("timeout");
  });
  assert.equal(await sendCode(env,address),503);
  assert.match(sent,/^\d{6}$/);
  assert.equal(await consumeCode(env,address,sent),false);
  assert.equal(await deliver(env,"other@example.test",sent),false);
  fetch.mock.mockImplementation(async()=>Response.json({messageId:"test"},{status:201}));
  assert.equal(await deliver(env,address.email,sent),true);
  assert.equal(await deliver(env,address.email,sent),true);
  db.exec("INSERT INTO otp_rate_limits VALUES ('unrelated',0,1)");
  await cleanup(env,Date.now()+7200000);
  assert.equal(await deliver(env,address.email,sent),false);
  assert.equal(fetch.mock.callCount(),3);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM otp_rate_limits").get().n,4);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM email_otp_challenges").get().n,0);
});
const site="https://kharchasaathi.in";
function post(env,body={},options={}) {
  const {token,path="/api/email-otp/send",origin=site,base=site,type="application/json"}=options;
  return worker.fetch(new Request(base+path, {method:"POST",
    headers:{"Content-Type":type,"Origin":origin,Authorization:token?"Bearer "+token:"","CF-Connecting-IP":"192.0.2.1"},
    body:JSON.stringify(body)}),env);
}
test("reject untrusted request shapes before any provider call",async t=>{
  const {env}=fixture(t);
  for(const [body,options,status] of [
    [{},{},401],[{email:address.email},{},400],[{uid:address.uid},{},400],
    [{otp:123456},{path:"/api/email-otp/verify"},400],[{}, {path:"/api/email-otp/claim"},404],
    [{},{path:"/api/email-otp/send?a=code"},404],[{}, {origin:"https://other.test"},403],
    [{},{base:"https://other.test"},403],[{}, {type:"text/plain"},415],["a".repeat(4097),{},400]
  ]) assert.equal((await post(env,body,options)).status,status);
  assert.equal((await post({...env,OTP_MODE:"off"})).status,503);
  assert.equal(fetch.mock.callCount(),0);
});

async function account(t) {
  const {env}=fixture(t);
  const keys=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",keys.publicKey);
  const now=Math.floor(Date.now()/1000);
  const user={localId:address.uid,email:address.email,emailVerified:false,validSince:String(now-10)};
  const encode=data=>base64url(new TextEncoder().encode(JSON.stringify(data)));
  async function sign(extra={}) {
    const jwt=encode({alg:"RS256",kid:"fixture"})+"."+encode({sub:address.uid,iss:"https://securetoken.google.com/"+project,
      aud:project,email:address.email,email_verified:false,auth_time:now-5,iat:now-1,exp:now+600,
      firebase:{sign_in_provider:"password"},...extra});
    return jwt+"."+base64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",keys.privateKey,new TextEncoder().encode(jwt)));
  }
  const token=await sign(), state={messages:0,mode:"verifyEmail",applied:0};
  env.OTP_GOOGLE_PILOT.fetch=async (url,opt)=>{
    state.calls=(state.calls||0)+1;
    state.issue={url,method:opt.method,body:JSON.parse(opt.body),headers:opt.headers,redirect:opt.redirect};
    if(state.reject)return Response.json({error:"test-provider-error"},{status:403});
    if(state.switch)user.localId="changed";
    return Response.json({oobLink:"https://example.test/?mode="+state.mode+"&oobCode=example"});
  };
  fetch.mock.mockImplementation(async(url,opt)=>{
    if (url.startsWith("https://www.googleapis.com/")) return Response.json({keys:[{...jwk,kid:"fixture"}]});
    const body=JSON.parse(opt.body);
    if(url.endsWith("/accounts:lookup?key=fake"))return Response.json({users:[user]});
    if(url==="https://api.brevo.com/v3/smtp/email") {
      state.messages++;
      state.recipient=body.to;
      state.otp=body.textContent.match(/\d{6}/)[0];
      return Response.json({messageId:"accepted"},{status:201});
    }
    if(url.endsWith("/accounts:update?key=fake")) {
      state.applied++;state.apply={body,bearer:opt.headers.authorization};
      user.emailVerified=true;
      return Response.json(user);
    }
    throw Error("unexpected provider");
  });
  return {env,state,user,sign,token,send:()=>post(env,{}, {token}),
    verify:()=>post(env,{otp:state.otp},{token,path:"/api/email-otp/verify"})};
}

test("signed unverified password user, private VERIFY_EMAIL only and one-use action",async t=>{
  const {state,send,verify}=await account(t);
  assert.equal((await send()).status,200);
  assert.deepEqual(state.recipient,[{email:address.email}]);
  const response=await verify();
  assert.equal(response.status,200);
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.deepEqual(await response.json(),{ok:true});
  assert.deepEqual(state.issue,{
    url:"https://identitytoolkit.googleapis.com/v1/projects/kharchasaathi-main/accounts:sendOobCode",
    method:"POST",redirect:"error",headers:{"content-type":"application/json"},
    body:{email:address.email,returnOobLink:true,requestType:"VERIFY_EMAIL"}
  });
  assert.equal(state.calls,1);
  assert.ok(fetch.mock.calls.every(({arguments:[url]})=>!url.includes("sendOobCode")&&!url.includes("oauth2")));
  assert.deepEqual(state.apply,{body:{oobCode:"example"},bearer:undefined});
  assert.equal((await verify()).status,401);
  assert.equal(state.applied,1);
});
test("wrong project, stale token, disabled, changed or non-pilot users never send",async t=>{
  const {env,user,sign,token,send,state}=await account(t);
  for (const claims of [{aud:"other"},{email_verified:true},{firebase:{sign_in_provider:"custom"}},
    {ksLeaseWriter:true},{auth_time:1},{exp:1},{tenant_id:"other"},{email:"other@example.test"},{sub:"other"}])
    assert.equal((await post(env,{}, {token:await sign(claims)})).status,401);
  assert.equal((await post(env,{}, {token:token+"abc"})).status,401);
  user.disabled=true;assert.equal((await send()).status,401);
  user.disabled=false;env.TEST_RECIPIENT="other@example.test";assert.equal((await send()).status,403);
  assert.equal(state.messages,0);
});
for(const condition of ["switch","unexpected link","denied federation","ambiguous action"])test("fail closed after OTP consumption on "+condition,async t=>{
  const {env,state,send,verify}=await account(t);
  assert.equal((await send()).status,200);
  if(condition==="switch")state.switch=true;
  if(condition==="unexpected link")state.mode="resetPassword";
  if(condition==="denied federation")state.reject=true;
  if(condition==="ambiguous action")state.mode="verifyEmail&mode=resetPassword";
  const result=await verify();
  assert.equal(result.status,503);
  assert.deepEqual(await result.json(),{ok:false});
  assert.ok(!(await verify()).ok);
  assert.equal(state.calls,1);
  assert.equal(state.applied,0);
});

test("pilot accepts only its own binding and never falls back to static credentials",async t=>{
  const {env,token,state}=await account(t);
  for(const settings of [
    {OTP_MODE:"live"},{OTP_MODE:"live",TEST_RECIPIENT:undefined},
    {OTP_GOOGLE_LIVE:env.OTP_GOOGLE_PILOT},{OTP_GOOGLE_PILOT:undefined},{OTP_GOOGLE_PILOT:{}},
    {FIREBASE_SERVICE_ACCOUNT_JSON:"{}"},{FIREBASE_SERVICE_ACCOUNT_JSON:""},
    {OTP_GOOGLE_PILOT:undefined,FIREBASE_SERVICE_ACCOUNT_JSON:"{}"}
  ]){
    assert.equal((await post({...env,...settings},{},{token})).status,503);
  }
  assert.equal(fetch.mock.callCount(),0);
  assert.equal(state.messages,0);
  assert.equal(state.calls,undefined);
});

test("a missing binding or invalid code cannot invoke the privileged operation",async t=>{
  const {env,send,state,verify,token}=await account(t);
  assert.equal((await send()).status,200);
  const path="/api/email-otp/verify";
  const wrong=state.otp==="000000"?"111111":"000000";
  assert.equal((await post(env,{otp:wrong},{token,path})).status,400);
  delete env.OTP_GOOGLE_PILOT;
  assert.equal((await verify()).status,503);
  assert.equal(state.calls,undefined);
  assert.equal(state.applied,0);
});

test("disabled mode and missing D1 never fall back to a public sender",async t=>{
  const {env}=fixture(t);
  for(const changed of [{OTP_MODE:"off"},{OTP_MODE:""},{TEST_RECIPIENT:null},{DB:null},
    {OTP_HASH_SECRET:"short"},{FIREBASE_PROJECT_ID:"unapproved"},{BREVO_API_KEY:""}])
    assert.equal((await post({...env,...changed})).status,503);
  assert.equal(fetch.mock.callCount(),0);
});
