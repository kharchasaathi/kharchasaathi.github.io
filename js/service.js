/* ===========================================================
   service.js — FINAL ERP BUILD (PART 1)
   FULL RESTORE + CREDIT SAFE + FILTERS RESTORED
=========================================================== */

(function () {

/* -------------------------------------------------- HELPERS */
const qs = s => document.querySelector(s);
const esc = v => (v == null ? "" : String(v));
const num = v => isNaN(v = Number(v)) ? 0 : v;
const toDisplay = window.toDisplay || (d => d);
const toInternal = window.toInternalIfNeeded || (d => d);
const today = () => new Date().toISOString().slice(0, 10);

/* -------------------------------------------------- LOAD LOCAL CACHE */
(function initServiceStore(){
  try{
    const raw = localStorage.getItem("service-data");
    window.services = raw ? JSON.parse(raw) : [];
    if(!Array.isArray(window.services))
      window.services = [];
  }catch{
    window.services = [];
  }
})();

const ensureServices = () => {
  if(!Array.isArray(window.services))
    window.services = [];
  return window.services;
};

/* -------------------------------------------------- SAVE */
function saveServices(){

  /* LOCAL */
  try{
    localStorage.setItem(
      "service-data",
      JSON.stringify(window.services)
    );
  }catch{}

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
        `<option value="${d}">
          ${toDisplay(d)}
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
    (qs("#svcTotalProfit").textContent="₹"+profit);

  const count=(status)=>list.filter(j=>j.workStatus===status).length;
  const set=(id,value)=>{const el=qs(id);if(el)el.textContent=value;};
  set("#svcTotalJobs",list.length);
  set("#svcScheduledCount",count("Scheduled"));
  set("#svcInProgressCount",count("In Progress"));
  set("#svcPaymentPendingCount",list.filter(j=>j.status==="credit").length);
  set("#svcRevenueTotal","₹"+list.reduce((sum,j)=>sum+(j.status==="paid"?num(j.paid):(j.advanceCollected?num(j.advance):0)),0));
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
          <td>${j.jobId}</td>
          <td>${toDisplay(j.date_in)}</td>
          <td>${esc(j.customer)}</td>
          <td>${esc(j.phone)}</td>
          <td>${esc(j.workType||j.item)}</td>
          <td>${esc(j.serviceName||j.model)}</td>
          <td>${esc(j.description||j.problem)}</td>
          <td>${esc(j.workStatus||"Pending")}</td>
          <td>
            <button class="small-btn svc-view"
              data-id="${j.id}">
              View / Update
            </button>
          </td>
        </tr>`).join("")
      : `<tr><td colspan="9">No pending jobs</td></tr>`;

  if(histBody)
    histBody.innerHTML=history.length
      ? history.map(j=>`
        <tr>
          <td>${j.jobId}</td>
          <td>${toDisplay(j.date_in)}</td>
          <td>${j.date_out?toDisplay(j.date_out):"-"}</td>
          <td>${esc(j.customer)}</td>
          <td>${esc(j.phone)}</td>
          <td>${esc(j.item)}</td>
          <td>₹${j.invest}</td>
          <td>₹${j.paid}</td>
          <td>₹${j.profit}</td>
          <td>
            ${
              j.status==="credit"
              ? `Credit
                 <button class="small-btn"
                   onclick="collectServiceCredit('${j.id}')">
                   Collect
                 </button>`
              : j.status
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
      <li>💵 Cash Collected: <b>₹${cash}</b></li>
      <li>📲 UPI Collected: <b>₹${upi}</b></li>
      <li>🕒 Credit Pending: <b>₹${credit}</b></li>
      <li>✅ Total Collected: <b>₹${collected}</b></li>
      <li>📈 Total Profit: <b>₹${profit}</b></li>
    </ul>`;
}


/* -------------------------------------------------- ADD JOB */
function addJob(){

  const list=ensureServices();

  const job={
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
  const invest=num(prompt("Total work cost / investment ₹:",j.invest||estimatedCost));
  const total=num(prompt("Total service charge / bill ₹:",j.charge||j.paid));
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
    j.profit=total-invest;
/* 🔥 LEDGER UPDATE (ASYNC SAFE) */
if(typeof updateLedgerField === "function"){

  const profitVal = Number(j.profit || 0);
  const investVal = Number(invest || 0);

  try{

    if(profitVal > 0)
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
    j.remaining=total-j.advance;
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

  if(!confirm(`Collect ₹${j.remaining}?`)) return;

  /* COLLECTION LEDGER ENTRY */
  window.addCollectionEntry?.(
  "Service Credit Cleared",
  `${j.customer} — ${j.item}`,
  j.remaining,
  j.paymentMode||"Cash"
);

  j.paid+=j.remaining;
  j.remaining=0;
  j.status="paid";
  j.workStatus="Completed";
  j.fromCredit=true;
  j.profit=j.paid-j.invest;
/* 🔥 LEDGER UPDATE ON CREDIT COLLECTION (ASYNC SAFE) */
if(typeof updateLedgerField === "function"){

  const profitVal = Number(j.profit || 0);
  const investVal = Number(j.invest || 0);

  try{

    if(profitVal > 0)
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

/* -------------------------------------------------- EVENTS */
document.addEventListener("click",e=>{

  const btn=e.target.closest(".svc-view");
  if(!btn) return;

  const id=btn.dataset.id;

  const ch=prompt(
    "1 - Complete and mark Paid\n2 - Complete with Payment Pending\n3 - Failed / Returned\n4 - Mark In Progress\n5 - Cancel Work"
  );

  if(ch==="1") completeJob(id,"paid");
  else if(ch==="2") completeJob(id,"credit");
  else if(ch==="3") failJob(id);
  else if(ch==="4") updateWorkStatus(id,"In Progress");
  else if(ch==="5") updateWorkStatus(id,"Cancelled");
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
/* --------------------------------------------------
   CLEAR ALL — HISTORY ONLY + PROFIT SAFE
-------------------------------------------------- */
qs("#clearServiceBtn")
?.addEventListener("click", () => {

  const list = ensureServices();

  if (!list.length)
    return alert("No service history.");

  const earnedProfit =
    list
      .filter(j => j.status === "paid")
      .reduce((a,b) => a + num(b.profit), 0);

  if (!confirm(
`Delete all service history?

Earned Profit: ₹${earnedProfit}

Profit already counted in Net.
Clearing will NOT change ledger.

Continue?`
  )) return;

  window.services = [];

  saveServices();
  refresh();   // 🔥 Only this is needed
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
