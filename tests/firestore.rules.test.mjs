import "./protected-pages.test.mjs";
import "./account-export.test.mjs";
import vm from "node:vm";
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
  deleteDoc,
  deleteField,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc, Timestamp, writeBatch, runTransaction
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

const uid="service-id",shopId="ownerShop",writerMail="ksw-"+"b".repeat(32)+"@service.invalid";
const at=Math.floor(Date.now()/1000)-15,policy={owner:shopId,enabled:true,since:Date.now()-3600000};
const email=id=>id+"@example.test";
const owner=(id,claims={})=>env.authenticatedContext(id,{
  email:email(id),email_verified:true,auth_time:at,...claims
}).firestore();
const service=()=>owner(uid,{email:writerMail,email_verified:false,
  firebase:{sign_in_provider:"password",identities:{email:[writerMail]}}});
const seed=(path,fields)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),path),fields));
const grant={email:email(shopId),authTime:at,checkedAt:serverTimestamp()};
const admit=(id,extra={})=>setDoc(doc(service(),"_trialAdmissions/"+id),{
  email:email(id),createdMs:at*1000-5000,checkedAt:serverTimestamp(),...extra});
const pair=(client,id,profilePatch={},proofPatch={})=>{
  const batch=writeBatch(client);
  batch.set(doc(client,"users/"+id),{email:email(id),createdAt:serverTimestamp(),
    trialStartedAt:serverTimestamp(),businessSetupRequired:true,currencySetupVersion:1,...profilePatch},{merge:true});
  batch.set(doc(client,"_customerAccess/"+id),{kind:"trial",start:serverTimestamp(),...proofPatch});
  return batch.commit();
};
const getSource=readFileSync(new URL("../js/firebase.js",import.meta.url),"utf8");
const code=getSource.slice(getSource.indexOf("function verificationOnly("),getSource.indexOf("let sessionEpoch"));
async function initialize(id,db,denied=false){
  const user={uid:id,email:email(id),emailVerified:true,getIdToken:async()=>"fixture"};
  // The website uses the compat SDK: snapshot.exists is a boolean, whereas
  // the modular emulator SDK exposes a method. Keep values in the SDK realm.
  const compat={collection:n=>({doc:key=>doc(db,n+"/"+key)}),runTransaction:cb=>runTransaction(db,tx=>cb({
    get:async ref=>{
      const snap=await tx.get(ref);
      return {exists:snap.exists(),data:()=>snap.data(),metadata:snap.metadata};
    },
    set:(...args)=>tx.set(...args)
  }))};
  const init=vm.compileFunction(code+"\nreturn ensureUserDoc(user);",["user","db","auth","firebase","AbortSignal","fetch"]);
  return init(user,compat,{currentUser:user},
    {firestore:{FieldValue:{serverTimestamp}}},AbortSignal,async(url,opts)=>{
      assert.equal(url,"/api/admin-auth/trial-admission");
      assert.equal(opts.method,"POST");assert.equal(opts.body,undefined);
      assert.equal(opts.headers.Authorization,"Bearer fixture");
      assert.equal(opts.redirect,"error");
      if(denied)return Response.json({},{status:403});
      await admit(id);
      return Response.json({uid:id,eligible:true});
    });
}

