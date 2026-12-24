import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";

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
  vm.runInNewContext(readFileSync("js/firebase.js","utf8").replace("async function ensureUserDoc(", "window.testInit=ensureUserDoc; async function ensureUserDoc("),scope);
  return {w,user,writes,init:w.testInit};
}
test("one transaction creates only the matching trial, never a paid proof",async()=>{
  const {user,init,writes}=client();
  await init(user);
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), [
    ["users/u",{email:user.email,businessSetupRequired:true,createdAt:"SERVER_TIME",trialStartedAt:"SERVER_TIME"}],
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
test("the legacy verification transaction cannot provision over an orphan grant",async()=>{
  const source=readFileSync("functions/index.js","utf8");
  const implementation=source.slice(source.indexOf("async function storeVerification("),
    source.indexOf("exports.claimVerifiedPhone ="));
  for(const scenario of ["new","profile","orphan","readFailed"]){
    const writes=[];
    const tx={
      get:async ref=>{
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
    if(scenario==="orphan" || scenario==="readFailed"){
      await assert.rejects(run,scenario==="orphan"?/failed-precondition/:/offline/);
      assert.equal(writes.length,0);
    }else if(scenario==="profile"){
      await run();
      assert.deepEqual(writes,[["update","users/sample",fields]]);
    }else{
      await run();
      assert.deepEqual(writes.map(row=>row.slice(0,2)),[["create","users/sample"],["create","_customerAccess/sample"]]);
      assert.equal(writes[0][2].trialStartedAt,writes[1][2].start);
      assert.equal(writes[1][2].kind,"trial");
    }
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
