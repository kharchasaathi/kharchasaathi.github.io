import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import {readFileSync} from "node:fs";

const uid = "local-fixture";
const email = "manager@example.test";
const now = Math.floor(Date.now() / 1000);
const accounts = () => ({localId: uid, email, emailVerified: true, validSince: String(now - 300),
  providerUserInfo: [{providerId:"google.com", rawId:"google-test", email}, {providerId:"password", email}]});
const pair = await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["sign","verify"]);
const publicKey = await crypto.subtle.exportKey("jwk",pair.publicKey);
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
async function token(fields={}, header={}) {
  const project = "kharchasaathi-main";
  const claims = {sub:uid, user_id:uid, aud:project, iss:"https://securetoken.google.com/"+project,
    iat:now-5,auth_time:now-10,exp:now+3600,email,email_verified:true,
    firebase:{identities:{email:[email],"google.com":["google-test"]}}, ...fields};
  const input = enc({alg:"RS256",kid:"key1",...header})+"."+enc(claims);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,Buffer.from(input));
  return input+"."+Buffer.from(signature).toString("base64url");
}
const env = {FIREBASE_WEB_API_KEY:"test",ADMIN_ALLOWLIST:{get:async key=>key===email?"enabled:"+uid:null},
  INVITATION_LIMIT:{limit:async()=>({success:true})}};
