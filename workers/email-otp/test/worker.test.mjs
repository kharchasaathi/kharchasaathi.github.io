import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {address,project,memoryDatabase,seedDelivery,post,testSigner} from "./worker-fixture.mjs";
import worker from "../src/index.js";
import probe from "../src/probe.js";
import {bundleLive} from "../bundle-live.mjs";
import {sendCode,consumeCode,allowIp,deliver,cleanup} from "../src/challenges.js";

function fixture(t) {
  const {db,DB}=memoryDatabase();
  t.after(()=>db.close());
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

test("rehearse retention after the closed probe with no follow-up dispatch or budget reset",async t=>{
  const {env,db}=fixture(t);
  const report=db.prepare(readFileSync(new URL("../pilot-status.sql",import.meta.url),"utf8"));
  const counts=()=>({...report.get()});
  const before={sends:1,passed:4,errors:0,expired:2,active:0,old_limits:24};
  const after={...before,expired:0,old_limits:0};
  const probeEnv={...env};
  delete probeEnv.OTP_MODE;
  delete probeEnv.OTP_GOOGLE_PILOT;
  const earlier=Date.now()-3*3600000;
  const clock=t.mock.method(Date,"now",()=>earlier);
  fetch.mock.mockImplementation(async()=>Response.json({messageId:"simulation"},{status:201}));
  await probe.scheduled({},probeEnv);
  clock.mock.restore();
  assert.equal(fetch.mock.callCount(),1);
  assert.deepEqual(counts(),before);
  const trigger={cron:"*/15 * * * *"};
  await worker.scheduled(trigger,{...env,OTP_MODE:"off"});
  assert.deepEqual(counts(),before);
  await worker.scheduled(trigger,env);
  assert.deepEqual(counts(),after);
  await worker.scheduled(trigger,env);
  await probe.scheduled({},probeEnv);
  assert.deepEqual(counts(),after);
  assert.equal(fetch.mock.callCount(),1);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*'").get().n,16);
});

test("bounded D1 maintenance retires only the original completed probe, even on rerun",async t=>{
  const {env,db}=fixture(t);
  const sql=readFileSync(new URL("../retire-probe.sql",import.meta.url),"utf8");
  const report=db.prepare(readFileSync(new URL("../pilot-status.sql",import.meta.url),"utf8"));
  // The check uses SQLite UTC time. Only the fixture can advance this clock.
  db.function("unixepoch", {varargs:true}, (...args)=>Date.parse(args[0]||"2026-12-31")/1000);
  delete env.OTP_MODE;
  delete env.OTP_GOOGLE_PILOT;
  const clock=t.mock.method(Date,"now",()=>Date.parse("2026-12-29T08:00:00Z"));
  fetch.mock.mockImplementation(async()=>Response.json({messageId:"simulation"},{status:201}));
  await probe.scheduled({},env);
  clock.mock.restore();
  const flags=()=>db.prepare("SELECT * FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.*' OR rate_key GLOB 'p3.pilot.*' ORDER BY rate_key").all();
  const original=flags();
  assert.equal(original.length,17);
  const before={sends:1,passed:4,errors:0,expired:2,active:0,old_limits:24};
  assert.deepEqual({...report.get()},before);
  for (const change of [
    "UPDATE otp_rate_limits SET hits=0 WHERE rate_key='p3.check.1.delivery.correct'",
    "DELETE FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*'",
    "INSERT INTO otp_rate_limits VALUES ('p3.pilot.extra',1,1)",
    "UPDATE email_otp_challenges SET expires_at=unixepoch('2027-01-01')*1000",
    "UPDATE otp_rate_limits SET window_start=unixepoch('2026-12-30')*1000 WHERE rate_key GLOB 'p3.ip.*'"
  ]){
    db.exec("SAVEPOINT trial");
    db.exec(change);
    const snapshot=db.prepare("SELECT total_changes() n").get().n;
    db.exec(sql);
    assert.equal(db.prepare("SELECT total_changes() n").get().n,snapshot,change);
    db.exec("ROLLBACK TO trial; RELEASE trial");
  }
  db.exec("INSERT INTO otp_rate_limits VALUES ('other',1,1),('p3.ip.new',unixepoch()*1000,1)");
  db.exec("INSERT INTO email_otp_challenges VALUES ('other','fixture',1,2,0,'accepted',NULL,NULL)");
  db.exec(sql);
  db.exec(sql);
  await probe.scheduled({},env);
  assert.deepEqual({...report.get()},{...before,expired:0,old_limits:0});
  assert.deepEqual(flags(),original);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits").get().n,19);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges WHERE email='other'").get().n,1);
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

async function account(t,{seed=true}={}) {
  const {env,db}=fixture(t);
  if(seed) seedDelivery(db);
  const {jwk,sign}=await testSigner();
  const now=Math.floor(Date.now()/1000);
  const user={localId:address.uid,email:address.email,emailVerified:false,validSince:String(now-10)};
  const token=await sign(), state={messages:0,mode:"verifyEmail",applied:0};
  env.OTP_GOOGLE_PILOT.fetch=async (url,opt)=>{
    state.calls=(state.calls||0)+1;
    state.issue={url,method:opt.method,body:JSON.parse(opt.body),headers:opt.headers,redirect:opt.redirect};
    if(state.reject)return Response.json({error:"test-provider-error"},{status:403});
    if(state.switch)user.localId="changed";
    return Response.json({oobLink:"https://example.test/?mode="+state.mode+"&oobCode=example"});
  };
  fetch.mock.mockImplementation(async(url,opt)=>{
    if (url.startsWith("https://www.googleapis.com/")) return Response.json({keys:[jwk]});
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
  return {env,db,state,user,sign,token,send:()=>post(env,{}, {token}),
    verify:()=>post(env,{otp:state.otp},{token,path:"/api/email-otp/verify"})};
}

test("pilot requires the completed delivery check and its original attempt before sending",async t=>{
  const {db,state,send}=await account(t,{seed:false});
  assert.equal((await send()).status,503);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits").get().n,0);
  seedDelivery(db);
  for(const key of ["started","simulation.status","delivery.status","finished","attempt"]){
    const match=key==="attempt"?"p3.pilot.*":"p3.check.1."+key;
    db.exec("SAVEPOINT partial");
    db.prepare("DELETE FROM otp_rate_limits WHERE rate_key GLOB ?").run(match);
    assert.equal((await send()).status,503,key);
    db.exec("ROLLBACK TO partial; RELEASE partial");
  }
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.check.1.error',1,1)");
  assert.equal((await send()).status,503);
  assert.equal(state.messages,0);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,0);
});

test("private check requires the exact unverified account and consumes no slots",async t=>{
  const {env,db,state,token,sign}=await account(t);
  const path="/api/email-otp/check";
  const check=async (bearer,body={})=>post(env,body,{path,token:bearer});
  const snapshot=()=>db.prepare("SELECT total_changes() n").get().n;
  const before=snapshot();
  assert.equal((await check()).status,401);
  assert.equal((await check(token,{email:address.email})).status,400);
  assert.equal((await check(await sign({email_verified:true}))).status,401);
  assert.equal((await check(token)).status,200);
  assert.deepEqual(await (await check(token)).json(),{ok:true});
  assert.equal((await post({...env,TEST_RECIPIENT:"other@example.test"},{},{path,token})).status,403);
  assert.equal((await post({...env,OTP_MODE:"live"},{},{path,token})).status,404);
  assert.equal(snapshot(),before);
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.pilot.a',1,1),('p3.pilot.b',1,1)");
  assert.equal((await check(token)).status,503);
  assert.equal(state.calls,undefined);
  assert.equal(state.messages,0);
});

test("a live binding cannot send, consume or clean up in the staging database",async t=>{
  const {db,env,state,send,verify}=await account(t);
  env.OTP_MODE="live";
  env.OTP_DAILY_SEND_LIMIT="2";
  env.OTP_GOOGLE_LIVE=env.OTP_GOOGLE_PILOT;
  delete env.OTP_GOOGLE_PILOT;
  delete env.TEST_RECIPIENT;
  assert.equal((await send()).status,503);
  assert.equal(state.messages,0);
  const accepted=async(_,__,value)=>{state.otp=value;return true;};
  await sendCode(env,address,accepted);
  assert.equal((await verify()).status,503);
  assert.equal(state.calls,undefined);
  assert.equal(db.prepare("SELECT attempts FROM email_otp_challenges").get().attempts,0);
  db.exec("UPDATE email_otp_challenges SET expires_at=0");
  await worker.scheduled({cron:"*/15 * * * *"},env);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,1);
});

test("the two read-only console checks distinguish an empty live schema from private evidence",t=>{
  const {db}=fixture(t);
  const read=name=>db.prepare(readFileSync(new URL("../"+name+"-status.sql",import.meta.url),"utf8")).get();
  const changes=()=>db.prepare("SELECT total_changes() n").get().n;
  assert.deepEqual({...read("live")},{challenge_columns:8,limit_columns:3,expiry_index:1,challenges:0,limits:0,enabled:0});
  assert.equal(changes(),0);
  for(const [k,v] of Object.entries({ordinary:403,denied:403,privateCall:204,done:1}))
    db.prepare("INSERT INTO otp_rate_limits VALUES (?,1,?)").run("p3.private.1."+k,v);
  seedDelivery(db);
  const baseline=changes();
  assert.deepEqual({...read("private")},{ordinary:403,denied:403,authorized:204,done:1,sends:1,flags:4,active:0});
  assert.equal(read("live").limits,9);
  assert.equal(changes(),baseline);
});

test("a private connection record alone disqualifies live sends, verification and retention",async t=>{
  const {env,db,state,send,verify}=await account(t,{seed:false});
  env.OTP_MODE="live";
  env.OTP_DAILY_SEND_LIMIT="1";
  env.OTP_GOOGLE_LIVE=env.OTP_GOOGLE_PILOT;
  delete env.OTP_GOOGLE_PILOT;
  delete env.TEST_RECIPIENT;
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0),('p3.private.1.done',1,1),('p3.ip.old',1,1)");
  assert.equal(await sendCode(env,address,async(_,__,code)=>{state.otp=code;return true;}),200);
  const changes=()=>db.prepare("SELECT total_changes() n").get().n;
  const baseline=changes();
  assert.equal((await send()).status,503);
  assert.equal((await verify()).status,503);
  await worker.scheduled({},env);
  assert.equal(changes(),baseline);
  assert.equal(state.applied,0);
  assert.equal(state.messages,0);
});

