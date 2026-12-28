/* ===========================================================
   sales.js — LEDGER INTEGRATED v33 (ASYNC FIXED)

   ✔ FIFO Compatible
   ✔ Ledger Connected
   ✔ Async Ledger Fix
   ✔ Profit Sync Stable
   ✔ Credit Pending / Paid Safe
   ✔ Collection Integration
   ✔ Crash Safe
=========================================================== */


const escSales = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));

/* -----------------------------------------------------------
   HELPER — Time in 12hr format
----------------------------------------------------------- */
function getCurrentTime12hr(){
  return new Date().toLocaleTimeString("en-IN",{
    hour:"2-digit",
    minute:"2-digit"
  });
}


/* -----------------------------------------------------------
   SAVE SALES — CLOUD ONLY
----------------------------------------------------------- */
window.saveSales=function(){

  if(
    typeof cloudSaveDebounced==="function" &&
    window.__cloudReady
  ){
    cloudSaveDebounced("sales",window.sales||[]);
  }

  window.dispatchEvent(
    new Event("cloud-data-loaded")
  );
};


/* ===========================================================
   FIFO DEDUCT ENGINE
=========================================================== */
function deductStockFIFO(type,product,qty){

  qty=Number(qty);

  const batches=(window.stock||[])
  .filter(p=>p.type===type && p.name===product)
  .sort((a,b)=>
    Number((a.batch||"B0").replace("B",""))-
    Number((b.batch||"B0").replace("B",""))
  );

  if(!Number.isSafeInteger(qty)||qty<=0)return {error:"Enter a positive whole quantity."};
  const numeric=n=>(typeof n==="number"||typeof n==="string"&&n.trim()!=="")&&Number.isFinite(Number(n))&&Number(n)>=0;
  if(batches.some(b=>![b.qty,b.sold??0,b.cost].every(numeric)||
     !Number.isSafeInteger(Number(b.qty))||!Number.isSafeInteger(Number(b.sold??0))||Number(b.sold??0)>Number(b.qty)))
    return {error:"Check the purchase batch quantities and costs."};
  if(!batches.length)
    return {error:"Product not found in stock."};

  const totalRemain=batches.reduce(
    (sum,p)=>sum+(Number(p.qty)-Number(p.sold??0)),0
  );

  if(totalRemain<qty)
    return {error:"Not enough stock!"};
let remainingQty = qty;
let totalCostUsed = 0;
let breakdown = [];

for(let p of batches){

  const available = Number(p.qty) - Number(p.sold??0);
  if(available <= 0) continue;

  const deduct = Math.min(available, remainingQty);

  p.sold = Number(p.sold??0) + deduct;

  totalCostUsed += deduct * Number(p.cost);

  breakdown.push({
    batch: p.batch,
    qty: deduct,
    cost: p.cost
  });

  remainingQty -= deduct;

  if(remainingQty <= 0) break;
}

window.saveStock?.();

return {
  costUsed: totalCostUsed,
  breakdown
};
}   
  


