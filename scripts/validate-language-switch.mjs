// Local account and network doubles. All packs are read from the checkout.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

let onUser, onReady, readPreference;
const writes=[], requests=[];
const body={nodeType:1, closest:()=>null, querySelectorAll:()=>[], querySelector:()=>null, prepend(){}};
const document={
  body, readyState:"loading", documentElement:{setAttribute(){}}, querySelectorAll:()=>[],
  createTreeWalker:()=>({nextNode:()=>null}), createElement:()=>({setAttribute(){},remove(){}}),
  addEventListener:(type,fn)=>{ if(type==="DOMContentLoaded") onReady=fn; }
};
const auth={currentUser:null,onAuthStateChanged(fn){onUser=fn;}};
const db={collection:()=>({doc:uid=>({collection:key=>({doc:name=>({
  set:async data=>writes.push([uid,key,name,data.language]),
  get:()=>new Promise(resolve=>{
    readPreference=language=>resolve({exists:true,data:()=>({language})});
  })
})})})})};
const window={auth,db,dispatchEvent(){}};
function fetch(path,options) {
  assert.match(path,/^\/js\/locales\/(kn|ml|mr|bn|pt|id|gu|pa|or|as|ne|ur|ar|de|it|tr|ms|vi|doi|kok|mai|sa|brx|ks|sd|mni|sat)\.json$/);
  assert.equal(options.mode,"same-origin");
  assert.equal(options.credentials,"omit");
  return new Promise(resolve=>requests.push((mutate=()=>{})=>{
    const data=JSON.parse(fs.readFileSync("."+path,"utf8"));
    mutate(data);
    resolve({ok:true,json:async()=>data});
  }));
}
const ctx={window,document,URLSearchParams,location:{search:"?lang=es"},NodeFilter:{SHOW_TEXT:4},
  Node:{ELEMENT_NODE:1,TEXT_NODE:3},MutationObserver:class{observe(){}},CustomEvent:class{},
  fetch,AbortController,setTimeout:()=>0,clearTimeout(){}};
for(const name of ["shop-copy","language"]) vm.runInNewContext(fs.readFileSync("js/"+name+".js","utf8"),ctx);
onReady();
const lang=window.KSLanguage;
const login=uid=>onUser(auth.currentUser=uid?{uid}:null);
assert.equal(lang.get(),"es");
assert.equal(lang.languages.length,33);
const names=new Map(lang.languages);
assert.equal(names.size,33);
assert.equal(new Set(names.values()).size,33);
assert.equal(names.get("en"),"English - English");
assert.equal(names.get("te"),"తెలుగు - Telugu");
for(const label of names.values()) assert.match(label,/^.+ - [A-Z][a-z ]+$/);
assert.equal(requests.length,0);
assert.equal(await lang.prepare("../unknown"),false);
assert.equal(requests.length,0);
const first=login("a"), oldRead=readPreference;
const second=login("b");
readPreference("te");
await second;
oldRead("fr");
await first;
assert.equal(lang.get(),"te");
assert.equal(writes.length,0);

const slow=lang.set("kn"), shared=lang.prepare("kn");
assert.equal(requests.length,1);
await lang.set("hi");
requests.shift()();
assert.equal(await slow,false);
assert.equal(await shared,true);
assert.equal(lang.get(),"hi");
assert.deepEqual(writes,[["b","settings","preferences","hi"]]);

const pending=lang.set("bn");
await login(null);
requests.shift()();
assert.equal(await pending,false);
assert.equal(lang.get(),"en");
const third=login("c");
readPreference("kn");
await third;
assert.equal(lang.get(),"kn");
assert.equal(lang.phrase("Log in"),"ಲಾಗಿನ್");
assert.equal(lang.topic("stock")[0],"ಸ್ಟಾಕ್");
for (const damage of [p=>delete p.labels.Cash,p=>delete p.topics.reset,p=>p.code="bn"]) {
  const result=lang.set("pt");
  requests.shift()(damage);
  assert.equal(await result,false);
  assert.equal(lang.get(),"kn");
  assert.equal(lang.phrase("Cash","pt"),"Cash");
  assert.equal(writes.length,1);
}
const retry=lang.set("pt");
requests.shift()();
assert.equal(await retry,true);
assert.equal(lang.get(),"pt");
assert.deepEqual(writes[1],["c","settings","preferences","pt"]);

let checkedLabels=0;
for (const [code] of lang.languages.slice(6)) {
  const ready=lang.prepare(code);
  if (requests.length) requests.shift()();
  assert.equal(await ready,true);
  const pack=JSON.parse(fs.readFileSync("js/locales/"+code+".json","utf8"));
  checkedLabels+=Object.keys(pack.labels).length;
  for (const [key,text] of Object.entries(pack.labels)) assert.equal(lang.phrase(key,code),text,code+" "+key);
  for (const [id,parts] of Object.entries(pack.topics)) {
    if(id==="admin"){
      const current=[...lang.topic(id,code)];
      assert.equal(current.length,5);
      assert.deepEqual(current.slice(0,3),parts.slice(0,3));
      assert.equal(current[3],lang.phrase("Check my admin access",code));
      for(const i of [3,4]){
        assert.ok(current[i].trim() && current[i]!==parts[i] && current[i]!==lang.topic(id,"en")[i]);
      }
      continue;
    }
    assert.deepEqual([...lang.topic(id,code)],
    parts.map(line=>line.replace(/\{money:(\d+)\}/g,"$1")));
  }
  assert.equal(lang.phrase("Sales",code),pack.topics.sales[0]);
  assert.equal(lang.phrase("Customer credit book",code),pack.topics.creditBook[0]);
  assert.equal(lang.get(),"pt");
}
await login(null);
const fourth=login("d");
readPreference("gu");
await fourth;
assert.equal(lang.get(),"gu");
assert.equal(lang.topic("sales")[0],"વેચાણ");
for (const code of ["ur","ar","ks","sd","ne","te","en"]) {
  await lang.set(code,false);
  assert.equal(document.documentElement.dir,["ar","ur","ks","sd"].includes(code)?"rtl":"ltr");
}
await login(null);
const fifth=login("e");
readPreference("kok");
await fifth;
assert.equal(lang.get(),"kok");
assert.equal(lang.topic("sales")[0],"विक्री");
await login(null);
const sixth=login("f");
readPreference("unknown");
await sixth;
assert.equal(lang.get(),"en");
assert.equal(requests.length,0);
assert.equal(writes.length,2);
console.log("Checked "+checkedLabels+" loaded labels, guide isolation, stale responses, account changes, invalid packs, retry and legacy preferences.");

