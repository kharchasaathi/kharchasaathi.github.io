import vm from "node:vm";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { strict as assert } from "node:assert";
import { verifyPolicyRecovery } from "../scripts/reconcile-account-counts.mjs";
import { recordWriteLease } from "../cloudflare/admin-auth/src/write-lease.js";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc
} from "firebase/firestore";

const projectId = "kharchasaathi-rules-test";
let env;

const launchPath="_trialPolicy/launch";
const oldIds=Array.from({length:12},(_,i)=>"prelaunch"+i);
const sealed={state:"sealed-v1",authCount:oldIds.length,
  prelaunch:Object.fromEntries(oldIds.map(id=>[id,true]))};
const setPolicy=value=>env.withSecurityRulesDisabled(ctx=>{
  const policy=doc(ctx.firestore(),launchPath);
  return value?setDoc(policy,value):deleteDoc(policy);
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
    }
  });
  await setPolicy(sealed);
});

after(async () => {
  await env?.cleanup();
});

test("unauthenticated clients cannot read or write user data", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "users/accountA")));
  await assertFails(setDoc(doc(db, "users/accountA/data/stock"), { value: [] }));
});

test("a user can access their own profile and module snapshots", async () => {
  const db = signedIn("accountA");
  await assertSucceeds(signup(db,"accountA"));
  await assertSucceeds(setDoc(doc(db, "users/accountA/data/stock"), { value: [] }));
  await assertSucceeds(getDoc(doc(db, "users/accountA/data/stock")));
});

test("one user cannot read or write another user's documents", async () => {
  const dbA = env.authenticatedContext("accountA").firestore();
  const dbB = env.authenticatedContext("accountB").firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/data/stock"), { value: ["private"] });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/data/stock")));
  await assertFails(setDoc(doc(dbA, "users/accountB/data/stock"), { value: ["tampered"] }));
  await assertFails(getDoc(doc(dbB, "users/accountA")));
});

test("unapproved top-level collections are denied", async () => {
  const db = signedIn("accountA");
  await assertFails(getDoc(doc(db, "admin/config")));
  await assertFails(setDoc(doc(db, "referrals/reward-1"), { amount: 100 }));
});

test("storage object metadata is readable by its owner but server-write-only", async () => {
  const db = signedIn("accountA");
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountA/storageObjects/object-1"), {
      ownerUid: "accountA", provider: "r2", objectKey: "users/accountA/object-1/file.pdf"
    });
  });
  await assertSucceeds(getDoc(doc(db, "users/accountA/storageObjects/object-1")));
  await assertFails(setDoc(doc(db, "users/accountA/storageObjects/fake"), {
    ownerUid: "accountA", provider: "s3", objectKey: "users/accountB/private.pdf"
  }));
});

test("a user cannot read another account's storage metadata", async () => {
  const dbA = env.authenticatedContext("accountA").firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/storageObjects/object-2"), {
      ownerUid: "accountB", provider: "r2", objectKey: "users/accountB/private.pdf"
    });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/storageObjects/object-2")));
});

// Use the same identity/field shape as the v2 browser bootstrap. The initial
// profile used by the original six tests is provisioned with verified claims.
import { updateDoc, deleteDoc, deleteField, serverTimestamp, Timestamp, writeBatch,
  collection, getDocs, runTransaction } from "firebase/firestore";

function signedIn(uid, extra={}) {
  return env.authenticatedContext(uid,{email:uid+"@example.test",email_verified:true,...extra}).firestore();
}
function issuer(uid="privateWriter",overrides={}) {
  return env.authenticatedContext(uid,{ksLeaseWriter:true,
    firebase:{identities:{},sign_in_provider:"custom"},...overrides}).firestore();
}
function initial(uid) {
  return {email:uid+"@example.test",createdAt:serverTimestamp(),businessSetupRequired:true,trialStartedAt:serverTimestamp()};
}
function addTrial(batch,db,id,profile=initial(id),proof={kind:"trial",start:serverTimestamp()}) {
  batch.set(doc(db,"users/"+id),profile);
  batch.set(doc(db,"_customerAccess/"+id),proof);
  return batch;
}
function signup(db,id,profile,proof) {
  return addTrial(writeBatch(db),db,id,profile,proof).commit();
}
const protectedFields = {
  plan:"paid",subscriptionActive:true,subscriptionEndsAt:Date.now()+86400000,
  accountType:"admin",subscriptionExempt:true,adminActivatedAt:1,adminAccessSource:"browser",
  adminAccessVerifiedAt:1,emailVerified:true,emailVerifiedAt:1,emailVerificationChannel:"email",
  phone:"555",phoneVerified:true,phoneVerifiedAt:1,role:"admin",admin:true,entitlement:true,
  billingStatus:"active",trialEndsAt:Date.now()+86400000,unknown:"value"
};

test("verified initialization is time-bound, independent of browser clocks and immutable",async()=>{
  const id="trial",db=signedIn(id),ref=doc(db,"users/"+id);
  await assertFails(signup(signedIn(id,{email_verified:false}),id));
  for(const extra of [{email:"other@example.test"},{businessSetupRequired:false},{createdAt:null},
      {trialStartedAt:Date.now()},{trialStartedAt:Timestamp.fromMillis(4102444800000)},...Object.entries(protectedFields).map(([k,v])=>({[k]:v}))]){
    await assertFails(signup(db,id,{...initial(id),...extra}));
  }
  await assertSucceeds(signup(db,id));
  const original=(await getDoc(ref)).data();
  assert.ok(original.trialStartedAt.isEqual(original.createdAt));
  for(const [k,v] of Object.entries({...protectedFields,createdAt:serverTimestamp(),email:"new@example.test",trialStartedAt:serverTimestamp()})){
    await assertFails(updateDoc(ref,{[k]:v}));
    await assertFails(setDoc(ref,{[k]:v},{merge:true}));
  }
  await assertFails(updateDoc(ref,{trialStartedAt:deleteField()}));
  await assertFails(deleteDoc(ref));
  await assertFails(setDoc(ref,initial(id)));
  assert.deepEqual((await getDoc(ref)).data(),original);
});