/* ===========================================================
   ADD SALE ENTRY  (ASYNC FIXED)
=========================================================== */
async function addSaleEntry({
  date,
  type,
  product,
  qty,
  price,
  status,
  paymentMode,
  creditMode,
  customer,
  phone
}){

  qty=Number(qty);
  price=Number(price);
  status = status || "Paid";

const isPaid =
  String(status).toLowerCase() === "paid";

  if(!type||!product||qty<=0||price<=0)
    return;
  if(!isPaid){let creditPhone=String(phone||"").replace(/\D/g,"");if(creditPhone.length>10&&creditPhone.startsWith("91"))creditPhone=creditPhone.slice(-10);if(creditPhone.length===11&&creditPhone.startsWith("0"))creditPhone=creditPhone.slice(1);if(!String(customer||"").trim()||creditPhone.length!==10){alert("Credit sale కోసం కస్టమర్ పేరు మరియు సరైన 10 అంకెల మొబైల్ నంబర్ తప్పనిసరి.");return;}}

  if(!Number.isSafeInteger(qty)||!Number.isFinite(price))return alert("Enter valid product details.");
  if(!window.gstEngine?.settingsReady())return alert(window.KSLanguage?.phrase("Tax settings unavailable. Reload before selling.")||"Tax settings unavailable. Reload before selling.");
  const owner=window.auth?.currentUser?.uid;
  const sameShop=()=>owner===window.auth?.currentUser?.uid && window.__cloudReady;
  const remainingBatches=(window.stock||[]).filter(p=>p.type===type&&p.name===product&&Number(p.qty)>Number(p.sold??0))
    .sort((a,b)=>Number((a.batch||"B0").slice(1))-Number((b.batch||"B0").slice(1)));
  const stockProduct=remainingBatches[0];
  let tax;
  try{
    const gstRate=window.gstEngine.rateForBatches(remainingBatches,qty);
    tax=window.gstEngine.calculateSale(window.gstEngine.lineAmount(price,qty),gstRate,window.gstSettings.supplyType,stockProduct?.gstCategory);
  }catch(e){return alert(e.message);}
  // Validation must finish before any inventory mutation.
  const deductResult=deductStockFIFO(type,product,qty);
  if(deductResult?.error)return alert(deductResult.error);

  const total=tax.total;

  const profitValue=
    isPaid
      ? window.KSMoney.round(tax.taxableValue-Number(deductResult.costUsed))
      : 0;

  const saleObj={
    currency:window.KSMoney.code,

    id:uid("sale"),
    date:date||todayDate(),
    time:getCurrentTime12hr(),

    type,
    product,
    qty,
    price,
    subtotal:tax.taxableValue,
    total,
    taxName:tax.taxName,
    taxId:tax.taxId,
    gstCategory:stockProduct?.gstCategory||"taxable",
    gstRate:tax.rate||0,
    gstAmount:tax.gstAmount||0,
    cgst:tax.cgst||0,
    sgst:tax.sgst||0,
    igst:tax.igst||0,
    supplyType:tax.supplyType||window.gstSettings?.supplyType||"intra",
    priceMode:tax.priceMode||window.gstSettings?.priceMode||"inclusive",
    hsn:stockProduct?.hsn||"",

    profit:profitValue,
    cost:deductResult.costUsed,
     batchBreakdown: deductResult.breakdown || [],

    status:isPaid?"Paid":"Credit",
    fromCredit:!isPaid,

    paymentMode:isPaid?(paymentMode||"Cash"):null,
    creditMode:!isPaid?(creditMode||"Cash"):null,

    customer:customer||"",
    phone:phone||"",

    collectionLogged:false,
     ledgerPosted:false
  };

  window.sales=window.sales||[];
  if(!isPaid&&window.creditBookAddSale&&!window.creditBookAddSale(saleObj))return;
  window.sales.push(saleObj);


/* SAVE AND POST A PAID SALE */

// Save the sale even if one of the following external writes fails.
window.saveSales();
if(isPaid){
  const profit=Number(profitValue);
  const investmentReturn=Number(deductResult.costUsed);
  try{
    if(profit!==0){
      if(!await updateLedgerField("salesProfit",profit))throw new Error("Profit posting failed");
    }
    if(!sameShop())return;
    if(investmentReturn>0 && !await updateLedgerField("salesInvestmentReturn",investmentReturn))throw new Error("Cost posting failed");
    if(!sameShop())return;
    if(saleObj.gstAmount>0 && !await updateLedgerField("gstCollected",saleObj.gstAmount))throw new Error("Tax posting failed");
    saleObj.ledgerPosted=true;
  }catch(err){
    console.warn("Ledger update failed",err);
    if(sameShop())window.gstEngine.warnLedgerFailure();
  }
  if(!sameShop())return;
  const details=
    `${product} — Qty ${qty} × ${window.KSMoney.format(price)} = ${window.KSMoney.format(total)}`+(saleObj.gstAmount>0?` · ${saleObj.taxName} ${saleObj.gstRate}% ${window.KSMoney.format(saleObj.gstAmount)}`:"")+
    ` (${saleObj.paymentMode})`+(customer?` — ${customer}`:"");
  try{
    saleObj.collectionLogged=Boolean(await window.addCollectionEntry?.(
      "Sale Collection",details,total,saleObj.paymentMode,"paid-sale:"+saleObj.id
    ));
  }catch(err){
    console.warn("Collection update failed",err);
    if(sameShop())window.gstEngine.warnLedgerFailure();
  }
  if(!sameShop())return;
  const current=(window.sales||[]).find(row=>row.id===saleObj.id);
  if(current){
    current.ledgerPosted=saleObj.ledgerPosted;
    current.collectionLogged=saleObj.collectionLogged;
    window.saveSales();
  }
}

  window.dispatchEvent(
    new Event("ledger-updated")
  );

}
window.addSaleEntry=addSaleEntry;



