import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const source=name=>readFileSync(new URL("../js/"+name+".js",import.meta.url),"utf8");
const base="users/test/",book=k=>base+"data/"+k,ledger=day=>base+"ledger/"+day;
const first="2026-12-30",second="2026-12-31",third="2027-01-01";
const plain=x=>JSON.parse(JSON.stringify(x));
const stock=[
  {id:"late",productId:"p",currency:"INR",type:"Accessory",name:"Cable",batch:"B02",sold:0,qty:4,cost:65},
  {id:"early",productId:"p",currency:"INR",type:"Accessory",name:"Cable",batch:"B01",sold:0,qty:1,cost:60}
];
function fresh(){
  return new Map([[ledger(first),{currency:"INR",openingBalance:10,closingBalance:10,isClosed:false}],
    [book("stock"),{value:structuredClone(stock)}]]);
}
async function client(docs=fresh(),prefix="A"){
  let clock=first,id=0;
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[clock+"T12:00:00"]));}
    static now(){return new Clock().getTime();}
  }
  const read=async ref=>({exists:docs.has(ref.path),data:()=>structuredClone(docs.get(ref.path))});
  const ref=path=>({path,collection:k=>ref(path+"/"+k),doc:k=>ref(path+"/"+k),get(){return read(this);}});
  const db={collection:ref,async runTransaction(work){
    const writes=[];
    const result=await work({
      get:r=>{assert.equal(writes.length,0,"read after a write");return read(r);},
      set:(r,row,opts)=>writes.push([r.path,structuredClone(row),opts])
    });
    if(db.fail)throw Error("simulated interruption before commit");
    for(const [key,row,opts] of writes)docs.set(key,opts?.merge?{...docs.get(key),...row}:row);
    return result;
  }};
  const auth={currentUser:{uid:"test"}},alerts=[],listeners={},elements={};
  const node=()=>({value:"",textContent:"",hidden:false,addEventListener(){},setAttribute(){},appendChild(){},remove(){},click(){}});
  const document={getElementById:key=>elements[key]||null,querySelector:()=>null,querySelectorAll:()=>[],
    createElement:node,body:node(),addEventListener(){}};
  const w={db,auth,todayDate:()=>clock,uid:k=>prefix+"-"+k+"-"+(++id),
    dispatchEvent(){},addEventListener(k,fn){(listeners[k]??=[]).push(fn);},
    gstSettings:{supplyType:"intra"},gstEngine:{settingsReady:()=>true,rateForBatches:()=>10,lineAmount:(a,b)=>a*b,
      calculateSale:amount=>({taxableValue:amount,rate:10,gstAmount:amount/10,total:amount+amount/10,taxName:"Tax"})}};
  const ctx=vm.createContext({db,auth,document,window:w,Date:Clock,Event,uid:w.uid,todayDate:w.todayDate,console:{log(){},error(){},warn(){},info(){}},
    alert:msg=>alerts.push(msg),confirm:()=>true,prompt:()=>"UPI",Blob,URL,setTimeout(){}});
  const load=name=>vm.runInContext(source(name),ctx,{filename:name+".js"});
  for(const name of ["currency","ledger-engine","daily-ledger-accounting","credit-payment-accounting","collection","finance-commit","sales"])load(name);
  ctx.ledgerEngine=w.ledgerEngine;
  load("expense-engine");load("withdraw-engine");
  vm.runInContext(source("credit-book").replace("window.creditBookAddSale=addSale;",
    "window.testBook={addCustomer,addCreditLines,editManualEntry,getCustomer,buildCustomerPages,allocatePayment};window.creditBookAddSale=addSale;"),ctx);
  const svc=source("service");
  vm.runInContext(svc.slice(0,svc.indexOf("/* -------------------------------------------------- FORM CLEAR"))+
    svc.slice(svc.indexOf("function settle("),svc.indexOf("/* -------------------------------------------------- REFRESH"))+
    "function buildDateFilter(){} function refresh(){} window.complete=completeJob; })();",ctx);
  w.__cloudReady=true;
  async function reload(day=clock){
    clock=day;
    for(const k of ["sales","stock","collections","services","creditBookEntries","expenses","withdrawals"])
      w[k==="withdrawals"?"__withdrawals":k]=structuredClone(docs.get(book(k))?.value||[]);
    await w.ledgerEngine.refresh();
  }
  await reload();
  const sell=(status,qty=1,price=100)=>w.addSaleEntry({type:"Accessory",product:"Cable",qty,price,status,paymentMode:"Cash",customer:"Alex",phone:"9000000001"});
  const pay=(amount,mode="Cash",day=clock)=>w.testBook.allocatePayment(w.sales.find(x=>x.fromCredit).creditCustomerId,amount,day,mode,"");
  const today=()=>docs.get(ledger(clock));
  return {w,db,alerts,ctx,docs,reload,sell,pay,today,elements,node,load,
    recover:()=>listeners["cloud-data-loaded"][0]()};
}
test("Three dates across a year end: one advance, FIFO, partial payments, final service credit, expense and withdrawal",async()=>{
  const {w,docs,sell,pay,reload,today}=await client();
  assert.equal(await sell("Paid",2),true);
  assert.equal(w.sales[0].cost,125);
  assert.deepEqual(plain(w.stock.map(x=>x.sold)),[1,1]);
  assert.equal(await sell("Credit"),true);
  const sale=w.sales[1];
  const job=w.KSFinance.draft("services","collections");
  job.values.services.push({id:"service",status:"pending",date_in:first,customer:"Alex",item:"Repair",advance:40,advanceCollected:true});
  job.collect("Service Advance","Repair",40,"Cash","service-advance:service");
  assert.equal(await job.save({requireOpen:true}),true);
  assert.equal(await w.complete("service","credit",50,120,"UPI"),true);
  assert.equal(await pay(30),true);
  assert.equal(await w.expenseEngine.addExpense(10,"Postage"),true);
  assert.equal(today().closingBalance,250);
  assert.equal(await w.closeLedgerDay(),true);
  const original=structuredClone(today());
  await reload(second);
  assert.equal(today().openingBalance,250);
  assert.equal(await pay(25,"UPI"),true);
  assert.equal(await w.collectServiceCredit("service"),true);
  assert.equal(await w.collectServiceCredit("service"),false);
  assert.equal(w.services[0].date_out,first);
  assert.equal(w.services[0].ledgerPostedDate,second);
  assert.equal(today().serviceProfit,70);
  assert.equal(today().serviceInvestmentReturn,50);
  assert.equal(await w.withdrawEngine.withdrawServiceProfit(5,"test"),true);
  assert.equal(today().closingBalance,390);
  assert.equal(await w.closeLedgerDay(),true);
  await reload(third);
  w.gstSettings.defaultRate=28;
  assert.equal(await w.collectCreditSale(sale.id),true);
  assert.equal(w.sales[1].status,"Paid");
  assert.equal(w.sales[1].profit,35);
  assert.equal(w.sales[1].gstAmount,10);
  assert.equal(today().closingBalance,445);
  assert.equal(w.testBook.getCustomer(sale.creditCustomerId).balance,0);
  assert.deepEqual(docs.get(ledger(first)),original);
  assert.equal(w.collections.length,6);
  assert.equal(w.collections.reduce((a,c)=>a+c.amount,0),450);
  const days=[first,second,third];
  const results=days.map(d=>w.buildDailySalesAccounting(d,w.sales,w.creditBookEntries));
  assert.deepEqual(results.map(r=>r.creditCollected),[30,25,55]);
  for(const [field,expected] of [["investment",190],["profit",110],["gst",30]])
    assert.equal(w.KSMoney.round(results.reduce((n,r)=>n+r[field],0)),expected);
  const inflows=days.map(d=>w.dailyReceiptBreakdown(d,w.collections,w.creditBookEntries,w.services));
  assert.deepEqual(inflows.map(x=>x.expected),[250,145,55]);
  assert.ok(inflows.every(x=>!x.conflict));
  assert.equal(w.__withdrawals.length,1);
});
test("Interrupted sale and payment leave all local and remote books intact, then succeed once",async()=>{
  const {w,docs,sell,pay,db,today}=await client();
  const snapshot=()=>JSON.stringify([[...docs],w.stock,w.sales,w.collections,w.creditBookEntries]);
  const before=snapshot();
  db.fail=true;assert.equal(await sell("Paid"),false);assert.equal(snapshot(),before);
  db.fail=false;assert.ok(await sell("Credit"));
  const open=snapshot();
  db.fail=true;assert.equal(await pay(60),false);assert.equal(snapshot(),open);
  db.fail=false;
  assert.deepEqual(await Promise.all([pay(60),pay(60)]),[true,false]);
  assert.equal(w.collections.length,1);
  assert.equal(today().closingBalance,70);
  assert.equal(w.creditBookEntries.filter(x=>x.kind==="payment").length,1);
  assert.equal(await pay(51),false);
  assert.equal(w.sales[0].creditPaidAmount,60);
});
test("Two independent views of a shop cannot sell stale stock or replace a newer receipt, close carries the server balance",async()=>{
  const a=await client(),b=await client(a.docs,"B");
  assert.ok(await a.sell("Credit"));
  assert.equal(await b.sell("Paid"),false);
  await b.reload();
  assert.ok(await a.pay(33));
  assert.equal(await b.pay(44),false);
  assert.equal(b.today().closingBalance,43);
  assert.ok(await b.w.closeLedgerDay());
  assert.equal(b.docs.get(ledger(second)).openingBalance,43);
  const closed=JSON.stringify([...a.docs]);
  assert.equal(await a.pay(12),false);
  assert.equal(await a.sell("Paid"),false);
  assert.equal(await a.w.expenseEngine.addExpense(1),false);
  assert.equal(await a.w.closeLedgerDay(),false);
  assert.equal(JSON.stringify([...a.docs]),closed);
});
test("An expense is removed once. Stale withdrawals, failed writes and conflicting next day are refused",async()=>{
  const a=await client();
  assert.ok(await a.sell("Paid"));
  const b=await client(a.docs,"B");
  assert.ok(await a.w.expenseEngine.addExpense(7));
  const entry=a.w.expenses[0];
  await a.w.deleteExpenseById(entry.id,entry);
  await a.w.deleteExpenseById(entry.id,entry);
  assert.equal(a.today().expensesTotal,0);
  assert.equal(a.today().closingBalance,120);
  assert.ok(await a.w.withdrawEngine.withdrawSalesProfit(35));
  assert.equal(await b.w.withdrawEngine.withdrawSalesProfit(10),false);
  a.db.fail=true;
  assert.equal(await a.w.withdrawEngine.withdrawGST(5),false);
  assert.equal(a.docs.get(book("withdrawals")).value.length,1);
  a.db.fail=false;
  a.docs.set(ledger(second),{openingBalance:75});
  assert.equal(await a.w.closeLedgerDay(),false);
  assert.equal(a.today().isClosed,false);
  assert.equal(a.docs.get(ledger(second)).openingBalance,75);
});