test("legitimate onboarding, provider linking and retry cannot reset a trial",async()=>{
  const id="onboard",db=signedIn(id),ref=doc(db,"users/"+id);
  // Exercise the real browser initialization and conflict recovery against
  // the emulator, adapting only compat's document/snapshot interfaces.
  const user={uid:id,email:id+"@example.test"};
  const auth={currentUser:user,onAuthStateChanged(){}};
  const firestore=()=>({
    collection:name=>({doc:key=>doc(db,name,key)}),
    runTransaction:fn=>runTransaction(db,tx=>fn({
      set:(key,value)=>tx.set(key,{...value}),
      get:async key=>{
        const snap=await tx.get(key);
        return {exists:snap.exists(),data:()=>snap.data()};
      }
    }))
  });
  firestore.FieldValue={serverTimestamp};
  const w={location:{pathname:"/login.html"},firebase:{apps:[{}],auth:()=>auth,firestore},localStorage:{removeItem(){}},console};
  w.window=w;
  const src=readFileSync(new URL("../js/firebase.js",import.meta.url),"utf8");
  vm.runInNewContext(src.replace("async function ensureUserDoc(", "window.testInit=ensureUserDoc; async function ensureUserDoc("),w);
  const init=()=>w.testInit(user);
  await Promise.all([init(),init()]);
  const before=(await getDoc(ref)).data();
  const proof=doc(db,"_customerAccess/"+id);
  assert.ok((await getDoc(proof)).data().start.isEqual(before.trialStartedAt));
  assert.ok(before.trialStartedAt.isEqual(before.createdAt));
  assert.equal(before.currencySetupVersion,1);
  await assertFails(updateDoc(ref,{currencySetupVersion:2}));
  await assertFails(updateDoc(ref,{currencySetupVersion:deleteField()}));
  await assertFails(updateDoc(ref,{businessSetupRequired:"false"}));
  await assertFails(updateDoc(ref,{businessSetupCompletedAt:null}));
  await assertSucceeds(setDoc(doc(db,"users/"+id+"/settings/businessProfile"),{businessName:"Test"}));
  await assertSucceeds(setDoc(ref,{businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()},{merge:true}));
  await assertFails(updateDoc(ref,{businessSetupRequired:true}));
  await init();
  assert.ok((await getDoc(ref)).data().trialStartedAt.isEqual(before.trialStartedAt));
  assert.ok((await getDoc(proof)).data().start.isEqual(before.trialStartedAt));
  const phone=signedIn("phone",{email_verified:false,phoneVerified:true});
  await assertSucceeds(signup(phone,"phone"));
  const restricted=initial("enrolled"); delete restricted.trialStartedAt;
  const admin=doc(signedIn("enrolled"),"users/enrolled");
  await assertSucceeds(setDoc(admin,restricted));
  await assertFails(updateDoc(admin,{trialStartedAt:serverTimestamp()}));
  await assertFails(updateDoc(admin,{subscriptionExempt:true}));
});

test("legacy numeric dates and trusted fields survive onboarding and partial updates",async()=>{
  const old={trialStartedAt:10,trialEndsAt:42,plan:"free_trial",emailVerified:true,subscriptionActive:false,createdAt:9};
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"users/legacy"),old));
  const ref=doc(signedIn("legacy"),"users/legacy");
  await assertSucceeds(updateDoc(ref,{businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()}));
  for(const k of Object.keys(old))await assertFails(updateDoc(ref,{[k]:deleteField()}));
  await assertFails(setDoc(ref,{...old,subscriptionActive:true}));
  assert.equal((await getDoc(ref)).data().trialEndsAt,42);
});

test("cross-UID queries, deletes and batch writes fail across every active namespace",async()=>{
  const a=signedIn("owner"),b=signedIn("other");
  await signup(a,"owner");
  for(const path of ["data/creditBookEntries","settings/businessProfile","ledger/current","ledgerPostings/p1","resetArchives/r1/ledger/today"]){
    const relative="users/owner/"+path;
    const own=doc(a,relative),other=doc(b,relative);
    await assertSucceeds(setDoc(own,{n:1}));
    await assertSucceeds(updateDoc(own,{n:2}));
    await assertFails(getDoc(other));await assertFails(updateDoc(other,{n:3}));
    await assertFails(getDocs(other.parent));await assertFails(deleteDoc(other));
    const batch=writeBatch(a);batch.set(own,{n:3});batch.set(doc(a,"users/other/"+path),{n:5});
    await assertFails(batch.commit());
    assert.equal((await getDoc(own)).data().n,2);
    await assertSucceeds(deleteDoc(own));
  }
  await assertFails(getDocs(collection(a,"users")));
  await assertFails(deleteDoc(doc(b,"users/owner")));
  await assertFails(setDoc(doc(a,"users/owner/storageObjects/id/extra/field"),{x:1}));
  for(const key of ["_adminEnrollmentThrottle","_verifiedPhoneRegistry","_emailOtpChallenges","_phoneOtpChallenges","_accessGrants"]){
    await assertFails(getDoc(doc(a,key+"/owner")));await assertFails(setDoc(doc(a,key+"/owner"),{x:true}));
  }
});

test("server time gates business writes, with owner export retained after expiry",async()=>{
  const now=Date.now();
  const profileCases=[
    [{plan:"free_trial",trialEndsAt:now+3600000},true],
    [{plan:"free_trial",trialEndsAt:now-1},false],
    [{plan:"free_trial",trialEndsAt:"2099"},false],
    [{subscriptionActive:true,subscriptionEndsAt:now+3600000,plan:"paid"},true],
    [{subscriptionActive:true,subscriptionEndsAt:now-1000},false],
    [{subscriptionActive:false,subscriptionEndsAt:now+3600000},false],
    [{trialStartedAt:Timestamp.fromMillis(now-14*86400000)},false],
    [{trialStartedAt:Timestamp.fromMillis(now+3600000)},false],
    [{trialStartedAt:Timestamp.fromMillis(now-1)},true],
    [{accountType:"admin",subscriptionExempt:true,subscriptionActive:true,subscriptionEndsAt:now+3600000},false],
    [{},false]
  ];
  for(const [index,[fields,allowed]] of profileCases.entries()){
    const uid="expiry"+index;
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"users/"+uid),fields));
    // Root fields alone never authorize access, even with stale admin claims.
    const db=signedIn(uid,{admin:true,adminEmail:uid+"@example.test"});
    const testWrite=doc(db,"users/"+uid+"/data/sales");
    await assertFails(setDoc(testWrite,{value:[]}));
    const review = fields.plan==="free_trial" ? {kind:"legacyTrial",end:fields.trialEndsAt}
      : fields.trialStartedAt ? {kind:"trial",start:fields.trialStartedAt}
      : {kind:"paid",end:fields.subscriptionEndsAt??0};
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"_customerAccess/"+uid),review));
    const ref=doc(db,"users/"+uid+"/data/sales");
    await assertSucceeds(getDoc(ref));
    await (allowed?assertSucceeds:assertFails)(setDoc(ref,{value:[]}));
    if(!allowed)await assertFails(deleteDoc(ref));
  }
  await assertFails(setDoc(doc(signedIn("missing"),"users/missing/data/sales"),{value:[]}));
});

