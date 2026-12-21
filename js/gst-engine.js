/* Optional sales tax. Keep the existing UID-scoped gstSettings document,
   product fields and ledger keys so earlier transactions remain readable. */
(function(){
"use strict";
if(window.__gstEngineLoaded)return;
window.__gstEngineLoaded=true;

const $=id=>document.getElementById(id);
const text=key=>window.KSLanguage?.phrase(key)||key;
const DEFAULTS={
  enabled:false, taxName:"", defaultRate:0, priceMode:"inclusive",
  registrationType:"regular", supplyType:"single", gstin:"", businessState:""
};
const supplyTypes=["single","intra","inter"];
const invalidRate=()=>new RangeError(text("Enter a valid tax rate."));
function rateUnits(raw){
  if(!["string","number"].includes(typeof raw))throw invalidRate();
  // Accept a decimal comma and local decimal digits. Never parse a partial
  // rate or treat an invalid value as an exemption.
  const input=String(raw).trim().replace(/[٫,]/g,".").replace(/\p{Nd}/gu,digit=>{
    const point=digit.codePointAt(0);
    let start=point;
    while(/\p{Nd}/u.test(String.fromCodePoint(start-1)))start--;
    return String((point-start)%10);
  });
  if(!/^(?:\d{1,6}(?:\.\d{1,6})?|\.\d{1,6})$/.test(input))throw invalidRate();
  const [whole,part=""]=input.split(".");
  return BigInt(whole+part.padEnd(6,"0"));
}
function parseRate(raw){return Number(rateUnits(raw))/1e6;}
function normalize(value){
  const s={...DEFAULTS,...(value||{})};
  s.enabled=s.enabled===true;
  s.registrationType=s.registrationType==="composition"?"composition":"regular";
  s.defaultRate=parseRate(s.defaultRate??0);
  s.customRate=s.defaultRate;
  s.priceMode=s.priceMode==="exclusive"?"exclusive":"inclusive";
  if(!supplyTypes.includes(s.supplyType))s.supplyType="single";
  s.taxName=String(s.taxName||"").trim().slice(0,40);
  s.gstin=String(s.gstin||"").trim();
  s.businessState=String(s.businessState||"").trim();
  return s;
}
function active(s=window.gstSettings){return s.enabled && s.registrationType==="regular";}
function amountUnits(amount){
  const cents=Math.round(amount*100);
  if(!Number.isFinite(amount)||amount<0||!Number.isSafeInteger(cents)||cents>999999999999999||
     Math.abs(cents-amount*100)>Math.min(.01,Math.max(1e-7,cents*Number.EPSILON*2)))
    throw new RangeError(text("Enter a valid selling price."));
  return BigInt(cents);
}
// Use the integer half-up approach from the Phase 08 preview (#129).
// Round tax once per line. Derive the net and the second part by subtraction.
function calculateSale(amount,rate,supplyType,category){
  const s=window.gstSettings;
  if(!settingsReady())throw new Error(text("Waiting for account data"));
  const price=amountUnits(amount);
  const weight=active(s)&&(!category||category==="taxable")?rateUnits(rate):0n;
  const included=s.priceMode==="inclusive";
  const divisor=100000000n+(included?weight:0n);
  const tax=(price*weight+divisor/2n)/divisor;
  const total=included?price:price+tax;
  if(total>999999999999999n)throw new RangeError(text("Enter a valid selling price."));
  const split=supplyTypes.includes(supplyType)?supplyType:s.supplyType;
  const first=split==="intra"?(tax+1n)/2n:0n;
  return {
    taxableValue:Number(total-tax)/100, gstAmount:Number(tax)/100, total:Number(total)/100,
    cgst:Number(first)/100, sgst:split==="intra"?Number(tax-first)/100:0,
    igst:split==="inter"?Number(tax)/100:0, rate:Number(weight)/1e6,
    priceMode:s.priceMode,supplyType:split,taxName:s.taxName||"Tax",
    taxId:s.gstin||window.ksBusinessProfile?.gstin||""
  };
}
// Reject a fractional minor unit even if multiplying by the quantity would hide it.
function lineAmount(price,qty){
  if(!Number.isSafeInteger(qty)||qty<1)throw new RangeError(text("Enter a valid quantity."));
  return Number(amountUnits(price)*BigInt(qty))/100;
}
function rateForProduct(product){
  if(!active() || (product?.gstCategory && product.gstCategory!=="taxable"))return 0;
  const value=product?.gstRate;
  return value==null||value==="" ? window.gstSettings.defaultRate : parseRate(value);
}
// A sales line has room for one rate. Only combine FIFO batches when
// every unit gets the same effective rate, including an explicit override.
function rateForBatches(batches,qty,override=""){
  if(!active())return 0;
  const custom=override===""?null:parseRate(override);
  let rate=null, remaining=qty;
  for(const batch of batches){
    const available=Number(batch.qty)-Number(batch.sold||0);
    if(available<=0)continue;
    const current=batch.gstCategory && batch.gstCategory!=="taxable"
      ?0:(custom??rateForProduct(batch));
    if(rate!==null && rate!==current)
      throw new RangeError(text("These batches have different tax rates. Sell them separately."));
    rate=current;
    remaining-=available;
    if(remaining<=0)break;
  }
  return rate??0;
}
function taxLabel(tax){return tax.taxName && tax.taxName!=="Tax"?tax.taxName:text("Tax");}
function preview(tax) {
  return text("Before tax")+" ₹"+tax.taxableValue.toFixed(2)+"  ·  "+
    taxLabel(tax)+" "+tax.rate+"% ₹"+tax.gstAmount.toFixed(2)+"  ·  "+
    text("Customer total")+" ₹"+tax.total.toFixed(2);
}

let loadError=false;
const settingsReady=()=>!loadError&&window.__cloudReady!==false;
function loadSnapshot(value){
  loadError=value!==null && (typeof value!=="object" || Array.isArray(value));
  try { window.gstSettings=normalize(loadError?null:value); }
  catch { window.gstSettings=normalize();loadError=true; }
}
// A fast cached Firestore pull can finish before this deferred script runs.
const early=window.__pendingTaxSettings;
delete window.__pendingTaxSettings;
loadSnapshot(early && early.uid===window.auth?.currentUser?.uid ? early.value : (window.gstSettings??null));
function saveSettings(){
  window.gstSettings=normalize(window.gstSettings);
  window.cloudSaveDebounced?.("gstSettings",window.gstSettings);
  renderSettings();
  window.dispatchEvent(new Event("gst-settings-updated"));
}
function showExample(){
  const output=$("taxExample");
  if(!output)return;
  try{
    const result=calculateSale(100,$("gstDefaultRate").value);
    result.taxName=$("taxName").value.trim();
    output.textContent="₹100 → "+preview(result);
    $("gstDefaultRate").removeAttribute("aria-invalid");
  }catch(e){
    output.textContent=e.message;
    $("gstDefaultRate").setAttribute("aria-invalid","true");
  }
}
function renderTaxLabels(){
  document.documentElement?.style?.setProperty("--ks-tax-label",JSON.stringify(text("Tax")));
}
function renderSettings(){
  renderTaxLabels();
  const s=window.gstSettings;
  const enabled=$("gstEnabled");
  if(!enabled)return;
  enabled.checked=s.enabled;
  const toggle=$("gstToggleButton");
  if(toggle){
    const label=toggle.querySelector(".gst-toggle-label");
    if(label)label.textContent=s.enabled?"ON":"OFF";
    toggle.disabled=!settingsReady();
    toggle.classList.toggle("is-on",s.enabled);
    toggle.classList.toggle("is-off",!s.enabled);
    toggle.setAttribute("aria-pressed",String(s.enabled));
    toggle.setAttribute("aria-label",text(s.enabled?"Turn tax off":"Turn tax on"));
  }
  $("gstConfigFields").hidden=!s.enabled;
  $("gstRegistrationType").value=s.registrationType;
  $("gstDefaultRate").value=s.defaultRate;
  $("taxName").value=s.taxName;
  $("gstPriceMode").value=s.priceMode;
  $("gstSupplyType").value=s.supplyType;
  $("gstin").value=s.gstin;
  $("gstBusinessState").value=s.businessState;
  $("gstRateBlock").hidden=!active();
  $("gstCompositionNote").hidden=s.registrationType!=="composition";
  $("taxSettingsError").hidden=!loadError;
  document.querySelectorAll("[data-gst-field]").forEach(el=>{el.hidden=!active();});
  if(active())showExample();
}
function bindSettings(){
  if(!$("gstEnabled")||$("gstEnabled").dataset.bound)return;
  $("gstEnabled").dataset.bound="1";
  $("gstEnabled").addEventListener("change",e=>{window.gstSettings.enabled=e.target.checked;saveSettings();});
  $("gstToggleButton").addEventListener("click",()=>{
    const nextEnabled=!window.gstSettings.enabled;
    window.gstSettings.enabled=nextEnabled;
    saveSettings();
  });
  $("gstDefaultRate").addEventListener("input",showExample);
  $("taxName").addEventListener("input",showExample);
  const fields={gstDefaultRate:"defaultRate",taxName:"taxName",gstPriceMode:"priceMode",
    gstRegistrationType:"registrationType",gstSupplyType:"supplyType",gstin:"gstin",gstBusinessState:"businessState"};
  for(const [id,key] of Object.entries(fields)){
    $(id).addEventListener("change",()=>{
      const input=$(id);
      let next;
      try{ next=normalize({...window.gstSettings,[key]:input.value}); }
      catch(e){renderSettings();alert(e.message);return;}
      window.gstSettings=next;
      saveSettings();
    });
  }
}
async function payGST(amount){
  if(!window.withdrawEngine?.withdrawGST){
    alert("Tax payment module is not ready. Please refresh and try again.");
    return false;
  }
  return window.withdrawEngine.withdrawGST(amount);
}
async function promptGST(){
  const L=window.ledgerEngine?.getCurrent?.();
  if(!L){alert("Ledger not loaded");return;}
  // Work in integer paise so ₹0.88 is never compared as 0.879999...
  const collectedPaise=Math.max(0,Math.round((Number(L.gstCollected)||0)*100));
  const paidPaise=Math.max(0,Math.round((Number(L.gstPaid)||0)*100));
  const availablePaise=Math.max(0,collectedPaise-paidPaise);
  if(availablePaise<=0){
    alert("No unpaid tax balance is available.\n\nTax Collected: ₹"+(collectedPaise/100).toFixed(2)+"\nTax Paid: ₹"+(paidPaise/100).toFixed(2));
    return;
  }
  const amount=prompt("Enter Tax payment amount\nUnpaid tax: ₹"+(availablePaise/100).toFixed(2));
  if(amount===null||String(amount).trim()==="")return;
  const value=Number(amount);
  if(!Number.isFinite(value)||value<=0){
    alert("Enter a valid Tax payment amount.");
    return;
  }
  const amountPaise=Math.round(value*100);
  if(Math.abs(value*100-amountPaise)>1e-7){
    alert("Enter the amount up to two decimal places (paise).");
    return;
  }
  if(amountPaise>availablePaise){
    alert("Tax payment limit exceeded.\n\nAvailable unpaid tax: ₹"+(availablePaise/100).toFixed(2));
    return;
  }
  await payGST(amountPaise/100);
}
window.gstEngine={
  warnLedgerFailure:()=>alert(text("Sale recorded. Check the daily ledger before closing. Do not enter the sale again.")),
  payGST,
  promptGST,
  getSettings:()=>({...window.gstSettings}),
  setSettings:value=>{window.gstSettings=normalize(value);saveSettings();},
  calculateSale,
  rateForProduct, rateForBatches, parseRate, lineAmount, preview, taxLabel, active, settingsReady,
  renderSettings
};

// Only an account settings snapshot may replace the current configuration.
// Stock and Sales also emit cloud-data-loaded while a local save is pending.
window.addEventListener("gst-settings-loaded",event=>{
  loadSnapshot(event.detail);
  renderSettings();
});
window.addEventListener("ks-language-changed",()=>{
  renderTaxLabels();
  const toggle=$("gstToggleButton");
  if(toggle)toggle.setAttribute("aria-label",text(window.gstSettings.enabled?"Turn tax off":"Turn tax on"));
  if(active()&&$("gstDefaultRate"))showExample();
});
window.addEventListener("load",()=>{renderSettings();bindSettings();});
})();
