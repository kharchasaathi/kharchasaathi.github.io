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
   ADD STOCK
========================================================== */

$("#addStockBtn")?.addEventListener("click",()=>{

let date=$("#pdate").value||todayDate();
date=toInternalIfNeeded(date);

const type=$("#ptype").value.trim();
const subcategory=$("#psubcategory")?.value.trim()||"";
const name=$("#pname").value.trim();
const qty=num($("#pqty").value);
const cost=num($("#pcost").value);

if(!type||!name||qty<=0||cost<=0)
return alert("Enter valid product details.");

window.stock=window.stock||[];

const productId=generateProductId(type,subcategory,name);
const batch=generateBatch(productId);

window.stock.push({

id:uid("stk"),
productId,
batch,

type,
subcategory,
name,
date,

qty,
sold:0,
cost,

limit:num($("#globalLimit").value||2),
reorderQty:1,

history:[{
date,
qty,
cost
}]

});

window.saveStock();

renderStock?.();
window.renderUniversalBar?.();

$("#pname").value="";
$("#pqty").value="";
$("#pcost").value="";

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

let remaining=qty;
let totalCostUsed=0;
let breakdown=[];

for(let batch of fifoList){

const available=
num(batch.qty)-num(batch.sold);

if(available<=0) continue;

const deduct=Math.min(available,remaining);

batch.sold+=deduct;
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
const item=(window.stock||[]).find(x=>x.id===id);if(!item)return;
const totalRemain=getFifoBatches(item.productId).reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);
if(totalRemain<=0)return alert("No stock left.");
activeStockSale={id:id,mode:mode==="Credit"?"Credit":"Paid",paymentMode:""};
const modal=document.getElementById("stockSaleModal");if(!modal)return alert("Sale screen unavailable. Refresh and try again.");
document.getElementById("stockSaleMeta").innerHTML="<strong>"+escapeStockText(item.name)+"</strong><br>"+escapeStockText(item.type)+" · "+escapeStockText(item.subcategory||"No subcategory")+"<br>Available quantity: <strong>"+totalRemain+"</strong>";
document.getElementById("stockSaleQty").value="1";document.getElementById("stockSaleQty").max=String(totalRemain);
document.getElementById("stockSalePrice").value="";document.getElementById("stockSaleCustomer").value="";document.getElementById("stockSalePhone").value="";
document.getElementById("stockSaleEntry").hidden=false;document.getElementById("stockSaleReview").hidden=true;
document.getElementById("stockSalePaymentBlock").hidden=activeStockSale.mode==="Credit";
document.getElementById("stockSaleCreditFields").hidden=activeStockSale.mode!=="Credit";
document.querySelectorAll("[data-stock-payment]").forEach(btn=>btn.setAttribute("aria-pressed","false"));
modal.hidden=false;modal.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";
}
window.openStockSale=openStockSale;
function closeStockSale(){const modal=document.getElementById("stockSaleModal");if(modal){modal.hidden=true;modal.setAttribute("aria-hidden","true");}document.body.style.overflow="";activeStockSale=null;}
window.closeStockSale=closeStockSale;
document.addEventListener("click",e=>{const btn=e.target.closest("[data-stock-payment]");if(!btn)return;if(activeStockSale)activeStockSale.paymentMode=btn.dataset.stockPayment;document.querySelectorAll("[data-stock-payment]").forEach(item=>item.setAttribute("aria-pressed",String(item===btn)));});
function reviewStockSale(){
if(!activeStockSale)return;const item=(window.stock||[]).find(x=>x.id===activeStockSale.id);if(!item)return closeStockSale();
const qty=num(document.getElementById("stockSaleQty").value),price=num(document.getElementById("stockSalePrice").value);
const available=getFifoBatches(item.productId).reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);
if(!Number.isInteger(qty)||qty<=0||qty>available)return alert("Enter a valid quantity (available: "+available+").");
if(!Number.isFinite(price)||price<=0)return alert("Enter a valid selling price.");
if(activeStockSale.mode==="Paid"&&!activeStockSale.paymentMode)return alert("Please tap Cash or UPI.");
const estimate=estimateFifoCost(item.productId,qty);if(estimate.error)return alert(estimate.error);
activeStockSale.qty=qty;activeStockSale.price=price;activeStockSale.customer=document.getElementById("stockSaleCustomer").value.trim();activeStockSale.phone=document.getElementById("stockSalePhone").value.trim();activeStockSale.estimatedCost=estimate.costUsed;
const total=qty*price,profit=total-estimate.costUsed,modeText=activeStockSale.mode==="Credit"?"Credit":activeStockSale.paymentMode;
let review="<strong>Product:</strong> "+escapeStockText(item.name)+"<br><strong>Quantity:</strong> "+qty+"<br><strong>Selling price:</strong> ₹"+price.toFixed(2)+" each<br><strong>Total:</strong> ₹"+total.toFixed(2)+"<br><strong>FIFO stock cost:</strong> ₹"+estimate.costUsed.toFixed(2)+"<br>";
if(activeStockSale.mode==="Paid")review+="<strong>Estimated profit:</strong> ₹"+profit.toFixed(2)+"<br>";
review+="<strong>Payment:</strong> "+modeText;if(activeStockSale.customer)review+="<br><strong>Customer:</strong> "+escapeStockText(activeStockSale.customer);
document.getElementById("stockSaleReviewDetails").innerHTML=review;document.getElementById("stockSaleEntry").hidden=true;document.getElementById("stockSaleReview").hidden=false;
}
window.reviewStockSale=reviewStockSale;
function backToStockSale(){document.getElementById("stockSaleEntry").hidden=false;document.getElementById("stockSaleReview").hidden=true;}
window.backToStockSale=backToStockSale;
async function confirmStockSale(){
if(!activeStockSale)return;const state={...activeStockSale},item=(window.stock||[]).find(x=>x.id===state.id);if(!item)return closeStockSale();
const latest=getFifoBatches(item.productId).reduce((sum,p)=>sum+num(p.qty)-num(p.sold),0);if(state.qty>latest)return alert("Stock changed. Please review the sale again.");
const btn=document.getElementById("stockSaleConfirmBtn");btn.disabled=true;btn.textContent="Saving…";
try{
const deducted=deductFIFO(item.productId,state.qty);if(deducted&&deducted.error)throw new Error(deducted.error);
const cost=deducted.costUsed;checkProductWanting(item.productId);const total=state.qty*state.price,isPaid=state.mode==="Paid",profit=isPaid?total-cost:0;
const sale={id:uid("sale"),date:todayDate(),time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),type:item.type,subcategory:item.subcategory||"",product:[item.name,item.brand,item.model].filter(Boolean).join(" "),productId:item.productId,qty:state.qty,price:state.price,total:total,profit:profit,cost:cost,batchBreakdown:deducted.breakdown||[],status:isPaid?"Paid":"Credit",fromCredit:!isPaid,paymentMode:isPaid?state.paymentMode:null,creditMode:null,customer:state.customer||"",phone:state.phone||"",collectionLogged:false,ledgerPosted:false};
window.sales=window.sales||[];window.sales.push(sale);window.saveSales&&window.saveSales();
if(isPaid&&!sale.ledgerPosted&&typeof updateLedgerField==="function"){try{if(profit>0)await updateLedgerField("salesProfit",profit);if(cost>0)await updateLedgerField("salesInvestmentReturn",cost);sale.ledgerPosted=true;}catch(err){console.warn("Ledger update failed",err);}}
if(isPaid){const details=item.name+" — Qty "+state.qty+" × ₹"+state.price+" = ₹"+total+" ("+state.paymentMode+")";window.addCollectionEntry&&window.addCollectionEntry("Stock Sale Collection",details,total,state.paymentMode);sale.collectionLogged=true;}
renderStock();window.renderSales&&window.renderSales();window.renderCollection&&window.renderCollection();window.dispatchEvent(new Event("ledger-updated"));window.renderUniversalBar&&window.renderUniversalBar();closeStockSale();
}catch(err){alert(err.message||"Sale could not be saved.");}
finally{const confirmBtn=document.getElementById("stockSaleConfirmBtn");if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent="Confirm Sale";}}
}
window.confirmStockSale=confirmStockSale;
async function stockQuickSale(id,mode){openStockSale(id,mode);}
window.stockQuickSale=stockQuickSale;/* ==========================================================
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
   ADD STOCK
========================================================== */