test("the final live reservation rechecks staging evidence before any provider request",async t=>{
  const {env,db}=fixture(t);
  env.OTP_MODE="live";
  env.OTP_DAILY_SEND_LIMIT="2";
  delete env.TEST_RECIPIENT;
  delete env.OTP_GOOGLE_PILOT;
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0)");
  for(const id of ["p3.check.1.started","p3.pilot.attempt","p3.private.1.denied"]){
    db.prepare("INSERT INTO otp_rate_limits VALUES (?,1,1)").run(id);
    assert.equal(await deliver(env,address.email,"000000"),false);
    db.prepare("DELETE FROM otp_rate_limits WHERE rate_key=?").run(id);
  }
  assert.equal(fetch.mock.callCount(),0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM otp_rate_limits").get().n,1);
});

test("the third pilot send can finish even when no more deliveries are allowed",async t=>{
  const {db,env,state,send,verify}=await account(t);
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.pilot.prior',1,1)");
  assert.equal((await send()).status,200);
  assert.equal((await send()).status,503);
  assert.equal((await verify()).status,200);
  assert.equal(state.messages,1);
  assert.equal(state.applied,1);
  db.exec("UPDATE email_otp_challenges SET expires_at=0");
  await worker.scheduled({cron:"*/15 * * * *"},env);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,0);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*'").get().n,3);
});

