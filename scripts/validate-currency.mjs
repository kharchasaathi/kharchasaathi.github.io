import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source=name=>fs.readFileSync("js/"+name+".js","utf8");
const events={}, win={addEventListener:(type,cb)=>events[type]=cb};
const context=vm.createContext({window:win,document:{getElementById:()=>null,querySelectorAll:()=>[]},console,Event});
vm.runInContext(source("currency"),context);
const m=win.KSMoney;
assert.equal(m.format(123456.7),"₹1,23,456.70");
assert.equal(m.round(.1+.2),.3);
assert.equal(m.valid(.001),false);
assert.equal(m.valid(.8799999999999999),true);
assert.equal(m.valid(Infinity),false);
assert.equal(m.valid(-1.005),false);
assert.throws(()=>m.forCode("ZZZ"));
assert.throws(()=>m.forCode("<script>"));
for(const code of m.codes){
  const unit=m.forCode(code);
  assert.ok(unit.symbol && unit.format(100).includes(unit.symbol));
  assert.equal(unit.scale,10**unit.digits);
  assert.ok([0,2,3].includes(unit.digits));
}
assert.equal(m.forCode("JPY").format(900),"¥900");
assert.equal(m.forCode("KWD").digits,3);
assert.equal(m.forCode("USD").format(-1001.2),"-$1,001.20");
assert.equal(m.forCode("EUR").format(2),"€2.00");
assert.equal(m.forCode("AED").symbol,"AED");
assert.equal(m.code,"INR","Previews must not change the shop");

const shop={uid:"one"}, fresh={currencySetupVersion:1,businessSetupRequired:true};
let saved=null,history=false;
const profileSnapshot=()=>({exists:!!saved,data:()=>saved??undefined});
const ref={
  collection(){return this;},doc(){return this;},limit(){return {get:async()=>({empty:!history})};},
  get:async()=>profileSnapshot()
};
win.db={collection:()=>ref,runTransaction:async fn=>fn({
  get:async()=>profileSnapshot(),set:(_,value)=>{saved=value;}
})};
win.auth={currentUser:shop};
await m.load(shop,{businessSetupRequired:true});
assert.equal(m.canChoose,false,"An old unfinished profile cannot relabel its books");
await assert.rejects(m.saveProfile(shop,ref,{},"USD"));
history=true;
await m.load(shop,fresh);
assert.equal(m.canChoose,false);
history=false;
await m.load(shop,fresh);
m.checkBooks([[{id:"old",amount:500}]]);
assert.equal(m.canChoose,false,"Existing rows prevent currency setup");
await m.load(shop,fresh);
assert.equal(m.canChoose,true);
saved={currency:"EUR",createdAt:42};
await assert.rejects(m.saveProfile(shop,ref,{},"USD"),/changed/);
assert.equal(saved.currency,"EUR");
await m.load(shop,fresh);
assert.equal(m.code,"EUR");
assert.equal(m.canChoose,false);
await m.saveProfile(shop,ref,{businessName:"Updated"},"EUR");
assert.equal(saved.createdAt,42);
assert.equal(saved.businessName,"Updated");
assert.throws(()=>m.checkBooks([[{currency:"JPY"}]]));
assert.throws(()=>m.checkBooks([[{amount:4}]]));
assert.doesNotThrow(()=>m.checkBooks([[{currency:"EUR",amount:4}]]));
saved={currency:"ABC"};
await assert.rejects(m.load(shop,fresh));
saved={currency:"USD"};
win.auth.currentUser={uid:"two"};
assert.equal(await m.load(shop,fresh),false);
assert.equal(m.code,"EUR");
win.auth.currentUser=shop;
saved=null;
await m.load(shop,fresh);
await m.saveProfile(shop,ref,{onboardingCompleted:true},"KWD");
assert.equal(m.code,"KWD");
assert.equal(m.canChoose,false);
assert.equal(saved.currency,"KWD");
await assert.rejects(m.saveProfile(shop,ref,{},"JPY"));

const ledger={gstCollected:0,gstPaid:0};
let pending="",postings=[],printed="";
const inputs={};
Object.assign(context.document,{
  body:{style:{}},addEventListener(){},querySelector:()=>null,
  getElementById:id=>id.startsWith("invoice")?(inputs[id]??={value:"",setAttribute(){},querySelector:()=>null}):null
});
Object.assign(win,{
  open:()=>({document:{open(){},close(){},write(html){printed=html;}}}),
  dispatchEvent(){},cloudSaveDebounced(){},ledgerEngine:{getCurrent:()=>ledger}
});
Object.assign(context,{
  auth:win.auth,ledgerEngine:win.ledgerEngine,prompt:()=>pending,alert(){},
  KSFinance:win.KSFinance={draft:()=>({
    values:{withdrawals:win.__withdrawals??=[]},day:"2026-12-22",
    save:async({delta})=>{postings.push(...Object.entries(delta));return true;}
  })}
});
for(const name of ["gst-engine","withdraw-engine","sales","daily-ledger-accounting","invoice"])
  vm.runInContext(source(name),context);
