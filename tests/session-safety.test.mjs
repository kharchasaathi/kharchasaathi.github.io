import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
function run(file,w,pathname="/login.html"){
  const globals={window:w,document:w.document,location:{pathname,replace:path=>w.redirect=path},
    firebase:w.firebase,console:{log(){},error(){},warn(){}},localStorage:{removeItem(){}},
    setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},Event,CustomEvent,alert(){}};
  vm.runInNewContext(readFileSync(file,"utf8"),globals);
}
function setup(read,pathname="/tools/business-dashboard.html"){
  const user={uid:"A",email:"a@example.test",emailVerified:true};
  const auth={currentUser:user,onAuthStateChanged(fn){this.listener=fn;}};
  const end=Date.now()+86400000;
  const db={collection:group=>({doc:uid=>group==="_customerAccess"
      ? {get:async()=>({exists:true,data:()=>({kind:"legacyTrial",end})})}
      : {collection:()=>({doc:key=>({get:opts=>read(key,opts,uid)})})}}),
    runTransaction:fn=>fn({get:async()=>({exists:true,data:()=>({plan:"free_trial",trialEndsAt:end})})})};
  const document={body:{replaceChildren(){}},createElement:()=>({style:{},setAttribute(){},append(){}}),
    getElementById:()=>null,addEventListener(){},removeEventListener(){}};
  const events=[];
  const firestore=Object.assign(()=>db,{FieldValue:{serverTimestamp:()=>"server time"}});
  const w={document,KSMoney:{load:async()=>true,checkBooks(){}},firebase:{apps:[{}],auth:()=>auth,firestore},dispatchEvent:e=>events.push(e.type),events};
  run("js/firebase.js",w,pathname);
  return w;
}
test("an ordinary sign-in cannot provision a missing profile or silently restart a trial",async()=>{
  for(const pathname of ["/login.html","/tools/business-dashboard.html","/tools/daily-ledger.html"]){
    const writes=[];
    let reads=0, exits=0;
    const w=setup(async()=>{reads++;return {exists:false};},pathname);
    w.auth.signOut=async()=>{exits++;};
    w.db.runTransaction=fn=>fn({
      get:async()=>({exists:false}),
      set:()=>writes.push("set"),create:()=>writes.push("create"),update:()=>writes.push("update")
    });
    await w.auth.listener(w.auth.currentUser);
    assert.deepEqual(writes,[]);
    assert.equal(reads,0);
    assert.equal(w.__cloudReady,false);
    assert.equal(w.__cloudPulled,false);
    assert.equal(w.redirect,undefined);
    assert.equal(exits,pathname==="/login.html"?0:1);
  }
});
test("an obsolete profile check cannot sign out a replacement session with the same UID",async()=>{
  const w=setup(async()=>({exists:false}),"/tools/business-dashboard.html");
  let exits=0;
  w.auth.signOut=async()=>{exits++;};
  w.db.runTransaction=async()=>{
    w.auth.currentUser={...w.auth.currentUser};
    throw Error("interrupted");
  };
  await w.auth.listener(w.auth.currentUser);
  assert.equal(exits,0);
  assert.equal(w.__cloudReady,false);
});
test("failed or cached hydration never initializes empty business data or enables saves",async()=>{
  for(const failure of ["error","cached"]){
    const w=setup(async key=>{
      if(key!=="sales")return {exists:false};
      if(failure==="error")throw Error("offline");
      return {exists:true,metadata:{fromCache:true},data:()=>({value:[]})};
    });
    w.sales=["last available"];
    await w.auth.listener(w.auth.currentUser);
    assert.equal(w.__cloudReady,false);
    assert.equal(w.__cloudPulled,false);
    assert.equal(w.redirect,undefined);
    assert.equal(w.sales[0],"last available");
    assert.ok(!w.events.includes("cloud-data-loaded"));
  }
});
test("a missing document in a successful pull clears only the active account snapshot",async()=>{
  const w=setup(async (key,opts)=>({exists:key==="stock",data:()=>({value:["item"]})}));
  w.sales=["previous"];
  await w.auth.listener(w.auth.currentUser);
  assert.equal(w.__cloudReady,true);
  assert.equal(w.sales.length,0);
  assert.equal(w.stock[0],"item");
  assert.equal(w.redirect,undefined); // Already on the protected page.
});
test("a delayed read never returns data to the next user",async()=>{
  let finish;
  const w=setup(()=>new Promise(resolve=>finish=resolve));
  const pending=w.cloudLoad("sales");
  w.auth.currentUser={uid:"B"};
  finish({exists:true,data:()=>({value:["private"]})});
  await assert.rejects(pending,/changed/);
});
test("unsubscribe and sign back in with the same UID cannot replay a queued listener",()=>{
  const callbacks=[];
  const auth={currentUser:{uid:"A"},onAuthStateChanged(fn){this.listener=fn;}};
  const db={collection:()=>({doc:()=>({collection:()=>({doc:key=>({onSnapshot(fn){
    if(key==="stock")callbacks.push(fn);return ()=>{};
  }})})})})};
  const w={auth,db,__cloudReady:true,stock:[],dispatchEvent(){},addEventListener(){}};
  run("js/firestore-listeners.js",w);
  auth.listener(auth.currentUser);
  auth.currentUser={uid:"B"};auth.listener(auth.currentUser);
  auth.currentUser={uid:"A"};auth.listener(auth.currentUser);
  const snap=value=>({exists:true,data:()=>({value:[value]})});
  callbacks[2](snap("current"));
  callbacks[1](snap("other user"));callbacks[0](snap("previous session"));
  assert.equal(w.stock[0],"current");
});
test("daily statement read failure cannot export or reconcile stale data after a user or date change",async()=>{
  const source=readFileSync("tools/daily-ledger.html","utf8");
  for(const [,code] of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new Function(code);
  const body=source.slice(source.indexOf("let statementGeneration"),source.indexOf("/* ================= EVENTS",source.indexOf("let statementGeneration")));
  const date={value:"2026-12-19",addEventListener(_,fn){this.change=fn;}};
  const status={},box={replaceChildren(){this.cleared=true;}};
  const document={querySelectorAll:()=>[],getElementById:key=>({ledgerDate:date,ledgerStatus:status,dailyLedgerBox:box})[key]};
  const auth={currentUser:{uid:"owner"}};
  const ref={collection:()=>ref,doc:()=>ref,get:async()=>{throw Error("offline");}};
  const context=vm.createContext({document,auth,db:ref,alert(){},window:{loadedLedgerByDate:{salesProfit:10}}});
  vm.runInContext(body,context);
  assert.equal(await context.loadLedgerByDate(),false);
  assert.match(status.textContent,/unavailable/);
  assert.equal(context.window.loadedLedgerByDate,null);
  assert.ok(box.cleared);
  assert.equal(context.statementReady(date.value),false);
  vm.runInContext('verifiedStatement={owner:auth.currentUser,date:"2026-12-19"}',context);
  assert.ok(context.statementReady(date.value));
  auth.currentUser={uid:"next"};
  assert.equal(context.statementReady(date.value),false);
  date.value="2026-12-18";date.change();
  assert.equal(context.statementReady(date.value),false);
});