test("only the isolated writer can issue short session-bound grants for owner business writes",async()=>{
  const uid="restricted", email=uid+"@example.test", auth_time=12345;
  const who=extra=>signedIn(uid,{auth_time,...extra});
  const writer=issuer("writer");
  const path="_accessGrants/"+uid, business="users/"+uid+"/ledger/test";
  const fields={email,authTime:auth_time,checkedAt:serverTimestamp()};
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"users/"+uid),{accountType:"admin"}));
  await assertFails(setDoc(doc(who(),path),fields));
  await assertFails(setDoc(doc(who({admin:true}),path),fields));
  await assertFails(signup(writer,"writer"));
  await assertFails(setDoc(doc(writer,business),{v:1}));
  await assertFails(setDoc(doc(writer,path),{...fields,role:"admin"}));
  await assertFails(setDoc(doc(writer,path),{...fields,checkedAt:Timestamp.fromMillis(4102444800000)}));
  await assertFails(setDoc(doc(who(),business),{v:1}));
  await assertSucceeds(setDoc(doc(writer,path),fields));
  await assertSucceeds(setDoc(doc(writer,path),fields));
  await assertFails(getDoc(doc(writer,path)));
  await assertFails(getDoc(doc(who(),path)));
  await assertSucceeds(setDoc(doc(who(),business),{v:1}));
  for(const changed of [{auth_time:12346},{email:"different@example.test"},{email_verified:false}]){
    await assertFails(updateDoc(doc(who(changed),business),{v:2}));
  }
  await assertFails(setDoc(doc(who(),"users/someone/ledger/test"),{v:1}));
  await assertFails(updateDoc(doc(who(),"users/"+uid),{subscriptionExempt:true}));
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),path),{
    ...fields,checkedAt:Timestamp.fromMillis(Date.now()-76000)
  }));
  await assertFails(updateDoc(doc(who(),business),{v:2}));
  await assertSucceeds(getDoc(doc(who(),business)));
});

test("only atomic first signup creates trial access, with immutable server time and no paid flags",async()=>{
  const uid="newProof", db=signedIn(uid), root=doc(db,"users/"+uid);
  const access=doc(db,"_customerAccess/"+uid);
  const proof={kind:"trial",start:serverTimestamp()};
  await assertFails(setDoc(root,initial(uid)));
  await assertFails(setDoc(access,proof));
  for (const extra of [{kind:"paid"},{end:4102444800000},{start:Timestamp.fromMillis(1)},{kind:"legacyTrial"}]){
    await assertFails(signup(db,uid,initial(uid),{...proof,...extra}));
  }
  assert.equal((await getDoc(root)).exists(),false);
  await assertSucceeds(signup(db,uid));
  const start=(await getDoc(access)).data().start;
  assert.ok(start.isEqual((await getDoc(root)).data().trialStartedAt));
  await assertFails(updateDoc(access,{start:serverTimestamp()}));
  await assertFails(deleteDoc(access));
  await assertFails(getDocs(collection(db,"_customerAccess")));
  for(const other of [signedIn("different"),signedIn(uid,{email_verified:false}),signedIn("writer",{ksLeaseWriter:true})]){
    await assertFails(getDoc(doc(other,access.path)));
    await assertFails(setDoc(doc(other,access.path),proof));
  }
});

test("a previously writable profile cannot self-approve or borrow a review, including in a batch",async()=>{
  const uid="oldPaid", db=signedIn(uid), end=Date.now()+86400000;
  const proof=doc(db,"_customerAccess/"+uid), sale=doc(db,"users/"+uid+"/data/sales");
  const seed=(key,value)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),key),value));
  const paid={kind:"paid",end};
  await seed("users/"+uid,{plan:"paid",subscriptionActive:true,subscriptionEndsAt:end});
  await seed("_customerAccess/different",paid);
  await assertSucceeds(getDoc(sale));
  await assertFails(setDoc(sale,{value:1}));
  for(const record of [paid,{kind:"trial",start:serverTimestamp()}]){
    await assertFails(setDoc(proof,record));
    const batch=writeBatch(db);
    batch.set(proof,record); batch.set(sale,{value:1});
    await assertFails(batch.commit());
  }
  for(const bad of [{...paid,end:end+1},{kind:"legacyTrial",end},{kind:"paid",end:String(end)}]){
    await seed(proof.path,bad);
    await assertFails(setDoc(sale,{value:2}));
  }
  await seed(proof.path,paid);
  await assertSucceeds(setDoc(sale,{value:3}));
  await env.withSecurityRulesDisabled(ctx=>deleteDoc(doc(ctx.firestore(),proof.path)));
  await assertFails(updateDoc(sale,{value:4}));
  await assertFails(deleteDoc(sale));
  assert.equal((await getDoc(sale)).data().value,3);
});

test("pre-existing test profiles keep their dates and records without silently acquiring write access",async()=>{
  const start=Date.now()-60000;
  const legacy={plan:"free_trial",trialStartedAt:start,trialEndsAt:start+14*86400000,
    subscriptionActive:false,createdAt:start,businessSetupRequired:false};
  const profiles=[legacy,{...legacy,createdAt:start-14*86400000,trialStartedAt:start-14*86400000,trialEndsAt:start},
    {plan:"paid",subscriptionActive:true,subscriptionEndsAt:start+86400000},
    {accountType:"admin",subscriptionExempt:true}];
  for(const [i,fields] of profiles.entries()){
    const uid="legacyFixture"+i, db=signedIn(uid,{admin:true});
    const path="users/"+uid, item=path+"/ledger/day";
    await env.withSecurityRulesDisabled(async ctx=>{
      const seed=ctx.firestore();
      await setDoc(doc(seed,path),fields);
      await setDoc(doc(seed,item),{amount:50});
    });
    const original=doc(db,path);
    await assertFails(signup(db,uid));
    await assertFails(setDoc(doc(db,"_customerAccess/"+uid),{kind:"trial",start:serverTimestamp()}));
    await assertFails(updateDoc(doc(db,item),{amount:0}));
    await assertFails(deleteDoc(doc(db,item)));
    await assertFails(getDoc(doc(db,path+"/business_data/private")));
    assert.deepEqual((await getDoc(original)).data(),fields);
    assert.deepEqual((await getDoc(doc(db,item))).data(),{amount:50});
    assert.equal((await getDoc(doc(db,"_customerAccess/"+uid))).exists(),false);
  }
});