test("the active service registration has a single target and cannot read or modify books",async()=>{
  const machine=service(),shop=owner(shopId),key="_trialWriters/"+uid;
  await seed("users/"+shopId,{email:email(shopId),plan:"free_trial",trialEndsAt:1});
  await seed("users/other",{email:email("other"),trialEndsAt:1});
  await assertFails(setDoc(doc(machine,"_accessGrants/"+shopId),grant));
  await seed(key,policy);
  for(const client of [shop,machine]){
    await assertFails(getDoc(doc(client,key)));
    await assertFails(setDoc(doc(client,key),{...policy,owner:"other"}));
    await assertFails(setDoc(doc(client,"_customerAccess/other"),{kind:"paid",end:Date.now()+999999}));
  }
  for(const path of ["users/"+uid,"users/"+shopId,"users/"+shopId+"/data/sales","users/"+uid+"/ledger/day"]){
    await assertFails(getDoc(doc(machine,path)));await assertFails(setDoc(doc(machine,path),{x:1}));
  }
  await assertFails(setDoc(doc(machine,"_accessGrants/other"),grant));
  await assertFails(setDoc(doc(shop,"_accessGrants/"+shopId),grant));
  await assertFails(admit(shopId));
  await assertFails(admit("other"));
  await assertFails(admit("tooOld",{createdMs:policy.since-1}));
  await assertFails(admit("tamper",{admin:true}));
  await assertFails(admit("future",{createdMs:Date.now()+500000}));
  await assertFails(setDoc(doc(shop,"_trialAdmissions/other"),{createdMs:Date.now(),email:email("other"),checkedAt:serverTimestamp()}));
});
test("verified signup runs the real client, commits one server-time trial and retains setup",async()=>{
  for(const id of ["accountA","verifiedByCallable"]){
    const db=owner(id),root=doc(db,"users/"+id);
    if(id==="verifiedByCallable")await seed(root.path,{email:email(id),emailVerified:true,
      emailVerificationChannel:"numeric_email_otp",emailVerifiedAt:Timestamp.now()});
    const created=await initialize(id,db);
    const data=created.data(),proof=(await getDoc(doc(db,"_customerAccess/"+id))).data();
    assert.equal(proof.kind,"trial");
    assert.ok(data.createdAt.isEqual(proof.start)&&data.trialStartedAt.isEqual(proof.start));
    assert.equal(data.businessSetupRequired,true);
    if(id==="verifiedByCallable")assert.equal(data.emailVerified,true);
    await assertSucceeds(updateDoc(root,{businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()}));
    await assertFails(updateDoc(root,{businessSetupRequired:false,businessSetupCompletedAt:Date.now()}));
    await assertFails(getDoc(doc(db,"_trialAdmissions/"+id)));
    await assertFails(admit(id));
    await assertFails(pair(db,id));
    assert.ok((await initialize(id,db)).data().trialStartedAt.isEqual(proof.start));
    await assertFails(deleteDoc(root));
    await assertFails(deleteDoc(doc(db,"_customerAccess/"+id)));
    await assertFails(updateDoc(doc(db,"_customerAccess/"+id),{start:serverTimestamp()}));
    const batch=writeBatch(db);
    for(const path of ["data/stock","ledger/day","ledgerPostings/receipt","settings/profile","resetArchives/test"]){
      batch.set(doc(db,root.path+"/"+path),{value:1});
    }
    await assertSucceeds(batch.commit());
    await assertFails(getDoc(doc(owner("other"),root.path+"/data/stock")));
    for (const patch of [{trialStartedAt:serverTimestamp()},{subscriptionActive:true},
      {subscriptionExempt:true},{accountType:"admin"},{email:deleteField()},{admin:true},{phoneVerified:true}]){
      await assertFails(updateDoc(root,{...patch,businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()}));
    }
  }
});
test("a prior login, forged proof, wrong email, unverified identity or stale admission cannot initialize",async()=>{
  const id="notAdmitted",client=owner(id);
  await assert.rejects(initialize(id,client,true),/No new trial/);
  await assertFails(pair(client,id));
  await assertFails(setDoc(doc(client,"users/"+id),{email:email(id),plan:"free_trial",trialEndsAt:Date.now()+10000}));
  await assertFails(setDoc(doc(client,"_customerAccess/"+id),{kind:"trial",start:serverTimestamp()}));
  await seed("_trialAdmissions/"+id,{email:email(id),createdMs:at*1000-400000,checkedAt:Timestamp.fromMillis(Date.now()-301000)});
  await assertFails(pair(client,id));
  await assertSucceeds(admit(id));
  for(const patch of [{email_verified:false},{email:"wrong@example.test"},{tenant_id:"different"},{ksLeaseWriter:true}])
    await assertFails(pair(owner(id,patch),id));
  for(const patch of [{admin:true},{subscriptionActive:true},{subscriptionExempt:true},{plan:"paid"},
    {trialStartedAt:Date.now()},{createdAt:1},{currencySetupVersion:2},{trialEndsAt:Date.now()+5000000}])
    await assertFails(pair(client,id,patch));
  for(const patch of [{kind:"paid"},{end:Date.now()+99999},{start:1}])await assertFails(pair(client,id,{},patch));
  await assertSucceeds(pair(client,id));
});
test("14-day expiry, legacy trial and paid deadlines gate writes and deletes but keep owner export",async()=>{
  const now=Date.now();
  for(const [id,profile,proof,enabled] of [
    ["inTrial",{trialStartedAt:Timestamp.fromMillis(now-13*86400000)},{kind:"trial",start:Timestamp.fromMillis(now-13*86400000)},true],
    ["expired",{trialStartedAt:Timestamp.fromMillis(now-14*86400000)},{kind:"trial",start:Timestamp.fromMillis(now-14*86400000)},false],
    ["legacy",{plan:"free_trial",trialEndsAt:now+900000},{kind:"legacyTrial",end:now+900000},true],
    ["oldPeriod",{plan:"free_trial",trialEndsAt:1},{kind:"legacyTrial",end:1},false],
    ["paid",{subscriptionActive:true,subscriptionEndsAt:now+900000},{kind:"paid",end:now+900000},true],
    ["oldPaid",{subscriptionActive:true,subscriptionEndsAt:1},{kind:"paid",end:1},false],
    ["tampered",{subscriptionActive:true,subscriptionEndsAt:now+900000},{kind:"paid",end:now+900000,admin:true},false],
    ["untrusted",{plan:"free_trial",trialEndsAt:now+900000},null,false]
  ]){
    const client=owner(id),base="users/"+id,root=doc(client,base);
    await seed(base,profile);if(proof)await seed("_customerAccess/"+id,proof);
    const ref=doc(client,base+"/ledger/day");
    await seed(ref.path,{value:2});await assertSucceeds(getDoc(ref));
    const expect=enabled?assertSucceeds:assertFails;
    await expect(updateDoc(ref,{value:3}));
    await expect(deleteDoc(ref));
    await expect(updateDoc(root,{businessSetupRequired:false,businessSetupCompletedAt:serverTimestamp()}));
    await assertFails(deleteDoc(root));
    await assertFails(updateDoc(root,{plan:"lifetime",subscriptionActive:true}));
    await assertFails(setDoc(doc(client,base+"/unrecognized/test"),{x:1}));
    await assertFails(getDoc(doc(owner("other"),ref.path)));
  }
});
test("the pinned shop can write only during an exact 75-second session and can recover",async()=>{
  const key="_trialWriters/"+uid,target="_accessGrants/"+shopId;
  const admin=owner(shopId),machine=service(),ref=doc(admin,"users/"+shopId+"/data/sales");
  await assertFails(setDoc(ref,{x:1}));
  await assertSucceeds(setDoc(doc(machine,target),grant));
  await assertSucceeds(setDoc(ref,{x:1}));
  await assertFails(setDoc(doc(owner(shopId,{auth_time:at+1}),ref.path),{x:2}));
  await assertFails(setDoc(doc(owner(shopId,{email:"changed@example.test"}),ref.path),{x:2}));
  await assertFails(setDoc(doc(owner(shopId,{email_verified:false}),ref.path),{x:2}));
  await seed(key,{...policy,enabled:false});
  await assertFails(setDoc(doc(machine,target),grant));
  await seed(target,{...grant,checkedAt:Timestamp.fromMillis(Date.now()-75100)});
  await assertFails(updateDoc(ref,{x:2}));
  await assertFails(deleteDoc(ref));
  assert.equal((await getDoc(ref)).data().x,1);
  await seed(key,policy);await assertSucceeds(setDoc(doc(machine,target),grant));
  await assertSucceeds(updateDoc(ref,{x:3}));
  assert.equal((await getDoc(ref)).data().x,3);
});

