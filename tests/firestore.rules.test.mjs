import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { strict as assert } from "node:assert";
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

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
    }
  });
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
  await assertSucceeds(setDoc(doc(db, "users/accountA"), initial("accountA")));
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
function initial(uid) {
  return {email:uid+"@example.test",createdAt:serverTimestamp(),businessSetupRequired:true,trialStartedAt:serverTimestamp()};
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
  await assertFails(setDoc(doc(signedIn(id,{email_verified:false}),"users/"+id),initial(id)));
  for(const extra of [{email:"other@example.test"},{businessSetupRequired:false},{createdAt:null},
      {trialStartedAt:Date.now()},{trialStartedAt:Timestamp.fromMillis(4102444800000)},...Object.entries(protectedFields).map(([k,v])=>({[k]:v}))]){
    await assertFails(setDoc(ref,{...initial(id),...extra}));
  }
  await assertSucceeds(setDoc(ref,initial(id)));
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
  const init=()=>runTransaction(db,async tx=>{if(!(await tx.get(ref)).exists())tx.set(ref,initial(id));});
  await Promise.all([init(),init()]);
  const before=(await getDoc(ref)).data();
  assert.ok(before.trialStartedAt.isEqual(before.createdAt));
  await assertFails(updateDoc(ref,{businessSetupRequired:"false"}));
  await assertFails(updateDoc(ref,{businessSetupCompletedAt:null}));
  await assertSucceeds(setDoc(doc(db,"users/"+id+"/settings/businessProfile"),{businessName:"Test"}));
  await assertSucceeds(setDoc(ref,{businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()},{merge:true}));
  await assertFails(updateDoc(ref,{businessSetupRequired:true}));
  await init();
  assert.ok((await getDoc(ref)).data().trialStartedAt.isEqual(before.trialStartedAt));
  const phone=signedIn("phone",{email_verified:false,phoneVerified:true});
  await assertSucceeds(setDoc(doc(phone,"users/phone"),initial("phone")));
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
  await setDoc(doc(a,"users/owner"),initial("owner"));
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
    const db=signedIn(uid,{admin:true,adminEmail:uid+"@example.test"});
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
  const writer=signedIn("writer",{ksLeaseWriter:true});
  const path="_accessGrants/"+uid, business="users/"+uid+"/ledger/test";
  const fields={email,authTime:auth_time,checkedAt:serverTimestamp()};
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"users/"+uid),{accountType:"admin"}));
  await assertFails(setDoc(doc(who(),path),fields));
  await assertFails(setDoc(doc(who({admin:true}),path),fields));
  await assertFails(setDoc(doc(writer,"users/writer"),initial("writer")));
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
