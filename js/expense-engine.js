/* ===========================================================
   EXPENSE ENGINE v6
   Business Expense Recording System (Firestore + Full Report)
=========================================================== */

(function(){

if(window.__expenseEngineLoaded) return;
window.__expenseEngineLoaded = true;

console.log("%c💸 Expense Engine Loading...","color:#dc2626;font-weight:bold;");


/* ===========================================================
   GLOBAL STORE
=========================================================== */

window.expenses = [];


/* ===========================================================
   SAFE NUMBER
=========================================================== */

const num = v => isNaN(v = Number(v)) ? 0 : v;


/* ===========================================================
   LOAD EXPENSES FROM FIRESTORE
=========================================================== */

function expenseKey(e){
  if(e?.id) return "id:"+e.id;
  return "legacy:"+[e?.date||"",e?.category||"General",Number(e?.amount||0),e?.note||""].join("|");
}
function mergeExpenseLists(...lists){
  const out=[],counts=new Map();
  lists.forEach(list=>{
    const local=new Map();
    (Array.isArray(list)?list:[]).forEach(item=>{
      if(!item || typeof item!=="object") return;
      const key=expenseKey(item), n=(local.get(key)||0)+1;
      local.set(key,n);
      if(n>(counts.get(key)||0)){out.push({...item});counts.set(key,n);}
    });
  });
  return out;
}
function selectedExpenseDate(){
  return document.getElementById("expDate")?.value || ledgerEngine?.getDateKey?.() || "";
}
async function loadExpenses(date=selectedExpenseDate()){
  const user=auth?.currentUser;
  if(!user || !window.ledgerEngine || !date) return;
  try{
    const snap=await db.collection("users").doc(user.uid).collection("ledger").doc(date).get();
    const data=snap.exists?(snap.data()||{}):{};
    const dayItems=Array.isArray(data.expenses)?data.expenses:[];
    window.__ledgerExpenseRecords=window.__ledgerExpenseRecords||{};
    window.__ledgerExpenseRecords[date]=dayItems;
    window.expenses=mergeExpenseLists(window.expenses,dayItems,...Object.values(window.__ledgerExpenseRecords));
    renderExpenses();
  }catch(err){
    console.error("Expense load failed",err);
    const status=document.getElementById("expenseStatus");
    if(status) status.textContent="Could not load expense records. Please refresh and try again.";
  }
}

/* ===========================================================
   ADD EXPENSE
=========================================================== */

async function addExpense(amount,note=""){
  const user=auth?.currentUser;
  if(!user){alert("Login required");return false;}
  if(!window.ledgerEngine){alert("Ledger engine not ready");return false;}
  const L=ledgerEngine.getCurrent();
  if(!L){alert("Ledger not loaded");return false;}
  if(L.isClosed){alert("Ledger already closed for today");return false;}
  amount=num(amount);
  if(!Number.isFinite(amount)||!window.KSMoney.valid(amount)||amount<=0){alert("Enter a valid amount");return false;}
  const date=ledgerEngine.getDateKey();
  const chosenDate=document.getElementById("expDate")?.value||date;
  if(chosenDate!==date){
    alert("You can view previous dates here. New expenses can only be added to the active ledger date.");
    return false;
  }
  const category=(document.getElementById("expCat")?.value||"").trim()||"General";
  const record={id:"exp_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,9),
    date,category,currency:window.KSMoney.code,amount,note:String(note||"").trim(),createdAt:Date.now()};
  const root=db.collection("users").doc(user.uid);
  const globalRef=root.collection("data").doc("expenses");
  const dayRef=root.collection("ledger").doc(date);
  try{
    const committed=await db.runTransaction(async tx=>{
      const [globalSnap,daySnap]=await Promise.all([tx.get(globalRef),tx.get(dayRef)]);
      const gd=globalSnap.exists?(globalSnap.data()||{}):{};
      const dd=daySnap.exists?(daySnap.data()||{}):{};
      if(!daySnap.exists||auth.currentUser!==user||window.__cloudResetInProgress||!window.__cloudReady||
         date!==ledgerEngine.getDateKey()||date!==window.todayDate()||
         (globalSnap.exists&&!Array.isArray(gd.value))||(dd.expenses!=null&&!Array.isArray(dd.expenses))||
         [...gd.value||[],...dd.expenses||[]].some(e=>e.id===record.id))throw Error("Check the open day");
      const next=ledgerEngine.adjust(dd,{expensesTotal:amount});
      tx.set(globalRef,{value:mergeExpenseLists(Array.isArray(gd.value)?gd.value:[],[record]),updated:Date.now()});
      tx.set(dayRef,{...next,expenses:mergeExpenseLists(Array.isArray(dd.expenses)?dd.expenses:[],[record]),updatedAt:Date.now()},{merge:true});
      return next;
    });
    if(auth.currentUser!==user||!window.__cloudReady)return false;
    ledgerEngine.accept(date,committed);
    window.expenses=mergeExpenseLists(window.expenses,[record]);
    window.__ledgerExpenseRecords=window.__ledgerExpenseRecords||{};
    window.__ledgerExpenseRecords[date]=mergeExpenseLists(window.__ledgerExpenseRecords[date]||[],[record]);
  }catch(err){
    console.error("Expense save failed",err);
    alert("Expense could not be saved. No ledger total was changed.");
    return false;
  }
  renderExpenses();window.renderUniversalBar?.();
  window.dispatchEvent(new Event("ledger-updated"));
  return true;
}

/* ===========================================================
   RENDER EXPENSE TABLE
=========================================================== */

function renderExpenses(){
  const tbody=document.querySelector("#expensesTable tbody"),totalEl=document.getElementById("expTotal");
  if(!tbody) return;
  const date=selectedExpenseDate();
  const rows=(Array.isArray(window.expenses)?window.expenses:[]).filter(e=>!date||e.date===date)
    .sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  tbody.innerHTML="";let total=0;
  rows.forEach(e=>{
    total+=num(e.amount);
    const tr=document.createElement("tr");
    [e.date||"",e.category||"General",window.KSMoney.format(e.amount),e.note||""].forEach(v=>{
      const td=document.createElement("td");td.textContent=String(v);tr.appendChild(td);
    });
    const action=document.createElement("td");
    if(e.date===ledgerEngine?.getDateKey?.()&&!ledgerEngine.getCurrent()?.isClosed){
      const btn=document.createElement("button");btn.type="button";btn.className="small-btn";
      btn.textContent="Delete";btn.addEventListener("click",()=>window.deleteExpenseById(e.id,e));action.appendChild(btn);
    }else action.textContent="—";
    tr.appendChild(action);tbody.appendChild(tr);
  });
  if(totalEl) totalEl.textContent=window.KSMoney.format(total);
  const status=document.getElementById("expenseStatus");
  if(status) status.textContent=rows.length?rows.length+" expense record(s) for "+date:"No expense records for "+date+".";
}

/* ===========================================================
   DELETE EXPENSE
=========================================================== */

window.deleteExpenseById=async function(id,record){
  const user=auth?.currentUser;if(!user||!record)return;
  const date=record.date;
  if(date!==ledgerEngine?.getDateKey?.()||ledgerEngine.getCurrent()?.isClosed){
    alert("Only expenses in the active, open ledger day can be deleted here.");return;
  }
  if(!confirm("Delete this expense? The daily expense total and counter balance will be recalculated."))return;
  const root=db.collection("users").doc(user.uid),globalRef=root.collection("data").doc("expenses"),dayRef=root.collection("ledger").doc(date);
  const matches=item=>id?item?.id===id:(item?.date===record.date&&(item?.category||"General")===(record.category||"General")&&num(item?.amount)===num(record.amount)&&(item?.note||"")===(record.note||""));
  try{
    const committed=await db.runTransaction(async tx=>{
      const [gs,ds]=await Promise.all([tx.get(globalRef),tx.get(dayRef)]);
      const gd=gs.exists?(gs.data()||{}):{},dd=ds.exists?(ds.data()||{}):{};
      const removeOne=list=>{let removed=false;return list.filter(item=>{if(!removed&&matches(item)){removed=true;return false;}return true;});};
      if(!ds.exists||auth.currentUser!==user||window.__cloudResetInProgress||!window.__cloudReady||
         date!==ledgerEngine.getDateKey()||date!==window.todayDate()||
         (gs.exists&&!Array.isArray(gd.value))||(dd.expenses!=null&&!Array.isArray(dd.expenses)))throw Error("Check the open day");
      const linked=[...(gd.value||[]),...(dd.expenses||[])].filter(matches);
      if(!linked.length||linked.some(e=>num(e.amount)!==num(record.amount)||(e.date&&e.date!==date)))throw Error("Expense changed");
      const next=ledgerEngine.adjust(dd,{expensesTotal:-num(record.amount)});
      tx.set(globalRef,{value:removeOne(Array.isArray(gd.value)?gd.value:[]),updated:Date.now()},{merge:true});
      tx.set(dayRef,{...next,expenses:removeOne(Array.isArray(dd.expenses)?dd.expenses:[]),updatedAt:Date.now()},{merge:true});
      return next;
    });
    if(auth.currentUser!==user||!window.__cloudReady)return;
    ledgerEngine.accept(date,committed);
  }catch(err){console.error("Expense delete failed",err);alert("Delete failed. No ledger total was changed.");return;}
  const removeLocalOne=list=>{let removed=false;return list.filter(item=>{if(!removed&&matches(item)){removed=true;return false;}return true;});};
  window.expenses=removeLocalOne(window.expenses||[]);
  if(window.__ledgerExpenseRecords?.[date])window.__ledgerExpenseRecords[date]=removeLocalOne(window.__ledgerExpenseRecords[date]);
  renderExpenses();window.renderUniversalBar?.();window.dispatchEvent(new Event("ledger-updated"));
};

/* ===========================================================
   DAILY LEDGER REPORT GENERATOR
=========================================================== */

function generateDailyLedgerReport(){

  if(!window.ledgerEngine) return "";

  const L = ledgerEngine.getCurrent();
  if(!L) return "";

  const date = ledgerEngine.getDateKey();

  const sales = window.sales || [];
  const services = window.services || [];
  const withdraws = window.withdraws || [];

  let report="";

  report+="KHARCHASAATHI DAILY LEDGER\n";
  report+=`Date: ${date}\n\n`;


  /* OPENING */

  report+="OPENING BALANCE\n";
  report+=`${window.KSMoney.format(L.openingBalance)}\n\n`;


  /* SALES */

  report+="SALES\n";

  sales
  .filter(s=>s.date===date)
  .forEach(s=>{

    report+=
    `${(s.product||"Item").padEnd(15)} ${num(s.qty)||1}   ${window.KSMoney.format(s.total)}\n`;

  });

  report+="--------------------------------\n";
  report+=`Sales Total: ${window.KSMoney.format(L.salesTotal)}\n`;
  report+=`Sales Profit: ${window.KSMoney.format(L.salesProfit)}\n`;
  report+=`Stock Investment Return: ${window.KSMoney.format(L.salesInvestmentReturn)}\n\n`;


  /* SERVICE */

  report+="SERVICE\n";

  services
  .filter(s=>s.date===date)
  .forEach(s=>{

    report+=
    `${(s.model||"Service").padEnd(20)} ${window.KSMoney.format(s.paid)}\n`;

  });

  report+="--------------------------------\n";
  report+=`Service Collection: ${window.KSMoney.format(L.serviceCollection)}\n`;
  report+=`Service Profit: ${window.KSMoney.format(L.serviceProfit)}\n`;
  report+=`Service Investment Return: ${window.KSMoney.format(L.serviceInvestmentReturn)}\n\n`;


  /* EXPENSES */

  report+="EXPENSES\n";

  window.expenses
  .filter(e=>e.date===date)
  .forEach(e=>{

    report+=`${e.category.padEnd(15)} ${window.KSMoney.format(e.amount)}\n`;

  });

  report+="--------------------------------\n";
  report+=`Total Expenses: ${window.KSMoney.format(L.expensesTotal)}\n\n`;


  /* Tax */

  report+="Tax\n";
  report+=`Collected: ${window.KSMoney.format(L.gstCollected)}\n`;
  report+=`Paid: ${window.KSMoney.format(L.gstPaid)}\n\n`;


  /* WITHDRAW */

  report+="WITHDRAW\n";

  withdraws.forEach(w=>{
    report+=`${w.note||"Withdraw"} ${window.KSMoney.format(w.amount)}\n`;
  });

  report+="\n--------------------------------\n";


  /* COUNTER BALANCE */

  report+="COUNTER BALANCE BREAKDOWN\n\n";

  report+=`Opening Balance: ${window.KSMoney.format(L.openingBalance)}\n`;
  report+=`Sales Collection: ${window.KSMoney.format(L.salesTotal)}\n`;
  report+=`Service Collection: ${window.KSMoney.format(L.serviceCollection)}\n`;
  report+=`Tax Collected: ${window.KSMoney.format(L.gstCollected)}\n`;
  report+=`Stock Investment Return: ${window.KSMoney.format(L.salesInvestmentReturn)}\n`;
  report+=`Service Investment Return: ${window.KSMoney.format(L.serviceInvestmentReturn)}\n\n`;

  report+=`Stock Investment: -${window.KSMoney.format(L.stockInvestment)}\n`;
  report+=`Service Investment: -${window.KSMoney.format(L.serviceInvestment)}\n`;
  report+=`Expenses: -${window.KSMoney.format(L.expensesTotal)}\n`;
  report+=`Withdraw: -${window.KSMoney.format(L.withdrawalsTotal)}\n`;
  report+=`Tax Paid: -${window.KSMoney.format(L.gstPaid)}\n\n`;

  report+="--------------------------------\n";
  report+=`COUNTER BALANCE: ${window.KSMoney.format(L.closingBalance)}\n\n`;


  /* CLOSE DAY */

  report+="--------------------------------\n";
  report+="CLOSE DAY SUMMARY\n\n";

  report+=`Closing Balance: ${window.KSMoney.format(L.closingBalance)}\n`;
  report+=`Next Day Opening: ${window.KSMoney.format(L.closingBalance)}\n`;
  report+="Day Status: CLOSED\n";

  report+="--------------------------------\n";

  return report;

}


/* ===========================================================
   DOWNLOAD LEDGER
=========================================================== */

window.downloadLedger=function(){

  const text=generateDailyLedgerReport();
  if(!text) return;

  const blob=new Blob([text],{type:"text/plain"});

  const url=URL.createObjectURL(blob);

  const a=document.createElement("a");

  a.href=url;
  a.download=
  `ledger-${ledgerEngine.getDateKey()}.txt`;

  a.click();

  URL.revokeObjectURL(url);

};


/* ===========================================================
   WHATSAPP SHARE
=========================================================== */

window.shareLedgerWhatsApp=function(){

  const txt=generateDailyLedgerReport();
  if(!txt) return;

  const url=
  "https://wa.me/?text="+
  encodeURIComponent(txt);

  window.open(url,"_blank");

};


/* ===========================================================
   PROMPT EXPENSE INPUT
=========================================================== */

async function promptExpense(){

  const amt=prompt("Enter expense amount ("+window.KSMoney.code+")");
  if(!amt) return;

  const note=
  prompt("Expense note (optional)");

  await addExpense(num(amt),note||"");

}


/* ===========================================================
   PUBLIC API
=========================================================== */

window.expenseEngine={

  addExpense,
  promptExpense,
  renderExpenses,
  loadExpenses

};

console.log(
"%c💸 Expense Engine READY ✔",
"color:#dc2626;font-weight:bold"
);

})();