test("orphan records cannot be attached to a newly created profile or renewed without a profile",async()=>{
  const writer=issuer("isolatedWriter");
  for(const key of ["_customerAccess","_accessGrants"]){
    const uid="orphan"+key, db=signedIn(uid,{auth_time:123});
    const grant={email:uid+"@example.test",authTime:123,checkedAt:serverTimestamp()};
    const grantRef=doc(writer,"_accessGrants/"+uid);
    await assertFails(setDoc(grantRef,grant));
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),key+"/"+uid),
      key==="_customerAccess"?{kind:"trial",start:serverTimestamp()}:grant));
    await assertFails(setDoc(grantRef,grant));
    const restricted=initial(uid);
    delete restricted.trialStartedAt;
    const profile=doc(db,"users/"+uid);
    await assertFails(setDoc(profile,restricted));
    await assertFails(signup(db,uid));
    assert.equal((await getDoc(profile)).exists(),false);
    await assertFails(setDoc(doc(db,"users/"+uid+"/data/sales"),{value:[]}));
  }
});

test("all pre-launch identities are ineligible for a new trial, even the eight without a profile",async()=>{
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    for(const uid of oldIds.slice(0,4))
      await setDoc(doc(db,"users/"+uid),{plan:"free_trial",trialStartedAt:123,trialEndsAt:456});
  });
  for(const [i,uid] of oldIds.entries()){
    const db=signedIn(uid,{auth_time:Math.floor(Date.now()/1000),admin:true});
    const ref=doc(db,"users/"+uid);
    await assertFails(signup(db,uid));
    await assertFails(signup(db,uid,{...initial(uid),currencySetupVersion:1}));
    assert.equal((await getDoc(doc(db,"_customerAccess/"+uid))).exists(),false);
    const profile=await getDoc(ref);
    assert.equal(profile.exists(),i<4);
    if(i<4)assert.deepEqual(profile.data(),{plan:"free_trial",trialStartedAt:123,trialEndsAt:456});
    await assertFails(setDoc(doc(db,"users/"+uid+"/data/sales"),{value:[]}));
  }
  // The restricted profile carries neither a trial nor a new-shop marker.
  const id=oldIds[5], db=signedIn(id);
  const restricted=initial(id); delete restricted.trialStartedAt;
  await assertFails(setDoc(doc(db,"users/"+id),{...restricted,currencySetupVersion:1}));
  await assertSucceeds(setDoc(doc(db,"users/"+id),restricted));
  await assertFails(signup(db,id));
  await assertFails(setDoc(doc(db,"users/"+id+"/data/sales"),{value:[]}));
});

test("clients and the lease writer cannot read, substitute or delete the launch policy",async()=>{
  for(const db of [signedIn("prelaunch6"),signedIn("writer",{ksLeaseWriter:true}),signedIn("newIdentity")]){
    const ref=doc(db,launchPath);
    await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(db,"_trialPolicy")));
    await assertFails(setDoc(ref,{state:"sealed-v1",authCount:1,prelaunch:{other:true}}));
    await assertFails(deleteDoc(ref));
    const batch=addTrial(writeBatch(db),db,"prelaunch6");
    batch.update(ref,{"prelaunch.prelaunch6":deleteField(),authCount:11});
    await assertFails(batch.commit());
  }
});

test("trial issuance requires the sealed inventory, while existing access and restricted enrollment remain independent",async()=>{
  const uid="newThroughPolicy", db=signedIn(uid);
  const existing=signedIn("alreadyEnrolled");
  await assertSucceeds(signup(existing,"alreadyEnrolled"));
  try{
    for(const policy of [null,{},{...sealed,state:"draft"},{...sealed,authCount:11},
       {...sealed,prelaunch:{},authCount:0},{...sealed,prelaunch:["other"],authCount:1},
       {...sealed,authCount:1,prelaunch:{legacy:false}},
       {...sealed,authCount:"12"},{...sealed,unknown:true},
       {...sealed,authCount:101,prelaunch:Object.fromEntries(Array.from({length:101},(_,i)=>["member"+i,true]))}]){
      await setPolicy(policy);
      await assertFails(signup(db,uid));
      assert.equal((await getDoc(doc(db,"users/"+uid))).exists(),false);
      assert.equal((await getDoc(doc(db,"_customerAccess/"+uid))).exists(),false);
    }
    await setPolicy(null);
    const restricted=initial("serviceProfile"); delete restricted.trialStartedAt;
    await assertSucceeds(setDoc(doc(signedIn("serviceProfile"),"users/serviceProfile"),restricted));
    await assertSucceeds(setDoc(doc(existing,"users/alreadyEnrolled/data/sales"),{value:[]}));
  }finally{await setPolicy(sealed);}
  for(const marker of ["1",true,2,null]){
    await assertFails(signup(db,uid,{...initial(uid),currencySetupVersion:marker}));
  }
  await assertSucceeds(signup(db,uid,{...initial(uid),currencySetupVersion:1}));
  await assertFails(updateDoc(doc(db,"users/"+uid),{currencySetupVersion:0}));
  await assertSucceeds(setDoc(doc(db,"users/"+uid+"/data/sales"),{value:[]}));
});

test("a lapsed shop keeps its original currency, tax, receipt and ledger through a denied batch and verified renewal",async()=>{
  const uid="renewing-shop", db=signedIn(uid), other=signedIn("second-shop");
  const end=Date.now()+3600000;
  const proofPath="_customerAccess/"+uid;
  const profilePath="users/"+uid;
  const evidence=async deadline=>env.withSecurityRulesDisabled(async ctx=>{
    const admin=ctx.firestore();
    const batch=writeBatch(admin);
    batch.set(doc(admin,profilePath),{plan:"paid",subscriptionActive:true,subscriptionEndsAt:deadline});
    batch.set(doc(admin,proofPath),{kind:"paid",end:deadline});
    await batch.commit();
  });
  await evidence(end);
  const values=[
    ["settings/businessProfile",{currency:"KWD",onboardingCompleted:true}],
    ["data/gstSettings",{value:{enabled:true,taxName:"VAT",defaultRate:"5"}}],
    ["data/sales",{value:[{id:"receipt",currency:"KWD",total:1.05,gstAmount:0.05}]}],
    ["ledger/2026-12-24",{currency:"KWD",gstCollected:0.05,closingBalance:1.05}],
    ["ledgerPostings/receipt",{currency:"KWD",amount:1.05}]
  ];
  const records=values.map(([key,value])=>[doc(db,profilePath+"/"+key),value]);
  const save=writeBatch(db);
  for(const [ref,value] of records)save.set(ref,value);
  await assertSucceeds(save.commit());
  await evidence(Date.now()-60000);
  const changed=writeBatch(db);
  for(const [ref] of records)changed.delete(ref);
  await assertFails(changed.commit());
  for(const [ref,value] of records){
    await assertFails(setDoc(ref,{currency:"USD"}));
    assert.deepEqual((await assertSucceeds(getDoc(ref))).data(),value);
    await assertFails(getDoc(doc(other,ref.path)));
  }
  await assertFails(updateDoc(doc(db,proofPath),{end}));
  await evidence(end);
  await assertSucceeds(updateDoc(records[0][0],{businessName:"Updated shop"}));
  assert.equal((await getDoc(records[0][0])).data().currency,"KWD");
  for(const [ref,value] of records.slice(1))assert.deepEqual((await getDoc(ref)).data(),value);
});