function request(route, t, body, bindings=env, method="POST"){
  const headers={"CF-Connecting-IP":"192.0.2.1"};
  if(t)headers.Authorization="Bearer "+t;
  return worker.fetch(new Request("https://unit.invalid/api/admin-auth/"+route,{method,headers,body}),bindings);
}
test("admin deployment opts out of the default public host and version URLs",()=>{
  // Check root settings only. Never dump the configuration or namespace ID.
  const config=readFileSync(new URL("../wrangler.toml",import.meta.url),"utf8");
  const root=config.split(/^[ \t]*\[/m,1)[0];
  for(const field of ["workers_dev","preview_urls"]){
    const disabled=new RegExp("^[ \\t]*"+field+"[ \\t]*=[ \\t]*false[ \\t]*(?:#.*)?$","m");
    assert.ok(disabled.test(root),field+" must be explicitly disabled");
  }
});

test("workers.dev addresses cannot reach any admin bindings, including a version URL",async()=>{
  let reads=0;
  const bindings=new Proxy({},{get(){reads++;throw Error("unreachable");}});
  for(const host of ["admin.example.workers.dev","version-admin.example.workers.dev","admin.example.workers.dev."]){
    for(const route of ["invitation","authorize"]){
      const response=await worker.fetch(new Request("https://"+host+"/api/admin-auth/"+route,{
        method:"POST",headers:{"CF-Connecting-IP":"192.0.2.1",Origin:"https://kharchasaathi.in"}
      }),bindings);
      assert.equal(response.status,404);
      assert.equal((await response.json()).admin,undefined);
      assert.match(response.headers.get("cache-control"),/no-store/);
    }
  }
  assert.equal(reads,0);
});

test("real bodyless Admin and dashboard requests reach authorization",async t=>{
  let user=accounts(), key="key1";
  t.mock.method(globalThis,"fetch",async url=>{
    if(String(url).startsWith("https://www.googleapis.com/service_accounts/")) return Response.json({keys:[...new Set(["key1",key])].map(kid=>({...publicKey,kid}))});
    assert.equal(new URL(url).pathname,"/v1/accounts:lookup");
    return Response.json({users:[user]});
  });
  const valid=await token();
  const auth=(value,bindings=env)=>request("authorize",value,undefined,bindings);
  assert.equal((await auth()).status,401);
  const response=await auth(valid);
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual([result.admin,result.lifetimeFree,result.uid],[true,true,uid]);
  key="key2";
  assert.equal((await auth(await token({}, {kid:key}))).status,200);
  for(const invalid of ["malformed",valid.slice(0,-8)+"garbage",await token({}, {alg:"none"}),await token({}, {kid:"unknown"}),
      await token({}, {kid:""}), ...await Promise.all([{iss:"wrong"},{aud:"wrong"},{sub:""},{user_id:"other"},
      {email_verified:false},{exp:now-2},{iat:now+300},{auth_time:now+80},{nbf:now+100},{exp:"unknown"}].map(c=>token(c)))]){
    assert.equal((await auth(invalid)).status,401);
  }
  assert.equal((await auth(await token({firebase:{identities:{email:[email]}}}))).status,403);
  for(const changed of [{disabled:true},{emailVerified:false},{validSince:String(now)},{localId:"other"},
      {email:"other@example.test"},{providerUserInfo:[]},{validSince:"invalid"}]){
    user={...accounts(),...changed};
    assert.equal((await auth(valid)).status,403);
  }
  user=accounts();
  assert.equal((await auth(valid,{...env,ADMIN_ALLOWLIST:{get:async()=>null}})).status,403);
  assert.equal((await auth(valid)).status,200);
  assert.equal((await auth(valid,{...env,ADMIN_ALLOWLIST:{get:async()=>{throw Error("offline")}}})).status,503);
  assert.equal((await auth(valid,{...env,FIREBASE_WEB_API_KEY:""})).status,503);
});
test("only invitations consume JSON and require the edge limit",async()=>{
  const body=JSON.stringify({email});
  for(const bad of ["", "[]", "null", "{", JSON.stringify({email:1})," ".repeat(4200)+body])
    assert.equal((await request("invitation",null,bad)).status,400);
  assert.equal((await request("invitation",null,body)).status,401);
  assert.equal((await request("invitation",null,body,{...env,INVITATION_LIMIT:null})).status,503);
  assert.equal((await request("invitation",null,body,{...env,INVITATION_LIMIT:{limit:async()=>({success:false})}})).status,429);
  for(const success of ["false","true",1,{},undefined]){
    const limit={limit:async()=>({success})};
    assert.equal((await request("invitation",null,body,{...env,INVITATION_LIMIT:limit})).status,503);
  }
  assert.equal((await request("other")).status,404);
  assert.equal((await request("authorize",null,undefined,env,"GET")).status,405);
});

test("grant writes require a fresh allowlist decision, dedicated identity and one narrow server timestamp",async t=>{
  const original=await token();
  let writes=0, revoke=false, fail=false, exchanged={}, receipt;
  const instant=new Date().toISOString();
  const saved={updateTime:instant,transformResults:[{timestampValue:instant}]};
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const u=new URL(url);
    if(u.host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    if(u.host==="identitytoolkit.googleapis.com")return Response.json({users:[accounts()]});
    if(u.host==="securetoken.googleapis.com"){
      assert.equal(opts.redirect,"error");
      return Response.json({user_id:"writer",id_token:"writer-session",project_id:"116390837159",...exchanged});
    }
    assert.equal(u.host,"firestore.googleapis.com");
    assert.equal(opts.headers.authorization,"Bearer writer-session");
    assert.equal(opts.redirect,"error");
    const {writes:rows}=JSON.parse(opts.body);
    assert.equal(rows.length,1);
    assert.equal(rows[0].update.name,"projects/kharchasaathi-main/databases/(default)/documents/_accessGrants/"+uid);
    assert.deepEqual(rows[0].update.fields,{email:{stringValue:email},authTime:{integerValue:String(now-10)}});
    assert.deepEqual(rows[0].updateTransforms,[{fieldPath:"checkedAt",setToServerValue:"REQUEST_TIME"}]);
    writes++;
    return fail?new Response(null,{status:403}):Response.json(receipt??{commitTime:instant,writeResults:[saved]});
  });
  const bindings={...env,ADMIN_ALLOWLIST:{get:async()=>revoke?null:"enabled:"+uid},
    LEASE_WRITER_UID:"writer",LEASE_WRITER_REFRESH:"test",LEASE_LIMIT:{limit:async()=>({success:true})}};
  const call=extra=>worker.fetch(new Request("https://unit.invalid/api/admin-auth/authorize",{
    method:"POST",headers:{Authorization:"Bearer "+original,"X-KS-Write-Lease":"1"}
  }),{...bindings,...extra});
  assert.equal((await call({LEASE_WRITER_REFRESH:""})).status,503);
  assert.equal((await call({LEASE_WRITER_UID:"unexpected"})).status,503);
  assert.equal((await call({LEASE_LIMIT:null})).status,503);
  assert.equal((await call({LEASE_LIMIT:{limit:async()=>{throw Error("offline");}}})).status,503);
  assert.equal((await call({LEASE_LIMIT:{limit:async()=>({success:false})}})).status,429);
  for(const success of ["false","true",1,{},undefined]){
    assert.equal((await call({LEASE_LIMIT:{limit:async()=>({success})}})).status,503);
  }
  for(exchanged of [{project_id:"unrelated"},{project_id:undefined},{id_token:{}},{id_token:""}]){
    assert.equal((await call()).status,503);
  }
  exchanged={};
  assert.equal(writes,0);
  assert.equal((await (await call()).json()).writeLease,true);
  assert.equal(writes,1);
  revoke=true;
  assert.equal((await call()).status,403);
  assert.equal(writes,1);
  revoke=false;fail=true;
  assert.equal((await call()).status,503);
  fail=false;
  for(receipt of [{writeResults:[saved]},{commitTime:instant,writeResults:[]},
      {commitTime:instant,writeResults:[saved,saved]},
      {commitTime:instant,writeResults:[{updateTime:instant}]},
      {commitTime:instant,writeResults:[{...saved,transformResults:[{timestampValue:"invalid"}]}]},
      {commitTime:instant,writeResults:[{...saved,transformResults:[{timestampValue:"2000-01-01T00:00:00Z"}]}]}]){
    const res=await call();
    assert.equal(res.status,503);
    assert.equal((await res.json()).writeLease,undefined);
  }
});

