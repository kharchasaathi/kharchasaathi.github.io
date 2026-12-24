/* ===========================================================
firebase.js — V31 PRODUCTION MERGE (CLOUD + AUTO USER SAFE)

✔ Full cloud engine retained
✔ Auto Firestore user document creation
✔ 14 days free trial auto start
✔ Email verification compulsory
✔ No login loop
✔ No "Account setup incomplete"
✔ Multi-device safe
✔ Ledger audit auto trigger
=========================================================== */

console.log("%c🔥 firebase.js loading...","color:#ff9800;font-weight:bold;");

(function(){

if (window.__firebase_loaded){
  console.warn("firebase.js already initialized → skipped");
  return;
}
window.__firebase_loaded = true;

/* ===========================================================
CONFIG
=========================================================== */

const firebaseConfig = {
  apiKey:"AIzaSyC1TSwODhcD88-IizbteOGF-bbebAP6Poc",
  authDomain:"kharchasaathi-main.firebaseapp.com",
  projectId:"kharchasaathi-main",
  storageBucket:"kharchasaathi-main.firebasestorage.app",
  messagingSenderId:"116390837159",
  appId:"1:116390837159:web:a9c45a99d933849f4c9482"
};

if (!firebase.apps.length){
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db   = firebase.firestore();

window.auth = auth;
window.db   = db;
// This page has its own read-only auth observer and never initializes user records.
if (location.pathname === "/subscribe.html") return;

// One-time retirement of legacy browser-side application data.
// No business data or preferences are read from browser storage anymore.
try{
  ["service-data","ks-gst-settings","ks-admin-pw","ks-user-email","ks-language"]
    .forEach(key=>localStorage.removeItem(key));
}catch(error){
  console.warn("Legacy browser data cleanup was unavailable:",error);
}

console.log("%c☁️ Firebase connected!","color:#4caf50;font-weight:bold;");

/* ===========================================================
GLOBAL FLAGS
=========================================================== */

window.__cloudReady  = false;
window.__cloudPulled = false;
window.__currentUser = null;

const __debounceTimers = {};

/* ===========================================================
SAFE CALL (for audit trigger)
=========================================================== */

function safeCall(fn){
  try{
    if(typeof window[fn] === "function"){
      window[fn]();
    }
  }catch(e){
    console.warn("⚠️ Safe call failed:",fn,e);
  }
}

/* ===========================================================
ENSURE USER DOCUMENT EXISTS
=========================================================== */

async function ensureUserDoc(user){

  // Admin enrollment uses Google proof before the backend grants the claim.
  // Avoid creating a customer trial while that controlled flow is in progress.
  if(window.__ksAdminEnrollmentPending === true) return;

  const ref  = db.collection("users").doc(user.uid);
  const snap = await ref.get();

  if(!snap.exists){

    const tokenResult = await user.getIdTokenResult(true);
    const isAdmin = tokenResult?.claims?.admin === true;

    console.log("🆕 Creating Firestore user document...");

    const accountData = {
      email: user.email,
      businessSetupRequired: true,
      currencySetupVersion: 1,
      createdAt: Date.now()
    };

    // Admin accounts are exempt from customer trial/subscription.
    // The Admin claim is issued only by the trusted Cloud Function.
    if(isAdmin){
      accountData.accountType = "admin";
      accountData.subscriptionExempt = true;
    }else{
      accountData.plan = "free_trial";
      accountData.trialStartedAt = Date.now();
      accountData.trialEndsAt = Date.now() + (14*24*60*60*1000);
      accountData.subscriptionActive = false;
    }

    await ref.set(accountData);
    console.log("✅ User document created");
    return accountData;
  }
  return snap.data();
}

/* ===========================================================
CLOUD LOAD
=========================================================== */

async function cloudLoad(key){
  const user = auth.currentUser;
  if(!user) return null;

  try{
    const snap = await db
      .collection("users")
      .doc(user.uid)
      .collection("data")
      .doc(key)
      .get();

    if(key==="gstSettings" && snap.exists)return snap.data()?.value??false;
    return snap.exists ? snap.data().value : null;
  }catch(e){
    console.warn("Cloud load failed:",key,e);
    if(window.KSMoney?.canChoose && key!=="gstSettings")throw e;
    // A failed tax read must not silently switch a taxable shop to tax-free.
    if(key==="gstSettings")return false;
    return null;
  }
}
window.cloudLoad = cloudLoad;

/* ===========================================================
CLOUD SAVE
=========================================================== */

const __cloudPendingWrites = Object.create(null);

function cloudSaveDebounced(key,value){

  // A reset pauses new writes so a delayed save cannot restore old records.
  if(!window.__cloudReady || window.__cloudResetInProgress) return;
  const user = auth.currentUser;
  if(!user) return;

  if(__debounceTimers[key]){
    clearTimeout(__debounceTimers[key]);
    delete __debounceTimers[key];
  }

  __debounceTimers[key] = setTimeout(async ()=>{
    delete __debounceTimers[key];
    let writePromise = null;
    try{
      // Re-check the lock when the debounce fires, not only when scheduled.
      if(window.__cloudResetInProgress) return;
      // A debounce created under one session must never write after the
      // browser has authenticated a different UID.
      if(auth.currentUser?.uid !== user.uid) return;
      const safeValue = JSON.parse(JSON.stringify(value));
      writePromise = db
        .collection("users")
        .doc(user.uid)
        .collection("data")
        .doc(key)
        .set({
          value: safeValue,
          updated: Date.now()
        });
      __cloudPendingWrites[key] = writePromise;
      await writePromise;
    }catch(e){
      console.error("Cloud save failed:",key,e);
      if(key==="gstSettings" && auth.currentUser?.uid===user.uid &&
         !__debounceTimers[key] && __cloudPendingWrites[key]===writePromise){
        window.dispatchEvent(new CustomEvent("gst-settings-loaded",{detail:false}));
      }
    }finally{
      if(writePromise && __cloudPendingWrites[key] === writePromise){
        delete __cloudPendingWrites[key];
      }
    }
  },500);
}
window.cloudSaveDebounced = cloudSaveDebounced;

// Pause debounced saves, cancel timers, and wait for writes already in flight.
// Reset code writes the authoritative empty snapshots only after this resolves.
window.pauseCloudSavesAndFlush = async function(){
  window.__cloudResetInProgress = true;
  Object.keys(__debounceTimers).forEach(key=>{
    clearTimeout(__debounceTimers[key]);
    delete __debounceTimers[key];
  });
  const pending = Object.values(__cloudPendingWrites);
  if(pending.length) await Promise.allSettled(pending);
};

window.resumeCloudSaves = function(){
  window.__cloudResetInProgress = false;
};

/* ===========================================================
FULL CLOUD PULL
=========================================================== */

async function cloudPullAll(){

  if(window.__cloudPulled) return;
  const pullUser = auth.currentUser;
  if(!pullUser) return;

  const keys = [
    "types","stock","sales","wanting",
    "expenses","services","collections","creditBookEntries",
    "offsets","dashboardOffset",
    "unMetrics","withdrawals","gstSettings"
  ];

  const results = await Promise.all(keys.map(k => cloudLoad(k)));

  // Discard a response if the active Firebase account changed while the
  // Firestore reads were in flight.
  if(auth.currentUser?.uid !== pullUser.uid) return;

  const [
    types,stock,sales,wanting,
    expenses,services,collections,creditBookEntries,
    offsets,dashboardOffset,
    unMetrics,withdrawals,gstSettings
  ] = results;

  if(window.KSMoney){
    try{
      window.KSMoney.checkBooks([stock,sales,expenses,services,collections,creditBookEntries,withdrawals]);
    }catch(error){window.KSMoney.pauseBooks(error);return;}
    if(window.KSMoney.canChoose && currentPath().includes("/tools/daily-ledger.html")){
      location.replace("/tools/business-dashboard.html");
      return;
    }
    document.body.inert=false;
  }

  // Every pull starts from the active UID's cloud snapshot. A missing
  // document means an empty module for this account, never "keep the
  // previous account's in-memory array".
  window.types = Array.isArray(types) ? types : [];
  window.stock = Array.isArray(stock) ? stock : [];
  window.sales = Array.isArray(sales) ? sales : [];
  window.wanting = Array.isArray(wanting) ? wanting : [];
  window.expenses = Array.isArray(expenses) ? expenses : [];
  window.services = Array.isArray(services) ? services : [];
  window.collections = Array.isArray(collections) ? collections : [];
  window.creditBookEntries = Array.isArray(creditBookEntries) ? creditBookEntries : [];
  if(unMetrics!==null) window.__unMetrics = unMetrics;
  if(withdrawals!==null) window.__withdrawals = withdrawals;

  window.__offsets = Object.assign({
    net:0,sale:0,service:0,stock:0,
    servInv:0,expensesLive:0,expensesSettled:0
  }, offsets || {});

  window.__dashboardOffset = Number(dashboardOffset || 0);

  window.__cloudPulled = true;
  window.__cloudReady  = true;
  if(!window.__gstEngineLoaded)window.__pendingTaxSettings={uid:pullUser.uid,value:gstSettings};
  window.dispatchEvent(new CustomEvent("gst-settings-loaded",{detail:gstSettings}));

  window.dispatchEvent(new Event("cloud-data-loaded"));

  /* 🔍 Initial accounting audit */
  safeCall("runLedgerAudit");
}

/* ===========================================================
ROUTE GUARD
=========================================================== */

const PROTECTED = [
  "/tools/business-dashboard.html",
  "/tools/daily-ledger.html"
];

const AUTH_PAGES = [
  "/login.html",
  "/signup.html",
  "/reset-password.html"
];

function currentPath(){
  return location.pathname.split("?")[0];
}

/* ===========================================================
AUTH STATE HANDLER
=========================================================== */

auth.onAuthStateChanged(async user=>{

  const p = currentPath();
  if(window.__currentUser?.uid!==user?.uid){
    window.__cloudReady=false;
    if(window.KSMoney){
      document.body.inert=true;
      if(window.__currentUser && user){
        location.reload();
        return;
      }
    }
    delete window.__pendingTaxSettings;
    window.dispatchEvent(new CustomEvent("gst-settings-loaded",{detail:null}));
  }
  window.__currentUser = user || null;

  if(user){

    console.log("%c🔐 Logged in:","color:#03a9f4;font-weight:bold;",user.email);

    if(!user.emailVerified){
      if(window.__ksSignupInProgress === true) return;
      let phoneVerified = false;
      try {
        const tokenResult = await user.getIdTokenResult();
        phoneVerified = tokenResult?.claims?.phoneVerified === true;
      } catch (_) {}
      if(!phoneVerified){
        if(!p.includes("/verify-email.html")){
          location.replace("/verify-email.html");
        }
        return;
      }
    }

    let account;
    try{account=await ensureUserDoc(user);}
    catch(error){
      if(!window.KSMoney)throw error;
      if(auth.currentUser?.uid===user.uid)window.KSMoney.pauseBooks(error);
      return;
    }
    if(auth.currentUser?.uid!==user.uid)return;
    if(window.KSMoney){
      try{
        if(!await window.KSMoney.load(user,account))return;
      }catch(error){
        if(auth.currentUser?.uid===user.uid)window.KSMoney.pauseBooks(error);
        return;
      }
    }

    window.__cloudPulled = false;
    window.__cloudReady  = false;

    try{await cloudPullAll();}
    catch(error){
      if(!window.KSMoney)throw error;
      if(auth.currentUser?.uid===user.uid)window.KSMoney.pauseBooks(error);
      return;
    }
    if(!window.__cloudReady || auth.currentUser?.uid!==user.uid)return;

    window.dispatchEvent(new Event("firebase-auth-ready"));

    if(AUTH_PAGES.some(x=>p.includes(x))){
      location.replace("/tools/business-dashboard.html");
    }

  }else{

    console.log("%c🔓 Logged out","color:#f44336;font-weight:bold;");

    // Remove the previous session's in-memory business data immediately.
    // The next authenticated session will hydrate only its own UID snapshot.
    window.types = [];
    window.stock = [];
    window.sales = [];
    window.wanting = [];
    window.expenses = [];
    window.services = [];
    window.collections = [];
    window.creditBookEntries = [];
    window.__cloudPulled = false;
    window.__cloudReady = false;
    window.__currentUser = null;

    window.dispatchEvent(new Event("firebase-auth-ready"));

    if(PROTECTED.some(x=>p.includes(x))){
      location.replace("/login.html");
    }
  }

});

/* ===========================================================
AUTH HELPERS
=========================================================== */

window.fsLogin = (email,password)=>
  auth.signInWithEmailAndPassword(email,password);

window.fsSignUp = async(email,password,verifiedPhone,verifiedEmail)=>{

  window.__ksSignupInProgress = true;
  try{
    const result = await auth.createUserWithEmailAndPassword(email,password);
    const user   = result.user;
    await ensureUserDoc(user);

    // Bind exactly the channel verified before account creation to this Firebase UID.
    try{
      if(verifiedPhone){
        const claim = await firebase.app().functions("asia-south1")
          .httpsCallable("claimVerifiedPhone")({phone:verifiedPhone});
        if(!claim.data?.phoneVerified) throw new Error("Mobile verification could not be linked to this account.");
      }else if(verifiedEmail){
        const claim = await firebase.app().functions("asia-south1")
          .httpsCallable("claimVerifiedEmail")({email:verifiedEmail});
        if(!claim.data?.emailVerified) throw new Error("Email verification could not be linked to this account.");
      }else{
        throw new Error("Complete one verification method before creating the account.");
      }
      await user.reload();
      await user.getIdToken(true);
    }catch(error){
      // A just-created UID has no business data yet; remove its empty profile and Auth user.
      try{ await db.collection("users").doc(user.uid).delete(); }catch(_){}
      try{ await user.delete(); }catch(_){}
      throw error;
    }

    if(!verifiedEmail && !verifiedPhone) await user.sendEmailVerification();
    return result;
  }finally{
    window.__ksSignupInProgress = false;
  }
};

window.fsSendPasswordReset =
  email => auth.sendPasswordResetEmail(email);

window.fsLogout = async()=>{
  await auth.signOut();
  location.href="/login.html";
};

window.getFirebaseUser =
  ()=> window.__currentUser;

console.log("%c⚙️ firebase.js READY ✔","color:#03a9f4;font-weight:bold;");

})();
