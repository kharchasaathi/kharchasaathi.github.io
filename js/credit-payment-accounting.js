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
 const sales=window.sales||[],components=[];
 for(const allocation of allocations){
  const sale=sales.find(x=>x&&x.id===allocation.saleId);
  const amount=round(allocation.amount),total=round(sale?.total);
  if(!sale||(sale.currency??"INR")!==window.KSMoney.code||!window.KSMoney.valid(allocation.amount)||
     !window.KSMoney.valid(allocation.priorPaid??0)||Number(allocation.priorPaid??0)<0||
     !Number.isFinite(amount)||amount<=0||total<=0||amount>total||round(round(allocation.priorPaid||0)+amount)>total)return false;
  const investment=window.KSMoney.share(sale.cost,allocation,sale);
  const gst=window.KSMoney.share(sale.gstAmount,allocation,sale);
  const profit=round(amount-investment-gst);
  components.push({saleId:sale.id,amount,investment,profit,gst});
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
   if(receipt.exists)return {ok:true,duplicate:true,postedDate:receipt.data()?.postedDate||today};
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
   tx.set(targetRef,next,{merge:true});
   tx.set(receiptRef,{
    currency:window.KSMoney.code,paymentId:String(paymentId),source:"credit-payment",paymentDate,postedDate,
    totals,allocations:components,createdAt:Date.now()
   });
   return {ok:true,duplicate:false,postedDate};
  });
  if(!result?.ok)return false;
  const paymentEntry=(window.creditBookEntries||[]).find(x=>x&&(x.paymentId===String(paymentId)||x.id===String(paymentId)));
  if(paymentEntry){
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
 const pending=(window.creditBookEntries||[]).filter(x=>x&&x.accountingPostingVersion===1&&!x.ledgerPosted&&x.paymentId&&Array.isArray(x.allocations)&&x.allocations.length);
 for(const payment of pending){
  const ok=await window.postCreditPaymentToLedger({paymentId:payment.paymentId,paymentDate:payment.date,allocations:payment.allocations});
  if(!ok){payment.ledgerPostingPending=true;continue;}
 }
 if(pending.length)window.cloudSaveDebounced?.("creditBookEntries",window.creditBookEntries);
});

})();