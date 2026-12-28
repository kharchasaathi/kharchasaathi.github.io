/* ===========================================================
   LEDGER AUDIT ENGINE v5 (FULL ERP SAFE)
=========================================================== */

(function(){

if(window.__ledgerAuditLoaded) return;
window.__ledgerAuditLoaded = true;

console.log(
"%c🧠 Ledger Audit Engine v5 Loading...",
"color:#3b82f6;font-weight:bold"
);


/* ----------------------------------------------------------
   HELPERS
---------------------------------------------------------- */

const num = v => isNaN(v = Number(v)) ? 0 : v;

function pass(msg){
console.log("%c✅ " + msg,"color:#22c55e;font-weight:bold");
}

function fail(msg,data){
console.error(
"%c🚨 AUDIT FAILURE → " + msg,
"color:#ef4444;font-weight:bold",
data || ""
);
}


/* ===========================================================
   MAIN AUDIT
=========================================================== */

function runLedgerAudit(){

if(!window.ledgerEngine){
console.warn("Ledger engine not ready");
return;
}

const L = ledgerEngine.getCurrent();

if(!L){
console.warn("Ledger not loaded yet");
return;
}


/* ===========================================================
   TOTAL WITHDRAW CALCULATION (🔥 FIX)
=========================================================== */

const totalWithdraw =
num(L.salesProfitWithdraw) +
num(L.serviceProfitWithdraw) +
num(L.stockWithdrawTotal) +
num(L.serviceWithdrawTotal);


/* ===========================================================
   NET FLOW VALIDATION
=========================================================== */

const calculatedNet =
num(L.salesProfit) +
num(L.serviceProfit) -
num(L.expensesTotal);

if(num(L.netFlow) !== window.KSMoney.round(calculatedNet)){

fail("Net flow mismatch",{
ledgerNet : L.netFlow,
expected  : calculatedNet
});

}else{
pass("Net flow correct");
}


/* ===========================================================
   CLOSING BALANCE VALIDATION
=========================================================== */

const expectedClosing =

num(L.openingBalance) +

num(L.salesProfit) +
num(L.serviceProfit) +

num(L.salesInvestmentReturn) +
num(L.serviceInvestmentReturn) +

num(L.gstCollected) -

num(L.expensesTotal) -

totalWithdraw -   // ✅ FIXED
num(L.openingWithdraw) -

num(L.gstPaid);


if(num(L.closingBalance) !== window.KSMoney.round(expectedClosing)){

fail("Closing balance mismatch",{
ledger : L.closingBalance,
expected : expectedClosing
});

}else{
pass("Closing balance correct");
}


/* ===========================================================
   NEGATIVE VALUE CHECK
=========================================================== */

Object.entries(L).forEach(([k,v])=>{

if(typeof v === "number" && v < 0 && !["salesProfit","serviceProfit","netFlow","openingBalance","closingBalance"].includes(k)){
fail("Negative ledger value",{ field:k,value:v });
}

});


/* ===========================================================
   WITHDRAWAL SAFETY CHECK
=========================================================== */

const availableCash =

num(L.openingBalance) +

num(L.salesProfit) +
num(L.serviceProfit) +

num(L.salesInvestmentReturn) +
num(L.serviceInvestmentReturn);


if(totalWithdraw > availableCash){   // ✅ FIXED

fail("Over withdrawal detected",{
withdrawn : totalWithdraw,
available : availableCash
});

}else{
pass("Withdrawal limit safe");
}


/* ===========================================================
   CREDIT LEDGER AUDIT
=========================================================== */

const sales = window.sales || [];
const services = window.services || [];
const collections = window.collections || [];

// Compare recoveries against the payments, including settled accounts.
// Outstanding balances decrease when receipts are posted and are not a cap.
const payments=new Map((window.creditBookEntries||[]).filter(e=>e.kind==="payment")
  .map(e=>[String(e.paymentId||e.id),num(e.amount)]));
const receipts=new Set();
let creditError=false,serviceRecovered=0;
for(const c of collections){
  const source=String(c.source||"").toLowerCase();
  if(source==="service credit cleared"){serviceRecovered+=num(c.amount);continue;}
  if(!source.includes("credit") || !c.idempotencyKey)continue;
  const key=String(c.idempotencyKey);
  if(receipts.has(key) || !payments.has(key) ||
     window.KSMoney.round(payments.get(key)-num(c.amount))!==0)creditError=true;
  receipts.add(key);
}
const settledServices=services.filter(j=>j.fromCredit && j.status==="paid")
  .reduce((sum,j)=>sum+num(j.paid)-(j.advanceCollected?num(j.advance):0),0);
if(creditError || window.KSMoney.round(serviceRecovered-settledServices)>0){
  fail("Credit receipt mismatch or duplicate");
}else pass("Credit ledger safe");

/* ===========================================================
   COLLECTION vs PROFIT VALIDATION
=========================================================== */

let collectionSales = 0;
let collectionServices = 0;

collections.forEach(c=>{

const src = String(c.source).toLowerCase();

if(src.includes("sale") || src==="credit book payment")
collectionSales += num(c.amount);

if(src.includes("service"))
collectionServices += num(c.amount);

});

if(collectionSales > 0 && collectionSales < num(L.salesProfit)){
fail("Sales profit exceeds collections",{ledgerSalesProfit:L.salesProfit,collections:collectionSales});
}else{
pass("Sales collection verified");
}

if(collectionServices > 0 && collectionServices < num(L.serviceProfit)){
fail("Service profit exceeds collections",{ledgerServiceProfit:L.serviceProfit,collections:collectionServices});
}else{
pass("Service collection verified");
}


/* ===========================================================
   MODULE → LEDGER CROSS CHECK
=========================================================== */

// Use the posting date for credit installments, including partial payments.
const day=ledgerEngine.getDateKey();
const dailySales=window.buildDailySalesAccounting?.(day,sales,window.creditBookEntries);
if(dailySales && window.KSMoney.round(dailySales.profit-num(L.salesProfit))!==0){
  fail("Daily sales profit mismatch",{ledger:L.salesProfit,module:dailySales.profit});
}else if(dailySales)pass("Sales module integrity verified");

let moduleServiceProfit = 0;

services.forEach(j=>{
const st = String(j.status).toLowerCase();
if(["paid","completed"].includes(st)&&(j.ledgerPostedDate||j.date_out)===day){
moduleServiceProfit += num(j.profit);
}
});

if(window.KSMoney.round(moduleServiceProfit-num(L.serviceProfit))!==0){
fail("Daily service profit mismatch",{ledger:L.serviceProfit,module:moduleServiceProfit});
}else{
pass("Service module integrity verified");
}


/* ===========================================================
   EXPENSE MODULE CROSS CHECK
=========================================================== */

const expenses = window.expenses || [];

let moduleExpenses = 0;

expenses.filter(e=>e.date===day).forEach(e=>{
moduleExpenses += num(e.amount);
});

if(moduleExpenses > 0 && window.KSMoney.round(moduleExpenses) !== num(L.expensesTotal)){

fail("Expense ledger mismatch",{
ledger : L.expensesTotal,
module : moduleExpenses
});

}else{

pass("Expense ledger verified");

}


/* ===========================================================
   Tax SANITY CHECK
=========================================================== */

if(num(L.gstCollected) < 0 || num(L.gstPaid) < 0){

fail("Tax negative value detected",{
gstCollected:L.gstCollected,
gstPaid:L.gstPaid
});

}else{
pass("Tax sanity check passed");
}


/* ===========================================================
   COUNTER BALANCE SANITY
=========================================================== */

const counterBalance =

num(L.openingBalance) +

num(L.salesProfit) +
num(L.serviceProfit) +

num(L.salesInvestmentReturn) +
num(L.serviceInvestmentReturn) +

num(L.gstCollected) -

num(L.expensesTotal) -

totalWithdraw -   // ✅ FIXED
num(L.openingWithdraw) -

num(L.gstPaid);


if(counterBalance < -1){

fail("Counter balance negative",{counterBalance});

}else{
pass("Counter balance safe");
}


/* ===========================================================
   FINAL LOG
=========================================================== */

console.log("%c🧠 Ledger audit completed","color:#3b82f6;font-weight:bold");

}


/* ===========================================================
   AUTO TRIGGERS
=========================================================== */

window.runLedgerAudit = runLedgerAudit;

window.addEventListener("ledger-ready",runLedgerAudit);
window.addEventListener("ledger-updated",runLedgerAudit);
window.addEventListener("collections-updated",runLedgerAudit);

setTimeout(runLedgerAudit,1500);

})();
