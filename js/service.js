/* ===========================================================
   service.js — FINAL ERP BUILD (PART 1)
   FULL RESTORE + CREDIT SAFE + FILTERS RESTORED
=========================================================== */

(function () {

/* -------------------------------------------------- HELPERS */
const qs = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[ch]));
const num = v => isNaN(v = Number(v)) ? 0 : v;
const toDisplay = window.toDisplay || (d => d);
const toInternal = window.toInternalIfNeeded || (d => d);
const today = () => new Date().toISOString().slice(0, 10);

/* -------------------------------------------------- CLOUD-OWNED SERVICE STATE
   Never hydrate service records from a browser-global key. Firebase is the
   source of truth; the cloud pull runs after authentication and replaces this
   empty bootstrap state for the active UID.
*/
(function initServiceStore(){
  window.services = Array.isArray(window.services) ? window.services : [];
  // Browser storage is intentionally not used for business records.
})();

const ensureServices = () => {
  if(!Array.isArray(window.services))
    window.services = [];
  return window.services;
};

/* -------------------------------------------------- SAVE */
function saveServices(){

  /* Cloud is the only persistent source for service records. */

  /* CLOUD */
  cloudSaveDebounced?.(
    "services",
    window.services
  );

  /* SAFE CLOUD SYNC */
  if(typeof cloudPullAllIfAvailable==="function"){
    setTimeout(
      ()=>cloudPullAllIfAvailable(),
      200
    );
  }

  window.dispatchEvent(
    new Event("services-updated")
  );
}

/* -------------------------------------------------- FORM CLEAR */
function clearAddForm(){

  [
    "#svcCustomer","#svcPhone","#svcModel","#svcProblem","#svcAdvance",
    "#svcServiceName","#svcAddress","#svcScheduledAt","#svcDueDate",
    "#svcAssignedTo","#svcDescription","#svcServiceCategory","#svcCharge","#svcMaterialCost",
    "#svcLabourCost","#svcOtherCost"
  ].forEach(id=>{
    const el=qs(id);
    if(el) el.value="";
  });

  const d=qs("#svcReceivedDate");
  if(d) d.value=today();
}


/* -------------------------------------------------- FILTER HELPERS */
function clearCalendar(){
  qs("#svcFilterCalendar") &&
  (qs("#svcFilterCalendar").value="");
}

function clearDropdown(){
  qs("#svcFilterDate") &&
  (qs("#svcFilterDate").value="");
}


/* -------------------------------------------------- DATE FILTER BUILDER */
function buildDateFilter(){

  const sel = qs("#svcFilterDate");
  if(!sel) return;

  const set = new Set();

  ensureServices().forEach(j=>{

    if(j.date_in)
      set.add(j.date_in);

    if(j.date_out)
      set.add(j.date_out);

  });

  sel.innerHTML =
    `<option value="">All Dates</option>` +
    [...set]
      .sort((a,b)=>b.localeCompare(a))
      .map(d =>
        `<option value="${esc(d)}">
          ${esc(toDisplay(d))}
        </option>`
      ).join("");

}

/* -------------------------------------------------- FILTER ENGINE */
function getFiltered(){

  const list=ensureServices();

  const typeVal=
    qs("#svcFilterType")?.value||"all";

  const statusVal=
    (qs("#svcFilterStatus")?.value||"all")
      .toLowerCase();

  const dropDate=
    qs("#svcFilterDate")?.value||"";

  const calendarDate=
    qs("#svcFilterCalendar")?.value||"";

  const dateVal=calendarDate||dropDate;

  let out=[...list];

  if(typeVal!=="all")
    out=out.filter(j=>j.workType ? (j.workType===typeVal || j.item===typeVal) : j.item===typeVal);

  out=out.filter(j=>{
    const s=j.status;

    if(statusVal==="all") return true;
    if(statusVal==="pending") return s==="pending";
    if(statusVal==="completed")
      return s==="paid"&&!j.fromCredit;
    if(statusVal==="credit") return s==="credit";
    if(statusVal==="credit-paid")
      return s==="paid"&&j.fromCredit;
    if(statusVal==="failed") return s==="failed";
    if(statusVal==="cancelled") return s==="cancelled";

    return true;
  });

  if(dateVal)
    out=out.filter(j=>
      j.date_in===dateVal||
      j.date_out===dateVal
    );

  return out;
}

