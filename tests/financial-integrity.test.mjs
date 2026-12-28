import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../js/"+path+".js",import.meta.url),"utf8");
const date="2026-12-19";
function ledger(sale,code="INR") {
  const docs=new Map([["users/A/ledger/"+date,{currency:code,openingBalance:10,isClosed:false}]]);
  const ref=path=>({path,collection:x=>ref(path+"/"+x),doc:x=>ref(path+"/"+x)});
  let lock=Promise.resolve();
  const db={collection:ref,async runTransaction(work) {
    const commit=lock.then(async()=>{
      const writes=[];
      const result=await work({
        get:async r=>{db.beforeRead?.(r);return {exists:docs.has(r.path),data:()=>docs.get(r.path)};},
        set:(r,d)=>writes.push([r.path,d])
      });
      if(db.offline)throw Error("offline");
      for(const [k,v] of writes)docs.set(k,v);
      return result;
    });
    lock=commit.catch(()=>{});
    return commit;
  }};
  const window={db,auth:{currentUser:{uid:"A"}},sales:[sale],creditBookEntries:[],
    __cloudReady:true,todayDate:()=>date,dispatchEvent(){},cloudSaveDebounced(){}};
  const ctx={window,Event,console:{error(){}},document:{querySelectorAll:()=>[]}};
  vm.runInNewContext(read("currency"),ctx);
  async function select(){
    const original=window.db;
    const ref={collection:()=>ref,doc:()=>ref,get:async()=>({exists:true,data:()=>({currency:code})})};
    window.db=ref;
    try { await window.KSMoney.load(window.auth.currentUser,{}); } finally { window.db=original; }
  }
  for(const file of ["credit-payment-accounting","daily-ledger-accounting"])vm.runInNewContext(read(file),ctx);
  function payment(id,amount,priorPaid,day=date) {
    const args={paymentId:id,paymentDate:day,allocations:[{saleId:sale.id,amount,priorPaid}]};
    window.creditBookEntries.push({...args,kind:"payment",date:day,ledgerPosted:false});
    return ()=>window.postCreditPaymentToLedger(args);
  }
  return {window,payment,docs,db,select,day:()=>docs.get("users/A/ledger/"+date),
    report:()=>window.buildDailySalesAccounting(date,window.sales,window.creditBookEntries)};
}

test("three instalments preserve the exact sale cost and GST, including final paise",async()=>{
  const sale={id:"S",currency:"INR",fromCredit:true,total:3,cost:1,gstAmount:0.05};
  const l=ledger(sale);
  for(let i=0;i<3;i++)assert.ok(await l.payment("P"+i,1,i)());
  assert.equal(l.day().salesInvestmentReturn,1);
  assert.equal(l.day().gstCollected,0.05);
  assert.equal(l.day().salesProfit,1.95);
  assert.equal(l.day().closingBalance,13);
  sale.gstAmount=0; sale.cost=1.5; // historical posted components take priority
  assert.equal(l.report().creditInvestment,1);
  assert.equal(l.report().creditGst,0.05);
  assert.equal(l.report().creditProfit,1.95);
});

