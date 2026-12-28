/* ===========================================================
   COLLECTION ENGINE v4 — RECEIPTS, FILTERS & SAFE RENDERING
   Keeps existing sales/service/credit collection integrations.
   Collection entries remain receipt records; no profit is posted here.
=========================================================== */
(function(){
  "use strict";
  if(window.__collectionEngineLoaded)return;
  window.__collectionEngineLoaded=true;

  const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
  const esc=v=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const today=()=>window.todayDate?.()||window.ledgerEngine?.getDateKey?.()||new Date().toLocaleDateString("en-CA");
  const money=window.KSMoney.format;
  window.collections=Array.isArray(window.collections)?window.collections:[];

  function saveCollections(){
    if(typeof window.cloudSaveDebounced==="function")window.cloudSaveDebounced("collections",window.collections);
    window.dispatchEvent(new Event("collections-updated"));
    window.dispatchEvent(new Event("ledger-updated"));
  }

  function makeCollectionEntry(source,details,amount,mode="Cash",idempotencyKey="",entryDate=""){
    amount=num(amount);
    if(!Number.isFinite(amount)||!window.KSMoney.valid(amount)||amount<=0){alert("Enter a valid collection amount.");return false;}
    if(!window.auth?.currentUser){alert("Login required.");return false;}
    if(!window.__cloudReady){alert("Cloud connection is not ready. Please try again.");return false;}
    if(!["Cash","UPI"].includes(mode)){alert("Choose Cash or UPI.");return false;}
    const key=String(idempotencyKey||"").trim();
    const entry={
      id:window.uid?.("coll")||("coll_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)),
      ...(key?{idempotencyKey:key}:{}),
      date:/^\d{4}-\d{2}-\d{2}$/.test(String(entryDate||""))?String(entryDate):today(),
      time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),
      source:String(source??"").slice(0,100),
      details:String(details??"").slice(0,240),
      currency:window.KSMoney.code,
      amount:window.KSMoney.round(amount),
      mode
    };
    return entry;
  }
  window.makeCollectionEntry=makeCollectionEntry;
  async function addCollectionEntry(source,details,amount,mode="Cash",idempotencyKey="",entryDate=""){
    const entry=makeCollectionEntry(source,details,amount,mode,idempotencyKey,entryDate);
    if(!entry)return false;
    const key=entry.idempotencyKey;
    if(key){
      const existing=window.collections.find(e=>e&&e.idempotencyKey===key);
      if(existing)return existing.amount===entry.amount && existing.mode===entry.mode &&
        existing.source===entry.source && existing.date===entry.date &&
        (existing.currency??"INR")===entry.currency;
    }
    window.collections=[entry,...window.collections];
    saveCollections();
    renderCollection();
    runCollectionAnalytics();
    window.renderUniversalBar?.();
    return true;
  }
  window.addCollectionEntry=addCollectionEntry;
  window.logSaleCollection=(saleId,amount,mode="Cash")=>addCollectionEntry("Sale Payment","Sale ID: "+saleId,amount,mode);
  window.logServiceCollection=(serviceId,amount,mode="Cash")=>addCollectionEntry("Service Payment","Service ID: "+serviceId,amount,mode);
  window.logCreditRecovery=(invoiceId,amount,mode="Cash")=>addCollectionEntry("Credit Recovered","Invoice: "+invoiceId,amount,mode);

  // Receipt dates are local ISO days. Compare the stored wall clock without
  // changing time zones, saved text or the order of receipts in the same minute.
  function receiptSeconds(time){
    const parts=/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\s*([ap]m)?$/i.exec(
      String(time??"").trim().replace(/\./g,"")
    );
    if(!parts)return -1;
    let hour=Number(parts[1]);
    const period=parts[4]?.toLowerCase();
    if(period){
      if(hour<1||hour>12)return -1;
      hour=hour%12+(period==="pm"?12:0);
    }else if(hour>23)return -1;
    return hour*3600+Number(parts[2])*60+Number(parts[3]||0);
  }

  function getFilteredCollections(){
    const period=document.getElementById("collPeriod")?.value||"all";
    const mode=document.getElementById("collModeFilter")?.value||"all";
    const query=(document.getElementById("collSearch")?.value||"").trim().toLowerCase();
    const now=new Date(),todayKey=today();
    const start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    if(period==="7days")start.setDate(start.getDate()-6);
    if(period==="month")start.setDate(1);
    return (Array.isArray(window.collections)?window.collections:[]).filter(e=>{
      const date=String(e.date||"");
      if(period==="today"&&date!==todayKey)return false;
      if(period==="7days"||period==="month"){
        const d=new Date(date+"T00:00:00");
        const endExclusive=period==="7days"
          ?new Date(start.getFullYear(),start.getMonth(),start.getDate()+7)
          :new Date(now.getFullYear(),now.getMonth()+1,1);
        if(Number.isNaN(d.getTime())||d<start||d>=endExclusive)return false;
      }
      if(mode!=="all"&&String(e.mode||"")!==mode)return false;
      if(query&&!([e.source,e.details,e.mode,e.date].some(v=>String(v??"").toLowerCase().includes(query))))return false;
      return true;
    }).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")) ||
      receiptSeconds(b.time)-receiptSeconds(a.time));
  }

  function runCollectionAnalytics(list=getFilteredCollections()){
    let total=0,cash=0,upi=0,creditRecovered=0;
    const sourceMap={},dailyMap={};
    list.forEach(e=>{
      const amount=num(e.amount);total+=amount;
      if(e.mode==="Cash")cash+=amount;
      if(e.mode==="UPI")upi+=amount;
      if(String(e.source||"").toLowerCase().includes("credit"))creditRecovered+=amount;
      const source=String(e.source||"Other");
      sourceMap[source]=(sourceMap[source]||0)+amount;
      const date=String(e.date||"Unknown");
      dailyMap[date]=(dailyMap[date]||0)+amount;
    });
    window.__collectionAnalytics={total,cash,upi,creditRecovered,sourceMap,dailyMap};
    updateCollectionSummaryUI();
    renderCollectionCharts();
    return window.__collectionAnalytics;
  }
  window.runCollectionAnalytics=runCollectionAnalytics;

  function updateCollectionSummaryUI(){
    const a=window.__collectionAnalytics;if(!a)return;
    [["collTotal",a.total],["collCash",a.cash],["collUPI",a.upi],["collCreditRecovered",a.creditRecovered]].forEach(([id,v])=>{
      const el=document.getElementById(id);if(el)el.textContent=money(v);
    });
    const count=document.getElementById("collResultCount");
    if(count)count.textContent=getFilteredCollections().length+" receipt(s) · filtered view";
  }

  let charts={mode:null,source:null,daily:null};
  function renderCollectionCharts(){
    const a=window.__collectionAnalytics;if(!a||typeof Chart==="undefined")return;
    const specs=[
      ["mode","collModeChart","doughnut",["Cash","UPI"],[a.cash,a.upi],"Payment method"],
      ["source","collSourceChart","bar",Object.keys(a.sourceMap),Object.values(a.sourceMap),"By source"],
      ["daily","collDailyChart","line",Object.keys(a.dailyMap).sort(),Object.keys(a.dailyMap).sort().map(k=>a.dailyMap[k]),"Daily receipts"]
    ];
    specs.forEach(([key,id,type,labels,data,label])=>{
      const canvas=document.getElementById(id);if(!canvas)return;
      charts[key]?.destroy();
      charts[key]=new Chart(canvas,{type,data:{labels,datasets:[{label,data,tension:.3,borderWidth:2,fill:key==="daily"?false:true}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type==="doughnut",position:"bottom"}},scales:type==="doughnut"?{}:{y:{beginAtZero:true}}}});
    });
  }

  function renderCollection(){
    const tbody=document.querySelector("#collectionHistory tbody");if(!tbody)return;
    const list=getFilteredCollections();
    if(!list.length){tbody.innerHTML='<tr><td colspan="5" style="text-align:center;color:#64748b;padding:22px;">No receipts match these filters.</td></tr>';return;}
    tbody.innerHTML=list.map(e=>'<tr>'+
      '<td>'+esc(e.date||"-")+'<br><small style="color:#64748b">'+esc(e.time||"")+'</small></td>'+
      '<td>'+esc(e.source||"Other")+'</td>'+
      '<td>'+esc(e.details||"-")+'</td>'+
      '<td>'+esc(e.mode||"-")+'</td>'+
      '<td style="font-weight:800;white-space:nowrap">'+money(e.amount)+'</td>'+
      '</tr>').join("");
  }
  window.renderCollection=renderCollection;
  function refreshCollectionView(){renderCollection();runCollectionAnalytics();}
  ["collPeriod","collModeFilter","collSearch"].forEach(id=>{
    const el=document.getElementById(id);
    el?.addEventListener(el.tagName==="INPUT"?"input":"change",refreshCollectionView);
  });
  document.getElementById("collClearFilters")?.addEventListener("click",()=>{
    const p=document.getElementById("collPeriod"),m=document.getElementById("collModeFilter"),s=document.getElementById("collSearch");
    if(p)p.value="all";if(m)m.value="all";if(s)s.value="";
    refreshCollectionView();
  });
  document.getElementById("collExportBtn")?.addEventListener("click",()=>{
    const rows=[["Date","Time","Source","Details","Mode","Amount","Currency"],...getFilteredCollections().map(e=>[e.date,e.time,e.source,e.details,e.mode,window.KSMoney.fixed(e.amount),window.KSMoney.code])];
    const csv="\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="kharchasaathi-collections-"+today()+".csv";a.click();URL.revokeObjectURL(url);
  });
  window.addEventListener("cloud-data-loaded",refreshCollectionView);
  window.addEventListener("collections-updated",refreshCollectionView);
  window.addEventListener("DOMContentLoaded",refreshCollectionView);
  console.log("📊 Collection Engine v4 ready");
})();
