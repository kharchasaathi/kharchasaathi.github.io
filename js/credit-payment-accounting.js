/* =========================================================
   CREDIT PAYMENT ACCOUNTING
   Posts only the Sale-wise components actually received.
   One Firestore transaction writes the ledger and its
   idempotency receipt together; no historical data migration.
========================================================= */
(function(){
"use strict";
const round=v=>Math.round((Number(v)||0)*100)/100;
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const localDate=()=>window.todayDate?window.todayDate():new Date().toISOString().slice(0,10);
// Work in integer paise. Subtract cumulative shares so the last payment
// closes the exact recorded cost and sale-time tax even after many splits.
function componentShare(value, prior, after, total){
 const cents=BigInt(value),denominator=BigInt(total);
 const at=paid=>(cents*BigInt(paid)+denominator/2n)/denominator;
 return Number(at(after)-at(prior))/100;
}
function sameReceipt(row,day,lines){
 return row?.source==="credit-payment"&&row.paymentDate===day&&
  Array.isArray(row.allocations)&&row.allocations.length===lines.length&&
  row.allocations.every((old,i)=>old.saleId===lines[i].saleId&&old.amount===lines[i].amount&&
    (old.priorPaid===undefined||old.priorPaid===lines[i].priorPaid));
}
function validDate(value){
 const m=String(value||"").match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/);
 if(!m)return false;
 const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
 return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3]);
}
window.postCreditPaymentToLedger=async function({paymentId,paymentDate,allocations}={}){
 const user=window.auth?.currentUser,db=window.db;
 if(!user||!window.__cloudReady||!db?.runTransaction||!paymentId||!Array.isArray(allocations)||!allocations.length)return false;
 if(!validDate(paymentDate))return false;
 const sales=window.sales||[],components=[],seen=new Set();
 const paise=value=>Math.round((Number(value)+Number.EPSILON)*100);
 for(const allocation of allocations){
  if(!allocation?.saleId||seen.has(allocation.saleId))return false;
  seen.add(allocation.saleId);
  const sale=sales.find(x=>x&&x.id===allocation.saleId);
  if(!sale)return false;
  const paid=paise(allocation.amount),total=paise(sale.total),prior=paise(allocation.priorPaid??0);
  const cost=paise(sale.cost??0),tax=paise(sale.gstAmount??0);
  if(![paid,total,prior,cost,tax,prior+paid].every(Number.isSafeInteger)||
     prior<0||paid<=0||total<=0||prior+paid>total||cost<0||tax<0||tax>total)return false;
  const amount=paid/100;
  const investment=componentShare(cost,prior,prior+paid,total);
  const gst=componentShare(tax,prior,prior+paid,total);
  const profit=round(amount-investment-gst);
  components.push({saleId:sale.id,amount,priorPaid:prior/100,investment,profit,gst});
 }
 const totals=components.reduce((a,x)=>({
  investment:round(a.investment+x.investment),
  profit:round(a.profit+x.profit),
  gst:round(a.gst+x.gst)
 }),{investment:0,profit:0,gst:0});
 const userRef=db.collection("users").doc(user.uid);
 const receiptRef=userRef.collection("ledgerPostings").doc(String(paymentId));
 const today=localDate();
 if(!validDate(today))return false;
 try{
  const result=await db.runTransaction(async tx=>{
   const receipt=await tx.get(receiptRef);
   if(receipt.exists){
    const row=receipt.data();
    if(!sameReceipt(row,paymentDate,components))return {ok:false,reason:"payment-id-conflict"};
    return {ok:true,duplicate:true,postedDate:row.postedDate,components:row.allocations};
   }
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
   const next={
    ...old,
    salesProfit:round(num(old.salesProfit)+totals.profit),
    salesInvestmentReturn:round(num(old.salesInvestmentReturn)+totals.investment),
    gstCollected:round(num(old.gstCollected)+totals.gst),
    updatedAt:Date.now()
   };
   next.netFlow=round(num(next.salesProfit)+num(next.serviceProfit)-num(next.expensesTotal));
   next.closingBalance=round(num(next.openingBalance)+num(next.salesProfit)+num(next.serviceProfit)+num(next.salesInvestmentReturn)+num(next.serviceInvestmentReturn)+num(next.gstCollected)-num(next.expensesTotal)-num(next.stockWithdrawTotal)-num(next.serviceWithdrawTotal)-num(next.salesProfitWithdraw)-num(next.serviceProfitWithdraw)-num(next.openingWithdraw)-num(next.gstPaid));
   if(window.auth?.currentUser?.uid!==user.uid)return {ok:false};
   tx.set(targetRef,next,{merge:true});
   tx.set(receiptRef,{
    paymentId:String(paymentId),source:"credit-payment",paymentDate,postedDate,
    totals,allocations:components,createdAt:Date.now()
   });
   return {ok:true,duplicate:false,postedDate,components};
  });
  if(!result?.ok||window.auth?.currentUser?.uid!==user.uid)return false;
  const paymentEntry=(window.creditBookEntries||[]).find(x=>x&&(x.paymentId===String(paymentId)||x.id===String(paymentId)));
  if(paymentEntry){
   paymentEntry.ledgerComponents=result.components;
   paymentEntry.ledgerPosted=true;
   paymentEntry.ledgerPostingPending=false;
   paymentEntry.ledgerPostedDate=result.postedDate;
   window.cloudSaveDebounced?.("creditBookEntries",window.creditBookEntries);
  }
  if(!result.duplicate&&result.postedDate===today)await window.ledgerEngine?.refresh?.();
  window.dispatchEvent(new Event("ledger-updated"));
  return true;
 }catch(error){
  console.error("Credit payment ledger posting failed:",error);
  return false;
 }
};
window.addEventListener?.("cloud-data-loaded",async()=>{
 const uid=window.auth?.currentUser?.uid;
 if(!uid)return;
 const pending=(window.creditBookEntries||[]).filter(x=>x&&x.accountingPostingVersion===1&&!x.ledgerPosted&&x.paymentId&&Array.isArray(x.allocations)&&x.allocations.length);
 for(const payment of pending){
  if(window.auth?.currentUser?.uid!==uid)return;
  const ok=await window.postCreditPaymentToLedger({paymentId:payment.paymentId,paymentDate:payment.date,allocations:payment.allocations});
  if(!ok){payment.ledgerPostingPending=true;continue;}
 }
 if(pending.length&&window.auth?.currentUser?.uid===uid)window.cloudSaveDebounced?.("creditBookEntries",window.creditBookEntries);
});

})();