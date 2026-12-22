/* ===========================================================
   WITHDRAW ENGINE v8
   Ledger Engine Sync Version
   ✔ Universal Bar Compatible
   ✔ Ledger Engine Safe Update
   ✔ No Direct Firestore Writes
=========================================================== */

(function(){

if(window.__withdrawEngineLoaded) return;
window.__withdrawEngineLoaded = true;

console.log("%c💰 Withdraw Engine v8 Loading...","color:#16a34a;font-weight:bold;");
/* ===========================================================
   WITHDRAWAL HISTORY — CLOUD PERSISTENCE + RENDERING
=========================================================== */
function saveWithdrawalRecord(type, amount, note=""){
  const record={
    id:"wd_"+Date.now()+"_"+Math.random().toString(36).slice(2,8),
    date:window.ledgerEngine?.getDateKey?.() || new Date().toLocaleDateString("en-CA"),
    timestamp:Date.now(),
    type,
    currency:window.KSMoney.code,
    amount:window.KSMoney.round(amount),
    note:String(note||"").trim()
  };
  window.__withdrawals=Array.isArray(window.__withdrawals)?window.__withdrawals:[];
  window.__withdrawals.unshift(record);
  if(typeof window.cloudSaveDebounced==="function"){
    window.cloudSaveDebounced("withdrawals",window.__withdrawals);
  }else{
    console.error("Withdrawal history cloud save is unavailable.");
  }
  window.renderWithdraw?.();
  return record;
}

function availableWithdrawals(){
  const L=window.ledgerEngine?.getCurrent?.();
  if(!L)return {opening:0,sales:0,service:0,stock:0,serviceInvestment:0,gst:0};
  const available=(total,used)=>Math.max(0,Number(total||0)-Number(used||0));
  return {
    opening:available(L.openingBalance,L.openingWithdraw),
    sales:available(L.salesProfit,L.salesProfitWithdraw),
    service:available(L.serviceProfit,L.serviceProfitWithdraw),
    stock:available(L.salesInvestmentReturn,L.stockWithdrawTotal),
    serviceInvestment:available(L.serviceInvestmentReturn,L.serviceWithdrawTotal),
    gst:available(L.gstCollected,L.gstPaid)
  };
}
window.getAvailableWithdrawals=availableWithdrawals;

// Read old and new payment categories as one for totals, filters and CSV.
// Never edit the owner's original records or unrelated notes.
function withdrawalRows(){
  return (Array.isArray(window.__withdrawals)?window.__withdrawals:[]).map(item=>
    item.type==="GST Payment" ?
      {...item,type:"Tax Payment",note:item.note==="GST paid"?"Tax paid":item.note} : item);
}

function renderWithdraw(){
  const tbody=document.querySelector("#withdrawTable tbody");
  const L=window.ledgerEngine?.getCurrent?.();
  const money=window.KSMoney.format;
  const status=document.getElementById("wdLedgerStatus");
  if(status)status.textContent=!window.__cloudReady?"Waiting for account data":!L?"Ledger not loaded":L.isClosed?"Today's ledger is closed":"Live withdrawal history";
  if(!tbody)return;

  const rows=withdrawalRows();
  const today=window.ledgerEngine?.getDateKey?.()||new Date().toLocaleDateString("en-CA");
  if(L){
    const legacy=[
      ["Opening Balance",L.openingWithdraw],
      ["Sales Profit",L.salesProfitWithdraw],
      ["Service Profit",L.serviceProfitWithdraw],
      ["Stock Investment",L.stockWithdrawTotal],
      ["Service Investment",L.serviceWithdrawTotal],
      ["Tax Payment",L.gstPaid]
    ];
    legacy.forEach(([category,value])=>{
      const total=Math.max(0,Number(value)||0);
      const recorded=rows.filter(item=>item.date===today&&item.type===category).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
      const remainder=window.KSMoney.round(total-recorded);
      if(remainder>0)rows.push({id:"legacy-"+category,date:today,timestamp:0,type:category,amount:remainder,note:"Earlier ledger total (history detail unavailable)",legacy:true});
    });
  }

  const period=document.getElementById("wdHistoryPeriod")?.value||"all";
  const filterType=document.getElementById("wdHistoryType")?.value||"all";
  const query=(document.getElementById("wdHistorySearch")?.value||"").trim().toLowerCase();
  const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(period==="7days")start.setDate(start.getDate()-6);
  if(period==="month")start.setDate(1);
  const filtered=rows.filter(item=>{
    const d=new Date(String(item.date||"")+"T00:00:00");
    if(period==="today"&&item.date!==today)return false;
    if((period==="7days"||period==="month")&&(Number.isNaN(d.getTime())||d<start||d>=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)))return false;
    if(filterType!=="all"&&item.type!==filterType)return false;
    if(query&&!([item.type,item.note,item.date].some(v=>String(v??"").toLowerCase().includes(query))))return false;
    return true;
  }).sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0));

  const sum=list=>list.reduce((total,item)=>total+(Number(item.amount)||0),0);
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
  put("wdTotalFiltered",money(sum(filtered)));
  put("wdTotalToday",money(sum(rows.filter(item=>item.date===today))));
  put("wdEntryCount",String(filtered.length));
  put("wdResultCount",filtered.length+" record(s) shown");
  if(!filtered.length){
    tbody.innerHTML='<tr><td colspan="5" style="text-align:center;color:#64748b;padding:22px;">No withdrawals match these filters.</td></tr>';
    return;
  }
  const safe=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  tbody.innerHTML=filtered.map(item=>{
    const time=item.timestamp?new Date(item.timestamp).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):"—";
    return '<tr><td>'+safe(item.date||"-")+'</td><td>'+time+'</td><td>'+safe(item.type==="Tax Payment"?(window.KSLanguage?.phrase(item.type)||item.type):item.type||"Withdrawal")+(item.legacy?' <small style="color:#b45309">· legacy</small>':"")+'</td><td class="wd-amount">'+money(item.amount)+'</td><td>'+safe(item.note==="Tax paid"&&item.type==="Tax Payment"?(window.KSLanguage?.phrase(item.note)||item.note):item.note||"-")+'</td></tr>';
  }).join("");
}
window.renderWithdraw=renderWithdraw;
window.addEventListener("cloud-data-loaded",renderWithdraw);
window.addEventListener("ledger-ready",renderWithdraw);
window.addEventListener("ks-language-changed",renderWithdraw);
window.addEventListener("ledger-updated",renderWithdraw);