test("an email invitation alone never authorizes an account or issues a write lease",async t=>{
  const original=await token();
  let grants=0;
  t.mock.method(globalThis,"fetch",async url=>{
    const host=new URL(url).host;
    if(host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    if(host==="identitytoolkit.googleapis.com")return Response.json({users:[accounts()]});
    grants++;
    throw Error("unexpected writer call");
  });
  const invitation={...env,ADMIN_ALLOWLIST:{get:async key=>key===email?"enabled":null}};
  const result=await request("invitation",null,JSON.stringify({email}),invitation);
  assert.equal(result.status,401);
  assert.equal((await result.json()).eligible,undefined);
  const denied=await request("authorize",original,undefined,invitation);
  assert.equal(denied.status,403);
  const lease=await worker.fetch(new Request("https://unit.invalid/api/admin-auth/authorize",{
    method:"POST",headers:{Authorization:"Bearer "+original,"X-KS-Write-Lease":"1"}
  }),invitation);
  assert.equal(lease.status,403);
  assert.equal(grants,0);
});

test("matching verified emails cannot move approval between two distinct Firebase UIDs",async t=>{
  let selected=uid;
  let record="enabled:"+uid;
  const bindings={...env,ADMIN_ALLOWLIST:{get:async key=>key===email?record:null}};
  t.mock.method(globalThis,"fetch",async url=>{
    if(new URL(url).host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    return Response.json({users:[{...accounts(),localId:selected}]});
  });
  const authorize=async(id,extra={})=>{
    selected=id;
    return request("authorize",await token({sub:id,user_id:id,...extra}),undefined,bindings);
  };
  const invitation=await request("invitation",null,JSON.stringify({email}),bindings);
  assert.equal(invitation.status,401);
  assert.equal((await invitation.json()).eligible,undefined);
  const other="local-alternate";
  assert.equal((await authorize(uid)).status,200);
  const wrong=await authorize(other);
  assert.equal(wrong.status,403);
  const denial=await wrong.text();
  assert.equal(denial.includes(uid)||denial.includes(other)||denial.includes(email),false);
  assert.equal((await authorize(uid.toUpperCase())).status,403);
  assert.equal((await authorize(uid,{ksLeaseWriter:true})).status,403);
  assert.equal((await authorize(uid,{firebase:{tenant:"other",identities:{email:[email],"google.com":["google-test"]}}})).status,403);
  record=null;
  assert.equal((await authorize(uid)).status,403);
  record="enabled:"+other;
  assert.equal((await authorize(uid)).status,403);
  assert.equal((await authorize(other)).status,200);
  assert.equal((await authorize(uid)).status,403);
});

test("shop popup preparation is limited to a fresh, verified password login with a current invitation",async t=>{
  const {dashboardModule}=await import("../dashboard-module.mjs");
  const source=dashboardModule("admin-check");
  const service=(await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"))).default;
  const host="https://kharchasaathi.in",mail="shop-fixture@gmail.com";
  const auth={identities:{email:[mail]},sign_in_provider:"password"};
  const profile={...accounts(),email:mail,providerUserInfo:[{providerId:"password",email:mail}]};
  let user=profile,record="enabled",reads=0;
  const bindings={...env,ADMIN_ALLOWLIST:{get:async key=>{assert.equal(key,mail);reads++;return record;}}};
  t.mock.method(globalThis,"fetch",async url=>{
    if(new URL(url).host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    assert.equal(new URL(url).pathname,"/v1/accounts:lookup");
    return Response.json({users:[user]});
  });
  const send=async (extra={},origin=host,body=undefined,config=bindings)=>{
    const credential=await token({email:mail,firebase:auth,...extra});
    return service.fetch(new Request(host+"/api/admin-auth/shop-check/ready",{method:"POST",body,
      headers:{origin,"CF-Connecting-IP":"192.0.2.1",authorization:"Bearer "+credential}}),config);
  };
  for(const info of [{email_verified:false},{email:"third@example.test"},{firebase:{...auth,tenant:"other"}},
    {auth_time:now-600},{ksLeaseWriter:true},{firebase:{...auth,sign_in_provider:"custom"}}]){
    assert.ok([401,403].includes((await send(info)).status));
  }
  assert.equal((await send({},"https://other.invalid")).status,403);
  assert.equal((await send({},host,"{}")).status,403);
  assert.equal((await send({},host,undefined,{...bindings,INVITATION_LIMIT:{limit:async()=>({success:false})}})).status,429);
  for(const profileChange of [{disabled:true},{localId:"other"},{emailVerified:false},
    {providerUserInfo:[...profile.providerUserInfo,{providerId:"google.com",email:mail}]}]){
    user={...profile,...profileChange};
    assert.equal((await send()).status,403);
  }
  user=profile;
  assert.equal(reads,0);
  const answer=await send();
  assert.equal(answer.status,200);
  assert.deepEqual(await answer.json(),{ready:true});
  for(record of [null,"enabled:"+uid,"enabled:other","true"])assert.equal((await send()).status,403);
  assert.equal(reads,5);
  record="enabled";
  // Some runtimes expose a stream for a POST containing zero bytes.
  assert.equal((await send({},host,"")).status,200);
  assert.equal((await send({},host," ")).status,403);
  assert.equal((await send({},host,new Uint8Array(0))).status,200);
  const expired=await send({auth_time:now-301});
  assert.equal(expired.status,403);
  assert.deepEqual(await expired.json(),{error:"Shop check unavailable.",step:"RECENT_LOGIN"});
  assert.equal(reads,7);
  for(const [origin,body] of [["null",undefined],[host,"{}"]]){
    const rejection=await send({},origin,body);
    assert.equal(rejection.status,403);
    const info=await rejection.json();
    assert.equal(info.step,body?"PAYLOAD":"ORIGIN");
    assert.doesNotMatch(JSON.stringify(info),/@|local-fixture|enabled|Bearer/);
  }
});

test("console-pinned writer requires both owner approvals, signed session and a fresh narrow receipt",async t=>{
  const service={uid:"writerA",owner:uid,email:"ksw-"+"a".repeat(32)+"@service.invalid",
    password:"example-only".repeat(4),since:(now-300)*1000};
  const conf={...env,KS_LIMITED_WRITER:JSON.stringify(service),LEASE_LIMIT:{limit:async()=>({success:true})}};
  const original=await token();
  let user=accounts(), result={}, stamp=true, login=0, commits=[], fail=false, allow=true;
  const make=async(bind=conf)=>worker.fetch(new Request("https://kharchasaathi.in/api/admin-auth/authorize",{
    method:"POST",headers:{Authorization:"Bearer "+original,"X-KS-Write-Lease":"1"}}),bind);
  conf.ADMIN_ALLOWLIST={get:async()=>allow?"enabled:"+uid:null};
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const u=new URL(url);
    if(u.host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    if(u.pathname==="/v1/accounts:lookup")return Response.json({users:[user]});
    assert.equal(opts.redirect,"error");
    if(u.pathname==="/v1/accounts:signInWithPassword"){
      login++;
      assert.deepEqual(JSON.parse(opts.body),{email:service.email,password:service.password,returnSecureToken:true});
      return Response.json({email:service.email,localId:service.uid,idToken:"service-only",expiresIn:"3600",...result});
    }
    assert.equal(u.host,"firestore.googleapis.com");
    assert.equal(opts.headers.authorization,"Bearer service-only");
    commits.push(JSON.parse(opts.body));
    if(fail)return new Response(null,{status:403});
    const iso=new Date().toISOString();
    return Response.json({commitTime:iso,writeResults:stamp?[{updateTime:iso,transformResults:[{timestampValue:iso}]}]:[]});
  });
  allow=false;
  assert.equal((await make()).status,403);
  allow=true;
  user={...user,disabled:true};
  assert.equal((await make()).status,403);
  user=accounts();
  for(const patch of [{KS_LIMITED_WRITER:"{}"},{LEASE_WRITER_REFRESH:"mixed"},
    {KS_LIMITED_WRITER:JSON.stringify({...service,owner:"different"})}]){
    assert.equal((await make({...conf,...patch})).status,503);
  }
  assert.equal(login,0);
  for(result of [{email:"different@example.test"},{localId:"different"},{tenantId:"other"},{expiresIn:30}]){
    const res=await make();
    assert.equal(res.status,503);
    assert.doesNotMatch(await res.text(),/example-only|service-only|@service/);
  }
  result={};
  assert.equal(commits.length,0);
  const yes=await make();
  assert.equal(yes.status,200);
  assert.equal((await yes.json()).writeLease,true);
  const row=commits[0].writes[0];
  assert.equal(commits[0].writes.length,1);
  assert.ok(row.update.name.endsWith("/_accessGrants/"+uid));
  assert.deepEqual(row.update.fields,{authTime:{integerValue:String(now-10)},email:{stringValue:email}});
  assert.deepEqual(row.updateTransforms,[{fieldPath:"checkedAt",setToServerValue:"REQUEST_TIME"}]);
  allow=false;
  assert.equal((await make()).status,403);
  assert.equal(commits.length,1);
  allow=true;stamp=false;
  assert.equal((await make()).status,503);
  stamp=true;fail=true;
  assert.equal((await make()).status,503);
  assert.equal(commits.length,3);
});

test("trial admission takes its UID and exact signup time only from Firebase",async t=>{
  const service={uid:"writerB",owner:"owner",email:"ksw-"+"b".repeat(32)+"@service.invalid",
    password:"local-test-only".repeat(3),since:(now-300)*1000};
  let info={},issued=[],denied=false;
  const live={...env,KS_LIMITED_WRITER:JSON.stringify(service),LEASE_LIMIT:{limit:async()=>({success:!denied})}};
  const issue=async (body=undefined,fields={},origin="https://kharchasaathi.in")=>worker.fetch(new Request(
    "https://kharchasaathi.in/api/admin-auth/trial-admission",
    {method:"POST",body,headers:{Origin:origin,Authorization:"Bearer "+await token(fields)}}),live);
  const born=String((now-100)*1000);
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const u=new URL(url);
    if(u.host==="www.googleapis.com")return Response.json({keys:[{...publicKey,kid:"key1"}]});
    if(u.pathname==="/v1/accounts:lookup")return Response.json({users:[{...accounts(),createdAt:born,...info}]});
    if(u.pathname==="/v1/accounts:signInWithPassword")return Response.json({
      email:service.email,localId:service.uid,idToken:"trial-service-only",expiresIn:"3600"});
    assert.equal(u.host,"firestore.googleapis.com");
    assert.equal(opts.headers.authorization,"Bearer trial-service-only");
    issued.push(...JSON.parse(opts.body).writes);
    const iso=new Date().toISOString();
    return Response.json({commitTime:iso,writeResults:[{updateTime:iso,transformResults:[{timestampValue:iso}]}]});
  });
  assert.equal((await request("trial-admission")).status,401);
  assert.equal((await issue('{"uid":"owner"}')).status,400);
  assert.equal((await issue(undefined,{},"https://other.invalid")).status,403);
  for(const fields of [{email_verified:false},{admin:true},{tenant_id:"x"},{ksLeaseWriter:true}]){
    assert.ok([401,403].includes((await issue(undefined,fields)).status));
  }
  denied=true;assert.equal((await issue()).status,429);denied=false;
  for(info of [{disabled:true},{emailVerified:false},{localId:"different"},{createdAt:undefined},
    {createdAt:String(service.since-1)},{createdAt:String((now+500)*1000)}])assert.equal((await issue()).status,403);
  assert.equal(issued.length,0);
  info={};
  assert.deepEqual(await (await issue()).json(),{eligible:true,uid});
  assert.equal(issued.length,1);
  assert.ok(issued[0].update.name.endsWith("/_trialAdmissions/"+uid));
  assert.deepEqual(issued[0].update.fields,{email:{stringValue:email},createdMs:{integerValue:born}});
});