$("#addStockBtn")?.addEventListener("click",()=>{

let date=$("#pdate").value||todayDate();
date=toInternalIfNeeded(date);

const type=$("#ptype").value.trim();
const subcategory=$("#psubcategory")?.value.trim()||"";
const name=$("#pname").value.trim();
const qty=num($("#pqty").value);
const cost=num($("#pcost").value);

if(!type||!name||qty<=0||cost<=0)
return alert("Enter valid product details.");

window.stock=window.stock||[];

const productId=generateProductId(type,subcategory,name);
const batch=generateBatch(productId);

window.stock.push({

id:uid("stk"),
productId,
batch,

type,
subcategory,
name,
date,

qty,
sold:0,
cost,

limit:num($("#globalLimit").value||2),
reorderQty:1,

history:[{
date,
qty,
cost
}]

});

window.saveStock();

renderStock?.();
window.renderUniversalBar?.();

$("#pname").value="";
$("#pqty").value="";
$("#pcost").value="";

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

let remaining=qty;
let totalCostUsed=0;

for(let batch of fifoList){

const available=
num(batch.qty)-num(batch.sold);

if(available<=0) continue;

const deduct=Math.min(available,remaining);

batch.sold+=deduct;
totalCostUsed+=deduct*num(batch.cost);

remaining-=deduct;

if(remaining<=0) break;

}

if(remaining>0){
return {error:"Not enough stock."};
}

window.saveStock?.();

return {
costUsed:totalCostUsed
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

async function stockQuickSale(id,mode){

const batchItem=
(window.stock||[]).find(x=>x.id===id);

if(!batchItem) return;

const productId=batchItem.productId;

const fifoList=getFifoBatches(productId);

const totalRemain=
fifoList.reduce(
(sum,p)=>sum+(num(p.qty)-num(p.sold)),
0
);

if(totalRemain<=0)
return alert("No stock left.");

const qty=num(
prompt(`Enter Qty (Available: ${totalRemain})`)
);

if(!qty||qty>totalRemain) return;

const price=num(
prompt("Enter Selling Price ₹:")
);

if(!price) return;


let paymentMode="Cash";
let creditMode=null;

const payChoice=prompt(
"Select Payment Mode:\n1 - Cash\n2 - UPI"
);

if(payChoice==="2"){
paymentMode="UPI";
}

let customer="",phone="";
const isPaid=mode==="Paid";

if(!isPaid){

customer=prompt("Customer Name:")||"";
phone=prompt("Phone Number:")||"";

creditMode=paymentMode;

}

const deductResult=deductFIFO(productId,qty);

if(deductResult?.error){
return alert(deductResult.error);
}

const totalCostUsed=deductResult.costUsed;

checkProductWanting(productId);

const total=qty*price;

const profit=isPaid
? total-totalCostUsed
:0;
   
const saleObj={

id:uid("sale"),
date:todayDate(),

time:new Date()
.toLocaleTimeString(
"en-IN",
{hour:"2-digit",minute:"2-digit"}
),

type:batchItem.type,
subcategory:batchItem.subcategory||"",
product:[batchItem.name,batchItem.brand,batchItem.model].filter(Boolean).join(" "),

productId,
qty,
price,
total,

profit,
cost:totalCostUsed,

status:isPaid?"Paid":"Credit",

fromCredit:!isPaid,

paymentMode:isPaid?paymentMode:null,
creditMode:!isPaid?creditMode:null,

customer,
phone,

collectionLogged:false,
   ledgerPosted:false

};

window.sales=window.sales||[];

window.sales.push(saleObj);

window.saveSales?.();
if(isPaid && !saleObj.ledgerPosted && typeof updateLedgerField==="function"){

  const profitVal = Number(profit || 0);
  const investmentReturn = Number(totalCostUsed || 0);

  try{

    if(profitVal>0)
      await updateLedgerField("salesProfit", profitVal);

    if(investmentReturn>0)
      await updateLedgerField("salesInvestmentReturn", investmentReturn);
     saleObj.ledgerPosted = true;

  }catch(err){
    console.warn("Ledger update failed", err);
  }

}

if(isPaid){

const details=
`${batchItem.name} — Qty ${qty} × ₹${price} = ₹${total} (${paymentMode})`;

window.addCollectionEntry?.(
"Stock Sale Collection",
details,
total,
paymentMode
);

saleObj.collectionLogged=true;

}

renderStock();

window.renderSales?.();
window.renderCollection?.();

window.dispatchEvent(new Event("ledger-updated"));

window.renderUniversalBar?.();

}

window.stockQuickSale=stockQuickSale;


/* ==========================================================
   SHOW HISTORY
========================================================== */

function showStockHistory(id){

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
`${toDisp(h.date)} — ${qty} × ₹${cost} = ₹${qty*cost}\n`;

});

const avg=
totalQty
? (totalCost/totalQty).toFixed(2)
:0;

msg+=
`\nTotal Batch Qty: ${totalQty}`+
`\nAverage Cost: ₹${avg}`;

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
data.forEach(p=>{const key=[p.type||"",p.subcategory||"",p.name||""].join("::");if(!map.has(key))map.set(key,[]);map.get(key).push(p);});
const groups=[...map.entries()].map(entry=>({key:entry[0],batches:entry[1].sort((a,b)=>Number((a.batch||"B01").replace("B",""))-Number((b.batch||"B01").replace("B","")))})).sort((a,b)=>String(a.batches[0].name||"").localeCompare(String(b.batches[0].name||"")));
window.__stockGroups=groups;
if(!groups.length){tbody.innerHTML='<tr><td colspan="7" style="text-align:center;padding:22px;color:#64748b">No stock available for this filter.</td></tr>';updateStockInvestment();return;}
tbody.innerHTML=groups.map((group,index)=>{
const sample=group.batches[0],totalQty=group.batches.reduce((sum,p)=>sum+num(p.qty),0),sold=group.batches.reduce((sum,p)=>sum+num(p.sold),0),remain=totalQty-sold,active=group.batches.find(p=>num(p.qty)-num(p.sold)>0);
const batches=group.batches.map(p=>'<tr><td>'+escapeStockText(toDisp(p.date))+'</td><td>'+escapeStockText(p.batch||"B01")+'</td><td>'+num(p.qty)+'</td><td>'+num(p.sold)+'</td><td>'+(num(p.qty)-num(p.sold))+'</td><td>₹'+num(p.cost).toFixed(2)+'</td><td>'+(num(p.qty)-num(p.sold)<=num(p.limit)?"⚠️":"—")+'</td><td><button class="small-btn" onclick="showStockHistory(\\''+escapeStockText(p.id)+'\\')">History</button></td></tr>').join("");
let actions='<button class="stock-group-toggle" data-stock-toggle="'+index+'" onclick="toggleStockGroup('+index+')">View batches ('+group.batches.length+')</button>';
if(active)actions+=' <button class="small-btn" onclick="stockQuickSale(\\''+escapeStockText(active.id)+'\\',\\'Paid\\')">Sell</button> <button class="small-btn" onclick="stockQuickSale(\\''+escapeStockText(active.id)+'\\',\\'Credit\\')">Credit</button>';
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

if(el) el.textContent="₹"+total;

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