/* ===========================================================
   COMMON VALIDATION
=========================================================== */

function validateLedger(){

const user = auth.currentUser;

if(!user){
alert("Login required");
return null;
}

if(!window.ledgerEngine){
alert("Ledger engine not ready");
return null;
}

const L = ledgerEngine.getCurrent();

if(!L){
alert("Ledger not loaded");
return null;
}

if(L.isClosed){
alert("Ledger already closed for today");
return null;
}

return L;

}


/* ===========================================================
   AMOUNT VALIDATION
=========================================================== */

function validateAmount(amount){

amount = Number(amount);

if(!Number.isFinite(amount) || amount <= 0){
alert("Invalid amount");
return null;
}
if(!window.KSMoney.valid(amount)){
alert("Enter an amount in steps of "+window.KSMoney.step+" "+window.KSMoney.code+".");
return null;
}
return window.KSMoney.round(amount);

}


/* ===========================================================
   OPENING WITHDRAW
=========================================================== */

async function withdrawOpening(amount,note=""){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

const opening = Number(L.openingBalance || 0);
const withdrawn = Number(L.openingWithdraw || 0);

const available = opening - withdrawn;

if(window.KSMoney.minor(amount) > window.KSMoney.minor(available)){

alert(
"Opening withdraw limit exceeded.\n\n" +
"Available: " + window.KSMoney.format(available)
);

return false;
}

if(await updateLedgerField("openingWithdraw",amount)){ saveWithdrawalRecord("Opening Balance",amount,note); return true; }
return false;

}