test("independent live fixture keeps the mailbox slot on cooldown and consumes one IP slot per request",async t=>{
  const {db,env,state,send,verify}=await account(t,{seed:false});
  env.OTP_MODE="live";
  env.OTP_DAILY_SEND_LIMIT="2";
  env.OTP_GOOGLE_LIVE=env.OTP_GOOGLE_PILOT;
  delete env.OTP_GOOGLE_PILOT;
  delete env.TEST_RECIPIENT;
  assert.equal((await send()).status,503);
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0)");
  assert.equal((await send()).status,200);
  assert.equal((await send()).status,429);
  assert.equal(state.messages,1);
  const count=kind=>db.prepare("SELECT COUNT(*) n FROM otp_rate_limits WHERE rate_key GLOB ?")
    .get("p3."+kind+".*").n;
  assert.equal(count("ip"),2);
  assert.equal(count("mail"),1);
  assert.equal(count("pilot"),0);
  assert.equal((await verify()).status,200);
  assert.equal(state.applied,1);
});

test("live delivery requires an independent opt-in and rolling 24-hour cap including failed attempts",async t=>{
  const {env,db}=fixture(t);
  env.OTP_MODE="live";
  delete env.OTP_GOOGLE_PILOT;
  delete env.TEST_RECIPIENT;
  const ship=()=>deliver(env,"test@example.test","000000");
  fetch.mock.mockImplementation(async()=>Response.json({messageId:"test"},{status:201}));
  env.OTP_DAILY_SEND_LIMIT="2";
  assert.equal(await ship(),false);
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0)");
  for (const invalid of [undefined,"","0",2,"-1","2.0","2e5"," 2","301","1000"]){
    env.OTP_DAILY_SEND_LIMIT=invalid;
    assert.equal(await ship(),false);
  }
  assert.equal(fetch.mock.callCount(),0);
  env.OTP_DAILY_SEND_LIMIT="2";
  const day=Date.parse("2026-12-29T00:00:00Z");
  let now=day+123;
  t.mock.method(Date,"now",()=>now);
  fetch.mock.mockImplementationOnce(async()=>{throw Error("unknown delivery");});
  await assert.rejects(ship(),/unknown delivery/);
  assert.equal((await Promise.all([ship(),ship(),ship()])).filter(Boolean).length,1);
  now=day+86400000;
  await cleanup(env,now);
  assert.equal(await ship(),false);
  now=day-1;
  assert.equal(await ship(),false);
  now=day+86400000+123;
  await cleanup(env,now);
  assert.equal(await ship(),true);
  assert.equal(fetch.mock.callCount(),3);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits WHERE rate_key GLOB 'p3.budget.*'").get().n,1);
  assert.equal(db.prepare("SELECT hits FROM otp_rate_limits WHERE rate_key='p3.live.dispatch'").get().hits,0);
});