const form=(fields,lines=[])=>({
  querySelector:selector=>({value:fields[selector.split('"')[1]]??""}),
  querySelectorAll:()=>lines.map(x=>form(x))
});
test("Duplicate mobile, old debt, edit protection, paged balances, search, print and reminders",async()=>{
  const {w,elements,node,alerts,today}=await client();
  const api=w.testBook;
  await api.addCustomer("Alex","+91 90000 00001");
  await api.addCustomer("alex","9000000001");
  assert.equal(w.creditBookEntries.length,1);
  const cid=w.creditBookEntries[0].customerId;
  await api.addCustomer("Blair","9000000002");
  const other=w.creditBookEntries[1].customerId;
  const lines=Array.from({length:13},(_,i)=>({description:"Line "+i,amount:10,qty:1}));
  await api.addCreditLines(cid,form({creditDate:"2026-11-01"},[...lines,{amount:-1,description:"bad"}]));
  assert.equal(api.getCustomer(cid).balance,0);
  await api.addCreditLines(cid,form({creditDate:"2026-11-01"},lines));
  await api.addCreditLines(other,form({creditDate:"2026-11-02"},[{description:"Old balance",amount:5}]));
  const row=w.creditBookEntries[2];
  await api.editManualEntry(row.id,form({description:"Adjusted",amount:13,creditDate:"2026-11-01"}));
  assert.equal(api.getCustomer(cid).balance,133);
  assert.ok(await api.allocatePayment(cid,20,first,"UPI","ref"));
  assert.ok(alerts.some(x=>x.includes("Blair")&&x.includes("pending")));
  await api.editManualEntry(row.id,form({description:"Invalid",amount:9,creditDate:"2026-11-01"}));
  const c=api.getCustomer(cid);
  const pages=api.buildCustomerPages(c);
  assert.equal(c.balance,113);
  assert.deepEqual(plain(pages.map(x=>[x.opening,x.closing,x.rows.length])),[[0,123,12],[123,113,2]]);
  assert.equal(today().closingBalance,10);
  assert.equal(w.collections[0].amount,20);
  assert.equal(w.dailyReceiptBreakdown(first,w.collections,w.creditBookEntries,[]).expected,0);
  for(const name of ["creditBookPanel","cbCustomerRows","cbSearch"])elements[name]=node();
  for(const search of ["aLeX","00001"]){
    elements.cbSearch.value=search;
    w.renderCreditBook();
    assert.match(elements.cbCustomerRows.innerHTML,/Alex/);
    assert.doesNotMatch(elements.cbCustomerRows.innerHTML,/Blair/);
  }
  let html;
  w.open=()=>({document:{write(s){html=s;},close(){}}});
  w.creditBookPrintCustomer(cid);
  for(const part of ["Page 2","Opening Balance: ₹123.00","Closing Balance: ₹113.00","Mode: UPI"])assert.ok(html.includes(part));
});
test("Mixed opening debt and two taxable sales allocate oldest first, once, without adding the opening debt to profit",async()=>{
  const {w,sell,pay,today}=await client(),api=w.testBook;
  await api.addCustomer("Alex","9000000001");
  const cid=w.creditBookEntries[0].customerId;
  await api.addCreditLines(cid,form({creditDate:"2025-05-01"},[{amount:40,description:"Opening debt"}]));
  await sell("Credit");await sell("Credit");
  assert.ok(await pay(170,"UPI"));
  assert.deepEqual(plain(w.sales.map(x=>x.creditPaidAmount)),[110,20]);
  assert.equal(today().closingBalance,140);
  assert.equal(w.collections.length,1);
  assert.equal(w.collections[0].amount,170);
  assert.equal(w.dailyReceiptBreakdown(first,w.collections,w.creditBookEntries,[]).expected,130);
  assert.ok(await pay(90));
  assert.equal(api.getCustomer(cid).balance,0);
  assert.equal(today().salesInvestmentReturn,125);
  assert.equal(today().salesProfit,75);
  assert.equal(today().gstCollected,20);
  assert.equal(today().closingBalance,230);
});
test("Backdated collection keeps its receipt date but uses the actual open day for the ledger",async()=>{
  const {w,sell,pay,today,reload,docs}=await client();
  assert.ok(await sell("Credit"));
  assert.ok(await w.closeLedgerDay());
  const closed=structuredClone(today());
  await reload(second);
  assert.ok(await pay(45,"UPI",first));
  assert.deepEqual(docs.get(ledger(first)),closed);
  assert.equal(today().closingBalance,55);
  assert.equal(w.collections[0].date,first);
  assert.equal(w.creditBookEntries.at(-1).ledgerPostedDate,second);
  assert.deepEqual([first,second].map(d=>w.dailyReceiptBreakdown(d,w.collections,w.creditBookEntries,[]).expected),[0,45]);
});
async function resetFixture(){
  const app=await client(),{w,ctx,node,elements}=app;
  for(const key of ["cbKhataResetModal","cbKhataResetPhrase","cbKhataResetConfirm","cbKhataResetSummary"])elements[key]=node();
  w.pauseCloudSavesAndFlush=async()=>{w.__cloudResetInProgress=true;};
  w.resumeCloudSaves=()=>{w.__cloudResetInProgress=false;};
  vm.runInContext(source("khata-reset").replace('  document.addEventListener("DOMContentLoaded"', '  window.fixture={backup,reset,openModal,updateModal};document.addEventListener("DOMContentLoaded"'),ctx);
  function prepare(phrase="RESET KHATA"){
    w.fixture.openModal();
    assert.ok(w.fixture.backup());
    elements.cbKhataResetPhrase.value=phrase;
    w.fixture.updateModal();
    return elements.cbKhataResetConfirm.disabled;
  }
  return {...app,prepare};
}
test("Khata reset blocks unconfirmed, open, pending, changed and cross-session books and preserves confirmed postings",async()=>{
  const {w,docs,prepare,sell,pay,reload,alerts}=await resetFixture();
  await sell("Credit");
  assert.equal(prepare(),true);
  await pay(110);
  const key=book("creditBookEntries");
  assert.equal(prepare("RESET"),true);
  assert.equal(prepare("reset khata"),true);
  w.hasPendingShopWrites=()=>true;
  assert.equal(prepare(),true);
  w.hasPendingShopWrites=()=>false;
  w.creditBookEntries.at(-1).ledgerPostingPending=true;
  assert.equal(prepare(),true);
  await reload();
  assert.equal(prepare(),false);
  const original=w.auth.currentUser;
  w.auth.currentUser={uid:"other"};
  await w.fixture.reset();
  w.auth.currentUser=original;
  assert.equal(docs.get(key).value.length,2);
  assert.equal(prepare(),false);
  docs.get(key).value[0].note="different server copy";
  await w.fixture.reset();
  assert.equal(docs.get(key).value.length,2);
  assert.equal(w.__cloudResetInProgress,false);
  await reload();
  const protectedDocs=()=>JSON.stringify([...docs].filter(([k])=>k!==key));
  const safe=protectedDocs();
  assert.equal(prepare(),false);
  await w.fixture.reset();
  assert.ok(alerts.some(x=>x.includes("completed and verified")));
  assert.equal(docs.get(key).value.length,0);
  assert.equal(protectedDocs(),safe);
  assert.equal(w.creditBookEntries.length,0);
  // Older settled invoices may not carry creditPaidAmount.
  delete w.sales[0].creditPaidAmount;
  w.creditBookReconcileClearedSales();
  assert.equal(w.creditBookEntries.length,0);
});