/* -------------------------------------------------- COUNTS */
function renderCounts(){

  const list=ensureServices();

  const pending=
    list.filter(j=>j.status==="pending" && j.workStatus!=="Cancelled").length;

  const completed=
    list.filter(j=>j.status==="paid" || j.workStatus==="Completed" || j.workStatus==="Completed — Payment Pending").length;

  const profit=
    list.filter(j=>j.status==="paid")
        .reduce((a,b)=>a+num(b.profit),0);

  qs("#svcPendingCount") &&
    (qs("#svcPendingCount").textContent=pending);

  qs("#svcCompletedCount") &&
    (qs("#svcCompletedCount").textContent=completed);

  qs("#svcTotalProfit") &&
    (qs("#svcTotalProfit").textContent=window.KSMoney.format(profit));

  const count=(status)=>list.filter(j=>j.workStatus===status).length;
  const set=(id,value)=>{const el=qs(id);if(el)el.textContent=value;};
  set("#svcTotalJobs",list.length);
  set("#svcScheduledCount",count("Scheduled"));
  set("#svcInProgressCount",count("In Progress"));
  set("#svcPaymentPendingCount",list.filter(j=>j.status==="credit").length);
  set("#svcRevenueTotal",window.KSMoney.format(list.reduce((sum,j)=>sum+(j.status==="paid"?num(j.paid):(j.advanceCollected?num(j.advance):0)),0)));
}

/* -------------------------------------------------- TABLES */
function renderTables(){

  const pendBody=qs("#svcTable tbody");
  const histBody=qs("#svcHistoryTable tbody");

  const f=getFiltered();

  const pending=f.filter(j=>j.status==="pending" && j.workStatus!=="Cancelled");
  const history=f.filter(j=>j.status!=="pending" || j.workStatus==="Cancelled");

  if(pendBody)
    pendBody.innerHTML=pending.length
      ? pending.map(j=>`
        <tr>
          <td>${esc(j.jobId)}</td>
          <td>${esc(toDisplay(j.date_in))}</td>
          <td>${esc(j.customer)}</td>
          <td>${esc(j.phone)}</td>
          <td>${esc(j.workType||j.item)}</td>
          <td>${esc(j.serviceName||j.model)}</td>
          <td>${esc(j.description||j.problem)}</td>
          <td>${esc(j.workStatus||"Pending")}</td>
          <td>
            <button class="small-btn svc-view"
              data-id="${esc(j.id)}">
              View / Update
            </button>
          </td>
        </tr>`).join("")
      : `<tr><td colspan="9">No pending jobs</td></tr>`;

  if(histBody)
    histBody.innerHTML=history.length
      ? history.map(j=>`
        <tr>
          <td>${esc(j.jobId)}</td>
          <td>${esc(toDisplay(j.date_in))}</td>
          <td>${j.date_out?esc(toDisplay(j.date_out)):"-"}</td>
          <td>${esc(j.customer)}</td>
          <td>${esc(j.phone)}</td>
          <td>${esc(j.item)}</td>
          <td>${window.KSMoney.format(num(j.invest))}</td>
          <td>${window.KSMoney.format(num(j.paid))}</td>
          <td>${window.KSMoney.format(num(j.profit))}</td>
          <td>
            ${
              j.status==="credit"
              ? `Credit
                 <button class="small-btn"
                   data-service-action="collect-credit" data-id="${esc(j.id)}">
                   Collect
                 </button>`
              : esc(j.status)
            }
          </td>
        </tr>`).join("")
      : `<tr><td colspan="10">No history</td></tr>`;
}
  /* -------------------------------------------------- PIE CHART */
let pieStatus=null;

function drawPieStatus(){

  const el=qs("#svcPieStatus");
  if(!el||typeof Chart==="undefined") return;

  const list=ensureServices();

  const values=[
    list.filter(j=>j.status==="pending").length,
    list.filter(j=>j.status==="credit").length,
    list.filter(j=>j.status==="paid").length,
    list.filter(j=>j.status==="failed").length,
    list.filter(j=>j.status==="cancelled").length
  ];

  pieStatus?.destroy();

  pieStatus=new Chart(el,{
    type:"pie",
    data:{
      labels:["Pending","Credit","Completed","Failed","Cancelled"],
      datasets:[{
        data:
          values.some(v=>v>0)
          ? values
          : [1,0,0,0]
      }]
    },
    options:{
      responsive:true,
      maintainAspectRatio:false
    }
  });
}


