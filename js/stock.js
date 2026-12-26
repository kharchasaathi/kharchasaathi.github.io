/* ==========================================================
   stock.js — PRO FIFO REBUILD (SAFE PATCHED)

   ✔ Safe Data Migration
   ✔ Stable ProductId
   ✔ True Batch Increment
   ✔ Strict FIFO Deduct
   ✔ Old Data Compatible
   ✔ Bugs Fixed (No Feature Removed)
========================================================== */

const $  = s => document.querySelector(s);
const num = v => isNaN(Number(v)) ? 0 : Number(v);

const toDisp = d =>
(typeof window.toDisplay === "function"
 ? toDisplay(d)
 : d);


/* ==========================================================
   SAFE DATA MIGRATION
========================================================== */

function migrateStockStructure(){

window.stock = window.stock || [];

window.stock.forEach(p=>{

if(!p.productId){
p.productId =
p.type.replace(/\s+/g,"").toUpperCase() +
"-" +
p.name.replace(/\s+/g,"").toUpperCase();
}

if(!p.batch){
p.batch="B01";
}

if(typeof p.sold !== "number"){
p.sold=0;
}

if(!Array.isArray(p.history)){
p.history=[{
date:p.date||todayDate(),
qty:p.qty,
cost:p.cost
}];
}

});

}

window.addEventListener("cloud-data-loaded", migrateStockStructure);
window.addEventListener("load", migrateStockStructure);


/* ==========================================================
   PRODUCT ID
========================================================== */

function generateProductId(type,subcategory,name){
return [type,subcategory,name].map(v=>String(v||"").replace(/\s+/g,"").toUpperCase()).join("-");
}


/* ==========================================================
   BATCH GENERATOR
========================================================== */

function generateBatch(productId){

const existing =
(window.stock||[])
.filter(p=>p.productId===productId);

if(!existing.length) return "B01";

const numbers =
existing.map(p=>
Number((p.batch||"B01").replace("B",""))
);

const next =
Math.max(...numbers)+1;

return "B"+String(next).padStart(2,"0");

}


/* ==========================================================
   SAVE STOCK
========================================================== */

window.saveStock=function(){

if(typeof cloudSaveDebounced==="function"){
cloudSaveDebounced("stock", window.stock || []);
}

window.dispatchEvent(
new Event("cloud-data-loaded")
);

};


/* ==========================================================
   ADD STOCK — GST METADATA SAFE
========================================================== */
$("#addStockBtn")?.addEventListener("click",()=>{
let date=$("#pdate").value||todayDate();
date=toInternalIfNeeded(date);
const type=$("#ptype").value.trim();
const subcategory=$("#psubcategory")?.value.trim()||"";
const name=$("#pname").value.trim();
const qty=num($("#pqty").value);
const cost=num($("#pcost").value);
if(!type||!name||qty<=0||cost<=0||!window.KSMoney.valid(cost))return alert("Enter valid product details.");
const enabled=window.gstEngine?.active();
const gstCategory=enabled?($("#gstProductCategory")?.value||"taxable"):"taxable";
const rateText=enabled&&gstCategory==="taxable"?$("#gstProductRate").value.trim():"";
let gstRate=null;
try{if(rateText)gstRate=window.gstEngine.parseRate(rateText);}
catch(e){alert(e.message);$("#gstProductRate").focus();return;}
const hsn=enabled?$("#gstProductHsn").value.trim():"";
window.stock=window.stock||[];
const productId=generateProductId(type,subcategory,name);
const batch=generateBatch(productId);
window.stock.push({
currency:window.KSMoney.code,
id:uid("stk"),productId,batch,type,subcategory,name,date,qty,sold:0,cost,
gstRate,hsn,gstCategory,
limit:num($("#globalLimit").value||2),reorderQty:1,
history:[{date,qty,cost}]
});
window.saveStock();
renderStock?.();window.renderUniversalBar?.();
$("#pname").value="";$("#pqty").value="";$("#pcost").value="";
if($("#gstProductRate"))$("#gstProductRate").value="";
if($("#gstProductHsn"))$("#gstProductHsn").value="";
if($("#gstProductCategory"))$("#gstProductCategory").value="taxable";
});
/* ==========================================================
   FIFO HELPER
========================================================== */

