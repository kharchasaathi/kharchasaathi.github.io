/* ===========================================================
   GST ENGINE v2 — OPTIONAL PRODUCT TAX CALCULATION
   Settings are user-scoped in users/{uid}/data/gstSettings.
   GST is OFF by default. Existing sales are never recalculated.
=========================================================== */
(function(){
"use strict";
if(window.__gstEngineLoaded)return;
window.__gstEngineLoaded=true;

const DEFAULTS={
  enabled:false,
  registrationType:"regular",
  defaultRate:0,
  customRate:18,
  priceMode:"inclusive",
  supplyType:"intra",
  gstin:"",
  businessState:"Andhra Pradesh"
};
const $=id=>document.getElementById(id);
const safeRate=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100?Number(v):0;

function normalize(value){
  const s={...DEFAULTS,...(value||{})};
  s.enabled=!!s.enabled;
  s.registrationType=["regular","composition"].includes(s.registrationType)?s.registrationType:"regular";
  s.defaultRate=safeRate(s.defaultRate);
  s.customRate=safeRate(s.customRate);
  s.priceMode=s.priceMode==="exclusive"?"exclusive":"inclusive";
  s.supplyType=s.supplyType==="inter"?"inter":"intra";
  if(s.registrationType==="composition")s.supplyType="intra";
  s.gstin=String(s.gstin||"").trim().toUpperCase();
  s.businessState=String(s.businessState||"Andhra Pradesh");
  return s;
}
window.gstSettings=normalize(window.gstSettings);
function saveSettings(){
  window.gstSettings=normalize(window.gstSettings);
  window.cloudSaveDebounced?.("gstSettings",window.gstSettings);
  try{localStorage.setItem("ks-gst-settings",JSON.stringify(window.gstSettings));}catch{}
  renderSettings();
  window.dispatchEvent(new Event("gst-settings-updated"));
}
function loadSettings(){
  try{
    const local=JSON.parse(localStorage.getItem("ks-gst-settings")||"null");
    if(local)window.gstSettings=normalize(local);
  }catch{}
  renderSettings();
}
function renderSettings(){
  const s=window.gstSettings;
  const enabled=$("gstEnabled");
  if(enabled)enabled.checked=s.enabled;
  const toggle=$("gstToggleButton");
  if(toggle){
    const label=toggle.querySelector(".gst-toggle-label");
    if(label)label.textContent=s.enabled?"ON":"OFF";
    toggle.classList.toggle("is-on",!!s.enabled);
    toggle.classList.toggle("is-off",!s.enabled);
    toggle.setAttribute("aria-pressed",String(!!s.enabled));
    toggle.setAttribute("aria-label",s.enabled?"Turn GST off":"Turn GST on");
  }
  const fields=$("gstConfigFields");
  if(fields)fields.hidden=!s.enabled;
  const reg=$("gstRegistrationType");if(reg)reg.value=s.registrationType;
  const rate=$("gstDefaultRate");if(rate)rate.value=[0,0.25,3,5,12,18,28,40].includes(s.defaultRate)?String(s.defaultRate):"custom";
  const custom=$("gstCustomRate");if(custom){custom.value=s.customRate;custom.hidden=rate?.value!=="custom";}
  const customWrap=$("gstCustomRateWrap");if(customWrap)customWrap.hidden=rate?.value!=="custom"||s.registrationType==="composition";
  const mode=$("gstPriceMode");if(mode)mode.value=s.priceMode;
  const supply=$("gstSupplyType");if(supply){supply.value=s.supplyType;supply.disabled=s.registrationType==="composition";}
  const gstin=$("gstin");if(gstin)gstin.value=s.gstin;
  const state=$("gstBusinessState");if(state)state.value=s.businessState;
  const compNote=$("gstCompositionNote");if(compNote)compNote.hidden=s.registrationType!=="composition";
  const rateBlock=$("gstRateBlock");if(rateBlock)rateBlock.hidden=s.registrationType==="composition";
  document.querySelectorAll("[data-gst-field]").forEach(el=>{el.hidden=!s.enabled||s.registrationType==="composition";});
}
function bindSettings(){
  if(!$("gstEnabled")||$("gstEnabled").dataset.bound)return;
  $("gstEnabled").dataset.bound="1";
  $("gstEnabled").addEventListener("change",e=>{window.gstSettings.enabled=e.target.checked;saveSettings();});
  $("gstToggleButton")?.addEventListener("click",()=>{
    const input=$("gstEnabled");
    if(!input)return;
    // Update the single source of truth directly; do not depend on a synthetic
    // checkbox event to repaint the switch after repeated mobile taps.
    const nextEnabled=!window.gstSettings.enabled;
    input.checked=nextEnabled;
    window.gstSettings.enabled=nextEnabled;
    saveSettings();
  });
  ["gstRegistrationType","gstDefaultRate","gstCustomRate","gstPriceMode","gstSupplyType","gstin","gstBusinessState"].forEach(id=>{
    $(id)?.addEventListener("change",()=>{
      const s={...window.gstSettings};
      s.registrationType=$("gstRegistrationType")?.value||"regular";
      const selected=$("gstDefaultRate")?.value||"18";
      s.defaultRate=selected==="custom"?safeRate($("gstCustomRate")?.value):safeRate(selected);
      s.customRate=safeRate($("gstCustomRate")?.value);
      s.priceMode=$("gstPriceMode")?.value||"inclusive";
      s.supplyType=s.registrationType==="composition"?"intra":($("gstSupplyType")?.value||"intra");
      s.gstin=$("gstin")?.value||"";
      s.businessState=$("gstBusinessState")?.value||"Andhra Pradesh";
      window.gstSettings=s;saveSettings();
    });
  });
  $("gstDefaultRate")?.addEventListener("change",renderSettings);
}
function calculateSale(amount,rate,supplyType,category){
  const s=window.gstSettings;
  amount=Math.max(0,Number(amount)||0);
  rate=safeRate(rate);
  if(category&&category!=="taxable")rate=0;
  if(!s.enabled||s.registrationType==="composition"||rate===0){
    return {taxableValue:amount,gstAmount:0,cgst:0,sgst:0,igst:0,total:amount,rate:0,priceMode:s.priceMode,supplyType:supplyType||s.supplyType};
  }
  const tax=s.priceMode==="inclusive"?amount-(amount/(1+rate/100)):amount*rate/100;
  const taxable=s.priceMode==="inclusive"?amount-tax:amount;
  const roundedTax=Math.round((tax+Number.EPSILON)*100)/100;
  const roundedTaxable=Math.round((taxable+Number.EPSILON)*100)/100;
  const inter=(supplyType||s.supplyType)==="inter";
  const cgst=inter?0:Math.round(roundedTax/2*100)/100;
  const sgst=inter?0:Math.round((roundedTax-cgst)*100)/100;
  const igst=inter?roundedTax:0;
  const total=s.priceMode==="inclusive"?amount:Math.round((taxable+roundedTax+Number.EPSILON)*100)/100;
  return {taxableValue:roundedTaxable,gstAmount:roundedTax,cgst,sgst,igst,total,rate,priceMode:s.priceMode,supplyType:inter?"inter":"intra"};
}
function rateForProduct(product){
  const s=window.gstSettings;
  if(!s.enabled||s.registrationType==="composition")return 0;
  return product&&product.gstRate!==undefined&&product.gstRate!==null&&product.gstRate!==""?safeRate(product.gstRate):s.defaultRate;
}
async function payGST(amount){
  if(!window.withdrawEngine?.withdrawGST){
    alert("GST payment module is not ready. Please refresh and try again.");
    return false;
  }
  await window.withdrawEngine.withdrawGST(amount);
  return true;
}
async function promptGST(){
  const L=window.ledgerEngine?.getCurrent?.();
  if(!L){alert("Ledger not loaded");return;}
  // Work in integer paise so ₹0.88 is never compared as 0.879999...
  const collectedPaise=Math.max(0,Math.round((Number(L.gstCollected)||0)*100));
  const paidPaise=Math.max(0,Math.round((Number(L.gstPaid)||0)*100));
  const availablePaise=Math.max(0,collectedPaise-paidPaise);
  if(availablePaise<=0){
    alert("No unpaid GST balance is available.\n\nGST Collected: ₹"+(collectedPaise/100).toFixed(2)+"\nGST Paid: ₹"+(paidPaise/100).toFixed(2));
    return;
  }
  const amount=prompt("Enter GST payment amount\nUnpaid GST: ₹"+(availablePaise/100).toFixed(2));
  if(amount===null||String(amount).trim()==="")return;
  const value=Number(amount);
  if(!Number.isFinite(value)||value<=0){
    alert("Enter a valid GST payment amount.");
    return;
  }
  const amountPaise=Math.round(value*100);
  if(Math.abs(value*100-amountPaise)>1e-7){
    alert("Enter the amount up to two decimal places (paise).");
    return;
  }
  if(amountPaise>availablePaise){
    alert("GST payment limit exceeded.\n\nAvailable unpaid GST: ₹"+(availablePaise/100).toFixed(2));
    return;
  }
  await payGST(amountPaise/100);
}
window.gstEngine={
  payGST,
  promptGST,
  getSettings:()=>({...window.gstSettings}),
  setSettings:value=>{window.gstSettings=normalize(value);saveSettings();},
  calculateSale,
  rateForProduct,
  renderSettings
};
window.addEventListener("cloud-data-loaded",()=>{
  if(window.__cloudReady&&window.__cloudGstSettingsLoaded){window.gstSettings=normalize(window.__cloudGstSettings);renderSettings();}
});
window.addEventListener("load",()=>{loadSettings();bindSettings();});
window.addEventListener("gst-settings-loaded",e=>{window.gstSettings=normalize(e.detail||{});renderSettings();});
console.log("GST Engine v2 ready");
})();