/* ===========================================================
   SALES PROFIT WITHDRAW
=========================================================== */

async function withdrawSalesProfit(amount,note=""){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

const profit = Number(L.salesProfit || 0);
const withdrawn = Number(L.salesProfitWithdraw || 0);

const available = profit - withdrawn;

if(window.KSMoney.minor(amount) > window.KSMoney.minor(available)){

alert(
"Sales profit withdraw limit exceeded.\n\n" +
"Available: " + window.KSMoney.format(available)
);

return false;
}

if(await updateLedgerField("salesProfitWithdraw",amount)){ saveWithdrawalRecord("Sales Profit",amount,note); return true; }
return false;

}


/* ===========================================================
   SERVICE PROFIT WITHDRAW
=========================================================== */

async function withdrawServiceProfit(amount,note=""){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

const profit = Number(L.serviceProfit || 0);
const withdrawn = Number(L.serviceProfitWithdraw || 0);

const available = profit - withdrawn;

if(window.KSMoney.minor(amount) > window.KSMoney.minor(available)){

alert(
"Service profit withdraw limit exceeded.\n\n" +
"Available: " + window.KSMoney.format(available)
);

return false;
}

if(await updateLedgerField("serviceProfitWithdraw",amount)){ saveWithdrawalRecord("Service Profit",amount,note); return true; }
return false;

}


/* ===========================================================
   STOCK INVESTMENT WITHDRAW
=========================================================== */

async function withdrawStock(amount,note=""){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

const invest = Number(L.salesInvestmentReturn || 0);
const withdrawn = Number(L.stockWithdrawTotal || 0);

const available = invest - withdrawn;

if(window.KSMoney.minor(amount) > window.KSMoney.minor(available)){

alert(
"Stock withdraw limit exceeded.\n\n" +
"Available: " + window.KSMoney.format(available)
);

return false;
}

if(await updateLedgerField("stockWithdrawTotal",amount)){ saveWithdrawalRecord("Stock Investment",amount,note); return true; }
return false;

}


/* ===========================================================
   SERVICE INVESTMENT WITHDRAW
=========================================================== */

async function withdrawService(amount,note=""){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

const invest = Number(L.serviceInvestmentReturn || 0);
const withdrawn = Number(L.serviceWithdrawTotal || 0);

const available = invest - withdrawn;

if(window.KSMoney.minor(amount) > window.KSMoney.minor(available)){

alert(
"Service withdraw limit exceeded.\n\n" +
"Available: " + window.KSMoney.format(available)
);

return false;
}

if(await updateLedgerField("serviceWithdrawTotal",amount)){ saveWithdrawalRecord("Service Investment",amount,note); return true; }
return false;

}


/* ===========================================================
   GST PAID
=========================================================== */

async function withdrawGST(amount){

const L = validateLedger();
if(!L) return false;

amount = validateAmount(amount);
if(!amount) return false;

// Use integer minor units for the tax payment limit.
const collectedUnits = Math.max(0, Math.round((Number(L.gstCollected) || 0) * window.KSMoney.scale));
const paidUnits = Math.max(0, Math.round((Number(L.gstPaid) || 0) * window.KSMoney.scale));
const availableUnits = Math.max(0, collectedUnits - paidUnits);
const amountUnits = Math.round(amount * window.KSMoney.scale);

if(amountUnits > availableUnits){
  alert(
    "Tax payment limit exceeded.\n\n" +
    "Available tax: " + window.KSMoney.format(availableUnits / window.KSMoney.scale)
  );
  return false;
}

// Keep the stored payment type readable by earlier clients during rollout.
if(await updateLedgerField("gstPaid", amountUnits / window.KSMoney.scale)){ saveWithdrawalRecord("GST Payment",amountUnits/window.KSMoney.scale,"Tax paid"); return true; }
return false;

}


/* ===========================================================
   PROMPT FUNCTIONS
=========================================================== */

