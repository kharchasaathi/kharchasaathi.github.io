import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {reconcileCounts,verifyPolicyRecovery} from "../scripts/reconcile-account-counts.mjs";

function client(exists = false) {
  const writes = [];
  const user = {uid:"u",email:"u@example.test"};
  const auth = {currentUser:user,onAuthStateChanged(){}};
  const db = {
    collection:name=>({doc:id=>({path:name+"/"+id})}),
    runTransaction:fn=>fn({get:async()=>({exists}),set:(ref,data)=>writes.push([ref.path,data])})
  };
  const firestore = Object.assign(()=>db,{FieldValue:{serverTimestamp:()=> "SERVER_TIME"}});
  const firebase = {apps:[{}],auth:()=>auth,firestore};
  const w = {firebase};
  const scope = {firebase,window:w,location:{pathname:"/login.html"},console,localStorage:{removeItem(){}},setInterval(){},setTimeout(){}};
  // Exercise the real claim transport and the protected profile transaction offline.
  w.ksEmailEndpoint=()=>"https://mock.example.test";
  scope.fetch=async(url,options)=>{
    assert.equal(url,"https://mock.example.test/claim");
    assert.equal(options.headers.authorization,"Bearer fixture-token");
    assert.deepEqual(JSON.parse(options.body),{claimProof:"p".repeat(43)});
    return Response.json({emailVerified:true});
  };
  vm.runInNewContext(readFileSync("js/firebase.js","utf8").replace("async function ensureUserDoc(", "window.testInit=ensureUserDoc; async function ensureUserDoc("),scope);
  return {w,user,writes,init:w.testInit};
}
test("one transaction creates only the matching trial, never a paid proof",async()=>{
  const {user,init,writes}=client();
  await init(user);
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), [
    ["users/u",{email:user.email,businessSetupRequired:true,currencySetupVersion:1,createdAt:"SERVER_TIME",trialStartedAt:"SERVER_TIME"}],
    ["_customerAccess/u",{kind:"trial",start:"SERVER_TIME"}]
  ]);
});
test("no proof on restricted enrollment, account changes or profile retries",async()=>{
  const a=client();
  await a.init(a.user,true);
  assert.deepEqual(a.writes.map(([key])=>key),["users/u"]);
  const b=client(true);
  await b.init(b.user);
  await assert.rejects(b.init({uid:"another"}),/changed/);
  assert.equal(b.writes.length,0);
});
test("the legacy verification transaction checks pre-launch membership and orphan grants before a trial",async()=>{
  const source=readFileSync("functions/index.js","utf8");
  const implementation=source.slice(source.indexOf("async function storeVerification("),
    source.indexOf("exports.claimVerifiedPhone ="));
  for(const scenario of ["new","profile","orphan","readFailed","legacy","missing","empty","unsealed","incomplete","wrongType","oversize","policyError"]){
    const writes=[];
    const tx={
      get:async ref=>{
        if(ref==="_trialPolicy/launch"){
          if(scenario==="policyError" || scenario==="profile")throw Error("offline");
          const policy={state:"sealed-v1",authCount:1,prelaunch:{legacy:true}};
          if(scenario==="legacy") policy.prelaunch={sample:true};
          if(scenario==="empty"){policy.prelaunch={};policy.authCount=0;}
          if(scenario==="oversize"){
            policy.authCount=101;
            policy.prelaunch=Object.fromEntries(Array.from({length:101},(_,i)=>["member"+i,true]));
          }
          if(scenario==="unsealed")policy.state="draft";
          if(scenario==="incomplete")policy.authCount=2;
          if(scenario==="wrongType")policy.prelaunch=["sample"];
          return {exists:scenario!=="missing",data:()=>scenario==="missing"?undefined:policy};
        }
        if(ref==="_accessGrants/sample" && scenario==="readFailed") throw Error("offline");
        return {exists:ref==="users/sample"?scenario==="profile":scenario==="orphan"};
      },
      create:(ref,record)=>writes.push(["create",ref,record]),
      update:(ref,record)=>writes.push(["update",ref,record])
    };
    const db={collection:name=>({doc:id=>name+"/"+id}),runTransaction:fn=>fn(tx)};
    const store=vm.runInNewContext(implementation+"\nstoreVerification",{
      getFirestore:()=>db,FieldValue:{serverTimestamp:()=>"server time"},HttpsError:Error
    });
    const fields={emailVerified:true};
    const run=()=>store({uid:"sample",email:"sample@example.test"},fields);
    if(!["new","profile"].includes(scenario)){
      await assert.rejects(run,["readFailed","policyError"].includes(scenario)?/offline/:/failed-precondition/);
      assert.equal(writes.length,0);
    }else if(scenario==="profile"){
      await run();
      assert.deepEqual(writes,[["update","users/sample",fields]]);
    }else{
      await run();
      assert.deepEqual(writes.map(row=>row.slice(0,2)),[["create","users/sample"],["create","_customerAccess/sample"]]);
      assert.equal(writes[0][2].trialStartedAt,writes[1][2].start);
      assert.equal(writes[1][2].kind,"trial");
      assert.equal(writes[0][2].currencySetupVersion,1);
    }
  }
});
test("verified signup returns only after its first customer transaction succeeds",async()=>{
  const {w,user,writes}=client();
  user.reload=async()=>{user.emailVerified=true;};
  user.getIdToken=async()=>"fixture-token";
  w.auth.createUserWithEmailAndPassword=async()=>({user});
  assert.equal((await w.fsSignUp(user.email,"fixture",null,user.email,"p".repeat(43))).user,user);
  assert.equal(w.__ksSignupInProgress,false);
  assert.equal(writes.length,2);
  assert.equal(writes[0][1].currencySetupVersion,1);
  assert.equal(writes[1][1].kind,"trial");
});
test("profile creation and denied signup never follow a replacement session, even with the same UID",async()=>{
  for(const change of ["none","beforeCommit","afterDenial"]){
    const {w,user,init}=client();
    let exits=0, writes=0;
    user.reload=async()=>{user.emailVerified=true;};
    user.getIdToken=async()=>"fixture-token";
    w.auth.createUserWithEmailAndPassword=async()=>({user});
    w.auth.signOut=async()=>{exits++;};
    w.db.runTransaction=async fn=>{
      await fn({get:async()=>{
        if(change==="beforeCommit")w.auth.currentUser={...user};
        return {exists:false};
      },set:()=>writes++});
      if(change==="afterDenial")w.auth.currentUser={...user};
      throw Object.assign(Error("Unavailable"),{code:"permission-denied"});
    };
    await assert.rejects(w.fsSignUp(user.email,"fixture",null,user.email,"p".repeat(43)));
    assert.equal(w.__ksSignupInProgress,false);
    assert.equal(exits,change==="none"?1:0);
    assert.equal(writes,change==="beforeCommit"?0:2);
    w.auth.currentUser={...user};
    await assert.rejects(init(user),/changed/);
  }
});
test("customer write readiness requires the exact independent record and a current deadline",()=>{
  const {w}=client();
  const now=1700000000000, end=now+12345;
  const ts=n=>({toMillis:()=>n,isEqual:other=>other?.toMillis?.()===n});
  const active=[
    [{plan:"free_trial",trialEndsAt:end},{kind:"legacyTrial",end}],
    [{plan:"paid",subscriptionActive:true,subscriptionEndsAt:end},{kind:"paid",end}],
    [{trialStartedAt:ts(now)},{kind:"trial",start:ts(now)}]
  ];
  for (const [profile,proof] of active){
    const deadline=proof.end??now+14*86400000;
    const ok=(p,r,t=now)=>w.ksCustomerWriteReady(p,r,t);
    assert.equal(ok(profile,proof,deadline-1),true);
    assert.equal(ok(profile,proof,deadline),false);
    assert.equal(ok(profile,null),false);
    assert.equal(ok(profile,{...proof,extra:true}),false);
    assert.equal(ok(profile,{...proof,[proof.kind==="trial"?"end":"start"]:deadline}),false);
    assert.equal(ok(profile,{...proof,kind:"none"}),false);
    assert.equal(ok(profile,proof.end?{...proof,end:end+1}:{...proof,start:ts(now-1)}),false);
    assert.equal(ok({...profile,accountType:"admin"},proof),false);
    assert.equal(ok({...profile,subscriptionExempt:true},proof),false);
  }
  assert.equal(w.ksCustomerWriteReady({trialStartedAt:ts(end)},{kind:"trial",start:ts(end)},now),false);
  assert.equal(w.ksCustomerWriteReady({plan:"free_trial",trialEndsAt:end,subscriptionActive:true},active[0][1],now),false);
});