function device(id,db,day) {
  // Bridge only the compat SDK shape. Both independent clients use real emulator transactions.
  const ref=path=>({path,collection:key=>ref(path+"/"+key),doc:key=>ref(path+"/"+key)});
  const api={collection:ref,runTransaction:work=>runTransaction(db,tx=>work({
    get:async r=>{
      const snap=await tx.get(doc(db,r.path));
      return {exists:snap.exists(),data:()=>snap.data()};
    },
    set:(r,data,options)=>{
      const target=doc(db,r.path),plain=structuredClone(data);
      if(options)tx.set(target,plain,options);
      else tx.set(target,plain);
    }
  }))};
  const window={db:api,auth:{currentUser:{uid:id}},__cloudReady:true,todayDate:()=>day,dispatchEvent(){},
    sales:[{id:"sale",total:100,cost:65,gstAmount:5,currency:"INR",fromCredit:true}]};
  const ctx={window,console,Event};
  for(const file of ["currency","credit-payment-accounting"]){
    vm.runInNewContext(readFileSync(new URL("../js/"+file+".js",import.meta.url),"utf8"),ctx);
  }
  return (paymentId,amount,priorPaid)=>window.postCreditPaymentToLedger({
    paymentId,paymentDate:day,allocations:[{saleId:"sale",amount,priorPaid}]
  });
}

test("two emulator clients retry one receipt, reject competing debits and close one ledger",async()=>{
  const id="twoDevices",one=signedIn(id),two=signedIn(id),day="2026-12-25";
  await signup(one,id);
  const root="users/"+id,ledger=doc(one,root+"/ledger/"+day);
  await setDoc(ledger,{currency:"INR",openingBalance:5,isClosed:false});
  const a=device(id,one,day),b=device(id,two,day);
  assert.deepEqual(await Promise.all([a("p1",25,0),b("p1",25,0)]),[true,true]);
  assert.equal((await getDoc(ledger)).data().closingBalance,30);
  assert.equal(await b("p1",26,0),false);
  const result=await Promise.all([a("p2a",35,25),b("p2b",35,25)]);
  assert.equal(result.filter(Boolean).length,1);
  const postings=root+"/ledgerPostings/";
  const missing=doc(one,postings+(result[0]?"p2b":"p2a"));
  assert.equal((await getDoc(missing)).exists(),false);
  assert.equal((await getDoc(ledger)).data().closingBalance,65);
  assert.ok(await b("p3",40,60));
  assert.ok(await a("p1",25,0));
  const row=(await getDoc(ledger)).data();
  assert.equal(row.closingBalance,105);
  assert.equal(row.salesInvestmentReturn,65);
  assert.equal(row.salesProfit,30);
  assert.equal(row.gstCollected,5);
  const marker=postings+"credit-progress-sale";
  assert.equal((await getDoc(doc(one,marker))).data().paid,100);
  const other=signedIn("anotherDeviceOwner");
  await assertFails(getDoc(doc(other,marker)));
  await assertFails(setDoc(doc(other,marker),{paid:0}));
  await assertFails(getDoc(doc(other,postings+"p1")));
});

import {exportOwner, checkCopy} from "../js/account-export.mjs";
import {documentId} from "firebase/firestore";

test("emulator recovery preserves posting IDs, timestamps, nested history and limits writes to the owner", async()=>{
  // Synthetic only. Never consume an external file or copy a protected root.
  const uid="recoveryFixture", db=signedIn(uid), other=signedIn("otherRecovery");
  await assertSucceeds(signup(db,uid));
  const root="users/"+uid, day="2026-12-25";
  const first=device(uid,db,day);
  const seed=writeBatch(db);
  for(const [path,data] of [
    ["ledger/"+day,{currency:"INR",openingBalance:5,isClosed:false}],
    ["settings/businessProfile",{currency:"INR",businessName:"పరీక్ష"}],
    ["data/sales",{value:[{id:"sale",total:100,paid:25,currency:"INR"}]}],
    ["resetArchives/session",{when:Timestamp.fromMillis(1765000000123)}],
    ["resetArchives/session/ledger/old",{closingBalance:27.75}]
  ])seed.set(doc(db,root+"/"+path),data);
  await assertSucceeds(seed.commit());
  assert.ok(await first("recovered",25,0));
  const owner={uid,root:db.doc(root),idField:documentId(),Timestamp,check(){}};
  const original=await exportOwner(owner);
  const copy=await checkCopy(original,owner);
  assert.equal(copy.size,7);
  assert.equal(copy.get("ledger/"+day).closingBalance,30);
  assert.equal(copy.get("ledgerPostings/credit-progress-sale").paid,25);
  assert.equal(copy.get("resetArchives/session").when.toMillis(),1765000000123);
  assert.equal(copy.get("resetArchives/session/ledger/old").closingBalance,27.75);
  await assert.rejects(checkCopy(original,{...owner,uid:"otherRecovery"}));
  await assert.rejects(checkCopy(original.replace("27.75","27.74"),owner));
  const proof=await getDoc(doc(db,"_customerAccess/"+uid));
  const clear=writeBatch(db);
  for(const path of copy.keys())clear.delete(doc(db,root+"/"+path));
  await assertSucceeds(clear.commit());
  const restore=client=>{
    const batch=writeBatch(client);
    for(const [path,value] of copy)batch.set(doc(client,root+"/"+path),value);
    return batch.commit();
  };
  await assertFails(restore(other));
  assert.equal((await checkCopy(await exportOwner(owner),owner)).size,0);
  await assertSucceeds(restore(db));
  const recovered=await checkCopy(await exportOwner(owner),owner);
  assert.deepEqual(recovered,copy);
  assert.deepEqual((await getDoc(doc(db,"_customerAccess/"+uid))).data(),proof.data());
  // A lost acknowledgement before backup must not cause a new credit posting on retry.
  assert.ok(await device(uid,signedIn(uid),day)("recovered",25,0));
  assert.equal((await getDoc(doc(db,root+"/ledger/"+day))).data().closingBalance,30);
  await assertFails(getDoc(doc(other,root+"/ledgerPostings/recovered")));
});

