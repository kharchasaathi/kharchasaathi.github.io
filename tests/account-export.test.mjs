import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exportOwner, checkCopy, planText, limit } from "../js/account-export.mjs";

class Stamp { constructor(seconds,nanoseconds){Object.assign(this,{seconds,nanoseconds});} }
const base = {uid:"owner",Timestamp:Stamp,idField:"__name__",check(){},
  root:ref(""),now:()=>new Date("2026-12-19T00:00:00Z")};
const db = {
  data: Array.from({length:101},(_,id)=>({id:String(id),payload:{value:[{note:"తెలుగు",total:9.99}]}})),
  settings:[{id:"profile",payload:{date:new Stamp(42,19)}}],
  resetArchives:[{id:"one",payload:{ok:true}}],
  "resetArchives/one/ledger":[{id:"old",payload:{total:300}}]
};
function ref(prefix){
  return {collection(name){
    const key=prefix+name;
    assert.ok(["settings","data","ledger","ledgerPostings","resetArchives","resetArchives/one/ledger"].includes(key));
    let size,start=0;
    return {orderBy(field){assert.equal(field,"__name__");return this;},limit(n){size=n;return this;},
      startAfter(d){start=db[key].findIndex(row=>row.id===d.id)+1;return this;},
      async get(opts){
        assert.equal(opts.source,"server");assert.equal(size,100);
        const docs=(db[key]||[]).slice(start,start+size).map(row=>({
          id:row.id,data:()=>row.payload,ref:ref(key+"/"+row.id+"/")
        }));
        return {docs,metadata:{hasPendingWrites:false,fromCache:false}};
      }};
  }};
}
test("enumerate bounded server pages and nested archived ledgers then recover into memory",async()=>{
  const text=await exportOwner(base);
  const copy=await checkCopy(text,base);
  assert.equal(copy.size,104);
  assert.equal(copy.get("data/100").value[0].note,"తెలుగు");
  assert.equal(copy.get("resetArchives/one/ledger/old").total,300);
  assert.deepEqual(copy.get("settings/profile").date,new Stamp(42,19));
  assert.ok(!text.includes("storageObjects"));
});
test("detect a wrong owner, changed amount, unsupported version and oversize file",async()=>{
  const text=await exportOwner(base);
  await assert.rejects(checkCopy(text,{...base,uid:"other"}));
  for(const changed of [text.replace("9.99","9.98"),text.replace('"version":1','"version":2'),"X".repeat(limit+1)]){
    await assert.rejects(checkCopy(changed,base));
  }
});
test("an account switch or partial read stops export",async()=>{
  let count=0;
  await assert.rejects(exportOwner({...base,check(){if(++count===3)throw Error("changed");}}),/changed/);
  await assert.rejects(exportOwner({...base,root:{collection(){throw Error("offline");}}}),/offline/);
});
test("never accept privileged, unknown or duplicate paths even with a fresh checksum",async()=>{
  const {body}=JSON.parse(await exportOwner(base));
  for(const path of ["../users/b","data/1","storageObjects/key","admin/role","data/a/b","settings/.."]){
    body.rows[0].path=path;
    const digest=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(body)))).toString("hex");
    await assert.rejects(checkCopy(JSON.stringify({body,digest}),base),/path/i);
  }
});
test("display dates for both 14-day anchors and existing subscriptions without granting access",()=>{
  const current=1700000000000;
  assert.match(planText({trialStartedAt:{toMillis:()=>current}},current+14*86400000),/ended/);
  assert.match(planText({plan:"free_trial",trialEndsAt:current+9},current),/Trial ends/);
  assert.match(planText({subscriptionActive:true,subscriptionEndsAt:current+9},current),/Subscription ends/);
  assert.match(planText({subscriptionActive:true,subscriptionEndsAt:"forever"},current),/confirmed/);
  assert.match(planText({accountType:"admin",subscriptionActive:true,subscriptionEndsAt:current+9},current),/owner/);
});
test("no cloud writes, data hydration or local persistent storage on the recovery route",()=>{
  const firebase=readFileSync("js/firebase.js","utf8");
  assert.ok(firebase.includes('if (location.pathname === "/subscribe.html") return;'));
  assert.ok(firebase.indexOf('"/subscribe.html"') < firebase.indexOf("auth.onAuthStateChanged"));
  const code=readFileSync("js/account-page.mjs","utf8");
  assert.doesNotMatch(code,/\.(?:set|update|add|delete|writeBatch|runTransaction)\(|localStorage|innerHTML|sessionStorage/);
});