import {Readable} from "node:stream";
import {inventory,category} from "../scripts/entitlement-inventory.mjs";
test("offline summary never echoes values or treats a date as proof",async()=>{
  const now=1700000000000;
  const input=['{"email":"private@example.test"}','{"plan":"private"}','invalid-secret',
    '{"subscriptionActive":true,"subscriptionEndsAt":1700000000001}'];
  const report=await inventory(Readable.from(input.join("\n")),now);
  assert.equal(report.provenance,"unverified");
  assert.equal(report.total,4);
  assert.equal(report.counts.invalidOrNotRedacted,2);
  assert.equal(report.counts.paidCurrent,1);
  assert.doesNotMatch(JSON.stringify(report),/private|secret|email|1700/);
  const old={plan:"free_trial",trialStartedAt:now-14*86400000,trialEndsAt:now};
  assert.equal(category(old,now),"numericTrialExpired");
  assert.equal(category({...old,trialEndsAt:now+1},now),"reviewDuration");
  assert.equal(category({...old,subscriptionActive:true},now),"conflict");
  assert.equal(category({trialStartedAt:{seconds:now/1000,nanoseconds:0}},now),"timestampTrialCurrent");
  assert.equal(category({accountType:"admin"},now),"adminReview");
});

test("only an exact committed pair can recover a concurrent create denial without a second write",async()=>{
  const t={isEqual:x=>x===t};
  for (const scenario of ["ok","missing","wrongStart","wrongEmail","switched","offline"]){
    const {w,user,init}=client();
    const denied=Object.assign(new Error("rejected"),{code:scenario==="offline"?"unavailable":"permission-denied"});
    let attempts=0, writes=0;
    w.db.runTransaction=async fn=>{
      if (++attempts===1){
        await fn({get:async()=>({exists:false}),set:()=>writes++});
        throw denied;
      }
      return fn({get:async ref=>{
        if(scenario==="switched") w.auth.currentUser={uid:"other"};
        return {data:()=>ref.path==="users/u"?
          {email:scenario==="wrongEmail"?"other@example.test":user.email,createdAt:t,trialStartedAt:t}:
          scenario==="missing"?undefined:{kind:"trial",start:scenario==="wrongStart"?1:t}};
      }});
    };
    if (scenario==="ok") await init(user);
    else await assert.rejects(init(user),e=>e===denied);
    assert.equal(attempts,scenario==="offline"?1:2);
    assert.equal(writes,2);
  }
});