/* ===========================================================
   CREDIT COLLECTION  (ASYNC FIXED)
=========================================================== */
async function collectCreditSale(id){

  const s=(window.sales||[]).find(x=>x.id===id);
  if(!s) return;
  if(s.creditPaymentInProgress)return;
  if(String(s.status).toLowerCase()!=="credit")
    return alert("இந்த Credit Sale ஏற்கனவே முழுமையாக செலுத்தப்பட்டுள்ளது.");

  const total=window.KSMoney.round(Number(s.total)||0);
  const khataEntry=(window.creditBookEntries||[]).find(e=>e.saleId===s.id);
  const paidBefore=Math.min(total,Math.max(
    Number(s.creditPaidAmount)||0,
    Number(khataEntry?.paidAmount)||0
  ));
  const outstanding=window.KSMoney.round(total-paidBefore);
  if(total<=0||outstanding<=0){
    alert("இந்த Sale-க்கு Outstanding Amount இல்லை.");
    return;
  }
  if(!window.auth?.currentUser||!window.__cloudReady){
    alert("Cloud connection தயாராக இல்லை. Payment பதிவு செய்யப்படவில்லை. மீண்டும் முயற்சிக்கவும்.");
    return;
  }
  if(typeof window.creditBookMarkSalePaid!=="function"||typeof window.addCollectionEntry!=="function"){
    alert("Credit Book / Collection module தயாராக இல்லை. Payment பதிவு செய்யப்படவில்லை.");
    return;
  }

  const owner=window.auth.currentUser;
  const active=()=>window.auth?.currentUser===owner && window.__cloudReady;
  const payMode=prompt("Payment Mode? (Cash / UPI)","Cash");
  if(!payMode)return;
  const normalizedMode=String(payMode).trim().toLowerCase();
  if(!["cash","upi"].includes(normalizedMode)){
    alert("Cash లేదా UPI మాత్రమే ఎంచుకోండి.");
    return;
  }
  const mode=normalizedMode==="upi"?"UPI":"Cash";
  if(!confirm(`Outstanding ${window.KSMoney.format(outstanding)} మాత్రమే ${mode} ద్వారా స్వీకరించాలా?\nమొత్తం Sale: ${window.KSMoney.format(total)}\nఇప్పటికే చెల్లించినది: ${window.KSMoney.format(paidBefore)}`))
    return;

  const paymentId=window.uid?.("creditpay")||("creditpay_"+Date.now()+"_"+Math.random().toString(36).slice(2,9));
  const nextPaid=window.KSMoney.round(paidBefore+outstanding);
  const settled=nextPaid>=total;
  s.creditPaymentInProgress=true;
  if(!window.creditBookMarkSalePaid(s.id,mode,outstanding,paymentId)){
    s.creditPaymentInProgress=false;
    alert("Customer Khataలో Payment నమోదు కాలేదు. Sales లేదా Collectionలో మార్పు చేయలేదు.");
    return;
  }

  s.creditPaidAmount=nextPaid;
  s.fromCredit=true;
  s.status=settled?"Paid":"Credit";
  s.paymentMode=mode;
  s.lastCreditPaymentId=paymentId;
  s.lastCreditPaymentDate=window.todayDate?.()||new Date().toISOString().slice(0,10);
  s.profit=window.KSMoney.round(Number(s.subtotal??(s.total-(s.gstAmount||0)))-Number(s.cost||0));

  try{
    const logged=await window.addCollectionEntry(
      "Sale Credit Payment",
      `${s.product} — Sale ID: ${s.id} — Payment ID: ${paymentId} — Received ${window.KSMoney.format(outstanding)} — Remaining ${window.KSMoney.format(Math.max(0,total-nextPaid))} (${mode})`,
      outstanding,
      mode,
      paymentId
    );
    if(!active())return;
    if(!logged)throw new Error("Collection entry was not accepted.");
  }catch(err){
    if(!active())return;
    // The Khata payment is already saved; do not pretend the collection mirror succeeded.
    console.error("Credit payment collection mirror failed",err);
    alert("Khata Payment నమోదు అయింది, కానీ Daily Collection mirror విఫలమైంది. ఈ Paymentను మళ్లీ collect చేయవద్దు. Sync పరిశీలించాలి.");
    s.creditPaymentInProgress=false;
    window.saveSales?.();
    return;
  }

  const ledgerPosted=typeof window.postCreditPaymentToLedger==="function"&&await window.postCreditPaymentToLedger({paymentId,paymentDate:s.lastCreditPaymentDate,allocations:[{saleId:s.id,amount:outstanding,priorPaid:paidBefore}]});
  if(!active())return;
  s.lastCreditLedgerPosted=Boolean(ledgerPosted);
  if(!ledgerPosted)alert("Payment Khataలో నమోదు అయింది; Daily Ledger posting pending. Paymentను మళ్లీ collect చేయవద్దు.");

  s.creditPaymentInProgress=false;
  window.saveSales?.();
  window.dispatchEvent(new Event("ledger-updated"));
  alert(settled
    ?"Credit Sale పూర్తిగా చెల్లించబడింది."
    :`Partial Payment నమోదు అయింది. ఇంకా ${window.KSMoney.format(Math.max(0,total-nextPaid))} బాకీ ఉంది.`);
  window.creditBookNotifyPendingBalances?.(s.creditCustomerId||s.customerId||null);
}
window.collectCreditSale=collectCreditSale;