function getFifoBatches(productId){

return (window.stock||[])
.filter(p=>p.productId===productId)
.sort((a,b)=>
Number((a.batch||"B01").replace("B","")) -
Number((b.batch||"B01").replace("B",""))
);

}


/* ==========================================================
   STRICT FIFO DEDUCT
========================================================== */

function deductFIFO(productId,qty){

const fifoList=getFifoBatches(productId);

  qty=Number(qty);
  if(!Number.isSafeInteger(qty)||qty<=0)return {error:"Enter a positive whole quantity."};
  const numeric=n=>(typeof n==="number"||typeof n==="string"&&n.trim()!=="")&&Number.isFinite(Number(n))&&Number(n)>=0;
  if(fifoList.some(b=>![b.qty,b.sold??0,b.cost].every(numeric)||
     !Number.isSafeInteger(Number(b.qty))||!Number.isSafeInteger(Number(b.sold??0))||Number(b.sold??0)>Number(b.qty)))
    return {error:"Check the purchase batch quantities and costs."};
  if(fifoList.reduce((sum,b)=>sum+(Number(b.qty)-Number(b.sold??0)),0)<qty)
    return {error:"Not enough stock."};
let remaining=qty;
let totalCostUsed=0;
let breakdown=[];

for(let batch of fifoList){

const available=
num(batch.qty)-num(batch.sold??0);

if(available<=0) continue;

const deduct=Math.min(available,remaining);

batch.sold=num(batch.sold??0)+deduct;
totalCostUsed+=deduct*num(batch.cost);
breakdown.push({batch:batch.batch,qty:deduct,cost:num(batch.cost)});

remaining-=deduct;

if(remaining<=0) break;

}

if(remaining>0){
return {error:"Not enough stock."};
}

window.saveStock?.();

return {
costUsed:totalCostUsed,
breakdown
};

}


/* ==========================================================
   WANTING CHECK
========================================================== */

function checkProductWanting(productId){

const batches=getFifoBatches(productId);

const totalRemain=
batches.reduce(
(sum,p)=>sum+(num(p.qty)-num(p.sold)),
0
);

if(totalRemain>0) return;

const sample=batches[0];
if(!sample) return;

window.wanting=window.wanting||[];

const exists=
window.wanting.find(
w =>
w.type===sample.type &&
w.name===sample.name
);

if(!exists){

window.wanting.push({

id:uid("want"),
type:sample.type,
name:sample.name,
qty:sample.reorderQty||1,
date:todayDate()

});

window.saveWanting?.();

}

}


/* ==========================================================
   QUICK SALE
========================================================== */