/* -------------------------------------------------- MONEY SUMMARY */
function renderMoneyList(){

  const box=qs("#svcMoneyBox");
  if(!box) return;

  let cash=0,upi=0,credit=0,collected=0,profit=0;
  const addReceived=(amount,mode)=>{
    if(mode==="UPI") upi+=amount;
    else cash+=amount;
    collected+=amount;
  };

  ensureServices().forEach(j=>{
    if(j.status==="paid"){
      const advance=j.advanceCollected?Math.min(num(j.advance),num(j.paid)):0;
      const balance=Math.max(0,num(j.paid)-advance);
      if(advance)addReceived(advance,j.advanceMode||"Cash");
      if(balance)addReceived(balance,j.paymentMode||"Cash");
      profit+=num(j.profit);
    }else if(j.advanceCollected && num(j.advance)>0){
      addReceived(num(j.advance),j.advanceMode||"Cash");
    }
    if(j.status==="credit") credit+=num(j.remaining);
  });

  box.innerHTML=`
    <h4>💰 Service Financial Summary</h4>
    <ul style="line-height:1.8;font-size:14px">
      <li>💵 Cash Collected: <b>${window.KSMoney.format(cash)}</b></li>
      <li>📲 UPI Collected: <b>${window.KSMoney.format(upi)}</b></li>
      <li>🕒 Credit Pending: <b>${window.KSMoney.format(credit)}</b></li>
      <li>✅ Total Collected: <b>${window.KSMoney.format(collected)}</b></li>
      <li>📈 Total Profit: <b>${window.KSMoney.format(profit)}</b></li>
    </ul>`;
}


/* -------------------------------------------------- ADD JOB */
function addJob(){

  const list=ensureServices();

  const job={
    currency:window.KSMoney.code,
    id:uid("svc"),
    jobId:String(list.length+1).padStart(2,"0"),
     time:new Date().toLocaleTimeString("en-IN",{
hour:"2-digit",
minute:"2-digit"
}),
    date_in:toInternal(
      qs("#svcReceivedDate")?.value||today()
    ),
    date_out:"",
    customer:esc(qs("#svcCustomer")?.value).trim(),
    phone:esc(qs("#svcPhone")?.value).trim(),
    item:(qs("#svcWorkType")?.value||"repair")==="repair" ? (qs("#svcItemType")?.value||"Other") : (qs("#svcWorkType")?.selectedOptions?.[0]?.textContent||"Other"),
    workType:qs("#svcWorkType")?.value||"repair",
    serviceCategory:esc(qs("#svcServiceCategory")?.value),
    serviceName:esc(qs("#svcServiceName")?.value).trim(),
    address:esc(qs("#svcAddress")?.value).trim(),
    scheduledAt:esc(qs("#svcScheduledAt")?.value),
    dueDate:esc(qs("#svcDueDate")?.value),
    assignedTo:esc(qs("#svcAssignedTo")?.value).trim(),
    description:esc(qs("#svcDescription")?.value).trim(),
    charge:num(qs("#svcCharge")?.value),
    materialCost:num(qs("#svcMaterialCost")?.value),
    labourCost:num(qs("#svcLabourCost")?.value),
    otherCost:num(qs("#svcOtherCost")?.value),
    workStatus:qs("#svcScheduledAt")?.value ? "Scheduled" : "New",
    model:esc(qs("#svcModel")?.value)||esc(qs("#svcServiceName")?.value),
    problem:esc(qs("#svcProblem")?.value)||esc(qs("#svcDescription")?.value),
    advance:num(qs("#svcAdvance")?.value),
    advanceMode:qs("#svcAdvanceMode")?.value||"Cash",
    paymentMode:qs("#svcPaymentMode")?.value||"Cash",
    advanceCollected:false,
    invest:0,
    paid:0,
    remaining:0,
    profit:0,
    status:"pending",
    fromCredit:false
  };

  if(!job.customer||(!job.phone&&!job.address)||(!job.problem&&!job.description&&!job.serviceName))
    return alert("Enter a customer and the service / work details.");
  if(![job.advance,job.charge,job.materialCost,job.labourCost,job.otherCost].every(window.KSMoney.valid))
    return alert("Enter amounts in steps of "+window.KSMoney.step+" "+window.KSMoney.code+".");
  if(job.advance<0 || job.charge<0 || job.materialCost<0 || job.labourCost<0 || job.otherCost<0)
    return alert("Amounts cannot be negative.");

  list.push(job);

  /* Record advance once at the time it is received. Later completion
     records only the balance, preventing duplicate collection entries. */
  if(job.advance>0 && typeof window.addCollectionEntry==="function"){
    window.addCollectionEntry("Service Advance",job.customer+" — "+(job.serviceName||job.item),job.advance,job.advanceMode);
    job.advanceCollected=true;
  }

  saveServices();
  clearAddForm();
  buildDateFilter();
  refresh();
}