const tax=win.gstEngine;
tax.setSettings({enabled:true,priceMode:"exclusive",taxName:"VAT",defaultRate:"8.875"});
for(const code of m.codes){
  saved={currency:code};
  await m.load(shop,{});
  const scale=m.scale;
  assert.equal(m.valid(1/scale),true);
  assert.equal(m.valid(0.1/scale),false);
  assert.throws(()=>tax.lineAmount(0.1/scale,10));
  const result=tax.calculateSale(100,"8.875","intra");
  const expected=scale===1?9:scale===100?8.88:8.875;
  assert.equal(result.total,100+expected);
  assert.equal(result.gstAmount,expected);
  assert.equal(m.round(result.cgst+result.sgst),expected);
  assert.equal(win.calculatePendingCreditTotal([{total:1,status:"Credit",creditPaidAmount:(scale-1)/scale}]),1/scale);
  ledger.gstCollected=expected;
  postings=[];
  pending=String(0.1/scale);
  await tax.promptGST();
  pending=String(expected+1/scale);
  await tax.promptGST();
  assert.equal(postings.length,0);
  pending=String(expected);
  await tax.promptGST();
  assert.deepEqual(postings,[["gstPaid",expected]]);
  assert.equal(win.__withdrawals[0].amount,expected);
  assert.equal(win.__withdrawals[0].currency,code);
  const sale={id:"s",currency:code,total:3/scale,cost:1/scale,gstAmount:1/scale,status:"Credit"};
  const date="2026-12-22";
  const receipts=[0,1,2].map(i=>({id:String(i),kind:"payment",date,
    allocations:[{saleId:"s",amount:1/scale,priorPaid:i/scale}]}));
  const report=win.buildDailySalesAccounting(date,[sale],receipts);
  assert.equal(report.investment,sale.cost);
  assert.equal(report.gst,sale.gstAmount);
  assert.equal(report.profit,1/scale);
}
win.sales=[{id:"legacy",qty:1,price:5.25,total:5.25},
           {id:"kw",qty:1,price:2.125,total:2.125,currency:"KWD"},
           {id:"jp",qty:1,price:1234,total:1234,currency:"JPY"}];
for(const [id,mark,words] of [["legacy","₹5.25","Five Rupees and Twenty Five Paise"],
  ["kw","2.125","KWD Two and 125/1000"],["jp","¥1,234","JPY One Thousand Two Hundred Thirty Four"]]){
  await win.openSaleInvoice(id);
  win.printSaleInvoiceNow();
  assert.ok(printed.includes(mark)&&printed.includes(words),id);
  if(id!=="legacy")assert.doesNotMatch(printed,/₹|Rupees|Paise/);
}
const runtime=["tools/daily-ledger.html","tools/business-dashboard.html","css/workspace.css",
  ...fs.readdirSync("js").filter(x=>x.endsWith(".js")).map(x=>"js/"+x)];
for(const path of runtime){
  const file=fs.readFileSync(path,"utf8");
  assert.doesNotMatch(file,/₹/,path);
  if(path.endsWith(".html"))assert.match(file,/currency\.js[\s\S]+firebase\.js/,path);
}
console.log("Currency selection, stale saves, historical bills, split credit, tax and withdrawal precision passed for "+m.codes.length+" currencies.");

// Simulate two tabs opening the first ledger. A competing write must survive.
let concurrent=null,writes=0,reads=0;
const books={
  collection(){return this;},doc(){return this;},
  get:async()=>{reads++;return {exists:false};},
  runTransaction:fn=>fn({
    get:async()=>({exists:!!concurrent,data:()=>concurrent}),
    set:(_,doc)=>{writes++;assert.equal(doc.currency,m.code);}
  })
};
context.db=win.db=books;
win.__cloudReady=false;
vm.runInContext(source("ledger-engine"),context);
win.__cloudReady=true;
await win.ledgerEngine.refresh(true);
assert.equal(reads,1,"A verified empty shop needs no historical date scan");
assert.equal(writes,1);
concurrent={currency:m.code,openingBalance:16,salesProfit:4};
await win.ledgerEngine.refresh(true);
assert.equal(writes,1);
assert.equal(win.ledgerEngine.getCurrent().closingBalance,20);
const messages=[];
context.console={log(){},error:message=>messages.push(message)};
concurrent={currency:"JPY",openingBalance:99};
await win.ledgerEngine.refresh(true);
assert.equal(writes,1);
assert.equal(win.__cloudReady,false);
assert.equal(win.ledgerEngine.getCurrent(),null);
assert.deepEqual(messages,["Currency verification failed"]);
console.log("First ledger, concurrent open and mixed-currency rejection passed.");