/* TAP-BASED STOCK SALE FLOW */
let activeStockSale=null;
function estimateFifoCost(productId,qty){
let remaining=qty,totalCost=0;
for(const batch of getFifoBatches(productId)){
const available=num(batch.qty)-num(batch.sold);if(available<=0)continue;
const take=Math.min(available,remaining);totalCost+=take*num(batch.cost);remaining-=take;if(remaining<=0)break;
}
return remaining>0?{error:"Not enough stock."}:{costUsed:totalCost};
}
function openStockSale(id,mode){
const selected=(window.stock||[]).find(x=>x.id===id);if(!selected)return;
// A search can match a later batch. Always preview the batch FIFO will deduct.
const batches=getFifoBatches(selected.productId);
const item=batches.find(p=>num(p.qty)>num(p.sold));if(!item)return alert("No stock left.");
const totalRemain=batches.reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);
if(totalRemain<=0)return alert("No stock left.");
activeStockSale={id:item.id,mode:mode==="Credit"?"Credit":"Paid",paymentMode:""};
const modal=document.getElementById("stockSaleModal");if(!modal)return alert("Sale screen unavailable. Refresh and try again.");
document.getElementById("stockSaleMeta").innerHTML="<strong>"+escapeStockText(item.name)+"</strong><br>"+escapeStockText(item.type)+" · "+escapeStockText(item.subcategory||"No subcategory")+"<br>Available quantity: <strong>"+totalRemain+"</strong>";
document.getElementById("stockSaleQty").value="1";document.getElementById("stockSaleQty").max=String(totalRemain);
document.getElementById("stockSalePrice").value="";document.getElementById("stockSaleCustomer").value="";document.getElementById("stockSalePhone").value="";
document.getElementById("stockSaleEntry").hidden=false;document.getElementById("stockSaleReview").hidden=true;
document.getElementById("stockSalePaymentBlock").hidden=activeStockSale.mode==="Credit";
document.getElementById("stockSaleCreditFields").hidden=activeStockSale.mode!=="Credit";
const reviewBtn=document.getElementById("stockSaleReviewBtn");if(reviewBtn){reviewBtn.hidden=activeStockSale.mode!=="Credit";reviewBtn.textContent="Review Credit Sale";}
if(!window.gstEngine?.settingsReady()){
  activeStockSale=null;
  return alert(window.KSLanguage?.phrase("Tax settings unavailable. Reload before selling.")||"Tax settings unavailable. Reload before selling.");
}
const taxable=window.gstEngine.active()&&(!item.gstCategory||item.gstCategory==="taxable");
$("#stockSaleSupplyWrap").hidden=!taxable||window.gstSettings.supplyType==="single";
$("#stockSaleSupplyType").value=window.gstSettings.supplyType;
$("#saleRateWrap").hidden=!taxable;
$("#gstCustomRate").value="";
try{
  $("#gstCustomRate").placeholder=String(window.gstEngine.rateForProduct(item));
}catch(e){activeStockSale=null;return alert(e.message);}
activeStockSale.owner=window.auth?.currentUser?.uid;
activeStockSale.taxConfig=JSON.stringify(window.gstSettings);
activeStockSale.itemTax=JSON.stringify([item.gstCategory,item.gstRate,item.hsn]);
updateTaxPreview();
document.querySelectorAll("[data-stock-payment]").forEach(btn=>btn.setAttribute("aria-pressed","false"));
modal.hidden=false;modal.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";
}
window.openStockSale=openStockSale;
function closeStockSale(){const modal=document.getElementById("stockSaleModal");if(modal){modal.hidden=true;modal.setAttribute("aria-hidden","true");}document.body.style.overflow="";activeStockSale=null;}
window.closeStockSale=closeStockSale;
document.addEventListener("click",e=>{
const target=e.target.closest?.("button");
if(!target)return;
const paymentButton=target.closest("[data-stock-payment]");
if(paymentButton&&activeStockSale&&activeStockSale.mode==="Paid"){
activeStockSale.paymentMode=paymentButton.dataset.stockPayment;
document.querySelectorAll("[data-stock-payment]").forEach(item=>item.setAttribute("aria-pressed",String(item===paymentButton)));
reviewStockSale();return;
}
const actionButton=target.closest("[data-stock-action]");
if(actionButton){const id=actionButton.dataset.stockId,action=actionButton.dataset.stockAction;if(!id)return;
if(action==="history")showStockHistory(id);else if(action==="sell")stockQuickSale(id,"Paid");else if(action==="credit")stockQuickSale(id,"Credit");return;}
const toggleButton=target.closest("[data-stock-toggle]");
if(toggleButton)toggleStockGroup(Number(toggleButton.dataset.stockToggle));
});
function normCreditPhone(value){let d=String(value||"").replace(/\D/g,"");if(d.length>10&&d.startsWith("91"))d=d.slice(-10);if(d.length===11&&d.startsWith("0"))d=d.slice(1);return d;}
function saleTax(item,qty,price){
  const api=window.gstEngine;
  const override=$("#saleRateWrap").hidden?"":$("#gstCustomRate").value.trim();
  const rate=api.rateForBatches(getFifoBatches(item.productId),qty,override);
  return api.calculateSale(api.lineAmount(price,qty),rate,$("#stockSaleSupplyType").value,item.gstCategory);
}
function updateTaxPreview(){
  const box=$("#stockSaleGstPreview");
  if(!box||!activeStockSale)return;
  const item=(window.stock||[]).find(x=>x.id===activeStockSale.id);
  box.hidden=!item||!window.gstEngine.active();
  if(box.hidden)return;
  const price=num($("#stockSalePrice").value),qty=num($("#stockSaleQty").value);
  try{
    const tax=saleTax(item,qty,price);
    box.textContent=price>0&&qty>0?window.gstEngine.preview(tax):window.gstEngine.taxLabel(tax)+" "+tax.rate+"%";
  }catch(e){box.textContent=e.message;}
}
for(const id of ["stockSalePrice","stockSaleQty","gstCustomRate","stockSaleSupplyType"]){
  document.getElementById(id)?.addEventListener("input",updateTaxPreview);
}
window.addEventListener("ks-language-changed",updateTaxPreview);
function stockTaxChanged(item){
  return getFifoBatches(item.productId).find(p=>num(p.qty)>num(p.sold))?.id!==item.id ||
    activeStockSale.owner!==window.auth?.currentUser?.uid ||
    !window.gstEngine.settingsReady() ||
    activeStockSale.taxConfig!==JSON.stringify(window.gstSettings) ||
    activeStockSale.itemTax!==JSON.stringify([item.gstCategory,item.gstRate,item.hsn]);
}
function staleSale(){
  closeStockSale();
  alert(window.KSLanguage?.phrase("Tax settings changed. Review the sale again.")||"Tax settings changed. Review the sale again.");
}
function reviewStockSale(){
if(!activeStockSale)return;
const item=(window.stock||[]).find(x=>x.id===activeStockSale.id);
if(!item)return closeStockSale();
const qty=num(document.getElementById("stockSaleQty").value);
const price=num(document.getElementById("stockSalePrice").value);
const available=getFifoBatches(item.productId).reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);
if(!Number.isInteger(qty)||qty<=0||qty>available)return alert("Enter a valid quantity (available: "+available+").");
if(!Number.isFinite(price)||price<=0)return alert("Enter a valid selling price.");
if(activeStockSale.mode==="Paid"&&!activeStockSale.paymentMode)return alert("Please tap Cash or UPI.");
if(activeStockSale.mode==="Credit"&&(!document.getElementById("stockSaleCustomer").value.trim()||normCreditPhone(document.getElementById("stockSalePhone").value).length!==10))return alert("Credit sale కోసం కస్టమర్ పేరు మరియు సరైన 10 అంకెల మొబైల్ నంబర్ తప్పనిసరి.");
const estimate=estimateFifoCost(item.productId,qty);if(estimate.error)return alert(estimate.error);
if(stockTaxChanged(item))return staleSale();
let tax;
try{tax=saleTax(item,qty,price);}catch(e){return alert(e.message);}
activeStockSale.qty=qty;activeStockSale.price=price;activeStockSale.customer=document.getElementById("stockSaleCustomer").value.trim();activeStockSale.phone=document.getElementById("stockSalePhone").value.trim();activeStockSale.estimatedCost=estimate.costUsed;activeStockSale.gst=tax;activeStockSale.supplyType=tax.supplyType;
const isTaxed=window.gstEngine.active();
const profit=tax.taxableValue-estimate.costUsed;
let review="<strong>Product:</strong> "+escapeStockText(item.name)+"<br><strong>Quantity:</strong> "+qty+"<br><strong>Price entered / unit:</strong> "+window.KSMoney.format(price)+"<br><strong>Before tax:</strong> "+window.KSMoney.format(tax.taxableValue)+"<br>";
if(isTaxed){
const label=escapeStockText(window.gstEngine.taxLabel(tax));
review+="<bdi>"+label+"</bdi> ("+tax.rate+"%) <strong>"+window.KSMoney.format(tax.gstAmount)+"</strong><br>";
if(tax.supplyType==="intra"&&tax.gstAmount>0)
  review+="<strong>Two equal parts</strong> "+window.KSMoney.format(tax.cgst)+" + "+window.KSMoney.format(tax.sgst)+"<br>";
}
review+="<strong>Customer total:</strong> "+window.KSMoney.format(tax.total)+"<br><strong>FIFO stock cost:</strong> "+window.KSMoney.format(estimate.costUsed)+"<br>";
if(activeStockSale.mode==="Paid")review+="<strong>Estimated profit (before other expenses):</strong> "+window.KSMoney.format(profit)+"<br>";
review+="<strong>Payment:</strong> "+(activeStockSale.mode==="Credit"?"Credit":activeStockSale.paymentMode);
if(activeStockSale.customer)review+="<br><strong>Customer:</strong> "+escapeStockText(activeStockSale.customer);
document.getElementById("stockSaleReviewDetails").innerHTML=review;
document.getElementById("stockSaleEntry").hidden=true;document.getElementById("stockSaleReview").hidden=false;
}
window.reviewStockSale=reviewStockSale;
function backToStockSale(){if(activeStockSale)activeStockSale.gst=null;document.getElementById("stockSaleEntry").hidden=false;document.getElementById("stockSaleReview").hidden=true;}
window.backToStockSale=backToStockSale;
async function confirmStockSale(){
if(!activeStockSale?.gst||$("#stockSaleReview").hidden||$("#stockSaleConfirmBtn").disabled)return;
const state={...activeStockSale},item=(window.stock||[]).find(x=>x.id===state.id);
if(!item)return closeStockSale();
if(stockTaxChanged(item))return staleSale();
const latest=getFifoBatches(item.productId).reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);
if(state.qty>latest)return alert("Stock changed. Please review the sale again.");
// Stock may have changed on another device between review and confirmation.
try{
  const current=saleTax(item,state.qty,state.price);
  if(current.rate!==state.gst.rate || current.supplyType!==state.gst.supplyType ||
     current.taxId!==state.gst.taxId || estimateFifoCost(item.productId,state.qty).costUsed!==state.estimatedCost)
    return staleSale();
}catch(e){closeStockSale();return alert(e.message);}
const btn=document.getElementById("stockSaleConfirmBtn");btn.disabled=true;btn.textContent="Saving…";
try{
const deducted=deductFIFO(item.productId,state.qty);if(deducted?.error)throw new Error(deducted.error);
const cost=deducted.costUsed;
checkProductWanting(item.productId);
const tax=state.gst;
const isPaid=state.mode==="Paid";
const profit=isPaid?window.KSMoney.round(tax.taxableValue-cost):0;
const sale={id:uid("sale"),currency:window.KSMoney.code,date:todayDate(),time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),type:item.type,subcategory:item.subcategory||"",product:[item.name,item.brand,item.model].filter(Boolean).join(" "),productId:item.productId,qty:state.qty,price:state.price,subtotal:tax.taxableValue,total:tax.total,profit,cost,batchBreakdown:deducted.breakdown||[],taxName:tax.taxName,taxId:tax.taxId,gstCategory:item.gstCategory||"taxable",gstRate:tax.rate||0,gstAmount:tax.gstAmount||0,cgst:tax.cgst||0,sgst:tax.sgst||0,igst:tax.igst||0,supplyType:tax.supplyType||state.supplyType||"intra",priceMode:tax.priceMode||window.gstSettings?.priceMode||"inclusive",hsn:item.hsn||"",status:isPaid?"Paid":"Credit",fromCredit:!isPaid,paymentMode:isPaid?state.paymentMode:null,creditMode:null,customer:state.customer||"",phone:state.phone||"",collectionLogged:false,ledgerPosted:false};
window.sales=window.sales||[];
if(!isPaid&&window.creditBookAddSale&&!window.creditBookAddSale(sale))throw new Error("Credit Book customer details are required.");
window.sales.push(sale);
window.saveSales?.();
if(isPaid){
  const sameShop=()=>window.auth?.currentUser?.uid===state.owner && window.__cloudReady;
  try{
    if(profit!==0 && !await updateLedgerField("salesProfit",profit))throw new Error("Profit posting failed");
    if(!sameShop())return closeStockSale();
    if(cost>0 && !await updateLedgerField("salesInvestmentReturn",cost))throw new Error("Cost posting failed");
    if(!sameShop())return closeStockSale();
    if(sale.gstAmount>0 && !await updateLedgerField("gstCollected",sale.gstAmount))throw new Error("Tax posting failed");
    sale.ledgerPosted=true;
  }catch(err){
    console.warn("Ledger update failed",err);
    if(sameShop())window.gstEngine.warnLedgerFailure();
  }
  if(!sameShop())return closeStockSale();
  const details=item.name+" — Qty "+state.qty+" × "+window.KSMoney.format(state.price)+" = "+window.KSMoney.format(tax.total)+" ("+sale.paymentMode+")"+(sale.gstAmount>0?" · "+sale.taxName+" "+sale.gstRate+"% "+window.KSMoney.format(sale.gstAmount):"");
  try{
    sale.collectionLogged=Boolean(await window.addCollectionEntry?.("Stock Sale Collection",details,tax.total,sale.paymentMode,"paid-sale:"+sale.id,sale.date));
  }catch(err){
    console.warn("Collection update failed",err);
    if(sameShop())window.gstEngine.warnLedgerFailure();
  }
  if(!sameShop())return closeStockSale();
  // cloud-data-loaded normalizes dates by copying rows. Persist the results
  // on the current sale, without replacing newer data from other listeners.
  const current=(window.sales||[]).find(row=>row.id===sale.id);
  if(current){
    current.ledgerPosted=sale.ledgerPosted;
    current.collectionLogged=sale.collectionLogged;
  }
}
window.saveSales?.();renderStock();window.renderSales?.();window.renderCollection?.();window.dispatchEvent(new Event("ledger-updated"));window.renderUniversalBar?.();closeStockSale();
}catch(err){alert(err.message||"Sale could not be saved.");}
finally{const confirmBtn=document.getElementById("stockSaleConfirmBtn");if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent="Confirm Sale";}}
}
window.confirmStockSale=confirmStockSale;
async function stockQuickSale(id,mode){openStockSale(id,mode);}
window.stockQuickSale=stockQuickSale;function showStockHistory(id){

const p=(window.stock||[])
.find(x=>x.id===id);

if(!p||!p.history?.length){

alert("No purchase history available.");

return;

}

let msg=
`📦 ${p.name} (Batch ${p.batch})\n\n`;

let totalQty=0;
let totalCost=0;

p.history.forEach(h=>{

const qty=Number(h.qty)||0;
const cost=Number(h.cost)||0;

totalQty+=qty;
totalCost+=qty*cost;

msg+=
`${toDisp(h.date)} — ${qty} × ${window.KSMoney.format(cost)} = ${window.KSMoney.format(qty*cost)}\n`;

});

const avg=
totalQty
? totalCost/totalQty
:0;

msg+=
`\nTotal Batch Qty: ${totalQty}`+
`\nAverage Cost: ${window.KSMoney.format(avg)}`;

alert(msg);

}