test("an interrupted legacy receipt recovers only its own posting and never replaces a fresher book",async()=>{
  const {w,docs,sell,pay,reload,recover,today}=await client();
  assert.ok(await sell("Credit"));
  assert.ok(await pay(35));
  const rows=docs.get(book("creditBookEntries")).value;
  const payment=rows.at(-1);
  const resetFlag=p=>{p.ledgerPosted=false;p.ledgerPostingPending=true;delete p.ledgerComponents;};
  resetFlag(payment);
  await reload();
  const debounced=[];
  w.cloudSaveDebounced=k=>debounced.push(k);
  rows.push({kind:"customer",customerName:"New",customerId:"x",id:"newer"});
  await recover();
  assert.equal(payment.ledgerPosted,false);
  assert.equal(w.creditBookEntries.at(-1).ledgerPosted,false);
  assert.deepEqual(debounced,[]);
  await reload();
  await recover();
  const checked=docs.get(book("creditBookEntries")).value;
  assert.equal(checked.at(-1).id,"newer");
  assert.equal(checked[1].ledgerPosted,true);
  assert.equal(checked[1].ledgerPostingPending,false);
  assert.equal(checked[1].ledgerComponents.length,1);
  assert.equal(today().closingBalance,45);
  assert.equal(w.collections.length,1);
  assert.deepEqual(debounced,[]);
});
test("an older sale missing its Khata link is flagged until a confirmed settlement via Sales",async()=>{
  const {w,elements,node,docs,sell,reload,today}=await client();
  await sell("Credit");
  docs.delete(book("creditBookEntries"));
  const sale=docs.get(book("sales")).value[0];
  delete sale.creditCustomerId;
  sale.creditPaidAmount=20;
  await reload();
  elements.creditBookPanel=node();
  elements.cbLinkReview=node();
  w.renderCreditBook();
  assert.match(elements.cbLinkReview.textContent,/earlier credit sale/);
  assert.equal(docs.has(book("creditBookEntries")),false);
  assert.ok(await w.collectCreditSale(sale.id));
  assert.equal(w.creditBookEntries.length,2);
  assert.equal(w.creditBookEntries[0].paidAmount,110);
  assert.equal(w.collections[0].amount,90);
  assert.equal(today().closingBalance,100);
  assert.equal(elements.cbLinkReview.hidden,true);
});