async function promptOpeningWithdraw(){

const amt = prompt("Enter opening withdraw amount ("+window.KSMoney.code+")");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawOpening(amt,note);

}

async function promptSalesProfitWithdraw(){

const amt = prompt("Enter sales profit withdraw amount ("+window.KSMoney.code+")");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawSalesProfit(amt,note);

}

async function promptServiceProfitWithdraw(){

const amt = prompt("Enter service profit withdraw amount ("+window.KSMoney.code+")");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawServiceProfit(amt,note);

}

async function promptStockWithdraw(){

const amt = prompt("Enter stock withdraw amount ("+window.KSMoney.code+")");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawStock(amt,note);

}

async function promptServiceInvWithdraw(){

const amt = prompt("Enter service investment withdraw amount ("+window.KSMoney.code+")");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawService(amt,note);

}



/* History-only tab: filters and CSV export. Actual withdrawals are initiated
   exclusively from the existing balance-card buttons via universalBar.js. */
document.addEventListener("change",event=>{
  if(["wdHistoryPeriod","wdHistoryType"].includes(event.target.id))renderWithdraw();
});
document.addEventListener("input",event=>{
  if(event.target.id==="wdHistorySearch")renderWithdraw();
});
document.getElementById("wdExportBtn")?.addEventListener("click",()=>{
  const rows=withdrawalRows();
  const today=window.ledgerEngine?.getDateKey?.()||new Date().toLocaleDateString("en-CA");
  const L=window.ledgerEngine?.getCurrent?.();
  if(L){
    [["Opening Balance",L.openingWithdraw],["Sales Profit",L.salesProfitWithdraw],["Service Profit",L.serviceProfitWithdraw],["Stock Investment",L.stockWithdrawTotal],["Service Investment",L.serviceWithdrawTotal],["Tax Payment",L.gstPaid]].forEach(([type,total])=>{
      const recorded=rows.filter(item=>item.date===today&&item.type===type).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
      const remainder=window.KSMoney.round(Math.max(0,Number(total)||0)-recorded);
      if(remainder>0)rows.push({date:today,type,amount:remainder,note:"Earlier ledger total (history detail unavailable)",legacy:true});
    });
  }
  const period=document.getElementById("wdHistoryPeriod")?.value||"all";
  const category=document.getElementById("wdHistoryType")?.value||"all";
  const query=(document.getElementById("wdHistorySearch")?.value||"").trim().toLowerCase();
  const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(period==="7days")start.setDate(start.getDate()-6);
  if(period==="month")start.setDate(1);
  const list=rows.filter(item=>{
    const d=new Date(String(item.date||"")+"T00:00:00");
    if(period==="today"&&item.date!==today)return false;
    if((period==="7days"||period==="month")&&(Number.isNaN(d.getTime())||d<start||d>=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)))return false;
    if(category!=="all"&&item.type!==category)return false;
    return !query||[item.type,item.note,item.date].some(v=>String(v??"").toLowerCase().includes(query));
  }).sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0));
  const csvRows=[["Date","Time","Category","Amount","Note","Currency"],...list.map(item=>[item.date||"",item.timestamp?new Date(item.timestamp).toLocaleTimeString("en-IN"):"",item.type||"",window.KSMoney.fixed(item.amount),item.note||"",window.KSMoney.code])];
  const csv="\uFEFF"+csvRows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="kharchasaathi-withdrawals-"+today+".csv";link.click();URL.revokeObjectURL(url);
});
window.addEventListener("load",renderWithdraw);

/* ===========================================================
   PUBLIC API
=========================================================== */

window.withdrawEngine = {

withdrawOpening,
withdrawSalesProfit,
withdrawServiceProfit,
withdrawStock,
withdrawService,
withdrawGST,

promptOpeningWithdraw,
promptSalesProfitWithdraw,
promptServiceProfitWithdraw,
promptStockWithdraw,
promptServiceInvWithdraw

};

console.log("%c💰 Withdraw Engine READY ✔","color:#16a34a;font-weight:bold;");

})();
