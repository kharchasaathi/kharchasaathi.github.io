/* =========================================================
   CREDIT PAYMENT ACCOUNTING
   Posts only the Sale-wise components actually received.
   One Firestore transaction writes the ledger and its
   idempotency receipt together; no historical data migration.
========================================================= */
(function(){
"use strict";
const round=window.KSMoney.round;
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const localDate=()=>window.todayDate?window.todayDate():new Date().toISOString().slice(0,10);
// One running balance per sale is read inside the same transaction as the receipt.
// Old receipts remain readable. A sale without a progress row starts at its recorded prior.
const progressPrefix="credit-progress-";
function validKey(value){
 return typeof value==="string" && value.length>0 && value.length<=300 &&
   !value.includes("/") && value!=="." && value!==".." && !/^__.*__$/.test(value);
}
function validAmount(value){
 return (typeof value==="number"||typeof value==="string"&&value.trim()!=="") &&
   window.KSMoney.valid(value);
}
function sameReceipt(row,id,day,code,lines){
 if(row?.source!=="credit-payment" || row.paymentId!==id || row.paymentDate!==day ||
    !validDate(row.postedDate) || (row.currency??"INR")!==code ||
    !Array.isArray(row.allocations) || row.allocations.length!==lines.length)return false;
 return row.allocations.every((old,i)=>{
   const current=lines[i];
   return old?.saleId===current.saleId && old.amount===current.amount &&
     (old.priorPaid===current.priorPaid || (old.priorPaid===undefined && row.postingVersion===undefined)) &&
     [old.investment,old.gst,old.profit].every(n=>Number.isFinite(n)&&validAmount(n)) &&
     old.investment>=0 && old.gst>=0 && round(old.investment+old.gst+old.profit)===current.amount;
 });
}
function validDate(value){
 const m=String(value||"").match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/);
 if(!m)return false;
 const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
 return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3]);
}
window.postCreditPaymentToLedger=async function({paymentId,paymentDate,allocations,bundle}={}){
 const user=window.auth?.currentUser,db=window.db;
 if(!user||!window.__cloudReady||!db?.runTransaction||!paymentId||!Array.isArray(allocations)||!allocations.length)return false;
 const money=window.KSMoney,code=money.code,id=String(paymentId);
 const active=()=>window.auth?.currentUser===user && window.__cloudReady && window.db===db && money.code===code;
 if(!validDate(paymentDate)||!validKey(id)||id.startsWith(progressPrefix))return false;
 const sales=window.sales||[],components=[],seen=new Set();
 for(const allocation of allocations){
  if(!validKey(allocation?.saleId)||seen.has(allocation.saleId))return false;
  seen.add(allocation.saleId);
  const sale=sales.find(x=>x&&x.id===allocation.saleId);
  if(!sale||(sale.currency??"INR")!==code||
     ![allocation.amount,allocation.priorPaid??0,sale.total,sale.cost??0,sale.gstAmount??0].every(validAmount))return false;
  const amount=round(allocation.amount),total=round(sale.total),priorPaid=round(allocation.priorPaid??0);
  if(amount<=0 || total<=0 || priorPaid<0 || round(priorPaid+amount)>total ||
     sale.cost<0 || sale.gstAmount<0 || sale.gstAmount>total)return false;
  const investment=money.share(sale.cost,allocation,sale);
  const gst=money.share(sale.gstAmount,allocation,sale);
  const profit=round(amount-investment-gst);
  if(![investment,gst,profit].every(validAmount))return false;
  components.push({saleId:sale.id,amount,priorPaid,investment,profit,gst});
 }
 const totals=components.reduce((a,x)=>({
  investment:round(a.investment+x.investment),
  profit:round(a.profit+x.profit),
  gst:round(a.gst+x.gst)
 }),{investment:0,profit:0,gst:0});
 const userRef=db.collection("users").doc(user.uid);
 const receipts=userRef.collection("ledgerPostings"),receiptRef=receipts.doc(id);
 const balances=components.map(line=>receipts.doc(progressPrefix+line.saleId));
 const today=localDate();
 if(!validDate(today)||paymentDate>today)return false;
 try{
  const result=await db.runTransaction(async tx=>{
   if(!active() || (bundle && !bundle.active()))return {ok:false};
   const receipt=await tx.get(receiptRef);
   if(receipt.exists){
    const row=receipt.data();
    if(!active()||!sameReceipt(row,id,paymentDate,code,components))return {ok:false};
    if(bundle){
     if(!bundle.recovery)return {ok:false};
     // The earlier transaction saved the receipt but the old client lost
     // its acknowledgement. Repair the book flag without posting twice.
     const loaded=await bundle.read(tx);
     const updates=bundle.write(tx,loaded,{id,postedDate:row.postedDate,components:row.allocations});
     return {ok:true,duplicate:true,postedDate:row.postedDate,components:row.allocations,updates};
    }
    return {ok:true,duplicate:true,postedDate:row.postedDate,components:row.allocations};
   }
   // Firestore retries transactions after a competing commit. A different ID
   // cannot charge a second payment against the same old balance.
   for(const [i,ref] of balances.entries()){
    const previous=await tx.get(ref);
    if(!previous.exists)continue;
    const row=previous.data(),line=components[i];
    if(row?.source!=="credit-progress" || row.saleId!==line.saleId ||
       row.currency!==code || row.paid!==line.priorPaid)return {ok:false};
   }
   const loaded=bundle ? await bundle.read(tx) : null;
   const requestedRef=userRef.collection("ledger").doc(paymentDate);
   let targetRef=requestedRef,targetSnap=await tx.get(requestedRef),postedDate=paymentDate;
   if(!targetSnap.exists||targetSnap.data()?.isClosed){
    targetRef=userRef.collection("ledger").doc(today);
    postedDate=today;
    if(today===paymentDate){return {ok:false,reason:"closed-or-missing-current-ledger"};}
    targetSnap=await tx.get(targetRef);
   }
   if(!targetSnap.exists||targetSnap.data()?.isClosed)return {ok:false,reason:"open-ledger-unavailable"};
   const old=targetSnap.data()||{};
   if((old.currency??"INR")!==window.KSMoney.code)return {ok:false};
   const next={
    ...old,
    salesProfit:round(num(old.salesProfit)+totals.profit),
    salesInvestmentReturn:round(num(old.salesInvestmentReturn)+totals.investment),
    gstCollected:round(num(old.gstCollected)+totals.gst),
    updatedAt:Date.now()
   };
   next.netFlow=round(num(next.salesProfit)+num(next.serviceProfit)-num(next.expensesTotal));
   next.closingBalance=round(num(next.openingBalance)+num(next.salesProfit)+num(next.serviceProfit)+num(next.salesInvestmentReturn)+num(next.serviceInvestmentReturn)+num(next.gstCollected)-num(next.expensesTotal)-num(next.stockWithdrawTotal)-num(next.serviceWithdrawTotal)-num(next.salesProfitWithdraw)-num(next.serviceProfitWithdraw)-num(next.openingWithdraw)-num(next.gstPaid));
   if(!active()||![next.salesProfit,next.salesInvestmentReturn,next.gstCollected,next.netFlow,next.closingBalance].every(validAmount))
     return {ok:false};
   const updates=bundle?.write(tx,loaded,{id,postedDate,components});
   for(const [i,ref] of balances.entries()){
    const line=components[i];
    tx.set(ref,{source:"credit-progress",currency:code,saleId:line.saleId,
      paid:round(line.priorPaid+line.amount),lastPaymentId:id});
   }
   tx.set(targetRef,next,{merge:true});
   tx.set(receiptRef,{
    currency:code,postingVersion:2,paymentId:id,source:"credit-payment",paymentDate,postedDate,
    totals,allocations:components,createdAt:Date.now()
   });
   return {ok:true,duplicate:false,postedDate,components,updates,ledger:postedDate===today?next:null};
  });
  if(!result?.ok||!active())return false;
  if(bundle)return result;
  const paymentEntry=(window.creditBookEntries||[]).find(x=>x&&(x.paymentId===String(paymentId)||x.id===String(paymentId)));
  if(paymentEntry){
   paymentEntry.ledgerComponents=result.components;
   paymentEntry.ledgerPosted=true;
   paymentEntry.ledgerPostingPending=false;
   paymentEntry.ledgerPostedDate=result.postedDate;
   window.cloudSaveDebounced?.("creditBookEntries",window.creditBookEntries);
  }
  if(!result.duplicate&&result.postedDate===today)await window.ledgerEngine?.refresh?.();
  if(active())window.dispatchEvent(new Event("ledger-updated"));
  return true;
 }catch(error){
  console.error("Credit payment ledger posting failed:",error);
  return false;
 }
};
window.addEventListener?.("cloud-data-loaded",async()=>{
 const owner=window.auth?.currentUser;
 const active=()=>owner && window.auth?.currentUser===owner && window.__cloudReady;
 if(!active())return;
 const pending=(window.creditBookEntries||[]).filter(x=>x&&x.accountingPostingVersion===1&&!x.ledgerPosted&&x.paymentId&&Array.isArray(x.allocations)&&x.allocations.length);
 for(const payment of pending){
  if(!active())return;
  if(window.KSFinance){
   try{
    const job=window.KSFinance.draft("sales","creditBookEntries","collections");
    const rows=job.values.creditBookEntries.filter(e=>e.kind==="payment"&&e.paymentId===payment.paymentId);
    if(rows.length!==1 || rows[0].ledgerPosted || !rows[0].allocations?.length)continue;
    if(!await job.save({payment:rows[0],recovery:true}))return;
   }catch{
    // A stale snapshot must never replace the current book. Keep pending
    // records intact for the next confirmed cloud load.
    return;
   }
  }else{
   if(!await window.postCreditPaymentToLedger({paymentId:payment.paymentId,paymentDate:payment.date,allocations:payment.allocations}))return;
  }
 }

});

})();
