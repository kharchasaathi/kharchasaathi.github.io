import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context={window:{}};
vm.runInNewContext(fs.readFileSync("js/shop-copy.js","utf8"),context);
const {codes,guides,labels}=context.window.KSShopCopy;
const dashboard=fs.readFileSync("tools/business-dashboard.html","utf8");
const tabs=[...dashboard.matchAll(/<section id="(\w+)" class="section(?: active)?"/g)].map(m=>m[1]);
assert.equal(tabs.length,11);
const ids=["tax","start","profile","admin","ledger",...tabs].sort();
assert.deepEqual([...codes],["en","te","hi","ta","es","fr"]);
const packs = ["kn","ml","mr","bn","pt","id",
  "gu","pa","or","as","ne","ur","ar","de","it","tr","ms","vi",
  "doi","kok","mai","sa","brx","ks","sd","mni","sat"];
assert.deepEqual(fs.readdirSync("js/locales").filter(f=>f.endsWith(".json")).sort(),
  packs.map(code=>code+".json").sort());
const scripts = {kn:/\p{Script=Kannada}/u,ml:/\p{Script=Malayalam}/u,mr:/\p{Script=Devanagari}/u,bn:/\p{Script=Bengali}/u,
  gu:/\p{Script=Gujarati}/u, pa:/\p{Script=Gurmukhi}/u, or:/\p{Script=Oriya}/u,
  as:/\p{Script=Bengali}/u, ne:/\p{Script=Devanagari}/u,
  ur:/\p{Script=Arabic}/u, ar:/\p{Script=Arabic}/u,
  doi:/\p{Script=Devanagari}/u, kok:/\p{Script=Devanagari}/u, mai:/\p{Script=Devanagari}/u,
  sa:/\p{Script=Devanagari}/u, brx:/\p{Script=Devanagari}/u, ks:/\p{Script=Arabic}/u,
  sd:/\p{Script=Arabic}/u, mni:/\p{Script=Bengali}/u, sat:/\p{Script=Ol_Chiki}/u};
const expectedKeys = labels.map(row=>row[0]).sort();
assert.equal(labels.length,514);
for(const code of packs) {
  const pack=JSON.parse(fs.readFileSync("js/locales/"+code+".json","utf8"));
  assert.equal(pack.code,code);
  assert.deepEqual(Object.keys(pack.labels).sort(),[...expectedKeys],code);
  for(const row of labels){
    const value=pack.labels[row[0]];
    assert.equal(typeof value,"string");
    assert.doesNotMatch(value,/<[^>]*>|@\d+|[\r\n]/);
    const fixed=text=>text.replace(/six[- ]digit/i,"6").match(/\d+|\{currency\}|RESET KHATA|RESET|GSTIN|CGST|SGST|IGST|GST|HSN|FIFO|UPI|CSV|JSON|OTP|WhatsApp|Google|Gmail|KharchaSaathi/g)?.sort() || [];
    assert.deepEqual(fixed(value),fixed(row[0]),code+" "+row[0]);
    row.push(value);
  }
  if(scripts[code]) {
    for(const part of Object.values(pack.topics).flat()) assert.match(part,scripts[code],code);
  }
  codes.push(code);
  guides[code]=pack.topics;
}
assert.equal(codes.length,33);
for(const code of codes) {
  assert.deepEqual(Object.keys(guides[code]).sort(),ids,code);
  for(const id of ids){
    const copy=guides[code][id];
    assert.equal(copy.length,5,code+" "+id);
    assert.ok(copy.every(part=>part.trim() && !part.includes("�")));
    if(code!=="en") assert.ok(copy.slice(1).every((part,i)=>part!==guides.en[id][i+1]));
  }
  assert.match(guides[code].tax[2],/7[.,]5/,code);
  assert.match(guides[code].tax[4],/0/,code);
  assert.doesNotMatch(JSON.stringify(guides[code]),/\b[CIS]?GST(IN)?\b/,code);
  assert.match(guides[code].creditBook.at(-1),/\{money:500\}.*\{money:200\}.*\{money:300\}/);
  assert.doesNotMatch(JSON.stringify(guides[code]),/₹/);
}
const keys=new Set();
for(const row of labels){
  assert.equal(row.length,codes.length,row[0]);
  assert.doesNotMatch(row.join(" "),/\b[CIS]?GST(IN)?\b/,row[0]);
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