// No Firebase client or credentials. The fixtures contain synthetic keys only.
const resource="projects/kharchasaathi-main/databases/(default)/documents/";
const rows=(name,ids)=>ids.map(id=>({name:resource+name+"/"+id,
  createTime:"2026-01-01T00:00:00Z",updateTime:"2026-01-02T00:00:00Z"}));
function snapshots(auth,profiles,proofs=[],grants=[]){
  return {
    "accounts:batchGet":{users:auth.map(localId=>({localId}))},
    users:{documents:rows("users",profiles)},
    _customerAccess:{documents:rows("_customerAccess",proofs)},
    _accessGrants:{documents:rows("_accessGrants",grants)}
  };
}
const last=url=>url.pathname.split("/").at(-1);
test("private comparison reads only fixed, projected endpoints and follows both page token formats",async()=>{
  const ids=Array.from({length:12},(_,i)=>"synthetic-"+i);
  const data=snapshots(ids.slice(0,6),ids.slice(0,2));
  const calls=[];
  async function request(url,options){
    calls.push(last(url));
    const auth=last(url)==="accounts:batchGet";
    assert.equal(url.origin,auth?"https://identitytoolkit.googleapis.com":"https://firestore.googleapis.com");
    assert.equal(url.pathname,auth?"/v1/projects/kharchasaathi-main/accounts:batchGet":"/v1/"+resource+last(url));
    assert.equal(options.method,"GET");
    assert.equal(options.redirect,"error");
    assert.equal(options.body,undefined);
    assert.equal(url.searchParams.get("fields"),auth?"users(localId),nextPageToken":"documents(name,createTime,updateTime),nextPageToken");
    if(!auth)assert.equal(url.searchParams.get("showMissing"),"true");
    if(!auth && last(url)!=="users")return Response.json({});
    if(!url.searchParams.has(auth?"nextPageToken":"pageToken"))
      return Response.json({...data[last(url)],nextPageToken:"opaque+page"});
    assert.equal(url.searchParams.get(auth?"nextPageToken":"pageToken"),"opaque+page");
    return Response.json(auth?{users:ids.slice(6).map(localId=>({localId}))}:
      {documents:rows("users",[ids[6],ids[11]])});
  }
  const result=await reconcileCounts(request);
  assert.equal(calls.length,12);
  assert.deepEqual(result,{auth:12,profiles:4,matched:4,authOnly:8,profileOnly:0,
    proofs:0,orphanProofs:0,grants:0,orphanGrants:0,missingParents:0});
  assert.doesNotMatch(JSON.stringify(result),/synthetic|opaque|2026/);
});
test("matching uses exact case-sensitive UIDs, excludes missing parents and counts orphan access",async()=>{
  const d=snapshots(["A","b","samePrefix1"],["A","B","samePrefix2"],["A","b"],["B","x"]);
  d.users.documents.push({name:resource+"users/b"});
  assert.deepEqual(await reconcileCounts(async url=>Response.json(d[last(url)])),
    {auth:3,profiles:3,matched:1,authOnly:2,profileOnly:2,proofs:2,orphanProofs:1,
     grants:2,orphanGrants:2,missingParents:1});
});
test("no partial comparison on denied, redirected, malformed, duplicate, changing or endless input",async()=>{
  for(const mode of ["denied","redirect","offline","fields","duplicate","nested","null","drift","loop","limit"]){
    const d=snapshots(["A"],["A"]);
    let reads=0;
    await assert.rejects(()=>reconcileCounts(async url=>{
      if(last(url)!=="users")return Response.json(d[last(url)]);
      reads++;
      if(mode==="denied")return new Response("private message",{status:403});
      if(mode==="redirect")return Response.redirect("https://example.invalid/");
      if(mode==="offline")throw Error("private message");
      if(mode==="fields")d.users.documents[0].fields={email:"private message"};
      if(mode==="duplicate")d.users.documents.push(d.users.documents[0]);
      if(mode==="nested")d.users.documents[0].name+="/data/x";
      if(mode==="null")return Response.json({documents:null});
      if(mode==="drift" && reads>1)return Response.json({documents:rows("users",["changed"])});
      if(mode==="loop" || mode==="limit")return Response.json({nextPageToken:mode==="loop"?"repeat":String(reads)});
      return Response.json(d.users);
    }),{message:"Account comparison incomplete."});
    assert.ok(reads<=4);
  }
});
test("the CLI refuses implicit live reads and ignores private input",()=>{
  for(const args of [[],["--unexpected"],["--read-only=kharchasaathi-main"],
      ["--read-only=kharchasaathi-main","--check-launch-policy"],
      ["--read-only=kharchasaathi-main","--verify-policy-recovery"]]){
    const result=spawnSync(process.execPath,["scripts/reconcile-account-counts.mjs",...args],
      {env:{CI:"true"},input:"private message",encoding:"utf8"});
    assert.equal(result.status,2);
    assert.equal(result.stdout,"");
    assert.doesNotMatch(result.stderr,/private message|credentials|node_modules/);
  }
});