test("a live dispatch marker stops pilot requests even with completed test evidence",async t=>{
  const {db,send,state}=await account(t);
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0)");
  assert.equal((await send()).status,503);
  assert.equal(state.messages,0);
});

test("scheduled cleanup preserves active challenges, current limits, pilot evidence and unrelated data",async t=>{
  const {db,env,send}=await account(t);
  assert.equal((await send()).status,200);
  const now=Date.now();
  db.exec(`INSERT INTO otp_rate_limits VALUES ('p3.ip.expired',1,1),('p3.mail.expired',1,1),('other',1,1);
    INSERT INTO email_otp_challenges VALUES ('p3.expired','dummy',0,1,0,'failed',NULL,'dummy'),
      ('other','dummy',0,1,0,'failed',NULL,'dummy')`);
  await worker.scheduled({cron:"*/15 * * * *"},{...env,OTP_MODE:"off"});
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,3);
  await worker.scheduled({cron:"*/15 * * * *"},env);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,2);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges WHERE expires_at>?").get(now).n,1);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits WHERE rate_key GLOB '*.expired'").get().n,0);
  assert.equal(db.prepare("SELECT count(*) n FROM otp_rate_limits").get().n,9);
});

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
    {firebase:{sign_in_provider:"google.com"}},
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