test("a matching email or UID in a different tenant cannot use a shop or issue a grant",async()=>{
  const id="isolatedShop",owner=signedIn(id);
  await assertSucceeds(signup(owner,id));
  const item="users/"+id+"/ledger/today";
  await assertSucceeds(setDoc(doc(owner,item),{amount:1}));
  for(const extra of [{firebase:{tenant:"other",sign_in_provider:"password"}},{tenant_id:"other"}]){
    const other=signedIn(id,extra);
    await assertFails(getDoc(doc(other,"users/"+id)));
    await assertFails(getDoc(doc(other,"_customerAccess/"+id)));
    await assertFails(getDoc(doc(other,item)));
    await assertFails(updateDoc(doc(other,item),{amount:9}));
    await assertFails(signup(signedIn("otherShop",extra),"otherShop"));
    const writer=signedIn("otherWriter",{...extra,ksLeaseWriter:true});
    await assertFails(setDoc(doc(writer,"_accessGrants/"+id),{
      email:id+"@example.test",authTime:100,checkedAt:serverTimestamp()}));
  }
  assert.equal((await getDoc(doc(owner,item))).data().amount,1);
});

test("expired shop keeps its books and trial when one of two same-email IDs gets a short grant",async()=>{
  const id="expiredShop", duplicate="otherLogin",email="shop@example.test",auth_time=123;
  const login=uid=>signedIn(uid,{email,auth_time});
  const owner=login(id),other=login(duplicate),path="users/"+id,book=path+"/ledger/entries";
  const profile={email,plan:"free_trial",subscriptionActive:false,trialStartedAt:50,trialEndsAt:50+14*86400000};
  const grant="_accessGrants/"+id;
  const writer=issuer("privateWriter");
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    await setDoc(doc(db,path),profile);
    await setDoc(doc(db,book),{amount:125});
    await setDoc(doc(db,"users/"+duplicate),{email});
  });
  await assertFails(updateDoc(doc(owner,book),{amount:126}));
  await assertSucceeds(setDoc(doc(writer,grant),{email,authTime:auth_time,checkedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(doc(owner,book),{amount:126}));
  await assertFails(getDoc(doc(other,book)));
  await assertFails(setDoc(doc(other,book),{amount:1}));
  await assertFails(setDoc(doc(other,"users/"+duplicate+"/ledger/entries"),{amount:1}));
  await assertFails(updateDoc(doc(owner,path),{subscriptionActive:true}));
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),grant),{
    email,authTime:auth_time,checkedAt:Timestamp.fromMillis(Date.now()-76000)}));
  await assertFails(updateDoc(doc(owner,book),{amount:127}));
  assert.equal((await getDoc(doc(owner,book))).data().amount,126);
  assert.deepEqual((await getDoc(doc(owner,path))).data(),profile);
});

test("restore the original exclusion list without restarting trials or enrolling newer shops in it",async()=>{
  const enrolled="beforeRecovery", fresh="afterRecovery", old=oldIds[10];
  const existing=signedIn(enrolled), newcomer=signedIn(fresh);
  const proof=doc(existing,"_customerAccess/"+enrolled), book=doc(existing,"users/"+enrolled+"/ledger/day");
  await assertSucceeds(signup(existing,enrolled));
  const start=(await getDoc(proof)).data().start;
  await setDoc(book,{amount:75});
  const backup=JSON.stringify(sealed);
  // The privileged read runs only inside the emulator. Convert the SDK snapshot
  // to the projected REST document used by the private recovery verifier.
  const readPolicy=async (url,options)=>{
    assert.equal(options.method,"GET");
    const name="projects/kharchasaathi-main/databases/(default)/documents/"+launchPath;
    assert.equal(String(url),"https://firestore.googleapis.com/v1/"+name);
    let current;
    await env.withSecurityRulesDisabled(async ctx=>{
      current=(await getDoc(doc(ctx.firestore(),launchPath))).data();
    });
    if(!current)return new Response(null,{status:404});
    const members=Object.entries(current.prelaunch).map(([id,member])=>[id,{booleanValue:member}]);
    return Response.json({name,updateTime:"2026-01-01T00:00:00Z",fields:{
      state:{stringValue:current.state},authCount:{integerValue:String(current.authCount)},
      prelaunch:{mapValue:{fields:Object.fromEntries(members)}}
    }});
  };
  try{
    await setPolicy(null);
    await assert.rejects(verifyPolicyRecovery([backup],readPolicy),/comparison incomplete/);
    await assertFails(signup(newcomer,fresh));
    assert.equal((await getDoc(doc(newcomer,"users/"+fresh))).exists(),false);
    assert.equal((await getDoc(book)).data().amount,75);
    const wrong=JSON.parse(backup);
    delete wrong.prelaunch[old];
    wrong.prelaunch[enrolled]=true;
    await setPolicy(wrong);
    await assert.rejects(verifyPolicyRecovery([backup],readPolicy),/comparison incomplete/);
    await setPolicy(JSON.parse(backup));
    assert.deepEqual(await verifyPolicyRecovery([backup],readPolicy),{recoveryMatched:oldIds.length});
    await assertFails(signup(signedIn(old),old));
    await assertFails(signup(existing,enrolled));
    await assertSucceeds(signup(newcomer,fresh));
    assert.ok((await getDoc(proof)).data().start.isEqual(start));
    assert.equal((await getDoc(book)).data().amount,75);
    await assertSucceeds(updateDoc(book,{amount:76}));
  }finally{await setPolicy(sealed);}
});