/* ===========================================================
   SALES PENDING CREDIT SUMMARY
   This is intentionally independent of the active table filters
   and of manual/opening balances in the separate Customer Khata.
=========================================================== */
function calculatePendingCreditTotal(salesList){
  const units = window.KSMoney.minor;
  return (Array.isArray(salesList) ? salesList : []).reduce((sum, sale) => {
    if(String(sale?.status || "").trim().toLowerCase() !== "credit") return sum;
    const total = Number(sale?.total);
    if(!Number.isFinite(total) || total <= 0) return sum;
    const paidRaw = Number(sale?.creditPaidAmount ?? 0);
    const paid = Number.isFinite(paidRaw) ? Math.max(0, Math.min(total, paidRaw)) : 0;
    const dueUnits = Math.max(0, units(total) - units(paid));
    return sum + dueUnits;
  }, 0) / window.KSMoney.scale;
}
window.calculatePendingCreditTotal = calculatePendingCreditTotal;


/* ===========================================================
   RENDER SALES
=========================================================== */
function renderSales(){

  const tbody=
    document.querySelector("#salesTable tbody");

  if(!tbody) return;

  const filterType=
    document.getElementById("saleType")?.value||"all";

  const filterDate=
    document.getElementById("saleDate")?.value||"";

  const view=
    document.getElementById("saleView")?.value||"all";

  let list=[...(window.sales||[])];

  if(filterType!=="all")
    list=list.filter(s=>s.type===filterType);

  if(filterDate)
    list=list.filter(s=>s.date===filterDate);

  if(view==="cash" || view==="upi")
    list=list.filter(s=>s.status==="Paid" && !s.fromCredit &&
      String(s.paymentMode||"Cash").trim().toLowerCase()===view);

  if(view==="credit-pending")
    list=list.filter(s=>s.status==="Credit");

  if(view==="credit-paid")
    list=list.filter(s=>
      s.status==="Paid"&&s.fromCredit
    );

  let totalSum=0;
  let profitSum=0;
  let gstSum=0;

  tbody.innerHTML=list.map(s=>{

    totalSum+=Number(s.total||0);
    gstSum+=Number(s.gstAmount||0);

    // Older Khata settlements left the sale profit at zero. Derive it for
    // display only. The installments themselves already posted to the ledger.
    const shownProfit=s.status==="Paid" && s.fromCredit && s.cost!=null &&
      Number(s.creditPaidAmount)>=Number(s.total)
      ? window.KSMoney.round(Number(s.subtotal??(s.total-(s.gstAmount||0)))-Number(s.cost))
      : Number(s.profit||0);
    if(s.status==="Paid")profitSum+=shownProfit;

    const mode=
      s.status==="Paid"
        ?(s.paymentMode||"")
        :(s.creditMode||"");

    const statusHTML=
      s.status==="Credit"
        ? `<span class="status-credit">
             Credit · ${window.KSMoney.format(calculatePendingCreditTotal([s]))}
           </span>
           <button class="small-btn"
           style="background:#16a34a;color:white;padding:3px 8px;font-size:11px"
           onclick="collectCreditSale('${s.id}')">
           Collect
           </button>`
        : `<span class="status-paid">
             Paid (${escSales(mode)})
           </span>`;

    return `
      <tr>
        <td>${escSales(s.date)}<br><small>${escSales(s.time||"")}</small></td>
        <td>${escSales(s.type)}</td>
        <td>${escSales(s.subcategory||"-")}</td>
        <td>${escSales(s.product||"-")}</td>
        <td>${Number(s.qty)||0}</td>
        <td>${window.KSMoney.format(Number(s.price)||0)}</td>
        <td>${window.KSMoney.format(Number(s.total)||0)}</td>
        <td>${window.KSMoney.format(Number(s.gstAmount||0))}</td>
        <td>${window.KSMoney.format(shownProfit)}</td>
        <td>${statusHTML}</td>
        <td><button type="button" class="invoice-row-btn" onclick="openSaleInvoice('${escSales(s.id)}')">🧾 Print Bill</button></td>
      </tr>`;
  }).join("");

  const totalEl=document.getElementById("salesTotal");
  const gstEl=document.getElementById("gstTotal");
  const profitEl=document.getElementById("profitTotal");
  const pendingCreditEl=document.getElementById("pendingCreditTotal");
  const pendingCreditTotal=calculatePendingCreditTotal(window.sales);

  if(totalEl) totalEl.textContent=window.KSMoney.fixed(totalSum);
  if(gstEl) gstEl.textContent=window.KSMoney.fixed(gstSum);
  if(profitEl) profitEl.textContent=window.KSMoney.fixed(profitSum);
  if(pendingCreditEl) pendingCreditEl.textContent=window.KSMoney.fixed(pendingCreditTotal);

}
window.renderSales=renderSales;



/* ===========================================================
   FILTER EVENTS
=========================================================== */
document.getElementById("saleType")
?.addEventListener("change",renderSales);

document.getElementById("saleDate")
?.addEventListener("change",renderSales);

document.getElementById("saleView")
?.addEventListener("change",renderSales);

document.getElementById("filterSalesBtn")
?.addEventListener("click",renderSales);