test("closed and named remote sessions both use only the approved staging Worker",async()=>{
  const {serviceConfig}=await import("../pilot-client.mjs");
  for(const named of [false,true]){
    const config=serviceConfig("b".repeat(32),named);
    assert.equal(config.name,"kharchasaathi-email-otp-staging");
    assert.deepEqual(config.services,[{binding:"TARGET",service:config.name,remote:true,
      ...(named?{entrypoint:"EmailPilot"}:{})}]);
    assert.equal(config.workers_dev,false);
    assert.equal(config.preview_urls,false);
    assert.equal(config.observability.enabled,false);
    assert.equal(config.routes,undefined);
  }
});

test("private operator checks the account before approval and verifies one message without a public call",async t=>{
  const {exercise,serviceConfig}=await import("../pilot-client.mjs");
  const {env,state,token,db,user:remote}=await account(t);
  const config=serviceConfig("a".repeat(32));
  assert.deepEqual(config.services,[{binding:"TARGET",service:"kharchasaathi-email-otp-staging",
    remote:true,entrypoint:"EmailPilot"}]);
  assert.equal(config.workers_dev || config.preview_urls || config.observability.enabled,false);
  assert.throws(()=>serviceConfig("untrusted"));
  const user={...address,emailVerified:false,async getIdTokenResult(fresh){
    assert.ok(fresh);
    return {token,signInProvider:"password",claims:{sub:address.uid,email:address.email,aud:project,
      email_verified:user.emailVerified,iss:"https://securetoken.google.com/"+project}};
  }};
  const steps=[],progress=[];
  const inputs={user,current:()=>user,service:{async fetch(url,options){
    const req=new Request(url,options);
    assert.equal(new URL(url).origin,"https://kharchasaathi.in");
    assert.equal(req.headers.get("CF-Connecting-IP"),null);
    const result=await worker.fetch(req,env);
    steps.push([new URL(url).pathname.split("/").at(-1),result.status]);
    return result;
  }},approve:async()=>false,readCode:async()=>state.otp,refresh:async()=>{user.emailVerified=remote.emailVerified;},
    progress:message=>progress.push(message)};
  assert.equal(await exercise(inputs),false);
  assert.equal(state.messages,0);
  assert.equal(db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,0);
  await assert.rejects(exercise({...inputs,current:()=>({...user})}));
  assert.equal(await exercise({...inputs,approve:async()=>true}),true);
  assert.deepEqual(steps,[["check",200],["check",200],["send",200],["verify",400],["verify",200],["verify",401]]);
  assert.equal(state.messages,1);
  assert.equal(state.applied,1);
  assert.equal(progress.at(-1),"KS_PRIVATE_EMAIL_VERIFIED");
  await assert.rejects(exercise(inputs));
  assert.equal(state.messages,1);
});

async function operator(t,drop=""){
  const {exercise}=await import("../pilot-client.mjs");
  const {env,state,token,db,user:remote,send}=await account(t);
  const user={...address,emailVerified:false,async getIdTokenResult(fresh){
    assert.ok(fresh);
    return {token,signInProvider:"password",claims:{sub:user.uid,email:user.email,aud:project,
      email_verified:user.emailVerified,iss:"https://securetoken.google.com/"+project}};
  }};
  const steps=[],markers=[];
  let changed=false;
  const input={user,current:()=>changed?null:user,approve:async()=>true,readCode:async()=>state.otp,
    refresh:async()=>{user.emailVerified=remote.emailVerified;},progress:m=>markers.push(m),
    service:{async fetch(url,options){
      const response=await worker.fetch(new Request(url,options),env);
      const action=new URL(url).pathname.split("/").at(-1);
      steps.push(action);
      if(drop===action && response.status===200)throw Error("simulated interruption");
      return response;
    }}};
  return {run:opts=>exercise({...input,...opts}),db,state,steps,markers,user,remote,send,
    change:()=>{changed=true;}};
}