test("the Worker grant payload matches Rules across writer loss, renewal and session changes",async t=>{
  const id="grantRoundTrip",email=id+"@example.test",auth_time=24680;
  const owner=signedIn(id,{auth_time}), root="users/"+id, ledger=root+"/ledger/day";
  const restricted=initial(id);
  delete restricted.trialStartedAt;
  await assertSucceeds(setDoc(doc(owner,root),restricted));
  await assertFails(setDoc(doc(owner,ledger),{amount:80}));
  const config={LEASE_WRITER_UID:"isolatedIssuer",LEASE_WRITER_REFRESH:"fixture",FIREBASE_WEB_API_KEY:"fixture"};
  let write;
  // Capture the actual Worker serializer. Both provider calls are synthetic.
  // Restore fetch before starting any Firestore SDK operations.
  const transport=t.mock.method(globalThis,"fetch",async (url,opts)=>{
    const {host,pathname}=new URL(url);
    assert.equal(opts.method,"POST");
    if(host==="securetoken.googleapis.com"){
      assert.equal(pathname,"/v1/token");
      return Response.json({user_id:config.LEASE_WRITER_UID,id_token:"fixture-session",project_id:"116390837159"});
    }
    assert.equal(host,"firestore.googleapis.com");
    assert.equal(pathname,"/v1/projects/"+projectId+"/databases/(default)/documents:commit");
    assert.equal(opts.headers.authorization,"Bearer fixture-session");
    const body=JSON.parse(opts.body);
    assert.equal(body.writes.length,1);
    [write]=body.writes;
    const time=new Date().toISOString();
    return Response.json({commitTime:time,writeResults:[{updateTime:time,transformResults:[{timestampValue:time}]}]});
  });
  try{await recordWriteLease(config,{sub:id,email,auth_time},projectId);}
  finally{transport.mock.restore();}
  const path="_accessGrants/"+id;
  assert.equal(write.update.name,"projects/"+projectId+"/databases/(default)/documents/"+path);
  assert.deepEqual(write.updateTransforms,[{fieldPath:"checkedAt",setToServerValue:"REQUEST_TIME"}]);
  const fields=write.update.fields;
  assert.deepEqual(Object.keys(fields).sort(),["authTime","email"]);
  const data={email:fields.email.stringValue,authTime:Number(fields.authTime.integerValue),checkedAt:serverTimestamp()};
  const issue=claim=>setDoc(doc(issuer(config.LEASE_WRITER_UID,{ksLeaseWriter:claim}),path),data);
  await assertFails(issue(false));
  await assertSucceeds(issue(true));
  await assertSucceeds(setDoc(doc(owner,ledger),{amount:80}));
  await assertFails(updateDoc(doc(signedIn(id,{auth_time:auth_time+1}),ledger),{amount:81}));
  await assertFails(issue(false));
  await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),path),{
    checkedAt:Timestamp.fromMillis(Date.now()-76000)
  }));
  await assertFails(updateDoc(doc(owner,ledger),{amount:82}));
  assert.equal((await getDoc(doc(owner,ledger))).data().amount,80);
  await assertSucceeds(issue(true));
  await assertSucceeds(updateDoc(doc(owner,ledger),{amount:83}));
  assert.equal((await getDoc(doc(owner,root))).data().trialStartedAt,undefined);
});

test("grants require a dedicated noninteractive principal and an exact session record",async()=>{
  const id="dedicatedOnly", login=signedIn(id,{auth_time:100});
  const profile="users/"+id,path="_accessGrants/"+id, book=profile+"/ledger/sample";
  const grant={email:id+"@example.test",authTime:100,checkedAt:serverTimestamp()};
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),profile),{email:grant.email}));
  for(const extra of [{admin:true},{phoneVerified:true},{email:grant.email},{phone_number:"+15550101010"},
    {firebase:{sign_in_provider:"password",identities:{}}},
    {firebase:{sign_in_provider:"custom",identities:{"google.com":["fixture"]}}},
    {ksLeaseWriter:"true"},{tenant_id:"other"}]){
    await assertFails(setDoc(doc(issuer("onlyGrant",extra),path),grant));
  }
  const machine=issuer("onlyGrant");
  await assertFails(getDoc(doc(machine,profile)));
  await assertFails(setDoc(doc(machine,book),{v:1}));
  for(const extra of [{email:""},{authTime:0},{authTime:4102444800},{authTime:1.1}]){
    await assertFails(setDoc(doc(machine,path),{...grant,...extra}));
  }
  await assertSucceeds(setDoc(doc(machine,path),grant));
  await assertSucceeds(setDoc(doc(login,book),{v:1}));
  await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),path),{admin:true}));
  await assertFails(updateDoc(doc(login,book),{v:2}));
  assert.equal((await getDoc(doc(login,book))).data().v,1);
});

test("mixed proof formats cannot authorize paid, numeric or timestamp trial writes",async()=>{
  const now=Date.now(),end=now+600000,start=Timestamp.fromMillis(now-1000);
  for(const [kind,fields,proof] of [
    ["trial",{trialStartedAt:start},{kind:"trial",start,end}],
    ["legacyTrial",{plan:"free_trial",trialEndsAt:end},{kind:"legacyTrial",end,start}],
    ["paid",{subscriptionActive:true,subscriptionEndsAt:end},{kind:"paid",end,admin:true}]
  ]){
    const id="mixed"+kind,account=signedIn(id);
    await env.withSecurityRulesDisabled(async ctx=>{
      const db=ctx.firestore();
      await setDoc(doc(db,"users/"+id),fields);
      await setDoc(doc(db,"_customerAccess/"+id),proof);
    });
    await assertFails(setDoc(doc(account,"users/"+id+"/data/sales"),{value:1}));
    await assertSucceeds(getDoc(doc(account,"users/"+id)));
  }
});

