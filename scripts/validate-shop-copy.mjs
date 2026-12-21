import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context={window:{}};
vm.runInNewContext(fs.readFileSync("js/shop-copy.js","utf8"),context);
const {codes,guides,labels}=context.window.KSShopCopy;
const dashboard=fs.readFileSync("tools/business-dashboard.html","utf8");
const tabs=[...dashboard.matchAll(/<section id="(\w+)" class="section(?: active)?"/g)].map(m=>m[1]);
assert.equal(tabs.length,11);
const ids=["start","profile","admin","ledger",...tabs].sort();
assert.deepEqual([...codes],["en","te","hi","ta","es","fr"]);
for(const code of codes) {
  assert.deepEqual(Object.keys(guides[code]).sort(),ids,code);
  for(const id of ids){
    const copy=guides[code][id];
    assert.equal(copy.length,5,code+" "+id);
    assert.ok(copy.every(part=>part.trim() && !part.includes("�")));
    if(code!=="en") assert.ok(copy.slice(1).every((part,i)=>part!==guides.en[id][i+1]));
  }
  assert.match(guides[code].creditBook.at(-1),/₹500.*₹200.*₹300/);
}
const keys=new Set();
for(const row of labels){
  assert.equal(row.length,codes.length,row[0]);
  assert.ok(row.every(text=>text.trim() && !text.includes("�")),row[0]);
  assert.ok(!keys.has(row[0].toLowerCase()),"Duplicate copy: "+row[0]);
  keys.add(row[0].toLowerCase());
}
for(const name of ["index","login","signup","reset-password","verify-email","admin","tools/business-dashboard","tools/daily-ledger"]){
  const page=fs.readFileSync(name+".html","utf8");
  assert.match(page,/shop-copy\.js[\s\S]+language\.js[\s\S]+guide\.js/);
  assert.equal(page.match(/id="ksGuideOpen"/g)?.length,1,name);
}
console.log(codes.length+" guide languages, "+ids.length+" topics each and "+keys.size+" complete label rows.");
