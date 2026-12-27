// Optional, temporary check for the owner, served on the application's origin.
// No login form, storage access, shop document, customer record or token output.
(() => {
  "use strict";
  const path="/api/admin-auth/grant-check",origin="https://kharchasaathi.in";
  const test=document.getElementById("verify"),log=document.getElementById("result");
  const report=s=>{log.textContent+=s+"\n";};
  const check=ok=>{if(!ok)throw Error("Stopped");};
  const send=(url,opts={})=>fetch(url,{cache:"no-store",credentials:"omit",redirect:"error",
    signal:AbortSignal.timeout(16000),...opts});
  const api=async(name,t,lease=false)=>send("/api/admin-auth/"+name,{method:"POST",
    headers:{...(t?{Authorization:"Bearer "+t}:{}),...(lease?{"X-KS-Write-Lease":"1"}:{})}});
  let auth;
  async function run() {
    check(location.href===origin+path && window.self===window.top);
    const ready=await api("trial-admission");
    report("Anonymous trial request "+ready.status);
    check(ready.status===401);
    if(!auth){
      const config=await (await send(path+"/config")).json();
      check(config.projectId==="kharchasaathi-main");
      firebase.initializeApp(config);
      auth=firebase.auth();
      await new Promise(resolve=>{const off=auth.onAuthStateChanged(()=>{off();resolve();});});
    }
    const user=auth.currentUser;
    if(!user){report("Sign in to the shop in another tab first.");return;}
    const uid=user.uid;
    check(/^[a-zA-Z0-9_-]{1,128}$/.test(uid) && !user.tenantId);
    const token=await user.getIdToken(true);
    const alive=()=>check(user===auth.currentUser && auth.currentUser.uid===uid);
    const decision=async lease=>{
      alive();
      const r=await api("authorize",token,lease);
      report((lease?"Grant":"Admin check")+" "+r.status);
      const data=await r.json();
      check(r.status===200 && data.uid===uid && data.admin===true &&
        data.lifetimeFree===true && data.writeLease===lease &&
        data.entitlementSource==="live-admin-allowlist");
      alive();
    };
    const probe=async label=>{
      alive();
      const r=await send("https://firestore.googleapis.com/v1/projects/kharchasaathi-main/databases/(default)/documents/_grantChecks/"+uid,
        {headers:{Authorization:"Bearer "+token}});
      const data=await r.json();
      const code=data?.error?.status;
      check((r.status===403 && code==="PERMISSION_DENIED") || (r.status===404 && code==="NOT_FOUND"));
      report(label+" "+r.status);
      return r.status;
    };
    await decision(false);
    const old=await api("trial-admission",token);
    report("Existing admin excluded from new trial "+old.status);
    check(old.status===403);
    check(await probe("Before")===403);
    await decision(true);
    check(await probe("During")===404);
    report("Waiting 80 seconds without renewal…");
    await new Promise(resolve=>setTimeout(resolve,80000));
    check(await probe("After expiry")===403);
    await decision(true);
    check(await probe("After renewal")===404);
    report("PASS · Access expired and was renewed. No business records changed.");
  }
  test.onclick=async()=>{
    test.disabled=true; log.textContent="";
    try{await run();}catch{report("Stopped. Check the current session and approved configuration.");}
    finally {test.disabled=false;}
  };
})();