// Run the interim profile restriction against an independent emulator project.
// The published UI sends integer dates. It cannot create the final atomic pair.
test("numeric-date release preserves onboarding while locking legacy plan and admin fields",async()=>{
  const stage=await initializeTestEnvironment({
    projectId:"kharchasaathi-profile-guard-test",
    firestore:{rules:readFileSync(new URL("../docs/phase01-profile-guard.rules",import.meta.url),"utf8")}
  });
  try{
    const uid="currentShop",email="owner@example.test",now=Date.now();
    const account=(id,extra={})=>stage.authenticatedContext(id,{email,
      auth_time:Math.floor(now/1000),email_verified:true,...extra}).firestore();
    const legacy={email,businessSetupRequired:true,currencySetupVersion:1,createdAt:now,
      plan:"free_trial",trialStartedAt:now,trialEndsAt:now+14*86400000+1,subscriptionActive:false};
    const db=account(uid),me=doc(db,"users/"+uid),anon=stage.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(anon,me.path),legacy));
    await assertFails(getDoc(doc(anon,me.path)));
    for(const bad of [{email:"someone@example.test"},{plan:"paid"},{subscriptionActive:true},
      {subscriptionExempt:true},{accountType:"admin"},{trialEndsAt:now+30*86400000},
      {trialStartedAt:now+86400000},{trialStartedAt:serverTimestamp()},{createdAt:now-600000},
      {currencySetupVersion:2},{phoneVerified:true},{admin:true},{unknown:true}]){
      await assertFails(setDoc(me,{...legacy,...bad}));
    }
    await assertSucceeds(setDoc(me,legacy));
    await assertFails(deleteDoc(me));
    await assertFails(getDoc(doc(account("other"),me.path)));
    await assertFails(updateDoc(doc(account("other"),me.path),{businessSetupRequired:false,businessSetupCompletedAt:now}));
    await assertSucceeds(setDoc(me,{businessSetupRequired:false,businessSetupCompletedAt:now},{merge:true}));
    for(const changes of [{trialEndsAt:now+9999999999},{trialStartedAt:deleteField()},
        {plan:"paid",businessSetupRequired:false,businessSetupCompletedAt:now+1},
        {subscriptionActive:true},{subscriptionExempt:true},{accountType:"admin"},
        {admin:true},{phoneVerified:true},{businessSetupRequired:true},{email:"other@example.test"}]){
      await assertFails(updateDoc(me,changes));
    }
    await assertFails(deleteDoc(me));
    assert.equal((await getDoc(me)).data().trialEndsAt,legacy.trialEndsAt);
    for(const path of ["data/sales","ledger/day","ledgerPostings/receipt","settings/businessProfile","resetArchives/test"]){
      const ref=doc(db,me.path+"/"+path);
      await assertSucceeds(setDoc(ref,{amount:50}));
      await assertFails(getDoc(doc(account("other"),ref.path)));
      assert.equal((await getDoc(ref)).data().amount,50);
    }
    for(const path of [me.path+"/storageObjects/file","_accessGrants/"+uid,"_trialPolicy/launch","_customerAccess/"+uid]){
      await assertFails(setDoc(doc(db,path),{x:1}));
    }
    const failed=account("failedSignup",{email_verified:false});
    const empty=doc(failed,"users/failedSignup");
    await assertSucceeds(setDoc(empty,legacy));
    await assertSucceeds(deleteDoc(empty));
    for(const [name,fields] of [["old",{...legacy,createdAt:now-1209600000,trialStartedAt:now-1209600000,trialEndsAt:now}],
        ["subscriber",{...legacy,subscriptionActive:true,plan:"annual",subscriptionEndsAt:now+99999}],
        ["oldAdmin",{email,accountType:"admin",subscriptionExempt:true}]]){
      const target=doc(account(name,{email_verified:false}),"users/"+name);
      await stage.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),target.path),fields));
      await assertFails(updateDoc(target,{trialEndsAt:now+9999999}));
      await assertFails(deleteDoc(target));
      assert.deepEqual((await getDoc(target)).data(),fields);
    }
  }finally{await stage.cleanup();}
});

test("limited writer is privately pinned, cannot use a shop and issues only bounded records",async()=>{
  const stage=await initializeTestEnvironment({
    projectId:"kharchasaathi-issuer-stage-test",
    firestore:{rules:readFileSync(new URL("../docs/phase01-issuer-stage.rules",import.meta.url),"utf8")}
  });
  try {
    const mail="ksw-"+"a".repeat(32)+"@service.invalid",uid="isolated",owner="approved",now=Date.now();
    const session={email:mail,email_verified:false,firebase:{sign_in_provider:"password",identities:{email:[mail]}}};
    const service=(extra={},id=uid)=>stage.authenticatedContext(id,{...session,...extra}).firestore();
    const self=service(),who={email:"owner@example.test",email_verified:true,auth_time:Math.floor(now/1000)-10};
    const shop=stage.authenticatedContext(owner,who).firestore();
    const operator=(path,data)=>stage.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),path),data));
    const key="_trialWriters/"+uid,policy={owner,since:now-60000,enabled:true};
    const path="_accessGrants/"+owner,probe="_grantChecks/"+owner;
    const grant={email:who.email,authTime:who.auth_time,checkedAt:serverTimestamp()};
    const trial="_trialAdmissions/new",admit={email:"new@example.test",createdMs:now-5000,checkedAt:serverTimestamp()};
    await operator("users/"+owner,{email:who.email});
    await assertFails(setDoc(doc(shop,key),policy));
    await assertFails(setDoc(doc(self,path),grant));
    await operator(key,policy);
    for (const x of [shop,self]) {
      for(const loc of [key,path,trial]) await assertFails(getDoc(doc(x,loc)));
      await assertFails(setDoc(doc(x,key),policy));
      await assertFails(setDoc(doc(x,"_customerAccess/new"),{kind:"paid",end:now+1e6}));
      await assertFails(setDoc(doc(x,probe),{x:true}));
    }
    for(const loc of ["users/"+uid,"users/"+owner,"users/"+uid+"/data/sales","users/"+owner+"/settings/profile"]){
      await assertFails(getDoc(doc(self,loc)));
      await assertFails(setDoc(doc(self,loc),{x:true}));
    }
    await assertFails(setDoc(doc(shop,path),grant));
    await assertFails(setDoc(doc(shop,trial),admit));
    await assertFails(getDoc(doc(shop,probe)));
    await assertFails(setDoc(doc(service({},"lookalike"),path),grant));
    for(const extra of [{email_verified:true},{admin:true},{tenant_id:"other"},{phone_number:"x"},
      {firebase:{...session.firebase,sign_in_provider:"custom"}},
      {firebase:{...session.firebase,identities:{email:[mail],"google.com":["x"]}}}])
      await assertFails(setDoc(doc(service(extra),path),grant));
    for(const patch of [{role:"admin"},{authTime:0},{authTime:4102444800},{checkedAt:Timestamp.fromMillis(now-1000)}])
      await assertFails(setDoc(doc(self,path),{...grant,...patch}));
    await operator("users/other",{email:"other@example.test"});
    await assertFails(setDoc(doc(self,"_accessGrants/other"),grant));
    await assertFails(setDoc(doc(self,"_trialAdmissions/other"),admit));
    for(const patch of [{admin:true},{createdMs:policy.since-1},{createdMs:now+1e6},{checkedAt:Timestamp.fromMillis(now-1000)}])
      await assertFails(setDoc(doc(self,trial),{...admit,...patch}));
    await assertSucceeds(setDoc(doc(self,trial),admit));
    await assertSucceeds(setDoc(doc(self,path),grant));
    const freshShop=stage.authenticatedContext(owner,who).firestore();
    const inspected=await runTransaction(freshShop,tx=>tx.get(doc(freshShop,probe)));
    assert.equal(inspected.exists(),false);
    await assertFails(getDoc(doc(stage.authenticatedContext(owner,{...who,auth_time:who.auth_time-2}).firestore(),probe)));
    await operator(path,{...grant,checkedAt:Timestamp.fromMillis(now-76000)});
    await assertFails(getDoc(doc(shop,probe)));
    await assertSucceeds(setDoc(doc(self,path),grant));
    await operator(key,{...policy,enabled:false});
    await assertFails(setDoc(doc(self,path),grant));
    await assertFails(setDoc(doc(self,trial),admit));
    await assertFails(deleteDoc(doc(self,path)));
  } finally { await stage.cleanup(); }
});