test("one user cannot read or write another user's documents", async () => {
  const dbA = owner("accountA");
  const dbB = owner("accountB");
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/data/stock"), { value: ["private"] });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/data/stock")));
  await assertFails(setDoc(doc(dbA, "users/accountB/data/stock"), { value: ["tampered"] }));
  await assertFails(getDoc(doc(dbB, "users/accountA")));
});

test("unapproved top-level collections are denied", async () => {
  const db = owner("accountA");
  await assertFails(getDoc(doc(db, "admin/config")));
  await assertFails(setDoc(doc(db, "referrals/reward-1"), { amount: 100 }));
});

test("storage object metadata is readable by its owner but server-write-only", async () => {
  const db = owner("accountA");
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
  const dbA = owner("accountA");
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/storageObjects/object-2"), {
      ownerUid: "accountB", provider: "r2", objectKey: "users/accountB/private.pdf"
    });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/storageObjects/object-2")));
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
  for(const file of ["currency","credit-payment-accounting","finance-commit"]){
    vm.runInNewContext(readFileSync(new URL("../js/"+file+".js",import.meta.url),"utf8"),ctx);
  }
  const post=(paymentId,amount,priorPaid)=>window.postCreditPaymentToLedger({
    paymentId,paymentDate:day,allocations:[{saleId:"sale",amount,priorPaid}]
  });
  return Object.assign(post,{window});
}

