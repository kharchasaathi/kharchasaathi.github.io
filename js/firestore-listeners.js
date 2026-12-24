/* ===========================================================
   firestore-listeners.js — HARDENED v21
   FULL SAFE + UNSUBSCRIBE + CLOUD WAIT + WRITE LOCK
=========================================================== */

(function () {

/* --------------------------------------------------
   DUPLICATE FILE LOAD BLOCK
-------------------------------------------------- */

if (window.__fsListenersAttached){
  console.warn("🔥 Firestore listeners already attached");
  return;
}

window.__fsListenersAttached = true;
window.__fsUnsubs = [];

console.log(
"%c👂 Firestore listeners system booting...",
"color:#03a9f4;font-weight:bold;"
);


/* ==================================================
   FIREBASE GUARD (FIX #1)
================================================== */

if(!window.db || !window.auth){
  console.error("🔥 Firebase not ready. Listeners aborted.");
  return;
}

const db   = window.db;
const auth = window.auth;


/* ==================================================
   SAFE FUNCTION CALL WRAPPER
================================================== */

function safeCall(fnName){

  const fn = window[fnName];

  if(typeof fn === "function"){
    try{
      fn();
    }catch(err){
      console.warn(`⚠️ ${fnName} crashed`,err);
    }
  }

}


/* ==================================================
   SAFE ARRAY
================================================== */

function safeArray(v){
  return Array.isArray(v) ? v : [];
}


/* ==================================================
   SAFE UI REFRESH
================================================== */

function safeRefresh(){

  safeCall("renderSales");
  safeCall("renderCollection");
  safeCall("renderDashboard");
  safeCall("updateSummaryCards");
  safeCall("renderWithdraw");

  setTimeout(()=>{

    safeCall("renderUniversalBar");
    safeCall("runLedgerAudit");

  },50);

}


/* ==================================================
   COLLECTION WRITE LOCK
================================================== */

function attachCollectionWriteGuard(){

  if(!window.addCollectionEntry) return;
  if(window.__collectionGuardAttached) return;

  window.__collectionGuardAttached = true;

  const oldAdd = window.addCollectionEntry;

  window.__collectionWriteLock = false;

  window.addCollectionEntry = function (...args){

    // New credit-payment flows carry a stable idempotency key.
    // Let the collection engine deduplicate those by key and preserve its Promise result.
    const idempotencyKey=String(args[4]||"").trim();
    if(idempotencyKey){
      return oldAdd(...args);
    }

    if(window.__collectionWriteLock){
      console.warn("🚫 Duplicate collection blocked");
      return Promise.resolve(false);
    }

    window.__collectionWriteLock = true;

    try{
      return oldAdd(...args);
    }
    finally{

      setTimeout(()=>{

        window.__collectionWriteLock = false;

      },500);

    }

  };

  console.log("🔒 Collection write-lock active");

}


/* ==================================================
   CLEAR OLD LISTENERS
================================================== */

function clearAllListeners(){

  if(!window.__fsUnsubs) return;

  window.__fsUnsubs.forEach(unsub=>{
    try{unsub();}catch{}
  });

  window.__fsUnsubs = [];

  console.log("🧹 Old listeners cleared");

}


/* ==================================================
   WAIT FOR CLOUD READY
================================================== */

let listenerEpoch=0;
let pendingAttach;
function waitForCloudReady(cb){

  if(window.__cloudReady && auth.currentUser){
    cb();
    return;
  }

  pendingAttach=setInterval(()=>{

    if(window.__cloudReady && auth.currentUser){
      clearInterval(pendingAttach);
      cb();
    }

  },300);

}


/* ==================================================
   ATTACH LISTENERS
================================================== */

function attachListeners(){

  clearAllListeners();

  const epoch=listenerEpoch;
  const uid = auth.currentUser.uid;

  const ref =
  db.collection("users")
    .doc(uid)
    .collection("data");

  attachCollectionWriteGuard();


  function listen(docName,handler){

    const unsub =
    ref.doc(docName)
      .onSnapshot(snap=>{

        // Ignore queued snapshot callbacks while a reset is replacing all business data.
        if(window.__cloudResetInProgress) return;
        if(epoch!==listenerEpoch || auth.currentUser?.uid!==uid || !window.__cloudReady ||
           snap.metadata?.fromCache) return;
        if(!snap.exists){
          if(docName==="gstSettings")handler(null);
          return;
        }

        /* FIX #2 SAFE SNAPSHOT */
        const data = snap.data() || {};

        if(window.KSMoney && ["stock","sales","services","creditBookEntries","expenses","collections","withdrawals"].includes(docName)){
          try{window.KSMoney.checkBooks([data.value]);}
          catch(error){window.KSMoney.pauseBooks(error);return;}
        }
        handler(docName==="gstSettings" ? (data.value??false) : data.value);

      });

    window.__fsUnsubs.push(unsub);

  }


/* ================= TYPES ================= */

listen("types",v=>{
  window.types = safeArray(v);
  safeCall("renderTypes");
  console.log("🔄 Types synced");
});


/* ================= STOCK ================= */

listen("stock",v=>{
  window.stock = safeArray(v);
  safeCall("renderStock");
  safeCall("renderUniversalBar");
  console.log("🔄 Stock synced");
});


/* ================= WANTING ================= */

listen("wanting",v=>{
  window.wanting = safeArray(v);
  safeCall("renderWanting");
  console.log("🔄 Wanting synced");
});


/* ================= SALES ================= */

listen("sales",v=>{
  window.sales = safeArray(v);
  safeRefresh();
  window.dispatchEvent(new Event("sales-updated"));
  console.log("🔄 Sales synced");
});

listen("creditBookEntries",v=>{
  window.creditBookEntries = safeArray(v);
  safeCall("renderCreditBook");
  console.log("🔄 Credit Book synced");
});


/* ================= SERVICES ================= */

listen("services",v=>{
  window.services = safeArray(v);
  safeRefresh();
  console.log("🔄 Services synced");
});


/* ================= EXPENSES ================= */

listen("expenses",v=>{
  const merge=(...lists)=>{
    const out=[],counts=new Map();
    lists.forEach(list=>{
      const local=new Map();
      safeArray(list).forEach(item=>{
        if(!item||typeof item!=="object")return;
        const key=item.id?"id:"+item.id:"legacy:"+[item.date||"",item.category||"General",Number(item.amount||0),item.note||""].join("|");
        const n=(local.get(key)||0)+1;local.set(key,n);
        if(n>(counts.get(key)||0)){out.push({...item});counts.set(key,n);}
      });
    });
    return out;
  };
  window.expenses=merge(v,Object.values(window.__ledgerExpenseRecords||{}).flat());
  safeCall("renderExpenses");safeRefresh();
  console.log("🔄 Expenses synced without dropping ledger-only details");
});


/* ================= COLLECTIONS ================= */

listen("collections",v=>{
  window.collections = safeArray(v);
  safeRefresh();
  console.log("🔄 Collections synced");
});


/* ================= GST SETTINGS ================= */
listen("gstSettings",v=>{
  window.dispatchEvent(new CustomEvent("gst-settings-loaded",{detail:v}));
});


/* ================= WITHDRAWALS ================= */

listen("withdrawals",v=>{
  window.__withdrawals = safeArray(v);
  safeCall("renderWithdraw");
  safeCall("renderUniversalBar");
  safeCall("runLedgerAudit");
  console.log("🔄 Withdrawals synced");
});


/* ================= UNIVERSAL METRICS ================= */

listen("unMetrics",v=>{

  window.__unMetrics =
  Object.assign(window.__unMetrics || {},v || {});

  safeCall("renderUniversalBar");
  safeCall("renderDashboard");
  safeCall("runLedgerAudit");

  console.log("🔄 Universal metrics synced");

});


/* ================= OFFSETS ================= */

listen("offsets",v=>{

  window.__offsets =
  Object.assign(window.__offsets || {},v || {});

  safeCall("renderUniversalBar");
  safeCall("runLedgerAudit");

  console.log(
  "%c🔄 Offsets realtime synced",
  "color:#4caf50;font-weight:bold;"
  );

});


/* ================= DASHBOARD OFFSET ================= */

listen("dashboardOffset",v=>{

  window.__dashboardOffset = Number(v || 0);

  safeCall("updateSummaryCards");

  console.log("🔄 Dashboard offset synced");

});


console.log(
"%c👂 Listeners attached for user:",
"color:#4caf50;font-weight:bold;",
uid
);

}


/* ==================================================
   AUTH WATCHER
================================================== */

auth.onAuthStateChanged(user=>{
  const epoch=++listenerEpoch;
  clearInterval(pendingAttach);
  clearAllListeners();
  if(user)waitForCloudReady(()=>{
    if(epoch===listenerEpoch && auth.currentUser?.uid===user.uid)attachListeners();
  });
});

})();
