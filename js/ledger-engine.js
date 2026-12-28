/* ===========================================================
LEDGER ENGINE v14.1 — SYSTEM SYNC + REPORT SYSTEM
=========================================================== */
(function(){
if(window.__ledgerEngineLoaded) return;
window.__ledgerEngineLoaded = true;
console.log("%c📒 Ledger Engine v14.1 Loading...","color:#673ab7;font-weight:bold;");
let currentLedger = null;
let currentDateKey = null;
let ledgerOwner=null,revision=0;
const num = v => isNaN(v = Number(v)) ? 0 : v;
/* ===========================================================
ALLOWED LEDGER FIELDS
=========================================================== */
const ledgerFields = new Set([
"salesProfit","serviceProfit",
"salesInvestmentReturn","serviceInvestmentReturn",
"stockWithdrawTotal","serviceWithdrawTotal",
"expensesTotal",
"salesProfitWithdraw","serviceProfitWithdraw",
"openingWithdraw",
"gstCollected","gstPaid"
]);
/* ===========================================================
DATE KEY
=========================================================== */
function getTodayKey(){
const d = new Date();
return d.getFullYear()+"-"+
String(d.getMonth()+1).padStart(2,"0")+"-"+
String(d.getDate()).padStart(2,"0");
}
/* ===========================================================
EMPTY LEDGER
=========================================================== */
function emptyLedger(opening = 0){
return{
currency:window.KSMoney.code,
openingBalance: num(opening), // ✅ safety fix
salesProfit:0,
serviceProfit:0,
salesInvestmentReturn:0,
serviceInvestmentReturn:0,
stockWithdrawTotal:0,
serviceWithdrawTotal:0,
expensesTotal:0,
salesProfitWithdraw:0,
serviceProfitWithdraw:0,
openingWithdraw:0,
gstCollected:0,
gstPaid:0,
netFlow:0,
closingBalance: num(opening), // ✅ safety fix
isClosed:false,
closedAt:null,
createdAt:Date.now(),
updatedAt:Date.now()
};
}
/* ===========================================================
CALCULATE LEDGER
=========================================================== */
function calculateLedger(row=currentLedger){
if(!row) return false;
/* NET FLOW = TODAY PROFIT */
row.netFlow = window.KSMoney.round(
num(row.salesProfit)
+ num(row.serviceProfit)
- num(row.expensesTotal));
/* CLOSING BALANCE */
row.closingBalance = window.KSMoney.round(
num(row.openingBalance)
+ num(row.salesProfit)
+ num(row.serviceProfit)
+ num(row.salesInvestmentReturn)
+ num(row.serviceInvestmentReturn)
+ num(row.gstCollected)
- num(row.expensesTotal)
- num(row.stockWithdrawTotal)
- num(row.serviceWithdrawTotal)
- num(row.salesProfitWithdraw)
- num(row.serviceProfitWithdraw)
- num(row.openingWithdraw)
- num(row.gstPaid));
}
/* ===========================================================
BUTTON STATE
=========================================================== */
function updateCloseButtonState(){
const btn = document.getElementById("closeLedgerBtn");
if(!btn || !currentLedger) return;
btn.disabled = currentLedger.isClosed;
}
/* ===========================================================
ENSURE TODAY LEDGER (FIXED — LAST AVAILABLE OPENING)
=========================================================== */
function matchingLedger(uid,row){
  if(auth.currentUser?.uid!==uid)return false;
  try{window.KSMoney.checkBooks([[row]]);return true;}
  catch(error){
    currentLedger=null;
    window.KSMoney.pauseBooks(error);
    return false;
  }
}

async function ensureTodayLedger(newBooks=false){

if(!auth.currentUser || !window.__cloudReady || window.KSMoney.canChoose) return;

const uid = auth.currentUser.uid;
const today = getTodayKey();

const loading=++revision;
const current=()=>revision===loading && auth.currentUser?.uid===uid && getTodayKey()===today;
if(ledgerOwner!==uid || currentDateKey!==today) currentLedger=null;
ledgerOwner=uid;
currentDateKey = today;

const ref =
db.collection("users")
.doc(uid)
.collection("ledger")
.doc(today);

const snap = await ref.get({source:"server"});
if(!current())return;
if(snap.exists && !matchingLedger(uid,snap.data()))return;


/* ===============================
   IF TODAY LEDGER NOT EXISTS
=============================== */

if(!snap.exists){

  let opening = 0;
  // First setup already confirmed absence of ledger history on the server.
  let found = newBooks===true;

  const [y, m, d] = today.split("-").map(Number);

  let checkDate = new Date(y, m - 1, d);
  checkDate.setDate(checkDate.getDate() - 1);

  /* 🔥 FIND LAST VALID LEDGER */
  for(let i=0; !found && i<365; i++){

    const key =
      checkDate.getFullYear()+"-"+
      String(checkDate.getMonth()+1).padStart(2,"0")+"-"+
      String(checkDate.getDate()).padStart(2,"0");

    console.log("🔍 Checking ledger:", key);

    const prevSnap = await db.collection("users")
      .doc(uid)
      .collection("ledger")
      .doc(key)
      .get();

    if(prevSnap.exists){

      const data = prevSnap.data() || {};
      if(!matchingLedger(uid,data))return;
      console.log("📄 Found doc:", key, data);

      if(data.closingBalance != null){

        opening = num(data.closingBalance);
        found = true;

        console.log("📦 Opening taken from:", key, "→", opening);

        break;
      }

    }

    checkDate.setDate(checkDate.getDate() - 1);
  }

  /* 🔥 FINAL FALLBACK */
  if(!found){

  console.warn("⚠ fallback → searching ANY last closing...");

  const lastSnap = await db.collection("users")
    .doc(uid)
    .collection("ledger")
    .orderBy("updatedAt", "desc")
    .limit(1)
    .get();

  if(!lastSnap.empty){
    const lastData = lastSnap.docs[0].data();
    if(!matchingLedger(uid,lastData))return;

    opening = num(lastData.closingBalance || 0);

    console.log("🧠 fallback from LAST DOC →", opening);
  }
}

  console.log("🧠 FINAL OPENING USED:", opening);

  const newLedger = emptyLedger(opening);

  // A second device may have already opened this day while history was loading.
  const opened=await db.runTransaction(async tx=>{
    const existing=await tx.get(ref);
    if(auth.currentUser?.uid!==uid)return null;
    if(existing.exists)return existing.data();
    tx.set(ref,newLedger);
    return newLedger;
  });
  if(!current() || !opened || !matchingLedger(uid,opened))return;
  currentLedger = {...opened};
}


/* ===============================
   IF ALREADY EXISTS
=============================== */
else{

  const data = snap.data() || {};

  /* 🔥 FIX: proper condition with braces */
  if(typeof data.openingBalance !== "number"){

    console.warn("⚠ openingBalance missing → recalculating...");

    let opening = 0;
    let found = false;

    const [y, m, d] = today.split("-").map(Number);

    let checkDate = new Date(y, m - 1, d);
    checkDate.setDate(checkDate.getDate() - 1);

    for(let i=0; i<365; i++){

      const key =
        checkDate.getFullYear()+"-"+
        String(checkDate.getMonth()+1).padStart(2,"0")+"-"+
        String(checkDate.getDate()).padStart(2,"0");

      const prevSnap = await db.collection("users")
        .doc(uid)
        .collection("ledger")
        .doc(key)
        .get();

      if(prevSnap.exists){

        const prevData = prevSnap.data() || {};
        if(!matchingLedger(uid,prevData))return;

        if(prevData.closingBalance != null){

          opening = num(prevData.closingBalance);
          found = true;

          console.log("📦 (ELSE) Opening taken from:", key, "→", opening);

          break;
        }
      }

      checkDate.setDate(checkDate.getDate() - 1);
    }

    /* 🔥 FINAL FALLBACK */
    
if(!found){

  console.warn("⚠ fallback → searching ANY last closing...");

  const lastSnap = await db.collection("users")
    .doc(uid)
    .collection("ledger")
    .orderBy("updatedAt", "desc")
    .limit(1)
    .get();

  if(!lastSnap.empty){
    const lastData = lastSnap.docs[0].data();
    if(!matchingLedger(uid,lastData))return;

    opening = num(lastData.closingBalance || 0);

    console.log("🧠 fallback from LAST DOC (ELSE) →", opening);
  }
}
    console.log("🧠 FINAL OPENING USED (ELSE):", opening);

    if(!current())return;
    currentLedger = {
      ...emptyLedger(opening),
      ...data
    };

  } else {

    /* ✅ NORMAL CASE */
    currentLedger = {
      ...emptyLedger(data.openingBalance),
      ...data
    };

  }

}


/* ===============================
   FINAL CALCULATIONS
=============================== */

calculateLedger();

updateCloseButtonState();

window.dispatchEvent(new Event("ledger-ready"));

console.log("📒 Ledger ready:",today);

}
/* ===========================================================
SAFE LEDGER UPDATE
=========================================================== */
// Never write a browser snapshot over installments posted from another tab.
// Keep Firestore retry callbacks free of UI changes and local mutations.
window.updateLedgerField = async function(field,value){
  const user=auth.currentUser,date=currentDateKey,delta=Number(value);
  const active=()=>user && user===auth.currentUser && ledgerOwner===user.uid &&
    window.__cloudReady && currentDateKey===date && getTodayKey()===date;
  if(!ledgerFields.has(field) || !active() || !currentLedger || currentLedger.isClosed ||
     !Number.isFinite(delta) || !window.KSMoney.valid(delta))return false;
  const ref=db.collection("users").doc(user.uid).collection("ledger").doc(date);
  try{
    const committed=await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!active() || !snap.exists)return null;
      const original=snap.data();
      if(original.isClosed || (original.currency??"INR")!==window.KSMoney.code ||
          !Number.isFinite(original.openingBalance))return null;
      const row={...original,[field]:window.KSMoney.round(num(original[field])+delta)};
      calculateLedger(row);
      const updatedAt=Date.now();
      tx.set(ref,{[field]:row[field],netFlow:row.netFlow,
        closingBalance:row.closingBalance,updatedAt},{merge:true});
      return {...row,updatedAt};
    });
    if(!committed)return false;
    if(active()){
      revision++;
      currentLedger=committed;
      window.dispatchEvent(new Event("ledger-updated"));
    }
    return true;
  }catch(err){
    // No speculative balance changes before commit, even on a transaction retry.
    console.error("Ledger update failed; local ledger state restored",err);
    return false;
  }
};
/* ===========================================================
CLOSE DAY
=========================================================== */
// Validate an entire ledger change against the latest server row.
function adjust(row,fields){
  const m=window.KSMoney;
  if(!row||row.isClosed||(row.currency??"INR")!==m.code||!Number.isFinite(row.openingBalance))
    throw Error("The ledger is closed or unavailable. Reload and review the selected day.");
  const next={...row};
  const limits={stockWithdrawTotal:"salesInvestmentReturn",serviceWithdrawTotal:"serviceInvestmentReturn",
    salesProfitWithdraw:"salesProfit",serviceProfitWithdraw:"serviceProfit",openingWithdraw:"openingBalance",gstPaid:"gstCollected"};
  for(const key of ["openingBalance",...ledgerFields]){
    if(row[key]!==undefined && (!Number.isFinite(row[key]) || !m.valid(row[key])))throw Error("Check ledger amounts.");
  }
  for(const [key,delta] of Object.entries(fields)){
    if(!ledgerFields.has(key)||!Number.isFinite(delta)||!m.valid(delta))throw Error("Invalid ledger change.");
    next[key]=m.round(num(row[key])+delta);
    if(!m.valid(next[key]) || (key!=="salesProfit" && key!=="serviceProfit" && next[key]<0) ||
       (limits[key] && (delta<=0 || next[key]>num(row[limits[key]]))))throw Error("Balance changed. Review the ledger.");
  }
  calculateLedger(next);
  if(!m.valid(next.netFlow)||!m.valid(next.closingBalance))throw Error("Check ledger totals.");
  return {...next,updatedAt:Date.now()};
}
function accept(day,row){
  if(auth.currentUser?.uid!==ledgerOwner || currentDateKey!==day)return;
  revision++;
  currentLedger={...emptyLedger(),...row};
  updateCloseButtonState();
}
window.closeLedgerDay=async function(){
  const user=auth.currentUser,day=currentDateKey;
  const active=()=>user&&user===auth.currentUser&&user.uid===ledgerOwner&&window.__cloudReady&&
    !window.__cloudResetInProgress&&day===currentDateKey&&day===getTodayKey();
  if(!active()||!currentLedger||currentLedger.isClosed||window.__financialWrite){
    alert("Wait for entries to finish and reload the open day.");return false;
  }
  const [year,month,date]=day.split("-").map(Number);
  const nextDate=new Date(year,month-1,date+1);
  const nextKey=[nextDate.getFullYear(),String(nextDate.getMonth()+1).padStart(2,"0"),
    String(nextDate.getDate()).padStart(2,"0")].join("-");
  const days=db.collection("users").doc(user.uid).collection("ledger");
  const ref=days.doc(day),nextRef=days.doc(nextKey);
  try{
    const closed=await db.runTransaction(async tx=>{
      const [snap,future]=await Promise.all([tx.get(ref),tx.get(nextRef)]);
      if(!active()||!snap.exists)throw Error("Ledger unavailable");
      const row=adjust(snap.data(),{});
      if(future.exists){
        const next=future.data();
        if(next.isClosed||(next.currency??"INR")!==window.KSMoney.code||next.openingBalance!==row.closingBalance)
          throw Error("Next opening needs review");
      }
      const closure={closingBalance:row.closingBalance,netFlow:row.netFlow,isClosed:true,
        closedAt:Date.now(),updatedAt:Date.now()};
      tx.set(ref,closure,{merge:true});
      if(!future.exists)tx.set(nextRef,emptyLedger(row.closingBalance));
      return {...row,...closure};
    });
    if(!active())return false;
    accept(day,closed);
    alert("Ledger closed successfully");
    window.dispatchEvent(new Event("ledger-updated"));
    return true;
  }catch(err){
    if(active())alert("Close not confirmed. Refresh and check this day and the next opening balance.");
    return false;
  }
};
/* ===========================================================
DAILY LEDGER DATA BUILDER (FIXED)
=========================================================== */
window.buildDailyLedgerReport = function(dateKey){

/* ✅ SAFETY ARRAYS */
const sales = (window.sales || []).filter(s => s.date === dateKey);

const services = (window.services || [])
.filter(s => s.status==="paid" ? (s.ledgerPostedDate||s.date_out)===dateKey : (s.date_in===dateKey||s.date_out===dateKey));

const expenses = (window.expenses || [])
.filter(e => e.date === dateKey);

const withdraws = (window.withdraws || [])
.filter(w => w.date === dateKey);

const collections = (window.collections || [])
.filter(c => c.date === dateKey);


/* ✅ OPTIONAL FALLBACK */
if(!sales.length && window.loadedLedgerByDate?.salesList){

  return {
    sales: window.loadedLedgerByDate.salesList || [],
    services: window.loadedLedgerByDate.servicesList || [],
    expenses: window.loadedLedgerByDate.expensesList || [],
    withdraws: window.loadedLedgerByDate.withdrawList || [],
    collections: window.loadedLedgerByDate.collectionList || []
  };

}


/* 🔥 FINAL RETURN (VERY IMPORTANT FIX) */
return { sales, services, expenses, withdraws, collections };

};

