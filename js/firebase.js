/* ===========================================================
firebase.js — V31 PRODUCTION MERGE (CLOUD + AUTO USER SAFE)

✔ Full cloud engine retained
✔ Read-only profile check during ordinary sign-in
✔ 14-day trial on verified signup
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
window.auth = auth;
// The recovery form loads only the Firebase App and Auth SDKs.
if(location.pathname==="/reset-password.html")return;
const db   = firebase.firestore();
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

// New profiles have no browser-writable plan, expiry, role or verification
// flags. Security Rules require the immutable anchor to equal request.time.
const TRIAL_MS = 14*24*60*60*1000;
window.ksTrialEnd = function(data) {
  if (data.plan === "free_trial") {
    return Number.isSafeInteger(data.trialEndsAt) ? data.trialEndsAt : 0;
  }
  if (data.plan != null || data.subscriptionActive === true) return null;
  const start = data.trialStartedAt?.toMillis?.();
  return Number.isFinite(start) ? start + TRIAL_MS : null;
};

// Display guard only. Firestore Rules enforce the independent record and time.
window.ksCustomerWriteReady = function(data, proof, now) {
  if (!proof || typeof proof !== "object" || Array.isArray(proof) ||
      Object.keys(proof).length !== 2 || !Object.hasOwn(proof,"kind") ||
      !Object.hasOwn(proof,proof.kind === "trial" ? "start" : "end") ||
      data.accountType === "admin" ||
      ("subscriptionExempt" in data && data.subscriptionExempt !== false)) return false;
  const paid = "subscriptionActive" in data ? data.subscriptionActive : false;
  if (proof.kind === "trial") {
    const start = data.trialStartedAt;
    return data.plan == null && paid === false && start?.isEqual?.(proof.start) === true &&
      start.toMillis() <= now && now < start.toMillis() + TRIAL_MS;
  }
  if (!Number.isSafeInteger(proof.end) || now >= proof.end) return false;
  return proof.kind === "paid"
    ? paid === true && data.plan !== "free_trial" && data.subscriptionEndsAt === proof.end
    : proof.kind === "legacyTrial" && paid === false && data.plan === "free_trial" && data.trialEndsAt === proof.end;
};

async function ensureUserDoc(user, restricted = false){
  if(!user?.uid || auth.currentUser !== user) throw new Error("Account changed.");
  const ref = db.collection("users").doc(user.uid);
  const access = db.collection("_customerAccess").doc(user.uid);
  let attemptedTrial = false;
  try {
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if(auth.currentUser !== user) throw new Error("Account changed.");
      if(snap.exists) return; // Never replace a concurrent signup or reset a legacy trial.
      const accountData = {
        email: user.email,
        businessSetupRequired: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      if(!restricted) {
        accountData.currencySetupVersion = 1;
        accountData.trialStartedAt = firebase.firestore.FieldValue.serverTimestamp();
      }
      tx.set(ref,accountData);
      if (!restricted) {
        attemptedTrial = true;
        tx.set(access, {
          kind:"trial", start:accountData.trialStartedAt
        });
      }
    });
  } catch (error) {
    // Another signup can commit between the read and the Rules evaluation.
    // Confirm the complete pair once on the server. Never retry denied writes.
    if (!attemptedTrial || error.code !== "permission-denied" || auth.currentUser !== user) throw error;
    await db.runTransaction(async tx => {
      const profile = (await tx.get(ref)).data();
      const proof = (await tx.get(access)).data();
      if (auth.currentUser !== user || !profile || profile.email !== user.email ||
          proof?.kind !== "trial" || !profile.createdAt?.isEqual?.(profile.trialStartedAt) ||
          !profile.trialStartedAt?.isEqual?.(proof.start)) throw error;
    });
  }
}
// An enrolled Admin gets no trial and no client assertion of authority.
window.ksEnsureRestrictedProfile = user => ensureUserDoc(user, true);

/* ===========================================================
CLOUD LOAD
=========================================================== */