test("resume finishes the last permitted delivery without a send or a spare slot",async t=>{
  const op=await operator(t);
  op.db.exec("INSERT INTO otp_rate_limits VALUES ('p3.pilot.prior',1,1)");
  assert.equal((await op.send()).status,200);
  assert.equal(await op.run({resume:true,approve:async()=>false}),false);
  assert.equal(await op.run({resume:true}),true);
  assert.deepEqual(op.steps,["verify","verify","verify"]);
  assert.equal(op.state.messages,1);
  assert.equal(op.state.applied,1);
  assert.equal(op.markers.at(-1),"KS_PRIVATE_EMAIL_VERIFIED");
  assert.equal(await op.run({resume:true}),false);
  assert.equal(op.markers.at(-1),"KS_VERIFIED_REVIEW_REQUIRED");
  assert.equal(op.steps.length,3);
});

test("interrupted send never retries, later recovery uses the same delivery",async t=>{
  const op=await operator(t,"send");
  assert.equal(await op.run(),false);
  assert.equal(op.markers.at(-1),"KS_DELIVERY_UNCONFIRMED");
  assert.deepEqual(op.steps,["check","send"]);
  assert.equal(await op.run({resume:true}),true);
  assert.equal(op.state.messages,1);
  assert.equal(op.state.applied,1);
});

test("lost success checks fresh identity without retrying or declaring full proof",async t=>{
  const op=await operator(t,"verify");
  assert.equal(await op.run(),false);
  assert.deepEqual(op.steps,["check","send","verify","verify"]);
  assert.equal(op.state.messages,1);
  assert.equal(op.state.applied,1);
  assert.equal(op.markers.at(-1),"KS_VERIFIED_REVIEW_REQUIRED");
  assert.equal(op.markers.includes("KS_PRIVATE_EMAIL_VERIFIED"),false);
});

test("a changed session can never establish recovered verification",async t=>{
  const op=await operator(t,"verify");
  assert.equal(await op.run({refresh:async()=>{op.change();op.user.emailVerified=true;}}),false);
  assert.equal(op.markers.at(-1),"KS_VERIFICATION_UNCONFIRMED");
  await assert.rejects(op.run({resume:true}));
  assert.equal(op.state.messages,1);
  assert.equal(op.state.applied,1);
});

// Load only the locally built module. No deployment configuration or network.
const dashboardModule=()=>import("data:text/javascript;base64,"+Buffer.from(bundleLive()).toString("base64"));

test("dashboard module rejects 48 requests and ignores all four scheduled events when unconfigured",async t=>{
  const mod=await dashboardModule();
  assert.deepEqual(Object.keys(mod),["default"]);
  const live=mod.default;
  assert.deepEqual(Object.keys(live).sort(),["fetch","scheduled"]);
  t.mock.method(globalThis,"fetch",async()=>{throw Error("No external requests allowed");});
  let requests=0;
  for(const env of [{},{OTP_MODE:"off"},{OTP_MODE:"pilot"},{OTP_MODE:"live"}]){
    for(const path of ["/","/api/email-otp/send","/api/email-otp/verify","/api/email-otp/check"]){
      for(const method of ["GET","OPTIONS","POST"]){
        const origin="https://kharchasaathi.in";
        const response=await live.fetch(new Request(origin+path,{method,headers:{Origin:origin}}),env);
        assert.equal(response.status,503);
        assert.equal(response.headers.get("Cache-Control"),"no-store");
        assert.equal(response.headers.get("X-Content-Type-Options"),"nosniff");
        assert.deepEqual(await response.json(),{ok:false});
        requests++;
      }
    }
    await live.scheduled({cron:"*/15 * * * *"},env);
  }
  assert.equal(requests,48);
  assert.equal(fetch.mock.callCount(),0);
});

