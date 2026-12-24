// One accounting currency per shop. Language changes and previews never convert amounts.
(function(){
"use strict";
const codes=Object.freeze([
  "INR","USD","EUR","GBP","AED","SAR","CAD","AUD","JPY","KWD",
  "BHD","OMR","QAR","NZD","SGD","HKD","CNY","KRW","THB","MYR",
  "IDR","PHP","VND","BDT","PKR","LKR","NPR","CHF","SEK","NOK",
  "DKK","PLN","TRY","BRL","MXN","ZAR","NGN","KES","EGP","ILS"
]);
const formats=new Map();
function forCode(code){
  if(!codes.includes(code))throw new RangeError("Unknown shop currency");
  if(!formats.has(code)){
    // Follow the ISO minor units used by the Phase 08 preview. Keep Indian grouping for INR.
    const nf=new Intl.NumberFormat(code==="INR"?"en-IN":"en-US",{style:"currency",currency:code});
    const digits=nf.resolvedOptions().maximumFractionDigits;
    const scale=10**digits;
    const symbol=nf.formatToParts(1).find(p=>p.type==="currency").value;
    formats.set(code,Object.freeze({code,digits,scale,symbol,format:value=>nf.format(Number(value)||0)}));
  }
  return formats.get(code);
}
let unit=forCode("INR"), owner=null, choice=false, profile=null;
const minor=value=>Math.round((Number(value)||0)*unit.scale);
const round=value=>minor(value)/unit.scale;
function valid(value){
  const n=Number(value)*unit.scale;
  // Allow arithmetic noise on existing sums, never silently discard a partial minor unit.
  return Number.isFinite(n) && Math.abs(n)<=999999999999999 &&
    Math.abs(Math.round(n)-n)<=Math.min(.01,Math.max(1e-7,Math.abs(n)*Number.EPSILON*2));
}
// For currency-stamped sales use cumulative shares from the Phase 02 work in #125.
// An installment can be smaller than the tax share being split. The final
// receipt closes the exact cost and tax, also for zero-decimal currencies.
function share(component,allocation,sale){
  const value=Number(component)||0;
  const total=minor(sale.total);
  const paid=minor(allocation.amount);
  if(!sale.currency || allocation.priorPaid==null)
    return round(round(allocation.amount)*value/round(sale.total));
  const prior=minor(allocation.priorPaid);
  const units=BigInt(minor(value)), denominator=BigInt(total);
  const at=n=>(units*BigInt(n)+denominator/2n)/denominator;
  return Number(at(prior+paid)-at(prior))/unit.scale;
}
function apply(code){
  unit=forCode(code);
  const step=String(1/unit.scale);
  for(const input of document.querySelectorAll("[data-money-input]")){
    input.step=step;
    if(input.dataset.moneyInput==="positive")input.min=step;
  }
  for(const el of document.querySelectorAll("[data-shop-currency]"))el.textContent=code;
  for(const el of document.querySelectorAll("[data-money-zero]"))el.textContent=unit.format(0);
  document.documentElement?.style.setProperty("--ks-money-iso",JSON.stringify(" "+code));
  document.documentElement?.style.setProperty("--ks-money-prefix",JSON.stringify(unit.symbol+(/[A-Z]$/.test(unit.symbol)?" ":"")));
  window.KSLanguage?.apply();
  if(window.__cloudReady){
    window.gstEngine?.renderSettings();
    for(const key of ["renderSales","renderStock","renderCollection","renderWithdraw","renderExpenses","renderService","renderCreditBook"])
      window[key]?.();
  }
}
const profileCode=value=>Object.hasOwn(value||{},"currency")?value.currency:"INR";
function requireServer(snapshot){
  if(snapshot.metadata?.fromCache || snapshot.metadata?.hasPendingWrites)
    throw new Error("Business currency is not confirmed.");
}
async function load(user,account,active=()=>window.auth.currentUser===user){
  const root=window.db.collection("users").doc(user.uid);
  const ref=root.collection("settings").doc("businessProfile");
  const snap=await ref.get({source:"server"});
  if(!active())return false;
  requireServer(snap);
  const saved=snap.exists?snap.data():null;
  // Existing accounts, including unfinished legacy setups, always retain INR.
  let eligible=!snap.exists && account?.currencySetupVersion===1 && account.businessSetupRequired===true;
  if(eligible){
    const history=await Promise.all(["ledger","ledgerPostings"].map(key=>
      root.collection(key).limit(1).get({source:"server"})));
    history.forEach(requireServer);
    eligible=history.every(result=>result.empty);
  }
  if(!active())return false;
  apply(profileCode(saved));
  owner=user.uid;
  profile=saved;
  choice=eligible;
  return true;
}
function pauseBooks(error){
  console.error("Currency verification failed",error);
  window.__cloudReady=false;
  document.body.inert=false;
  document.body.textContent="Unable to verify the currency for this business. Reload before continuing.";
}

function checkBooks(groups){
  for(const group of groups){
    if(!Array.isArray(group)||!group.length)continue;
    choice=false;
    if(group.some(row=>row && profileCode(row)!==unit.code))
      throw new Error("Inconsistent transaction currencies");
  }
}
async function saveProfile(user,ref,fields,selected){
  const maySave=()=>user && owner===user.uid && window.auth.currentUser===user &&
    (choice || selected===unit.code);
  if(!maySave())throw new Error("Reload the business profile");
  forCode(selected);
  // A stale setup tab cannot overwrite a choice made on another device.
  const saved=await window.db.runTransaction(async tx=>{
    const old=await tx.get(ref);
    if(!maySave() ||
       (old.exists && (choice || profileCode(old.data())!==selected)) ||
       (!old.exists && profile))throw new Error("Business profile changed. Reload before saving.");
    const next={...fields,currency:selected,createdAt:old.data()?.createdAt||Date.now()};
    tx.set(ref,next,{merge:true});
    return next;
  });
  if(window.auth.currentUser!==user)return false;
  choice=false;
  profile=saved;
  if(unit.code!==saved.currency)apply(saved.currency);
  return true;
}
window.KSMoney=Object.freeze({
  codes,forCode,load,saveProfile,checkBooks,pauseBooks,valid,round,minor,share,
  get code(){return unit.code;},get symbol(){return unit.symbol;},get scale(){return unit.scale;},
  get digits(){return unit.digits;},get step(){return String(1/unit.scale);},
  get canChoose(){return choice;},get profile(){return profile;},
  format:value=>unit.format(round(value)),fixed:value=>round(value).toFixed(unit.digits)
});
})();