test("1000 credit: 250 + 375, repeated retry, network failure, final 375",async()=>{
  const l=ledger({id:"s",total:1000,cost:730,gstAmount:100,fromCredit:true});
  assert.ok(await l.payment("p1",250,0)());
  const second=l.payment("p2",375,250);
  l.db.offline=true; assert.equal(await second(),false);
  assert.equal(l.day().closingBalance,260);
  l.db.offline=false;
  assert.deepEqual(await Promise.all([second(),second()]),[true,true]);
  assert.equal(l.report().creditCollected,625);
  assert.equal(l.day().closingBalance,635);
  assert.equal(await l.payment("over",376,625)(),false);
  assert.ok(await l.payment("p3",375,625)());
  assert.equal(l.day().closingBalance,1010);
  assert.equal(l.report().creditCollected,1000);
  assert.equal([...l.docs.values()].filter(x=>x.source==="credit-payment").length,3);
});
test("invalid allocations, mismatched payment IDs and repeated sale lines are rejected",async()=>{
  const l=ledger({id:"s",total:50,cost:60,fromCredit:true});
  assert.equal(await l.payment("bad",20,-10)(),false);
  const post=allocations=>l.window.postCreditPaymentToLedger({paymentId:"dup",paymentDate:date,allocations});
  assert.equal(await post([{saleId:"s",amount:40},{saleId:"s",amount:40}]),false);
  assert.ok(await l.payment("same",20,0)());
  assert.equal(await l.payment("same",10,0)(),false);
  assert.equal(l.day().salesProfit,-4);
});
test("closed day uses actual open day, no open ledger leaves the receipt pending",async()=>{
  const l=ledger({id:"s",total:50,cost:40,fromCredit:true});
  l.docs.set("users/A/ledger/2026-12-18",{isClosed:true});
  assert.ok(await l.payment("p",25,0,"2026-12-18")());
  assert.equal(l.report().creditCollected,25);
  l.day().isClosed=true;
  assert.equal(await l.payment("next",25,25)(),false);
  assert.equal(l.docs.has("users/A/ledgerPostings/next"),false);
});
test("FIFO rejects insufficient stock before changing any batch and uses numeric quantities",()=>{
  const js=read("stock"),window={stock:[
    {batch:"B02",productId:"x",sold:"0",qty:4,cost:20},
    {batch:"B01",productId:"x",sold:"0",qty:2,cost:10}
  ]};
  const ctx={window,num:Number};
  vm.runInNewContext(js.slice(js.indexOf("function getFifoBatches("),js.indexOf("function checkProductWanting(")),ctx);
  const before=JSON.stringify(window.stock);
  for(const qty of [7,0,-1,NaN])assert.ok(ctx.deductFIFO("x",qty).error);
  assert.equal(JSON.stringify(window.stock),before);
  assert.equal(ctx.deductFIFO("x",3).costUsed,40);
  assert.deepEqual(window.stock.map(b=>b.sold),[1,2]);
});

for(const [code,scale] of [["JPY",1],["USD",100],["KWD",1000]]){
  test(code+" partial payments close, retry and preserve the posted split",async()=>{
    const sale={id:"sale",currency:code,total:13/scale,cost:8/scale,gstAmount:2/scale,fromCredit:true};
    const l=ledger(sale,code);
    await l.select();
    for(const [index,prior,paid] of [[1,0,4],[2,4,5],[3,9,4]]){
      const submit=l.payment("p"+index,paid/scale,prior/scale);
      assert.ok(await submit());
      assert.ok(await submit());
    }
    assert.equal(l.day().salesInvestmentReturn,8/scale);
    assert.equal(l.day().salesProfit,3/scale);
    assert.equal(l.day().gstCollected,2/scale);
    assert.equal(l.day().closingBalance,10+13/scale);
    sale.cost=1/scale; sale.gstAmount=0;
    assert.equal(l.report().creditGst,2/scale);
    assert.equal(l.report().creditInvestment,8/scale);
    assert.equal(l.report().creditProfit,3/scale);
    assert.equal(l.report().creditCollected,13/scale);
  });
}