let sessionEpoch=0;
async function cloudLoad(key){
  const epoch=sessionEpoch;
  const user = auth.currentUser;
  if(!user) return null;

  const snap=await db.collection("users").doc(user.uid)
    .collection("data").doc(key).get({source:"server"});
  if(epoch!==sessionEpoch || auth.currentUser!==user) throw Error("Account changed.");
  if(snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) throw Error("Sync incomplete.");
  if(!snap.exists) return null;
  const data=snap.data();
  if(!data || !Object.prototype.hasOwnProperty.call(data,"value")) throw Error("Unreadable record.");
  return key==="gstSettings" ? (data.value ?? false) : data.value;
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

  const epoch=sessionEpoch;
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
      if(!window.__cloudReady) return;
      // A debounce created under one session must never write after the
      // browser has authenticated a different UID.
      if(epoch!==sessionEpoch || auth.currentUser !== user) return;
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
      if(key==="gstSettings" && epoch===sessionEpoch && auth.currentUser===user &&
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
  const epoch=sessionEpoch;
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
  if(epoch!==sessionEpoch || auth.currentUser !== pullUser) return;

  const [
    types,stock,sales,wanting,
    expenses,services,collections,creditBookEntries,
    offsets,dashboardOffset,
    unMetrics,withdrawals,gstSettings
  ] = results;

  if(window.KSMoney){
    window.KSMoney.checkBooks([stock,sales,expenses,services,collections,creditBookEntries,withdrawals]);
    if(window.KSMoney.canChoose && currentPath()==="/tools/daily-ledger.html"){
      location.replace("/tools/business-dashboard.html");
      return;
    }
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

// Both the dashboard and the standalone ledger must pass this check before
// pulling books, starting listeners or attempting the first ledger write.
// Rules independently enforce customer deadlines and the short admin grant.
let stopAccessWatch = () => {};
async function authorizeWorkspace(user, profile, active) {
  const stop = message => {
    if (!active()) return false;
    stopAccessWatch();
    ++sessionEpoch;
    window.__cloudPulled = window.__cloudReady = false;
    document.body.inert = true;
    document.body.replaceChildren();
    alert(message);
    location.replace("/subscribe.html");
    return false;
  };
  async function requestGrant(refresh) {
    try {
      const token = await user.getIdToken(refresh);
      if (!active()) return false;
      const response = await fetch("/api/admin-auth/authorize", {
        method:"POST", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(12000),
        headers:{Authorization:"Bearer "+token, "X-KS-Write-Lease":"1"}
      });
      if (!response.ok) return false;
      const result = await response.json();
      return active() && result?.uid === user.uid && result.admin === true &&
        result.lifetimeFree === true && result.writeLease === true &&
        result.entitlementSource === "live-admin-allowlist";
    } catch {
      return false;
    }
  }
  const granted = await requestGrant(true);
  if (!active()) return false;
  if (granted) {
    let checking = false;
    const recheckLiveAdmin = async () => {
      if (!active() || checking) return;
      checking = true;
      try {
        if (!await requestGrant(false)) stop("Admin access could not be renewed. Please sign in again.");
      } finally {
        checking = false;
      }
    };
    const foreground = () => { if (!document.hidden) recheckLiveAdmin(); };
    const timer = window.setInterval(recheckLiveAdmin, 60 * 1000);
    document.addEventListener("visibilitychange", foreground);
    stopAccessWatch = () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", foreground);
    };
    return true;
  }
  if (profile.accountType === "admin" || profile.subscriptionExempt === true)
    return stop("Admin access could not be verified. Please contact the owner.");

  const proof = await db.collection("_customerAccess").doc(user.uid).get({source:"server"});
  if (!active()) return false;
  const trialEnd = window.ksTrialEnd(profile);
  if (trialEnd !== null && trialEnd <= Date.now()) return stop("Free trial expired. Please subscribe.");
  if (!proof.exists || proof.metadata?.fromCache || proof.metadata?.hasPendingWrites ||
      !window.ksCustomerWriteReady(profile, proof.data(), Date.now()))
    return stop("Account access needs verification. Check your subscription or contact support.");

  const end = trialEnd ?? profile.subscriptionEndsAt;
  let timer;
  const checkTime = () => {
    if (!active()) return;
    const remaining = end - Date.now();
    if (remaining <= 0) return stop("Your access period has ended. Check your subscription.");
    clearTimeout(timer);
    timer = setTimeout(checkTime, Math.min(remaining, 2147483647));
  };
  stopAccessWatch = () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", checkTime);
  };
  document.addEventListener("visibilitychange", checkTime);
  checkTime();
  return active();
}

auth.onAuthStateChanged(async user=>{
  stopAccessWatch();
  stopAccessWatch = () => {};
  const epoch=++sessionEpoch;

  const p = currentPath();
  const protectedPage = PROTECTED.includes(p);
  if (protectedPage) {
    window.__cloudReady = false;
    if (typeof document !== "undefined") document.body.inert = true;
  }
  const previous = window.__currentUser;
  if(previous && previous.uid !== user?.uid) {
    window.__cloudReady = false;
    window.__cloudPulled = false;
    for(const id of Object.keys(__debounceTimers)){
      clearTimeout(__debounceTimers[id]); delete __debounceTimers[id];
    }
    for(const name of ["stock","types","sales","wanting","expenses","services","collections","creditBookEntries","__withdrawals"])window[name]=[];
    for(const name of ["__unMetrics","__offsets","__dashboardOffset","ksBusinessProfile","__cloudGstSettings","gstSettings"])delete window[name];
    window.__cloudGstSettingsLoaded=false;
    delete window.__pendingTaxSettings;
    window.dispatchEvent(new CustomEvent("gst-settings-loaded",{detail:null}));
    // Do not reuse the previous account's already-rendered DOM or ledger state.
    if(protectedPage && user){
      location.reload();
      return;
    }
  }
  window.__currentUser = user || null;

  if(user){

    if(window.__ksAdminEnrollmentPending === true || window.__ksSignupInProgress === true || p === "/admin.html") return;
    const active = () => epoch === sessionEpoch && auth.currentUser === user;

    if(!user.emailVerified){
      if(window.__ksSignupInProgress === true) return;
      let phoneVerified = false;
      try {
        const tokenResult = await user.getIdTokenResult();
        phoneVerified = tokenResult?.claims?.phoneVerified === true;
      } catch (_) {}
      if(!active()) return;
      if(!phoneVerified){
        if(!p.includes("/verify-email.html")){
          location.replace("/verify-email.html");
        }
        return;
      }
    }

    if(!active()) return;
    window.__cloudPulled = false;
    window.__cloudReady  = false;

    // Landing and verification pages have no use for private business records.
    if(!protectedPage && !AUTH_PAGES.includes(p)) return;

    // A missing profile can belong to an existing Auth account. Only the
    // explicit signup and Admin enrollment flows may initialize profiles.
    let profile;
    try {
      const ref = db.collection("users").doc(user.uid);
      profile = await db.runTransaction(tx => tx.get(ref));
    } catch { /* A failed read must never be interpreted as a new account. */ }
    if(!active()) return;
    if(profile?.exists !== true || profile.metadata?.fromCache || profile.metadata?.hasPendingWrites){
      if(protectedPage){
        alert(profile?.exists === false
          ? "Your account profile is missing. Contact support before continuing."
          : "Your profile could not be verified. Reconnect and sign in again.");
        if(active()) await auth.signOut();
      }
      return;
    }

    // A successful sign-in can navigate, but only the destination may load books.
    if(!protectedPage){
      location.replace(window.KSLanguage?.url?.("/tools/business-dashboard.html") || "/tools/business-dashboard.html");
      return;
    }
    try {
      const data = profile.data();
      if(!await authorizeWorkspace(user, data, active) || !active()) return;
      if(!await window.KSMoney.load(user, data, active) || !active()) return;
      await cloudPullAll();
    } catch {
      if(!active()) return;
      window.__cloudReady=false;
      window.__cloudPulled=false;
      stopAccessWatch();
      window.dispatchEvent(new Event("cloud-load-failed"));
      if(typeof document!=="undefined"){
        const main=document.createElement("main");
        main.setAttribute("role","alert");
        main.style.cssText="max-width:32rem;margin:12vh auto;padding:24px;font:1rem/1.5 system-ui";
        const title=document.createElement("h1");
        title.textContent="Records unavailable";
        const text=document.createElement("p");
        text.textContent="Some records could not be verified. Reconnect and retry before entering new transactions.";
        const retry=document.createElement("button");
        retry.textContent="Retry sync";
        retry.onclick=()=>location.reload();
        const exit=document.createElement("button");
        exit.textContent="Sign out";
        exit.onclick=()=>window.fsLogout();
        main.append(title,text,retry,exit);
        document.body.replaceChildren(main);
        document.body.inert = false;
      }
      return;
    }
    if(!active() || !window.__cloudReady) return;
    const tag = document.getElementById("emailTag");
    if(tag) tag.textContent=user.email || "";
    document.body.inert=false;
    window.dispatchEvent(new Event("firebase-auth-ready"));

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

window.fsSignUp = async(email,password,verifiedPhone,verifiedEmail,claimProof)=>{

  if(Boolean(verifiedEmail) === Boolean(verifiedPhone)) throw new Error("Choose one verification method.");
  if(window.__ksSignupInProgress) throw new Error("Signup already in progress.");
  if(verifiedPhone && window.KS_WHATSAPP_OTP_ENABLED!==true) throw new Error("WhatsApp is unavailable.");
  const endpoint=verifiedEmail && window.ksEmailEndpoint?.();
  if(verifiedEmail && (!endpoint || verifiedEmail!==email.trim().toLowerCase() ||
     typeof claimProof!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(claimProof)))
    throw new Error("Verify your email first.");
  window.__ksSignupInProgress = true;
  try{
    const result = await auth.createUserWithEmailAndPassword(email,password);
    const user   = result.user;

    const unchanged=()=>auth.currentUser===user && (!verifiedEmail ||
      (user.email?.trim().toLowerCase()===verifiedEmail && window.ksEmailEndpoint?.()===endpoint));
    // Bind the proof only to the original account and reviewed endpoint.
    try{
      if(!unchanged()) throw new Error("Account changed.");
      if(verifiedPhone){
        const claim = await firebase.app().functions("asia-south1")
          .httpsCallable("claimVerifiedPhone")({phone:verifiedPhone});
        if(!claim.data?.phoneVerified) throw new Error("Mobile verification could not be linked to this account.");
      }else if(verifiedEmail){
        const token=await user.getIdToken(true);
        if(!token || !unchanged()) throw new Error("Account changed.");
        const response=await fetch(endpoint+"/claim",{
          method:"POST",redirect:"error",cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",
          headers:{"content-type":"application/json",authorization:"Bearer "+token},
          body:JSON.stringify({claimProof})
        });
        const claim=await response.json().catch(()=>null);
        if(!response.ok || claim?.emailVerified!==true || !unchanged())
          throw new Error("Email verification could not be linked to this account.");
      }else{
        throw new Error("Complete one verification method before creating the account.");
      }
      await user.reload();
      if(!unchanged() || (verifiedEmail && user.emailVerified!==true))
        throw new Error("Email verification is not confirmed.");
      await user.getIdToken(true);
      if(!unchanged()) throw new Error("Account changed.");
      await ensureUserDoc(user);
      if(auth.currentUser !== user) throw new Error("Account changed.");
    }catch(error){
      // A response may be lost after the server committed the claim. Never
      // delete the identity or its profile on an ambiguous network failure.
      if(auth.currentUser === user) await auth.signOut();
      throw error;
    }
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