window.showStockHistory=showStockHistory;


/* ==========================================================
   RENDER STOCK
========================================================== */


function escapeStockText(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
window.escapeStockText=escapeStockText;
function toggleStockGroup(index){
const row=document.querySelector('[data-stock-details="'+index+'"]'),button=document.querySelector('[data-stock-toggle="'+index+'"]');
if(!row||!button)return;row.hidden=!row.hidden;button.textContent=row.hidden?"View batches":"Hide batches";
}
window.toggleStockGroup=toggleStockGroup;
function renderStock(){
const tbody=$("#stockTable tbody");if(!tbody)return;
const filterType=$("#filterType")?.value||"all",searchTxt=($("#productSearch")?.value||"").toLowerCase().trim();
let data=(window.stock||[]).filter(p=>num(p.qty)-num(p.sold)>0);
if(filterType!=="all")data=data.filter(p=>p.type===filterType);
if(searchTxt)data=data.filter(p=>[p.name,p.type,p.subcategory,p.batch,p.brand,p.model].some(v=>String(v||"").toLowerCase().includes(searchTxt)));
const map=new Map();
data.forEach(p=>{const key=p.productId||[p.type||"",p.subcategory||"",p.name||""].join("::");if(!map.has(key))map.set(key,[]);map.get(key).push(p);});
const groups=[...map.entries()].map(entry=>({key:entry[0],batches:entry[1].sort((a,b)=>Number((a.batch||"B01").replace("B",""))-Number((b.batch||"B01").replace("B","")))})).sort((a,b)=>String(a.batches[0].name||"").localeCompare(String(b.batches[0].name||"")));
window.__stockGroups=groups;
if(!groups.length){tbody.innerHTML='<tr><td colspan="7" style="text-align:center;padding:22px;color:#64748b">No stock available for this filter.</td></tr>';updateStockInvestment();return;}
tbody.innerHTML=groups.map((group,index)=>{
const sample=group.batches[0],totalQty=group.batches.reduce((sum,p)=>sum+num(p.qty),0),sold=group.batches.reduce((sum,p)=>sum+num(p.sold),0),remain=totalQty-sold,active=group.batches.find(p=>num(p.qty)-num(p.sold)>0);
const batches=group.batches.map(p=>'<tr><td>'+escapeStockText(toDisp(p.date))+'</td><td>'+escapeStockText(p.batch||"B01")+'</td><td>'+num(p.qty)+'</td><td>'+num(p.sold)+'</td><td>'+(num(p.qty)-num(p.sold))+'</td><td>'+window.KSMoney.format(num(p.cost))+'</td><td>'+(num(p.qty)-num(p.sold)<=num(p.limit)?"⚠️":"—")+'</td><td><button class="small-btn" data-stock-action="history" data-stock-id="'+escapeStockText(p.id)+'">History</button></td></tr>').join("");
let actions='<button class="stock-group-toggle" data-stock-toggle="'+index+'" >View batches ('+group.batches.length+')</button>';
if(active)actions+=' <button type="button" class="small-btn" data-stock-action="sell" data-stock-id="'+escapeStockText(active.id)+'">Sell</button> <button type="button" class="small-btn" data-stock-action="credit" data-stock-id="'+escapeStockText(active.id)+'">Credit</button>';
return '<tr class="stock-summary-row"><td>'+escapeStockText(sample.type)+'</td><td><strong>'+escapeStockText(sample.name)+'</strong></td><td>'+escapeStockText(sample.subcategory||"—")+'</td><td>'+totalQty+'</td><td>'+sold+'</td><td><strong>'+remain+'</strong></td><td style="white-space:nowrap">'+actions+'</td></tr>'+
'<tr data-stock-details="'+index+'" hidden><td colspan="7"><div class="stock-batch-panel"><strong>Purchase batches — '+escapeStockText(sample.name)+'</strong><div style="overflow-x:auto;margin-top:8px"><table class="stock-batch-table"><thead><tr><th>Date</th><th>Batch</th><th>Qty</th><th>Sold</th><th>Remain</th><th>Cost / Unit</th><th>Alert</th><th>History</th></tr></thead><tbody>'+batches+'</tbody></table></div></div></td></tr>';
}).join("");
updateStockInvestment();
}


/* ==========================================================
   STOCK INVESTMENT
========================================================== */

function updateStockInvestment(){

const total=
(window.stock||[])
.reduce((sum,p)=>{

const remain=
num(p.qty)-num(p.sold);

if(remain<=0) return sum;

return sum+remain*num(p.cost);

},0);

const el=$("#stockInvValue");

if(el) el.textContent=window.KSMoney.format(total);

}


/* ==========================================================
   FILTER EVENTS
========================================================== */

$("#productSearch")
?.addEventListener("input",renderStock);

$("#filterType")
?.addEventListener("change",renderStock);


/* ==========================================================
   INIT
========================================================== */

window.addEventListener("load",()=>{

renderStock();

updateStockInvestment();

window.renderUniversalBar?.();

});