test("two devices seeing the same old balance cannot post two separate payments against it",async()=>{
  const l=ledger({id:"s",total:50,cost:30,currency:"INR"});
  const a=l.payment("a",20,0),b=l.payment("b",30,0);
  assert.deepEqual(await Promise.all([a(),b()]),[true,false]);
  assert.equal(l.day().closingBalance,30);
  assert.equal(l.docs.has("users/A/ledgerPostings/b"),false);
  assert.equal(await l.payment("c",30,20)(),true);
  assert.ok(await a());
  assert.equal(l.day().closingBalance,60);
});
test("mismatched receipt fields, invalid dates, amounts and currencies write nothing",async()=>{
  const sale={id:"s",total:50,cost:30,currency:"INR"};
  const l=ledger(sale);
  const pay=(id,amount,priorPaid,day=date)=>l.payment(id,amount,priorPaid,day)();
  assert.ok(await pay("p",10,0));
  const before=JSON.stringify([...l.docs]);
  for(const args of [["p",10,10],["p",10,0,"2026-12-18"],["n",10.001,10],["n",1,10,"2026-02-31"],
      ["n",NaN,10],["n",10,11],["nested/doc/path",5,10],["credit-progress-s",5,10]])
    assert.equal(await pay(...args),false,JSON.stringify(args));
  for(const override of [{cost:-1},{cost:"?"},{gstAmount:51},{currency:"USD"}]){
    l.window.sales=[{...sale,...override}];
    assert.equal(await pay("bad",5,10),false);
  }
  assert.equal(JSON.stringify([...l.docs]),before);
});
test("legacy INR receipt without a prior field is replayed without modifying any ledger",async()=>{
  const l=ledger({id:"s",total:80,cost:35});
  l.docs.set("users/A/ledgerPostings/old",{paymentId:"old",paymentDate:date,postedDate:date,source:"credit-payment",
    allocations:[{saleId:"s",amount:20,investment:9,profit:10,gst:1}]});
  const before=JSON.stringify([...l.docs]);
  assert.ok(await l.payment("old",20,0)());
  assert.equal(l.report().creditProfit,10);
  assert.equal(JSON.stringify([...l.docs]),before);
});
test("wrong owner or unavailable cloud during reads cannot queue writes or mark payments posted",async()=>{
  for(const stop of [w=>w.auth.currentUser={uid:"B"},w=>w.__cloudReady=false]){
    const l=ledger({id:"s",total:50,cost:30});
    l.db.beforeRead=()=>stop(l.window);
    assert.equal(await l.payment("a",10,0)(),false);
    assert.equal(l.docs.size,1);
    assert.equal(l.window.creditBookEntries[0].ledgerPosted,false);
  }
});
test("Sales and Stock validate the complete FIFO selection before saving",()=>{
  for(const entry of ["sales","stock"]){
    const js=read(entry),start=entry==="sales"?"function deductStockFIFO(":"function getFifoBatches(";
    const end=entry==="sales"?"async function addSaleEntry(":"function checkProductWanting(";
    let saves=0;
    const row={productId:"x",type:"t",name:"prod",qty:3,cost:5};
    const window={stock:[{...row,batch:"B2",sold:"0"},{...row,batch:"B1",sold:"1"}],saveStock:()=>saves++};
    const ctx={window,num:Number};
    vm.runInNewContext(js.slice(js.indexOf(start),js.indexOf(end)),ctx);
    const sell=qty=>entry==="sales"?ctx.deductStockFIFO("t","prod",qty):ctx.deductFIFO("x",qty);
    for(const invalid of [{cost:-1},{qty:2,sold:3},{cost:"bad"},{cost:""},{sold:-1}]){
      const first=window.stock[0];
      window.stock[0]={...first,...invalid};
      const before=JSON.stringify(window.stock);
      assert.ok(sell(3).error);
      assert.equal(JSON.stringify(window.stock),before);
      window.stock[0]=first;
    }
    assert.equal(saves,0);
    assert.equal(sell(3).costUsed,15);
    assert.equal(saves,1);
    assert.deepEqual(window.stock.map(b=>b.sold),[1,3]);
  }
});