/* -------------------------------------------------- COMPLETE */
async function completeJob(id,mode){

  const j=ensureServices().find(x=>x.id===id);
  if(!j) return;

  const estimatedCost=num(j.materialCost)+num(j.labourCost)+num(j.otherCost);
  const costInput=prompt("Total work cost / investment ("+window.KSMoney.code+"):",j.invest||window.KSMoney.round(estimatedCost));
  if(costInput===null)return;
  const billInput=prompt("Total service charge / bill ("+window.KSMoney.code+"):",j.charge||j.paid);
  if(billInput===null)return;
  const invest=Number(costInput),total=Number(billInput);
  if(!costInput.trim()||!billInput.trim()||![invest,total].every(window.KSMoney.valid))
    return alert("Enter amounts in steps of "+window.KSMoney.step+" "+window.KSMoney.code+".");
  if(!total) return;
  if(invest<0 || total<0 || total<num(j.advance)){
    alert("Costs cannot be negative, and the total bill cannot be less than the advance already received.");
    return;
  }

  j.invest=invest;
  j.charge=total;
  j.date_out=today();

  if(mode==="paid"){

    j.status="paid";
    j.workStatus="Completed";
    j.paid=total;
    j.remaining=0;
    j.profit=window.KSMoney.round(total-invest);
/* 🔥 LEDGER UPDATE (ASYNC SAFE) */
if(typeof updateLedgerField === "function"){

  const profitVal = Number(j.profit || 0);
  const investVal = Number(invest || 0);

  try{

    if(profitVal !== 0)
      await updateLedgerField("serviceProfit", profitVal);

    if(investVal > 0)
      await updateLedgerField("serviceInvestmentReturn", investVal);

  }catch(err){
    console.warn("Service ledger update failed:", err);
  }

}

/* COLLECTION ENTRY */
const balanceCollection=j.advanceCollected
  ? Math.max(0,total-num(j.advance))
  : total;
if(balanceCollection>0){
  window.addCollectionEntry?.(
    "Service Payment",
    j.customer+" — "+(j.serviceName||j.item),
    balanceCollection,
    j.paymentMode||"Cash"
  );
}

  }else{

    j.status="credit";
    j.workStatus="Completed — Payment Pending";
    j.paid=j.advance;
    j.remaining=window.KSMoney.round(total-j.advance);
    j.profit=0;
  }

  saveServices();
  buildDateFilter();
  refresh();
}


/* -------------------------------------------------- CREDIT COLLECT */
window.collectServiceCredit = async function(id){

  const j=ensureServices().find(x=>x.id===id);
  if(!j||j.status!=="credit") return;

  if(!confirm(`Collect ${window.KSMoney.format(j.remaining)}?`)) return;

  /* COLLECTION LEDGER ENTRY */
  window.addCollectionEntry?.(
  "Service Credit Cleared",
  `${j.customer} — ${j.item}`,
  j.remaining,
  j.paymentMode||"Cash"
);

  j.paid=window.KSMoney.round(j.paid+j.remaining);
  j.remaining=0;
  j.status="paid";
  j.workStatus="Completed";
  j.fromCredit=true;
  j.profit=window.KSMoney.round(j.paid-j.invest);
/* 🔥 LEDGER UPDATE ON CREDIT COLLECTION (ASYNC SAFE) */
if(typeof updateLedgerField === "function"){

  const profitVal = Number(j.profit || 0);
  const investVal = Number(j.invest || 0);

  try{

    if(profitVal !== 0)
      await updateLedgerField("serviceProfit", profitVal);

    if(investVal > 0)
      await updateLedgerField("serviceInvestmentReturn", investVal);

  }catch(err){
    console.warn("Service credit ledger update failed:", err);
  }

}

saveServices();
refresh();
};