test("two emulator clients retry one receipt, reject competing debits and close one ledger",async()=>{
  const id="twoDevices",one=owner(id),two=owner(id),day="2026-12-25";
  await initialize(id,one);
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
  const other=owner("anotherDeviceOwner");
  await assertFails(getDoc(doc(other,marker)));
  await assertFails(setDoc(doc(other,marker),{paid:0}));
  await assertFails(getDoc(doc(other,postings+"p1")));
});

test("only one of two whole payments commits its sale, Khata, collection, posting and balance",async()=>{
  const id="concurrentShop",one=owner(id),two=owner(id),day="2026-12-29";
  await initialize(id,one);
  const ref=path=>doc(one,"users/"+id+"/"+path);
  const ledger=ref("ledger/"+day);
  const sale={id:"sale",total:100,cost:65,gstAmount:5,currency:"INR",fromCredit:true,status:"Credit",creditPaidAmount:0};
  const entry={id:"debit",kind:"sale",amount:100,paidAmount:0,saleId:"sale"};
  await setDoc(ledger,{currency:"INR",openingBalance:0,isClosed:false});
  await setDoc(ref("data/sales"),{value:[sale]});
  await setDoc(ref("data/creditBookEntries"),{value:[entry]});
  async function pay(db,paymentId,amount){
    const w=device(id,db,day).window;
    w.ledgerEngine={accept(){}};
    w.sales=[{...sale}];
    w.creditBookEntries=[{...entry}];
    w.collections=[];
    const job=w.KSFinance.draft("sales","creditBookEntries","collections");
    job.values.sales[0].creditPaidAmount=amount;
    job.values.creditBookEntries[0].paidAmount=amount;
    const payment={kind:"payment",paymentId,date:day,amount,ledgerPosted:false,
      allocations:[{saleId:"sale",amount,priorPaid:0}]};
    job.values.creditBookEntries.push(payment);
    job.values.collections.push({id:paymentId,idempotencyKey:paymentId,amount,date:day});
    return job.save({payment});
  }
  const results=await Promise.allSettled([pay(one,"left",35),pay(two,"right",45)]);
  assert.equal(results.filter(x=>x.status==="fulfilled"&&x.value===true).length,1);
  const first=results[0].status==="fulfilled";
  const amount=first?35:45,posted=first?"left":"right";
  const rows=async key=>(await getDoc(ref("data/"+key))).data().value;
  assert.equal((await rows("sales"))[0].creditPaidAmount,amount);
  const book=await rows("creditBookEntries"),receipts=await rows("collections");
  assert.equal(book.length,2);
  assert.equal(book[0].paidAmount,amount);
  assert.equal(book[1].paymentId,posted);
  assert.equal(book[1].ledgerPosted,true);
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].idempotencyKey,posted);
  assert.equal(receipts[0].amount,amount);
  assert.equal((await getDoc(ledger)).data().closingBalance,amount);
  assert.equal((await getDoc(ref("ledgerPostings/credit-progress-sale"))).data().paid,amount);
  assert.equal((await getDoc(ref("ledgerPostings/"+posted))).data().paymentId,posted);
  assert.equal((await getDoc(ref("ledgerPostings/"+(first?"right":"left")))).exists(),false);
});