test("optional launch check requires the exact private Auth set in both passes, not just 12 keys",async()=>{
  const ids=Array.from({length:12},(_,i)=>"synthetic-"+i);
  const data=snapshots(ids,ids.slice(0,4));
  for(const mode of ["ok","wrongMember","changed","version","count","notSealed","malformed","denied","extra"]){
    let checks=0;
    const result=reconcileCounts(async (url,opts)=>{
      if(last(url)!=="launch")return Response.json(data[last(url)]);
      assert.equal(url.origin+url.pathname,"https://firestore.googleapis.com/v1/"+resource+"_trialPolicy/launch");
      assert.equal(opts.method,"GET");
      assert.equal(opts.redirect,"error");
      checks++;
      if(mode==="denied")return new Response("private",{status:403});
      const keys=Object.fromEntries(ids.map(id=>[id,{booleanValue:true}]));
      if(mode==="wrongMember" || (mode==="changed" && checks===2)){
        delete keys[ids.at(-1)];keys.other={booleanValue:true};
      }
      if(mode==="malformed")keys[ids[3]]={booleanValue:false};
      const fields={
        state:{stringValue:mode==="notSealed"?"draft":"sealed-v1"},
        authCount:{integerValue:mode==="count"?"11":"12"},
        prelaunch:{mapValue:{fields:keys}}
      };
      if(mode==="extra")fields.unexpected={stringValue:"private"};
      return Response.json({name:resource+"_trialPolicy/launch",fields,
        createTime:"2026-01-01T00:00:00Z",
        updateTime:mode==="version" && checks===2?"2026-01-03T00:00:00Z":"2026-01-02T00:00:00Z"});
    },{checkLaunchPolicy:true});
    if(mode==="ok"){
      const counts=await result;
      assert.equal(checks,2);
      assert.equal(counts.prelaunchMatched,12);
      assert.equal(counts.authOnly,8);
      assert.doesNotMatch(JSON.stringify(counts),/synthetic|private|2026/);
    }else await assert.rejects(result,{message:"Account comparison incomplete."});
  }
});

