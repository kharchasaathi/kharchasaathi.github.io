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
    amount:Number(amount),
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

function renderWithdraw(){
  const tbody=document.querySelector("#withdrawTable tbody");
  const L=window.ledgerEngine?.getCurrent?.();
  const available=availableWithdrawals();
  const money=v=>"₹"+(Number(v)||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=money(value);};
  put("wdAvailableOpening",available.opening);
  put("wdAvailableSales",available.sales);
  put("wdAvailableService",available.service);
  put("wdAvailableStock",available.stock);
  put("wdAvailableServiceInvestment",available.serviceInvestment);
  put("wdAvailableGst",available.gst);
  const status=document.getElementById("wdLedgerStatus");
  if(status)status.textContent=!L?"Ledger unavailable":L.isClosed?"Today's ledger is closed":"Today's ledger is open";
  const type=document.getElementById("wdType")?.value||"sales";
  const selected=document.getElementById("wdSelectedAvailable");
  if(selected)selected.textContent=money(available[type]||0);
  if(!tbody)return;

  const rows=Array.isArray(window.__withdrawals)?[...window.__withdrawals]:[];
  const today=window.ledgerEngine?.getDateKey?.();
  if(L&&today){
    const legacy=[
      ["Opening Balance",L.openingWithdraw],
      ["Sales Profit",L.salesProfitWithdraw],
      ["Service Profit",L.serviceProfitWithdraw],
      ["Stock Investment",L.stockWithdrawTotal],
      ["Service Investment",L.serviceWithdrawTotal],
      ["GST Payment",L.gstPaid]
    ];
    legacy.forEach(([category,value])=>{
      const total=Math.max(0,Number(value)||0);
      const recorded=rows.filter(item=>item.date===today&&item.type===category).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
      const remainder=Math.round((total-recorded)*100)/100;
      if(remainder>0.009)rows.push({id:"legacy-"+category,date:today,timestamp:0,type:category,amount:remainder,note:"Earlier ledger total (history detail unavailable)",legacy:true});
    });
  }
  const period=document.getElementById("wdHistoryPeriod")?.value||"all";
  const filterType=document.getElementById("wdHistoryType")?.value||"all";
  const query=(document.getElementById("wdHistorySearch")?.value||"").trim().toLowerCase();
  const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(period==="7days")start.setDate(start.getDate()-6);
  const filtered=rows.filter(item=>{
    if(period==="today"&&item.date!==today)return false;
    if(period==="7days"){
      const d=new Date(String(item.date||"")+"T00:00:00");
      if(Number.isNaN(d.getTime())||d<start||d>now)return false;
    }
    if(filterType!=="all"&&item.type!==filterType)return false;
    if(query&&!([item.type,item.note,item.date].some(v=>String(v??"").toLowerCase().includes(query))))return false;
    return true;
  }).sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0));
  if(!filtered.length){
    tbody.innerHTML='<tr><td colspan="5" style="text-align:center;color:#64748b;padding:22px;">No withdrawals match these filters.</td></tr>';
    return;
  }
  const safe=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  tbody.innerHTML=filtered.map(item=>{
    const time=item.timestamp?new Date(item.timestamp).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):"—";
    return '<tr><td>'+safe(item.date||"-")+'</td><td>'+time+'</td><td>'+safe(item.type||"Withdrawal")+(item.legacy?' <small style="color:#b45309">· legacy</small>':"")+'</td><td class="wd-amount">'+money(item.amount)+'</td><td>'+safe(item.note||"-")+'</td></tr>';
  }).join("");
}
window.renderWithdraw=renderWithdraw;
window.addEventListener("cloud-data-loaded",renderWithdraw);
window.addEventListener("ledger-ready",renderWithdraw);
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
if(Math.abs(amount*100-Math.round(amount*100))>1e-7){
alert("Enter an amount with up to two decimal places.");
return null;
}
return Math.round(amount*100)/100;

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

