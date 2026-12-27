// Exercise actual browser helpers with mocked identity, timestamps and network.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";

const read=file=>readFileSync(new URL("../../../"+file,import.meta.url),"utf8");
function fixture(result){
  const writes=[],calls=[],email="customer@example.test";
  const user={uid:"one",email,emailVerified:false,
    getIdToken:async()=>{calls.push("token");return "test-session";},
    reload:async()=>{calls.push("reload");user.emailVerified=true;}};
  const auth={currentUser:null,onAuthStateChanged(fn){this.observer=fn;},
    async createUserWithEmailAndPassword(address,password){
      assert.equal(address,email);assert.equal(password,"  padded  ");
      this.currentUser=user;calls.push("create");
      await this.observer(user);
      return {user};
    },async signOut(){calls.push("exit");this.currentUser=null;}};
  function firestore(){return {
    collection:name=>({doc:uid=>({name,uid})}),
    runTransaction:fn=>fn({get:async()=>({exists:writes.length>0}),set:(ref,fields)=>writes.push({ref,fields})})
  };}
  firestore.FieldValue={serverTimestamp:()=>"server-time"};
  const w={localStorage:{removeItem(){}},firebase:{apps:[{}],auth:()=>auth,firestore},
    console:{log(){},warn(){}},location:{pathname:"/signup.html",origin:"https://app.test"},URL,
    fetch:async (url,opts)=>{
      calls.push("claim");
      assert.equal(url,"https://app.test/api/email-otp/claim");
      assert.equal(opts.headers.authorization,"Bearer test-session");
      assert.equal(opts.redirect,"error");
      assert.deepEqual(JSON.parse(opts.body),{claimProof:"p".repeat(43)});
      return result(auth);
    }};
  w.window=w;
  vm.createContext(w);
  vm.runInContext(read("js/firebase.js"),w);
  vm.runInContext(read("js/email-otp-config.js").replace('const approvedOrigin = "";','const approvedOrigin = "https://app.test";'),w);
  const create=()=>w.fsSignUp(email,"  padded  ",null,email,"p".repeat(43));
  return {create,w,email,user,writes,calls,auth};
}
test("only one verified UID receives a protected 14-day anchor after claim",async()=>{
  const {create,w,writes,calls,user}=fixture(()=>Response.json({emailVerified:true}));
  assert.equal((await create()).user.uid,user.uid);
  assert.deepEqual(calls,["create","token","claim","reload","token"]);
  assert.equal(writes.length,2);
  assert.equal(writes.filter(w=>w.ref.name==="users").length,1);
  assert.deepEqual(writes[0].ref,{name:"users",uid:user.uid});
  assert.deepEqual(writes[1].ref,{name:"_customerAccess",uid:user.uid});
  assert.deepEqual({...writes[1].fields},{kind:"trial",start:"server-time"});
  assert.deepEqual({...writes[0].fields},{email:user.email,businessSetupRequired:true,currencySetupVersion:1,createdAt:"server-time",trialStartedAt:"server-time"});
  assert.equal(w.ksTrialEnd({trialStartedAt:{toMillis:()=>1000}}),1000+14*86400000);
  assert.equal(w.ksTrialEnd({plan:"free_trial",trialEndsAt:42}),42);
  assert.equal(w.ksTrialEnd({subscriptionActive:true,trialStartedAt:{toMillis:()=>1}}),null);
  await w.ksEnsureRestrictedProfile(user);
  assert.equal(writes.length,2);
});
test("a rejected proof or lost response leaves no speculative profile and deletes no identity",async()=>{
  for(const result of [()=>Response.json({},{status:403}),()=>{throw Error("offline");}]){
    const {create,calls,writes,w}=fixture(result);
    await assert.rejects(create());
    assert.deepEqual(calls,["create","token","claim","exit"]);
    assert.equal(writes.length,0);assert.equal(w.__ksSignupInProgress,false);
  }
});
test("switching account in flight never writes the previous user's profile",async()=>{
  const {create,writes,auth}=fixture(current=>{current.currentUser={uid:"two"};return Response.json({emailVerified:true});});
  await assert.rejects(create());
  assert.equal(auth.currentUser.uid,"two");assert.equal(writes.length,0);
});
test("closed providers, missing proof and ambiguous channels fail before account creation",async()=>{
  const {w,email,calls}=fixture(()=>assert.fail());
  for(const args of [[null,email,""],["phone",email,"abc"],["phone",null,null],[null,null,null]]){
    await assert.rejects(w.fsSignUp(email,"  padded  ",...args));
  }
  assert.equal(calls.length,0);
});
test("a claim cannot continue into a blocked trial or sign out a replacement session",async()=>{
  for(const switched of [false,true]){
    const {create,w,calls,auth,user}=fixture(()=>Response.json({emailVerified:true}));
    const denied=Object.assign(Error("Review required"),{code:"permission-denied"});
    w.db.runTransaction=async()=>{
      if(switched)auth.currentUser={...user};
      throw denied;
    };
    await assert.rejects(create(),err=>err===denied);
    assert.equal(w.__ksSignupInProgress,false);
    assert.equal(calls.includes("exit"),!switched);
    if(switched)assert.notEqual(auth.currentUser,user);
    else assert.equal(auth.currentUser,null);
  }
});
test("the #138 currency module accepts verified setup and preserves legacy and existing books",async()=>{
  const {create,w,user,writes}=fixture(()=>Response.json({emailVerified:true}));
  await create();
  const fresh=writes[0].fields;
  w.document={querySelectorAll:()=>[]};
  let saved=null,hasHistory=false;
  const root={
    collection:name=>({
      doc:()=>({get:async({source})=>{
        assert.equal(source,"server");
        return {exists:saved!==null,data:()=>saved};
      }}),
      limit:()=>({get:async()=>({empty:!hasHistory})})
    })
  };
  w.db={collection:()=>({doc:()=>root})};
  vm.runInContext(read("js/currency.js"),w);
  const money=w.KSMoney;
  assert.equal(money.codes.length,40);
  for(const [profile,history,record,choose,code] of [
    [fresh,false,null,true,"INR"],
    [{businessSetupRequired:true},false,null,false,"INR"],
    [fresh,true,null,false,"INR"],
    [fresh,false,{currency:"KWD"},false,"KWD"],
    [fresh,false,{currency:"JPY"},false,"JPY"],
    [fresh,false,{currency:"USD"},false,"USD"]
  ]){
    saved=record;hasHistory=history;
    assert.equal(await money.load(user,profile),true);
    assert.equal(money.canChoose,choose);
    assert.equal(money.code,code);
  }
});

test("an email change, unconfirmed refresh or account replacement stops profile creation",async()=>{
  for(const scenario of ["email","refresh","replacement","origin"]){
    const {w,auth,user,create,writes,calls}=fixture(()=>Response.json({emailVerified:true}));
    if(scenario==="email")user.reload=async()=>{user.emailVerified=true;user.email="other@example.test";};
    if(scenario==="refresh")user.reload=async()=>{};
    if(scenario==="replacement")user.getIdToken=async()=>{auth.currentUser={...user};return "test-session";};
    if(scenario==="origin")user.getIdToken=async()=>{w.location.origin="https://other.test";return "test-session";};
    await assert.rejects(create());
    assert.equal(writes.length,0);
    if(scenario==="replacement"||scenario==="origin")assert.equal(calls.includes("claim"),false);
    if(scenario==="replacement")assert.equal(calls.includes("exit"),false);
  }
});
test("an in-flight signup rejects a second request before creating another Auth user",async()=>{
  const {create,calls}=fixture(()=>Response.json({emailVerified:true}));
  const first=create();
  await assert.rejects(create(),/already in progress/);
  await first;
  assert.equal(calls.filter(s=>s==="create").length,1);
});