test("private cutover comparison stops on a document edit even if the UID counts and names match", async()=>{
  for(const source of ["users","_customerAccess","_accessGrants"]){
    for(const field of ["createTime","updateTime"]){
      const d=snapshots(["A"],["A"],["A"],["A"]);
      let pass=0;
      await assert.rejects(()=>reconcileCounts(async url=>{
        if(last(url)===source && ++pass===2) d[source].documents[0][field]="2026-01-01T06:00:00Z";
        return Response.json(d[last(url)]);
      }),{message:"Account comparison incomplete."});
    }
  }
});

test("recovery compares two private policy reads to the original snapshot without listing new signups",async()=>{
  const ids=Array.from({length:12},(_,i)=>"oldTest"+i);
  const original={state:"sealed-v1",authCount:ids.length,prelaunch:Object.fromEntries(ids.map(id=>[id,true]))};
  const text=JSON.stringify(original),name=resource+"_trialPolicy/launch";
  for(const mode of ["ok","changed","wrong","version","miss","extra","shape","outage","unavailable"]){
    const calls=[];
    const result=verifyPolicyRecovery([text.slice(0,9),text.slice(9)],async(url,opts)=>{
      calls.push([String(url),opts.method,opts.redirect,opts.cache]);
      if(mode==="unavailable")throw Error("private message");
      if(mode==="outage" && calls.length===2)return new Response("private message",{status:503});
      const members=Object.fromEntries(ids.map(id=>[id,{booleanValue:true}]));
      if(mode==="wrong" || (mode==="changed" && calls.length===2)){
        delete members.oldTest1;
        members.newCustomer={booleanValue:true};
      }
      if(mode==="miss")delete members.oldTest2;
      if(mode==="extra")members.newCustomer={booleanValue:true};
      if(mode==="shape")members.oldTest1={booleanValue:"true"};
      const updateTime=mode==="version" && calls.length===2?
        "2026-12-01T00:00:00.000002Z":"2026-12-01T00:00:00.000001Z";
      return Response.json({name,updateTime,fields:{state:{stringValue:"sealed-v1"},
        authCount:{integerValue:"12"},prelaunch:{mapValue:{fields:members}}}});
    });
    if(mode==="ok"){
      assert.deepEqual(await result,{recoveryMatched:12});
      assert.equal(calls.length,2);
    }else await assert.rejects(result,{message:"Account comparison incomplete."});
    for(const call of calls)assert.deepEqual(call,["https://firestore.googleapis.com/v1/"+name,"GET","error","no-store"]);
  }
});