if(amount > available){

alert(
"Opening withdraw limit exceeded.\n\n" +
"Available: ₹" + Math.round(available)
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

if(amount > available){

alert(
"Sales profit withdraw limit exceeded.\n\n" +
"Available: ₹" + Math.round(available)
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

if(amount > available){

alert(
"Service profit withdraw limit exceeded.\n\n" +
"Available: ₹" + Math.round(available)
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

if(amount > available){

alert(
"Stock withdraw limit exceeded.\n\n" +
"Available: ₹" + Math.round(available)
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

if(amount > available){

alert(
"Service withdraw limit exceeded.\n\n" +
"Available: ₹" + Math.round(available)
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

// GST payments are currency amounts: compare integer paise to avoid
// floating-point errors (for example, ₹0.88 being stored as 0.879999...).
const collectedPaise = Math.max(0, Math.round((Number(L.gstCollected) || 0) * 100));
const paidPaise = Math.max(0, Math.round((Number(L.gstPaid) || 0) * 100));
const availablePaise = Math.max(0, collectedPaise - paidPaise);
const amountPaise = Math.round(amount * 100);

if(amountPaise > availablePaise){
  alert(
    "GST payment limit exceeded.\n\n" +
    "Available GST: ₹" + (availablePaise / 100).toFixed(2)
  );
  return false;
}

if(await updateLedgerField("gstPaid", amountPaise / 100)){ saveWithdrawalRecord("GST Payment",amountPaise/100,"GST paid"); return true; }
return false;

}


/* ===========================================================
   PROMPT FUNCTIONS
=========================================================== */

async function promptOpeningWithdraw(){

const amt = prompt("Enter opening withdraw amount");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawOpening(amt,note);

}

async function promptSalesProfitWithdraw(){

const amt = prompt("Enter sales profit withdraw amount");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawSalesProfit(amt,note);

}

async function promptServiceProfitWithdraw(){

const amt = prompt("Enter service profit withdraw amount");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawServiceProfit(amt,note);

}

async function promptStockWithdraw(){

const amt = prompt("Enter stock withdraw amount");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawStock(amt,note);

}

async function promptServiceInvWithdraw(){

const amt = prompt("Enter service investment withdraw amount");
if(!amt) return;
const note=prompt("Note (optional)")||"";
await withdrawService(amt,note);

}



/* Category-aware withdrawal form; all categories use the existing validated ledger paths. */
document.addEventListener("change",event=>{
  if(event.target.id==="wdType")renderWithdraw();
  if(["wdHistoryPeriod","wdHistoryType"].includes(event.target.id))renderWithdraw();
});
document.addEventListener("input",event=>{
  if(event.target.id==="wdHistorySearch")renderWithdraw();
});
document.addEventListener("click",async event=>{
  const button=event.target.closest("#withdrawBtn");
  if(!button)return;
  const amount=Number(document.getElementById("wdAmount")?.value);
  const note=document.getElementById("wdNote")?.value||"";
  const type=document.getElementById("wdType")?.value||"sales";
  if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid withdrawal amount.");return;}
  const methods={
    opening:withdrawOpening,
    sales:withdrawSalesProfit,
    service:withdrawServiceProfit,
    stock:withdrawStock,
    serviceInvestment:withdrawService,
    gst:withdrawGST
  };
  const method=methods[type];
  if(typeof method!=="function"){alert("Select a valid withdrawal category.");return;}
  const available=availableWithdrawals()[type]||0;
  if(amount>available+0.000001){alert("Amount exceeds the available balance of ₹"+available.toFixed(2));return;}
  button.disabled=true;
  button.textContent="Saving withdrawal…";
  try{
    const saved=type==="gst"?await method(amount):await method(amount,note);
    if(saved){
      const amountInput=document.getElementById("wdAmount"),noteInput=document.getElementById("wdNote");
      if(amountInput)amountInput.value="";
      if(noteInput)noteInput.value="";
      renderWithdraw();
    }
  }catch(error){
    console.error("Withdrawal submission failed",error);
    alert("Withdrawal could not be completed. Please verify the ledger before trying again.");
  }finally{
    button.disabled=false;
    button.textContent="＋ Confirm Withdrawal";
  }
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