/* -------------------------------------------------- FAIL */
function failJob(id){

  const j=ensureServices().find(x=>x.id===id);
  if(!j) return;

  j.status="failed";
  j.workStatus="Cancelled";
  j.date_out=today();
  j.invest=0;
  j.paid=0;
  j.remaining=0;
  j.profit=0;

  saveServices();
  refresh();
}


/* -------------------------------------------------- REFRESH */
function refresh(){

  renderCounts();
  renderTables();
  drawPieStatus();
  renderMoneyList();

  window.renderUniversalBar?.();
  
}

window.__svcRefresh=refresh;


/* -------------------------------------------------- WORK STATUS */
function updateWorkStatus(id,status){
  const job=ensureServices().find(item=>item.id===id);
  if(!job)return;
  job.workStatus=status;
  if(status==="Cancelled"){
    job.status="cancelled";
    job.date_out=today();
  }else if(status==="In Progress"){
    job.status="pending";
  }else if(status==="Completed"){
    job.status="paid";
    job.date_out=today();
  }
  saveServices();
  refresh();
}

function syncWorkTypeFields(){
  const type=qs("#svcWorkType")?.value||"repair";
  document.querySelectorAll("[data-svc-repair-only]").forEach(el=>{
    el.hidden=type!=="repair";
  });
  const title=qs("#svcServiceName");
  if(title){
    const labels={
      repair:"Repair job title (e.g. Screen replacement)",
      "home-service":"Home service (e.g. AC installation)",
      appointment:"Appointment type (e.g. Consultation)",
      professional:"Professional service (e.g. Accounting)",
      project:"Project name (e.g. Website development)",
      training:"Course / class name",
      custom:"Custom work / service name"
    };
    title.placeholder=labels[type]||"Service / work title";
  }
}
qs("#svcWorkType")?.addEventListener("change",syncWorkTypeFields);
syncWorkTypeFields();

/* -------------------------------------------------- SERVICE ACTION BUTTON MODAL */
function ensureServiceActionModal(){
  let modal=document.getElementById("svcActionModal");
  if(modal) return modal;

  modal=document.createElement("div");
  modal.id="svcActionModal";
  modal.hidden=true;
  modal.innerHTML=`
    <div class="svc-action-backdrop" data-svc-action-close></div>
    <div class="svc-action-dialog" role="dialog" aria-modal="true" aria-labelledby="svcActionTitle">
      <button type="button" class="svc-action-close" data-svc-action-close aria-label="Close">×</button>
      <div class="svc-action-icon">🛠️</div>
      <h3 id="svcActionTitle">Update Service Job</h3>
      <p id="svcActionJobInfo">Choose an action for this job</p>
      <div class="svc-action-buttons">
        <button type="button" class="svc-action-btn paid" data-svc-action="paid">✅ Complete &amp; Mark Paid</button>
        <button type="button" class="svc-action-btn credit" data-svc-action="credit">🕒 Complete — Payment Pending</button>
        <button type="button" class="svc-action-btn progress" data-svc-action="progress">🔧 Mark In Progress</button>
        <button type="button" class="svc-action-btn failed" data-svc-action="failed">↩️ Failed / Returned</button>
        <button type="button" class="svc-action-btn cancel" data-svc-action="cancel">✖ Cancel Work</button>
      </div>
      <button type="button" class="svc-action-cancel" data-svc-action-close>Close</button>
    </div>`;

  const style=document.createElement("style");
  style.textContent=`
    #svcActionModal[hidden]{display:none!important}
    #svcActionModal{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:18px}
    .svc-action-backdrop{position:absolute;inset:0;background:rgba(15,23,42,.68);backdrop-filter:blur(3px)}
    .svc-action-dialog{position:relative;width:min(100%,440px);max-height:90vh;overflow:auto;background:var(--ks-bg-card,#fff);color:var(--ks-text-main,#172033);border:1px solid var(--ks-border-soft,#dbe2ea);border-radius:22px;padding:24px;box-shadow:0 24px 70px rgba(0,0,0,.3)}
    .svc-action-icon{font-size:28px;margin-bottom:8px}
    .svc-action-dialog h3{margin:0 38px 6px 0;font-size:20px}
    #svcActionJobInfo{margin:0 0 18px;color:var(--ks-text-muted,#64748b);font-size:13px}
    .svc-action-buttons{display:grid;grid-template-columns:1fr;gap:10px}
    .svc-action-btn,.svc-action-cancel{width:100%;min-height:48px;border:1px solid var(--ks-border-soft,#dbe2ea);border-radius:12px;padding:12px 14px;text-align:left;font-size:14px;font-weight:650;background:var(--ks-bg-soft,#f8fafc);color:inherit;cursor:pointer}
    .svc-action-btn:active,.svc-action-cancel:active{transform:scale(.99)}
    .svc-action-btn.paid{background:#dcfce7;color:#166534;border-color:#86efac}
    .svc-action-btn.credit{background:#fef3c7;color:#92400e;border-color:#fcd34d}
    .svc-action-btn.progress{background:#dbeafe;color:#1e40af;border-color:#93c5fd}
    .svc-action-btn.failed{background:#ffedd5;color:#9a3412;border-color:#fdba74}
    .svc-action-btn.cancel{background:#fee2e2;color:#991b1b;border-color:#fca5a5}
    .svc-action-close{position:absolute;right:16px;top:12px;border:0;background:transparent;font-size:28px;color:inherit;cursor:pointer}
    .svc-action-cancel{margin-top:12px;text-align:center;background:transparent}
    @media(min-width:600px){.svc-action-buttons{grid-template-columns:1fr 1fr}.svc-action-btn:first-child,.svc-action-btn:nth-child(2){grid-column:span 2}}
  `;
  document.head.appendChild(style);
  document.body.appendChild(modal);
  return modal;
}