for(const [name,load] of [["source",()=>import("../src/live.js")],["dashboard",dashboardModule]]){
  test(name+" live release rehearsal isolates pilot, pauses requests and retention, and preserves the spend limit",async t=>{
    await rehearseRelease(t,(await load()).default);
  });
}

async function rehearseRelease(t,live){
  const {db,env,state,token}=await account(t,{seed:false});
  const origin="https://kharchasaathi.in";
  const request=(action="send",body={})=>live.fetch(new Request(origin+"/api/email-otp/"+action,{
    method:"POST",headers:{Origin:origin,Authorization:"Bearer "+token,"Content-Type":"application/json",
      "CF-Connecting-IP":"192.0.2.17"},body:JSON.stringify(body)}),env);
  const cron=()=>live.scheduled({cron:"*/15 * * * *"},env);
  const count=prefix=>db.prepare("SELECT COUNT(*) n FROM otp_rate_limits WHERE rate_key GLOB ?")
    .get("p3."+prefix+".*").n;
  db.exec("INSERT INTO otp_rate_limits VALUES ('p3.live.dispatch',0,0),('p3.ip.old',1,1)");
  assert.equal((await request("check")).status,503);
  await cron();
  assert.equal(count("ip"),1);
  env.OTP_MODE="live";
  env.OTP_DAILY_SEND_LIMIT="1";
  env.OTP_GOOGLE_LIVE=env.OTP_GOOGLE_PILOT;
  delete env.OTP_GOOGLE_PILOT;
  delete env.TEST_RECIPIENT;
  for(const [key,val] of [["OTP_PILOT_UNTIL","0"],["OTP_PILOT_ENROLL_KEY",""],["OTP_GOOGLE_PILOT",{}],["TEST_RECIPIENT",""],
      ["FIREBASE_SERVICE_ACCOUNT_JSON",""]]){
    env[key]=val;
    assert.equal((await request()).status,503);
    await cron();
    assert.equal(count("ip"),1);
    delete env[key];
  }
  assert.equal(fetch.mock.callCount(),0);
  assert.equal((await request("check")).status,404);
  assert.equal((await request()).status,200);
  assert.equal(state.messages,1);
  assert.equal(count("budget"),1);
  const calls=fetch.mock.callCount();
  env.OTP_MODE="off";
  assert.equal((await request()).status,503);
  assert.equal((await request("verify",{otp:state.otp})).status,503);
  await cron();
  assert.equal(fetch.mock.callCount(),calls);
  assert.equal(count("ip"),2);
  assert.equal(state.applied,0);
  assert.equal(state.messages,1);
  env.OTP_MODE="live";
  await cron();
  assert.equal(count("ip"),1);
  assert.equal(count("budget"),1);
  assert.equal((await request("verify",{otp:state.otp})).status,200);
  assert.equal((await request("verify",{otp:state.otp})).status,401);
  assert.equal(state.applied,1);
  assert.equal(state.messages,1);
  assert.equal(count("budget"),1);
}

async function enrollment(t){
  const {enrollmentReady}=await import("../src/challenges.js");
  const {enrollAccount}=await import("../pilot-client.mjs");
  const {randomBytes}=await import("node:crypto");
  const {db,env}=fixture(t);
  seedDelivery(db);
  const key=randomBytes(32).toString("hex");
  env.OTP_PILOT_ENROLL_KEY=key;
  env.OTP_PILOT_UNTIL=String(Date.now()+900000);
  const history=[],markers=[];
  let user=null,calls=0;
  const input={key,email:address.email,current:()=>user,
    progress:message=>markers.push(message),approve:async()=>true,readPassword:async()=>crypto.randomUUID(),
    create:async email=>{
      calls++;
      user={email,uid:address.uid,emailVerified:false};
      return {user};
    },
    service:{async fetch(url,opt){
      const req=new Request(url,opt);
      history.push(req);
      assert.equal(req.method,"POST");
      assert.equal(req.url,"https://kharchasaathi.in/api/email-otp/check");
      assert.equal(req.body,null);
      assert.ok(!JSON.stringify([...req.headers]).includes(address.email));
      const ok=await enrollmentReady(req,env);
      return new Response(null,{status:ok?204:403,headers:{"Cache-Control":"no-store"}});
    }}};
  return {env,db,history,markers,run:opts=>enrollAccount({...input,...opts}),count:()=>calls};
}

