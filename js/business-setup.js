/* =========================================================
   KHARCHASAATHI — FIRST-LOGIN BUSINESS SETUP WIZARD
   User-scoped profile: users/{uid}/settings/businessProfile
   Every account without a completed profile must finish onboarding.
========================================================= */
(function () {
  "use strict";
  if (window.__ksBusinessSetupLoaded) return;
  window.__ksBusinessSetupLoaded = true;

  const BUSINESS_TYPES = [
    ["retail", "🛍️", "Retail Shop"], ["wholesale", "📦", "Wholesale"],
    ["grocery", "🛒", "Grocery / Supermarket"], ["mobile", "📱", "Mobile / Electronics"],
    ["pharmacy", "💊", "Pharmacy"], ["clothing", "👕", "Clothing / Fashion"],
    ["restaurant", "🍽️", "Restaurant / Food"], ["repair", "🧰", "Repair / Maintenance"],
    ["salon", "💇", "Salon / Beauty"], ["healthcare", "🩺", "Healthcare / Clinic"],
    ["education", "🎓", "Education / Coaching"], ["professional", "💼", "Professional Services"],
    ["online", "🌐", "Online Business"], ["other", "🏢", "Other Business"]
  ];
  const OPERATIONS = [
    ["inventory", "📦", "Sell products / maintain stock"],
    ["services", "🛠️", "Provide services / repair work"],
    ["appointments", "📅", "Appointments / bookings"],
    ["projects", "🗂️", "Projects / client work"],
    ["expenses", "💸", "Track business expenses"],
    ["collections", "🪙", "Track customer payments / dues"]
  ];
  const PRODUCT_CATEGORIES = ["Electronics", "Mobile Accessories", "Grocery", "Food & Beverages", "Clothing", "Medicines", "Home & Kitchen", "Hardware & Tools", "Books & Stationery"];
  const SERVICE_CATEGORIES = ["Repair & Maintenance", "Home Services", "Installation", "Consultation", "Appointments", "Projects", "Classes & Training"];
  const $ = (s, root=document) => root.querySelector(s);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let step = 0;
  let selectedCurrency="INR";
  const money=window.KSMoney;
  const state = { businessName:"", ownerName:"", location:"", phone:"", address:"", email:"", stateName:"", pincode:"", gstin:"", businessType:"", customType:"", operations:["inventory","services","expenses","collections"], stockChoice:"yes", productCategories:[], serviceCategories:[] };

  function modulesFor(ops) {
    const modules = ["profitWithdraw","creditBook","financialOverview","reset"];
    if (ops.includes("expenses")) modules.push("expenses");
    if (ops.includes("inventory")) modules.push("types","stock","sales","wanting");
    if (ops.some(x => ["services","appointments","projects"].includes(x))) modules.push("service");
    if (ops.includes("collections")) modules.push("collection");
    return [...new Set(modules)];
  }

  function applyServiceCategories(profile) {
    const select=document.getElementById("svcServiceCategory");
    if(!select)return;
    const defaults=["Repair & Maintenance","Home Services","Installation","Consultation","Appointments","Projects","Classes & Training"];
    const values=Array.isArray(profile?.serviceCategories)&&profile.serviceCategories.length?profile.serviceCategories:defaults;
    select.innerHTML='<option value="">Select service category</option>'+values.map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join("");
  }
  function applyModules(modules) {
    // Financial Overview and Reset are core workspace utilities, not optional
    // business-operation modules. Keep them visible for older saved profiles too.
    const allowed = new Set([
      ...(Array.isArray(modules) ? modules : ["types","stock","sales","wanting","service","expenses","collection","profitWithdraw"]),
      "creditBook",
      "financialOverview",
      "reset"
    ]);
    document.querySelectorAll(".tab[data-tab]").forEach(tab => {
      tab.hidden = !allowed.has(tab.dataset.tab);
    });
    document.querySelectorAll(".section[id]").forEach(section => {
      section.hidden = !allowed.has(section.id);
      if (!allowed.has(section.id)) section.classList.remove("active");
    });
    const active = document.querySelector(".tab[data-tab]:not([hidden])");
    if (active && !document.querySelector(".section.active")) window.switchTab?.(active.dataset.tab);
    window.dispatchEvent(new Event("ks-modules-applied"));
  }
  function renderShell() {
    if ($("#ksSetupOverlay")) return;
    const overlay = document.createElement("div");
    overlay.id = "ksSetupOverlay";
    overlay.innerHTML = `
      <div class="ks-setup-card">
        <div class="ks-setup-brand"><span>KS</span><div><b>KHARCHASAATHI</b><small>Business setup</small></div><button id="ksSetupGuide" type="button" aria-haspopup="dialog" aria-controls="ksGuide">User guide</button></div>
        <div class="ks-setup-progress"><span id="ksSetupProgress"></span></div>
        <div class="ks-setup-step" id="ksSetupStep"></div>
        <div class="ks-setup-actions"><button type="button" id="ksSetupBack" class="ks-setup-back">Back</button><button type="button" id="ksSetupNext" class="ks-setup-next">Continue →</button></div>

      </div>`;
    document.body.appendChild(overlay);
    $("#ksSetupBack", overlay).addEventListener("click", () => { if(step>0){step--;renderStep();} });
    $("#ksSetupNext", overlay).addEventListener("click", nextStep);
    renderStep();
  }
  function cardOptions(items, selected, attr, multi=false) {
    return items.map(([value,icon,label]) => {
      const on = multi ? selected.includes(value) : selected===value;
      return `<button type="button" class="ks-choice ${on?"selected":""}" data-${attr}="${esc(value)}" aria-pressed="${on}"><span>${icon}</span><b>${esc(label)}</b><i>${on?"✓":"＋"}</i></button>`;
    }).join("");
  }
  function categoryOptions(items, selected, group) {
    return items.map(name => `<button type="button" class="ks-chip ${selected.includes(name)?"selected":""}" data-${group}="${esc(name)}">${selected.includes(name)?"✓ ":"＋ "}${esc(name)}</button>`).join("");
  }
  function showCurrency(){
    const select=$("#ksCurrency");
    const lang=window.KSLanguage?.get()||"en";
    let names;
    try{names=new Intl.DisplayNames([lang],{type:"currency"});}catch(_){}
    for(const code of (money.canChoose ? money.codes : [money.code])){
      const name=names?.of(code);
      const symbol=money.forCode(code).symbol;
      const label=[code,name!==code?name:"",symbol!==code?"("+symbol+")":""].filter(Boolean).join(" ");
      select.add(new Option(label,code,false,code===selectedCurrency));
    }
    select.disabled=!money.canChoose;
    function preview(){
      selectedCurrency=money.canChoose?select.value:money.code;
      $("#ksCurrencyExample").textContent=money.forCode(selectedCurrency).format(12345);
    }
    select.addEventListener("change",preview);
    preview();
  }
  function renderStep() {
    const root=$("#ksSetupStep");
    if(!root) return;
    $("#ksSetupProgress").style.width=((step+1)/6*100)+"%";
    $("#ksSetupBack").disabled=step===0;
    const nextButton=$("#ksSetupNext");
    // Continue remains available on each wizard step; validation runs on click.
    // Clear any stale disabled state left by browser restoration or prior UI state.
    nextButton.disabled=false;
    nextButton.removeAttribute("aria-disabled");
    nextButton.textContent=step===5?"Finish setup ✓":"Continue →";
    const heading = (eyebrow,title,desc,body) => `<small class="ks-setup-eyebrow">${eyebrow} · STEP ${step+1} OF 6</small><h2>${title}</h2><p class="ks-setup-desc">${desc}</p>${body}`;
    if(step===0) root.innerHTML=heading("WELCOME","Tell us about your business","Let’s personalise KharchaSaathi for the way you work.",`
      <div class="ks-field-grid">
      <label class="invoice-profile-wide ks-money-choice"><span data-ks-copy>Business currency</span>
        <select id="ksCurrency" aria-describedby="ksCurrencyHint" dir="auto"></select>
        <output id="ksCurrencyExample" for="ksCurrency" dir="ltr"></output>
        <small id="ksCurrencyHint" data-ks-copy>Choose the currency when you set up a new shop. It stays fixed after you save.</small>
      </label>
      <label>Business name<input id="ksBusinessName" maxlength="100" placeholder="e.g. ABC Traders" value="${esc(state.businessName)}"></label><label>Owner / contact person<input id="ksOwnerName" maxlength="80" placeholder="Your name" value="${esc(state.ownerName)}"></label><label>Location / Town<input id="ksLocation" maxlength="120" placeholder="City / town" value="${esc(state.location)}"></label><label>Shop phone number<input id="ksPhone" maxlength="20" inputmode="tel" placeholder="Contact number" value="${esc(state.phone)}"></label><label class="invoice-profile-wide">Full shop address<input id="ksAddress" maxlength="220" placeholder="Door no., street, area" value="${esc(state.address)}"></label><label>Business email<input id="ksBusinessEmail" maxlength="120" type="email" placeholder="Email (optional)" value="${esc(state.email)}"></label><label>State<input id="ksBusinessState" maxlength="60" placeholder="Andhra Pradesh" value="${esc(state.stateName)}"></label><label>PIN code<input id="ksPincode" maxlength="6" inputmode="numeric" placeholder="PIN code" value="${esc(state.pincode)}"></label><label>Tax ID (optional)<input id="ksBusinessGstin" maxlength="64" dir="auto" placeholder="Tax ID (optional)" value="${esc(state.gstin)}"></label></div>`);
    if(step===0)showCurrency();
    if(step===1) root.innerHTML=heading("BUSINESS TYPE","Which best describes your business?","Choose the closest match. You can customise it later.",`<div class="ks-choice-grid">${cardOptions(BUSINESS_TYPES,state.businessType,"business-type")}</div><label class="ks-custom-field">Or enter your own type<input id="ksCustomType" maxlength="60" placeholder="Your business type" value="${esc(state.customType)}"></label>`);
    if(step===2) root.innerHTML=heading("HOW YOU WORK","What does your business do?","Select all the activities you want to manage in KharchaSaathi.",`<div class="ks-choice-grid">${cardOptions(OPERATIONS,state.operations,"operation",true)}</div>`);
    if(step===3) root.innerHTML=heading("PRODUCTS & STOCK","Do you manage physical products?","This controls whether Stock, Sales and product Categories appear on your dashboard.",`<div class="ks-choice-grid ks-two"><button class="ks-choice ${state.stockChoice==="yes"?"selected":""}" data-stock-choice="yes"><span>📦</span><b>Yes, I maintain stock</b><i>✓</i></button><button class="ks-choice ${state.stockChoice==="no"?"selected":""}" data-stock-choice="no"><span>🧾</span><b>No, services only</b><i>✓</i></button></div><h3 class="ks-mini-heading">Product categories (optional)</h3><div class="ks-chip-wrap">${categoryOptions(PRODUCT_CATEGORIES,state.productCategories,"product-category")}</div><label class="ks-custom-field">Add your own product category<input id="ksAddProductCategory" placeholder="Type a category and press Add"><button type="button" class="ks-inline-add" data-add-category="product">＋ Add category</button></label>`);
    if(step===4) root.innerHTML=heading("SERVICES & WORK","What kind of work do you handle?","Choose the service types relevant to your business. You can add custom types later.",`<div class="ks-chip-wrap">${categoryOptions(SERVICE_CATEGORIES,state.serviceCategories,"service-category")}</div><label class="ks-custom-field">Add your own service category<input id="ksAddServiceCategory" placeholder="e.g. Appliance installation"><button type="button" class="ks-inline-add" data-add-category="service">＋ Add service</button></label>`);
    if(step===5) {
      const type=state.businessType==="other"?(state.customType||"Other"):((BUSINESS_TYPES.find(x=>x[0]===state.businessType)||[])[2]||"Not selected");
      root.innerHTML=heading("READY TO GO","Your business workspace is ready","Check your details before saving.",`<div class="ks-setup-foot"><span data-ks-copy>Business currency</span> <b dir="ltr">${esc(selectedCurrency)} · ${esc(money.forCode(selectedCurrency).format(12345))}</b><br><span data-ks-copy>Choose the currency when you set up a new shop. It stays fixed after you save.</span></div><div class="ks-review"><div><small>BUSINESS</small><b>${esc(state.businessName)}</b><span>${esc(type)}</span></div><div><small>OPERATIONS</small><b>${esc(state.operations.map(x=>(OPERATIONS.find(y=>y[0]===x)||[])[2]||x).join(", ")||"Not selected")}</b></div><div><small>DASHBOARD</small><b>${state.stockChoice==="yes"&&state.operations.includes("inventory")?"Stock, Sales & Categories · ":""}${state.operations.some(x=>["services","appointments","projects"].includes(x))?"Services & Work · ":""}Expenses & Collections</b></div><div><small>CATEGORIES</small><b>${esc([...state.productCategories,...state.serviceCategories].join(", ")||"Add later")}</b></div></div>`);
    }
    root.querySelectorAll("[data-business-type]").forEach(b=>b.addEventListener("click",()=>{state.businessType=b.dataset.businessType;renderStep();}));
    root.querySelectorAll("[data-operation]").forEach(b=>b.addEventListener("click",()=>{const v=b.dataset.operation;state.operations=state.operations.includes(v)?state.operations.filter(x=>x!==v):[...state.operations,v];renderStep();}));
    root.querySelectorAll("[data-stock-choice]").forEach(b=>b.addEventListener("click",()=>{state.stockChoice=b.dataset.stockChoice;renderStep();}));
    root.querySelectorAll("[data-product-category]").forEach(b=>b.addEventListener("click",()=>toggleCategory("productCategories",b.dataset.productCategory)));
    root.querySelectorAll("[data-service-category]").forEach(b=>b.addEventListener("click",()=>toggleCategory("serviceCategories",b.dataset.serviceCategory)));
    root.querySelectorAll("[data-add-category]").forEach(b=>b.addEventListener("click",()=>{const isProduct=b.dataset.addCategory==="product";const input=$(isProduct?"#ksAddProductCategory":"#ksAddServiceCategory");const value=input.value.trim();if(!value)return;const key=isProduct?"productCategories":"serviceCategories";if(!state[key].some(x=>x.toLowerCase()===value.toLowerCase()))state[key].push(value);renderStep();}));
  }
  function toggleCategory(key,value){state[key]=state[key].includes(value)?state[key].filter(x=>x!==value):[...state[key],value];renderStep();}
  function captureInputs() {
    if(step===0){state.businessName=$("#ksBusinessName")?.value.trim()||"";state.ownerName=$("#ksOwnerName")?.value.trim()||"";state.location=$("#ksLocation")?.value.trim()||"";state.phone=$("#ksPhone")?.value.trim()||"";state.address=$("#ksAddress")?.value.trim()||"";state.email=$("#ksBusinessEmail")?.value.trim()||"";state.stateName=$("#ksBusinessState")?.value.trim()||"";state.pincode=$("#ksPincode")?.value.trim()||"";state.gstin=$("#ksBusinessGstin")?.value.trim()||"";}
    if(step===1) state.customType=$("#ksCustomType")?.value.trim()||state.customType;
  }
  async function nextStep() {
    captureInputs();
    if(step===0&&!state.businessName){alert("Please enter your business name.");$("#ksBusinessName")?.focus();return;}
    if(step===1&&!state.businessType&&!state.customType){alert("Please select or enter your business type.");return;}
    if(step===2&&!state.operations.length){alert("Select at least one business activity.");return;}
    if(step===3&&state.stockChoice==="no")state.operations=state.operations.filter(x=>x!=="inventory");
    if(step===3&&state.stockChoice==="yes"&&!state.operations.includes("inventory"))state.operations.push("inventory");
    if(step<5){step++;renderStep();return;}
    await saveProfile();
  }
  async function saveProfile() {
    const user=window.auth?.currentUser;
    if(!user||!window.db){alert("Please sign in again. Your setup has not been saved.");return;}
    const profile={
      currency:selectedCurrency,
      businessName:state.businessName,ownerName:state.ownerName,location:state.location,phone:state.phone,
      address:state.address,email:state.email,stateName:state.stateName,pincode:state.pincode,gstin:state.gstin,
      businessType:state.businessType==="other"?(state.customType||"other"):state.businessType,
      businessOperations:state.operations,enabledModules:modulesFor(state.operations),
      productCategories:state.productCategories,serviceCategories:state.serviceCategories,
      onboardingCompleted:true,profileVersion:1,updatedAt:Date.now()
    };
    try{
      const profileRef=window.db.collection("users").doc(user.uid).collection("settings").doc("businessProfile");
      const newBooks=money.canChoose;
      if(!await money.saveProfile(user,profileRef,profile,selectedCurrency))return;
      window.ksBusinessProfile={...money.profile};
      if(state.productCategories.length){
        const existing=Array.isArray(window.types)?window.types:[];
        const additions=state.productCategories.filter(n=>!existing.some(t=>String(t.name||"").toLowerCase()===n.toLowerCase())).map(name=>({id:window.uid?.("type")||("type_"+Date.now()),name,subcategories:[]}));
        if(additions.length){window.types=[...existing,...additions];window.saveTypes?.();window.updateTypeDropdowns?.();window.renderTypes?.();}
      }
      await window.db.collection("users").doc(user.uid).set({businessSetupRequired:false,businessSetupCompletedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
      applyModules(profile.enabledModules);
      applyServiceCategories(profile);
      $("#ksSetupOverlay")?.remove();
      window.switchTab?.(profile.enabledModules.includes("types")?"types":profile.enabledModules.includes("service")?"service":"expenses");
      window.dispatchEvent(new CustomEvent("ks-business-profile-ready",{detail:{...profile,newBooks}}));
    }catch(error){console.error("Business setup save failed",error);alert("Could not save your setup. Please check your connection and try again.");}
  }
  let startPromise=null;
  async function start() {
    if(startPromise)return startPromise;
    startPromise=(async()=>{
    const user=window.auth?.currentUser;
    if(!user||!window.db||!window.__cloudReady)return;
    try{
      const saved=money.profile;
      selectedCurrency=money.code;
      if(saved?.onboardingCompleted){window.ksBusinessProfile={...saved};applyModules(saved.enabledModules);applyServiceCategories(saved);return;}
      // No completed profile means the account must complete the setup wizard.
      // This applies to both brand-new accounts and pre-launch development accounts
      // with legacy test data; existing records are not automatically deleted.
      renderShell();
    }catch(error){console.error("Business profile load failed",error);alert("Business setup could not be loaded. Dashboard access is paused to protect your settings.");}
    })();
    try{return await startPromise;}finally{startPromise=null;}
  }

  async function openProfileEditor(){
    const user=window.auth?.currentUser;
    if(!user||!window.db||!window.__cloudReady)return;
    try{
      const snap=await window.db.collection("users").doc(user.uid).collection("settings").doc("businessProfile").get();
      selectedCurrency=money.code;
      const p=snap.exists?(snap.data()||{}):{};
      const type=String(p.businessType||"");
      const known=BUSINESS_TYPES.some(x=>x[0]===type);
      state.businessName=p.businessName||"";
      state.ownerName=p.ownerName||"";
      state.location=p.location||"";
      state.phone=p.phone||"";
      state.address=p.address||"";
      state.email=p.email||"";
      state.stateName=p.stateName||"";
      state.pincode=p.pincode||"";
      state.gstin=p.gstin||"";
      window.ksBusinessProfile={...p};
      state.businessType=known?type:"other";
      state.customType=known?"":type;
      state.operations=Array.isArray(p.businessOperations)?p.businessOperations.slice():["inventory","services","expenses","collections"];
      state.stockChoice=state.operations.includes("inventory")?"yes":"no";
      state.productCategories=Array.isArray(p.productCategories)?p.productCategories.slice():[];
      state.serviceCategories=Array.isArray(p.serviceCategories)?p.serviceCategories.slice():[];
      applyServiceCategories(p);
      step=0;
      renderShell();
    }catch(error){console.error("Business profile edit failed",error);alert("Business profile could not be opened.");}
  }
  document.addEventListener("click",event=>{
    if(event.target.closest("[data-ks-open-profile]"))openProfileEditor();
  });
  window.addEventListener("firebase-auth-ready",()=>{if(window.auth?.currentUser)start();});
  window.addEventListener("cloud-data-loaded",()=>{if(!$("#ksSetupOverlay")&&window.auth?.currentUser)start();});
  if(window.__currentUser)start();
})();