test("bad recovery input is rejected before any request and never printed",async()=>{
  let reads=0;
  const valid={state:"sealed-v1",authCount:1,prelaunch:{old:true}};
  for(const bad of [null,{},[],{...valid,state:"draft"},{...valid,authCount:"1"},
    {...valid,authCount:2},{...valid,prelaunch:{old:false}},{...valid,prelaunch:[true]},
    {...valid,prelaunch:{"":true}},{...valid,prelaunch:{"old/shop":true}},
    {...valid,unexpected:"private message"},"private message","x".repeat(65537),Buffer.from([255])]){
    const part=typeof bad==="string"||Buffer.isBuffer(bad)?bad:JSON.stringify(bad);
    await assert.rejects(verifyPolicyRecovery([part],async()=>{reads++;}),{message:"Account comparison incomplete."});
  }
  assert.equal(reads,0);
});

import {prepareLaunch,captureLaunchRoster} from "../scripts/prepare-launch-policy.mjs";

function launchFixture(mode="ok"){
  const ids=Array.from({length:12},(_,i)=>"old-shop-"+i);
  const roster={state:"sealed-v1",authCount:ids.length,prelaunch:Object.fromEntries(ids.map(id=>[id,true]))};
  const data=snapshots(ids,ids.slice(0,4));
  const log={created:0,checks:0,inventory:0,reads:0};
  let policy;
  const request=async(url,options)=>{
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    if(options.method==="POST"){
      assert.equal(url.href,"https://firestore.googleapis.com/v1/"+resource+"_trialPolicy?documentId=launch");
      assert.equal(options.headers["Content-Type"],"application/json");
      assert.equal(log.checks,2);
      assert.equal(log.inventory,2);
      assert.equal(++log.created,1);
      const {fields}=JSON.parse(options.body);
      assert.deepEqual(fields,{state:{stringValue:"sealed-v1"},authCount:{integerValue:"12"},
        prelaunch:{mapValue:{fields:Object.fromEntries(ids.map(id=>[id,{booleanValue:true}]))}}});
      policy={name:resource+"_trialPolicy/launch",fields,updateTime:"2026-12-26T00:00:00.000001Z"};
      if(mode==="lost")throw Error("private failure");
      if(mode==="exists")return new Response("private",{status:409});
      if(mode==="denied")return new Response("private",{status:403});
      if(mode==="wrongResponse")return Response.json({...policy,name:resource+"other"});
      return Response.json(policy);
    }
    assert.equal(options.method,"GET");
    assert.equal(options.body,undefined);
    if(last(url)==="config"){
      assert.equal(url.origin+url.pathname,"https://identitytoolkit.googleapis.com/admin/v2/projects/kharchasaathi-main/config");
      assert.equal(url.searchParams.get("fields"),"name,client(permissions)");
      log.checks++;
      const signup=mode!=="open" && !(mode==="unfrozen" && log.checks===2) && !(mode==="late" && log.created);
      return Response.json({name:mode==="tenant"?"projects/other/config":"projects/kharchasaathi-main/config",
        client:{permissions:{disabledUserSignup:signup,disabledUserDeletion:mode!=="deletion"}}});
    }
    if(last(url)==="launch"){
      assert.ok(policy);
      log.reads++;
      if(mode==="replaced")return Response.json({...policy,updateTime:"2026-12-26T00:00:00.000002Z"});
      return Response.json(policy);
    }
    if(last(url)==="accounts:batchGet"){
      log.inventory++;
      if(mode==="swap" || mode==="lateSwap" && log.created)
        data["accounts:batchGet"].users[11].localId="other-id";
    }
    if(mode==="orphan")data.users.documents[0].name=resource+"users/unknown";
    if(log.created && mode==="lateProfile")data.users.documents[0].name=resource+"users/"+ids.at(-1);
    if(log.created && mode==="lateVersion")data.users.documents[0].updateTime="2026-01-02T00:00:00.000001Z";
    if(mode==="proof")data._customerAccess.documents=rows("_customerAccess",[ids[0]]);
    if(mode==="grant")data._accessGrants.documents=rows("_accessGrants",[ids[0]]);
    if(mode==="parent")data.users.documents.push({name:resource+"users/missing"});
    return Response.json(data[last(url)]);
  };
  return {request,log,copy:[JSON.stringify(roster)]};
}