test("owner enrollment confirms the fixed mailbox before and after consent without dispatch",async t=>{
  const e=await enrollment(t);
  assert.equal(await e.run({approve:async()=>false}),null);
  assert.equal(e.count(),0);
  assert.equal(e.history.length,1);
  const user=await e.run();
  assert.equal(user.emailVerified,false);
  assert.equal(user.uid,address.uid);
  assert.equal(e.history.length,3);
  assert.equal(e.count(),1);
  await assert.rejects(e.run());
  assert.equal(e.count(),1);
  assert.equal(e.markers.at(-1),"KS_PILOT_ACCOUNT_CREATED");
  assert.equal(e.db.prepare("SELECT count(*) n FROM email_otp_challenges").get().n,0);
  assert.equal(fetch.mock.callCount(),0);
});

test("enrollment rejects a wrong alias, expired session, stale proof, live config and previous delivery",async t=>{
  const e=await enrollment(t);
  await assert.rejects(e.run({email:"different"+address.email}));
  await assert.rejects(e.run({email:"unapproved@example.test"}));
  await assert.rejects(e.run({key:"a".repeat(64)}));
  for(const [name,value] of [["OTP_PILOT_UNTIL",String(Date.now()-1)],["OTP_MODE","live"],
    ["OTP_GOOGLE_LIVE",{}],["FIREBASE_SERVICE_ACCOUNT_JSON",""],["OTP_PILOT_ENROLL_KEY",undefined]]){
    const old=e.env[name];e.env[name]=value;
    await assert.rejects(e.run());
    if(old===undefined)delete e.env[name];else e.env[name]=old;
  }
  await assert.rejects(e.run({readPassword:async()=>{
    e.db.exec("INSERT INTO otp_rate_limits VALUES ('p3.pilot.existing',1,1)");
    return crypto.randomUUID();
  }}));
  assert.equal(e.count(),0);
  assert.equal(fetch.mock.callCount(),0);
});

test("ambiguous account creation does not retry or send any messages",async t=>{
  const e=await enrollment(t);
  let attempts=0;
  assert.equal(await e.run({create:async()=>{attempts++;throw Error("unknown result");}}),null);
  assert.equal(e.markers.at(-1),"KS_ACCOUNT_REVIEW_REQUIRED");
  assert.equal(attempts,1);
  assert.equal(fetch.mock.callCount(),0);
});

test("private startup failures only expose fixed numeric reasons",async()=>{
  const {sessionExit}=await import("../pilot-client.mjs");
  for(const [cause,expected] of [
    [{code:10000},29],
    [{telemetryMessage:"user access missing service token non interactive"},30],
    [{telemetryMessage:"user access missing cloudflared"},31],
    [new Error("Failed to authenticate with Cloudflare Access"),32],
    [{code:"ERR_RUNTIME_FAILURE"},33],[{code:10049},34],[{code:"ENOTFOUND"},35],
    [{code:10063},36],[{code:12345},37],[{code:10021},38],
    [new Error("untrusted message with private data"),22]
  ]){
    const event={type:"error",reason:"Error reloading remote server",cause};
    assert.equal(sessionExit(new Error("redacted",{cause:event})),expected);
  }
  const cycle={};
  cycle.cause=cycle;
  assert.equal(sessionExit(cycle),22);
});
