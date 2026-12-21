import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../js/"+path+".js",import.meta.url),"utf8");
const date="2026-12-19";
function ledger(sale) {
  const docs=new Map([["users/A/ledger/"+date,{openingBalance:10,isClosed:false}]]);
  const ref=path=>({path,collection:x=>ref(path+"/"+x),doc:x=>ref(path+"/"+x)});
  let lock=Promise.resolve();
  const db={collection:ref,async runTransaction(work) {
    const commit=lock.then(async()=>{
      const writes=[];
      const result=await work({
        get:async r=>({exists:docs.has(r.path),data:()=>docs.get(r.path)}),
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
  const ctx={window,Event,console:{error(){}}};
  for(const file of ["credit-payment-accounting","daily-ledger-accounting"])vm.runInNewContext(read(file),ctx);
  function payment(id,amount,priorPaid,day=date) {
    const args={paymentId:id,paymentDate:day,allocations:[{saleId:sale.id,amount,priorPaid}]};
    window.creditBookEntries.push({...args,kind:"payment",date:day,ledgerPosted:false});
    return ()=>window.postCreditPaymentToLedger(args);
  }
  return {window,payment,docs,db,day:()=>docs.get("users/A/ledger/"+date),
    report:()=>window.buildDailySalesAccounting(date,window.sales,window.creditBookEntries)};
}

test("three instalments preserve the exact sale cost and GST, including final paise",async()=>{
  const sale={id:"S",fromCredit:true,total:3,cost:1,gstAmount:0.05};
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
  assert.equal(l.docs.size,4);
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