let activeServiceActionId=null;
function openServiceActionModal(id){
  const job=ensureServices().find(item=>item.id===id);
  if(!job) return;
  const modal=ensureServiceActionModal();
  activeServiceActionId=id;
  const info=document.getElementById("svcActionJobInfo");
  if(info) info.textContent="Job #"+(job.jobId||"")+" · "+(job.customer||"Customer")+" · "+(job.serviceName||job.model||job.item||"Service");
  modal.hidden=false;
  document.body.style.overflow="hidden";
  modal.querySelector('[data-svc-action="paid"]')?.focus();
}
function closeServiceActionModal(){
  const modal=document.getElementById("svcActionModal");
  if(modal) modal.hidden=true;
  activeServiceActionId=null;
  document.body.style.overflow="";
}

/* -------------------------------------------------- EVENTS */
document.addEventListener("click",e=>{
  const target=e.target.closest?.("button");
  if(!target)return;
  if(target.matches("[data-service-action=\"collect-credit\"]")){
    window.collectServiceCredit?.(target.dataset.id);
    return;
  }
  const viewBtn=target.closest(".svc-view");
  if(viewBtn){
    openServiceActionModal(viewBtn.dataset.id);
    return;
  }

  const closeBtn=e.target.closest("[data-svc-action-close]");
  if(closeBtn){
    closeServiceActionModal();
    return;
  }

  const actionBtn=e.target.closest("[data-svc-action]");
  if(!actionBtn || !activeServiceActionId) return;

  const id=activeServiceActionId;
  const action=actionBtn.dataset.svcAction;
  closeServiceActionModal();

  if(action==="paid") completeJob(id,"paid");
  else if(action==="credit") completeJob(id,"credit");
  else if(action==="failed"){
    if(confirm("Mark this job as Failed / Returned?")) failJob(id);
  }
  else if(action==="progress") updateWorkStatus(id,"In Progress");
  else if(action==="cancel"){
    if(confirm("Cancel this work? The job will remain in history.")) updateWorkStatus(id,"Cancelled");
  }
});

document.addEventListener("keydown",e=>{
  if(e.key==="Escape") closeServiceActionModal();
});


/* ADD BTN */
qs("#addServiceBtn")
?.addEventListener("click",addJob);


/* FILTER EVENTS */
qs("#svcFilterStatus")
?.addEventListener("change",refresh);

qs("#svcFilterType")
?.addEventListener("change",refresh);

qs("#svcFilterDate")
?.addEventListener("change",()=>{
  clearCalendar();
  refresh();
});

qs("#svcFilterCalendar")
?.addEventListener("change",()=>{
  clearDropdown();
  refresh();
});
/* -------------------------------------------------- INIT */
window.addEventListener("load",()=>{
  refresh();   // 🔥 Removed buildDateFilter()
});

})();


/* ===========================================================
   🔒 DAILY CLOSE AUTO CLEAR (SAFE)
=========================================================== */

window.clearServicesAfterClose = function(){
  /* Preserve historical work records after day close.
     Ledger closure must not erase the service register. */
  console.info("Service history retained after ledger close.");
};