function khata(){
  const l=ledger({id:"s",total:50,cost:30,gstAmount:5,currency:"INR",status:"Credit",fromCredit:true});
  const w=l.window,alerts=[];
  w.creditBookEntries=[{id:"debit",customerId:"c",kind:"sale",saleId:"s",amount:50,paidAmount:0,date}];
  w.addEventListener=()=>{};
  w.ledgerEngine={accept(day,row){w.lastDay=row;}};
  w.makeCollectionEntry=(source,details,amount,mode,idempotencyKey,date)=>({source,details,amount,mode,idempotencyKey,date});
  vm.runInNewContext(read("finance-commit"),{window:w,Event,console});
  w.uid=()=>"khata-test";
  const document={getElementById:()=>null,addEventListener(){}};
  const source=read("credit-book").replace("window.creditBookAddSale=addSale;","window.payTest=allocatePayment;window.creditBookAddSale=addSale;");
  vm.runInNewContext(source,{window:w,Event,document,alert:msg=>alerts.push(msg),console});
  return {...l,alerts,pay:(amount=25,day=date)=>{
    for(const k of ["creditBookEntries","sales","collections"]){
      const key="users/A/data/"+k;
      if(!l.docs.has(key))l.docs.set(key,{value:structuredClone(w[k]||[])});
    }
    return w.payTest("c",amount,day,"Cash","");
  }};
}
test("missing sale or invalid second debit never partially pays the first Khata debit",async()=>{
  for(const extra of [{saleId:"missing"},{saleId:"s"},{saleId:"other",amount:40.001},{currency:"USD"}]){
    const l=khata();
    const w=l.window;
    w.creditBookEntries.push({id:"second",kind:"manual",customerId:"c",amount:30,paidAmount:0,date,...extra});
    const before=JSON.stringify([w.creditBookEntries,w.sales]);
    assert.equal(await l.pay(60),false);
    assert.equal(JSON.stringify([w.creditBookEntries,w.sales]),before);
    assert.equal(l.docs.size,4);
  }
});
test("Khata rejects impossible dates and conflicting sales payment IDs before mutation",async()=>{
  const l=khata();
  assert.equal(await l.pay(25,"2026-02-30"),false);
  const w=l.window;
  assert.equal(w.creditBookMarkSalePaid("s","Cash",20,"ref"),true);
  const before=JSON.stringify([w.creditBookEntries,w.sales]);
  assert.equal(w.creditBookMarkSalePaid("s","Cash",15,"ref"),false);
  assert.equal(w.creditBookMarkSalePaid("s","UPI",20,"ref"),false);
  assert.equal(w.creditBookMarkSalePaid("s","Cash",20,"ref"),true);
  assert.equal(JSON.stringify([w.creditBookEntries,w.sales]),before);
});
test("mixed manual and sales payment posts only sale components once",async()=>{
  const l=khata(),w=l.window;
  w.creditBookEntries.push({id:"manual",kind:"manual",customerId:"c",amount:30,paidAmount:0,date:"2026-12-01"});
  const seen=[];
  const create=w.makeCollectionEntry;
  w.makeCollectionEntry=(...args)=>{seen.push(args);return create(...args);};
  assert.equal(await l.pay(60),true);
  assert.equal(seen.length,1);
  assert.equal(seen[0][2],60);
  assert.equal(l.report().creditCollected,30);
  assert.equal(l.day().closingBalance,40);
  assert.equal(w.sales[0].creditPaidAmount,30);
  assert.equal(await l.pay(10),false,"a reused payment ID cannot apply a second balance change");
  assert.equal(seen.length,1);
});
test("owner change while awaiting Collection never starts a second account ledger post",async()=>{
  const l=khata(),w=l.window;
  let writtenAfterSwitch=false,posted=false;
  w.cloudSaveDebounced=()=>{if(w.auth.currentUser.uid!=="A")writtenAfterSwitch=true;};
  w.makeCollectionEntry=()=>{w.auth.currentUser={uid:"B"};return {amount:25};};
  w.postCreditPaymentToLedger=async()=>{posted=true;return true;};
  assert.equal(await l.pay(),false);
  assert.equal(posted,false);
  assert.equal(writtenAfterSwitch,false);
});

test("a late allocation conflict cancels every line and leaves both balances intact",async()=>{
  const l=ledger({id:"s",total:100,cost:70,currency:"INR"});
  l.window.sales.push({id:"second",total:200,cost:100,currency:"INR"});
  assert.ok(await l.payment("existing",30,0)());
  const before=JSON.stringify([...l.docs]);
  assert.equal(await l.window.postCreditPaymentToLedger({paymentId:"new",paymentDate:date,
    allocations:[{saleId:"second",amount:40,priorPaid:0},{saleId:"s",amount:30,priorPaid:0}]}),false);
  assert.equal(JSON.stringify([...l.docs]),before);
});
test("recovery does not save the next account or retry an unrelated payment",async()=>{
  const l=ledger({id:"s",total:30,cost:20,currency:"INR"});
  const w=l.window;
  let listener,calls=0,saves=0;
  w.addEventListener=(name,fn)=>{if(name==="cloud-data-loaded")listener=fn;};
  vm.runInNewContext(read("credit-payment-accounting"),{window:w,Event,console});
  for(const id of ["first","second"])w.creditBookEntries.push({
    accountingPostingVersion:1,ledgerPosted:false,paymentId:id,date,allocations:[{saleId:"s",amount:1}]
  });
  w.cloudSaveDebounced=()=>saves++;
  w.postCreditPaymentToLedger=async()=>{calls++;w.auth.currentUser={uid:"B"};w.creditBookEntries=[];return false;};
  await listener();
  assert.equal(calls,1);
  assert.equal(saves,0);
});