test("trial cutover is read only by default, verifies a frozen roster and never returns identities",async()=>{
  const {copy,request,log}=launchFixture();
  assert.deepEqual(await prepareLaunch(copy,request),{mode:"preview",auth:12,profiles:4,authOnly:8});
  assert.deepEqual(log,{created:0,checks:2,inventory:2,reads:0});
});
test("first launch creates only the fixed private document, verifying both inventories and its exact version",async()=>{
  const {copy,request,log}=launchFixture();
  assert.deepEqual(await prepareLaunch(copy,request,{create:true}),
    {mode:"created-and-checked",auth:12,profiles:4,authOnly:8});
  assert.deepEqual(log,{created:1,checks:3,inventory:4,reads:2});
});
test("missing freezes, equal-count roster swaps or unexpected records cannot reach a write",async()=>{
  for(const mode of ["open","deletion","unfrozen","tenant","swap","orphan","parent","grant","proof"]){
    const {copy,request,log}=launchFixture(mode);
    await assert.rejects(prepareLaunch(copy,request,{create:true}),{message:"Launch check failed before creation."});
    assert.equal(log.created,0);
  }
});
test("after an ambiguous creation, never retry, replace or delete the policy",async()=>{
  for(const mode of ["exists","denied","lost","wrongResponse","replaced","lateSwap","lateProfile","lateVersion","late"]){
    const {copy,request,log}=launchFixture(mode);
    await assert.rejects(prepareLaunch(copy,request,{create:true}),{message:"Check the existing policy privately. Keep issuance paused."});
    assert.equal(log.created,1);
  }
});
test("creation CLI refuses CI, wrong projects, extra arguments and no operator acknowledgement",()=>{
  const create="--create-only=kharchasaathi-main",frozen="--writes-paused";
  for(const [args,env] of [[[create,frozen],{CI:"true"}],[[create,frozen],{GITHUB_ACTIONS:"true"}],
    [[],{}],[[create],{}],[["--create-only=other",frozen],{}],[[create,frozen,"extra"],{}]]){
    const r=spawnSync(process.execPath,["scripts/prepare-launch-policy.mjs",...args],
      {input:"private message",encoding:"utf8",env});
    assert.equal(r.status,2);
    assert.equal(r.stdout,"");
    assert.match(r.stderr,/No request made/);
    assert.doesNotMatch(r.stderr,/private message|node_modules|credentials/);
  }
});

test("the approved private capture can be read back before a create without logging any account IDs",async()=>{
  const {request,log}=launchFixture();
  let backup;
  const result=await captureLaunchRoster(request,async data=>{backup=Buffer.from(data);});
  assert.deepEqual(result,{mode:"capture",auth:12,profiles:4,authOnly:8});
  assert.deepEqual(log,{created:0,checks:2,inventory:2,reads:0});
  const release=launchFixture();
  assert.equal((await prepareLaunch([backup],release.request,{create:true})).mode,"created-and-checked");
  assert.deepEqual(await verifyPolicyRecovery([backup],release.request),{recoveryMatched:12});
});
test("capture rejects an open freeze, orphan records, roster drift and a broken private sink",async()=>{
  for(const mode of ["open","deletion","unfrozen","tenant","orphan","parent","grant","proof","swapBetweenReads","sink"]){
    const {request,log}=launchFixture(mode);let exports=0;
    const read=async(url,opts)=>{
      const r=await request(url,opts);
      if(mode==="swapBetweenReads"&&last(url)==="accounts:batchGet"&&log.inventory===2){
        const body=await r.json();body.users.at(-1).localId="different";return Response.json(body);
      }
      return r;
    };
    await assert.rejects(captureLaunchRoster(read,()=>{exports++;throw Error("private details");}),
      {message:"Launch check failed before creation."});
    assert.equal(exports,mode==="sink"?1:0,mode);
    assert.equal(log.created,0);
  }
});
test("no private capture to stdout or an ordinary file, even with the correct project flags",()=>{
  for(const env of [{},{CI:"true"}]){
    const result=spawnSync(process.execPath,["scripts/prepare-launch-policy.mjs",
      "--capture=kharchasaathi-main","--writes-paused"],{encoding:"utf8",env,stdio:["pipe","pipe","pipe","ignore"]});
    assert.equal(result.stdout,"");
    assert.equal(result.status,2);
    assert.doesNotMatch(result.stderr,/credential|old-shop|node_modules/);
  }
});
