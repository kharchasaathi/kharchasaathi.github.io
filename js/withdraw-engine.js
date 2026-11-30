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

function renderWithdraw(){
  const tbody=document.querySelector("#withdrawTable tbody");
  if(!tbody)return;
  const rows=Array.isArray(window.__withdrawals)?[...window.__withdrawals]:[];
  // Show current-day legacy ledger totals too; older releases updated ledger
  // counters but did not write individual history records.
  const L=window.ledgerEngine?.getCurrent?.();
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
    legacy.forEach(([type,value])=>{
      const amount=Number(value)||0;
      if(amount<=0)return;
      const already=rows.some(item=>item.date===today&&item.type===type);
      if(!already)rows.push({id:"legacy-"+type,date:today,timestamp:0,type,amount,note:"Earlier ledger total (individual note not available)"});
    });
  }
  const sorted=[...rows].sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0));
  if(!sorted.length){
    tbody.innerHTML='<tr><td colspan="4" style="text-align:center;color:#64748b;padding:16px;">No withdrawal records yet</td></tr>';
    return;
  }
  const safe=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  tbody.innerHTML=sorted.map(item=>`<tr>
    <td data-label="Date">${safe(item.date||"-")}</td>
    <td data-label="Type">${safe(item.type||"Withdrawal")}</td>
    <td data-label="Amount">₹${(Number(item.amount)||0).toFixed(2)}</td>
    <td data-label="Note">${safe(item.note||"-")}</td>
  </tr>`).join("");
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

if(isNaN(amount) || amount <= 0){
alert("Invalid amount");
return null;
}

return amount;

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



/* Manual Profit Withdraw form uses the same validated Sales Profit ledger path. */
document.addEventListener("click",async event=>{
  const button=event.target.closest("#withdrawBtn");
  if(!button)return;
  const amount=Number(document.getElementById("wdAmount")?.value);
  const note=document.getElementById("wdNote")?.value||"";
  if(!Number.isFinite(amount)||amount<=0){alert("Enter a valid withdraw amount");return;}
  button.disabled=true;
  try{
    const saved=await withdrawSalesProfit(amount,note);
    if(saved){
      document.getElementById("wdAmount").value="";
      document.getElementById("wdNote").value="";
    }
  }finally{button.disabled=false;}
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