/* ===========================================================
BUILD DAILY LEDGER TEXT (FULL FINANCIAL REPORT)
=========================================================== */
window.generateDailyLedgerText = function(dateKey){
const report=window.buildDailyLedgerReport(dateKey);
const L=window.loadedLedgerByDate||{};
const money=window.KSMoney.format;
const lines=["KHARCHASAATHI — DAILY LEDGER","Date: "+dateKey,"","DAY SUMMARY"];
lines.push("Opening Balance: "+money(L.openingBalance));
lines.push("Sales Profit (ledger total): "+money(L.salesProfit));
lines.push("Service Profit (ledger total): "+money(L.serviceProfit));
lines.push("Sales Investment Return: "+money(L.salesInvestmentReturn));
lines.push("Service Investment Return: "+money(L.serviceInvestmentReturn));
lines.push("Expenses: "+money(L.expensesTotal));
const withdrawTotal=["openingWithdraw","salesProfitWithdraw","serviceProfitWithdraw","stockWithdrawTotal","serviceWithdrawTotal"].reduce((sum,k)=>sum+(Number(L[k])||0),0);
lines.push("Withdrawals (excluding tax): "+money(withdrawTotal));
lines.push("Tax Collected: "+money(L.gstCollected));
lines.push("Tax Paid: "+money(L.gstPaid));
lines.push("Tax Payable: "+money((Number(L.gstCollected)||0)-(Number(L.gstPaid)||0)));
lines.push("Net Flow: "+money(L.netFlow));
lines.push("Closing / Counter Balance: "+money(L.closingBalance),"");
lines.push("SALES DETAILS");
(report.sales||[]).forEach(s=>lines.push([s.time||"",s.product||s.item||"Item","Qty "+(s.qty||1),"Total "+money(s.total||s.subtotal||s.price),"Profit "+money(s.profit),s.status||"",s.paymentMode||""].join(" | ")));
if(!(report.sales||[]).length)lines.push("No sales recorded.");
lines.push("","SERVICE DETAILS");
(report.services||[]).forEach(j=>lines.push([j.date_in||"",j.date_out||"",j.customer||"",j.serviceName||j.model||j.item||"Service","Invest "+money(j.invest),"Paid "+money(j.paid),"Profit "+money(j.profit),j.status||""].join(" | ")));
if(!(report.services||[]).length)lines.push("No service records.");
lines.push("","EXPENSE DETAILS");
(report.expenses||[]).forEach(x=>lines.push([x.category||"General",x.note||"",money(x.amount)].join(" | ")));
if(!(report.expenses||[]).length)lines.push("No expenses recorded.");
lines.push("","WITHDRAWAL DETAILS");
(report.withdraws||[]).forEach(x=>lines.push([x.time||"",x.type||"Withdrawal",x.note||"",money(x.amount)].join(" | ")));
if(!(report.withdraws||[]).length)lines.push("No individual withdrawal details stored for this date.");
lines.push("","COLLECTION DETAILS");
(report.collections||[]).forEach(x=>lines.push([x.time||"",x.source||"Collection",x.details||"",x.mode||"",money(x.amount)].join(" | ")));
if(!(report.collections||[]).length)lines.push("No collection records.");
return lines.join("\n");
};
/* ===========================================================
DOWNLOAD CSV
=========================================================== */
window.downloadLedgerCSV = function(dateKey){
const report=buildDailyLedgerReport(dateKey);
const rows=[["DATE","TYPE","TIME","DETAIL","QTY","AMOUNT","PROFIT","STATUS / MODE","NOTE","CURRENCY"]];
const add=(type,time,detail,qty,amount,profit,status,note)=>rows.push([dateKey,type,time||"",detail||"",qty??"",window.KSMoney.fixed(amount),window.KSMoney.fixed(profit),status||"",note||"",window.KSMoney.code]);
(report.sales||[]).forEach(s=>add("SALE",s.time,s.product||s.item,s.qty,s.total||s.subtotal||s.price,s.profit,(s.status||"Paid")+" "+(s.paymentMode||""),""));
(report.services||[]).forEach(j=>add("SERVICE",j.time,j.serviceName||j.model||j.item,1,j.paid,j.profit,j.status,j.customer));
(report.expenses||[]).forEach(x=>add("EXPENSE","",x.category||"General",1,x.amount,0,"",x.note));
(report.withdraws||[]).forEach(w=>add("WITHDRAWAL",w.time,w.type||"Withdrawal",1,w.amount,0,"",w.note));
(report.collections||[]).forEach(c=>add("COLLECTION",c.time,c.source,1,c.amount,0,c.mode,c.details));
const cell=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
const csv="\uFEFF"+rows.map(row=>row.map(cell).join(",")).join("\r\n");
const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
const url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download="ledger-"+dateKey+".csv";a.click();URL.revokeObjectURL(url);
};
/* ===========================================================
DOWNLOAD TEXT REPORT
=========================================================== */
window.downloadLedgerReport = function(dateKey){
const txt = generateDailyLedgerText(dateKey);
const blob = new Blob([txt],{type:"text/plain"});
const url = URL.createObjectURL(blob);
const a = document.createElement("a");
a.href = url;
a.download = "ledger-" + dateKey + ".txt";
a.click();
URL.revokeObjectURL(url);
};
/* ===========================================================
WHATSAPP SHARE
=========================================================== */
window.shareLedgerWhatsApp = function(dateKey){
const txt = generateDailyLedgerText(dateKey);
const url = "https://wa.me/?text=" + encodeURIComponent(txt);
window.open(url,"_blank");
};
/* ===========================================================
LEDGER VIEW BUILDER
=========================================================== */
window.renderDailyLedger = function(dateKey){
const box = document.getElementById("dailyLedgerBox");
if(!box) return;
const txt = generateDailyLedgerText(dateKey);
/* ✅ FIX: template string + safe render */
const pre=document.createElement("pre");
pre.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.6;margin:0";
pre.textContent=txt;
box.replaceChildren(pre);
};
/* ===========================================================
AUTO DATE LOAD
=========================================================== */
window.loadTodayLedger = function(){
/* ✅ BETTER: use ledger date (not system date) */
const today = currentDateKey || new Date().toISOString().slice(0,10);
renderDailyLedger(today);
};
/* ===========================================================
PUBLIC API
=========================================================== */
window.ledgerEngine = {
adjust,accept,
getCurrent: () => currentLedger,
getDateKey: () => currentDateKey,
refresh: ensureTodayLedger
};
/* ===========================================================
AUTO LOAD LEDGER
=========================================================== */
window.addEventListener("firebase-auth-ready",()=>{if(!currentLedger)ensureTodayLedger();});
window.addEventListener("ks-business-profile-ready",event=>{if(!currentLedger)ensureTodayLedger(event.detail?.newBooks);});
if(window.__cloudReady)ensureTodayLedger();
console.log("%c📒 Ledger Engine READY ✔","color:#673ab7;font-weight:bold;");
})();
