// An opt-in, temporary check on the canonical site. Use the existing Firebase
// session. No signup, password collection, account switch, grant or business data.
(() => {
  "use strict";
  const {element:el,normalize,requireMatch:check,hasProvider,webClient,googleLibrary,
    newNonce,verifyInvitation}=window.ksAdminProof;
  const root="/api/admin-auth/";
  const status=message=>{el("status").textContent=message;};
  const send=(path,opts={})=>fetch(root+path,{redirect:"error",cache:"no-store",credentials:"omit",
    signal:AbortSignal.timeout(10000),...opts});
  const script=name=>new Promise((resolve,reject)=>{
    const tag=document.createElement("script");
    tag.src="https://www.gstatic.com/firebasejs/9.6.11/firebase-"+name+"-compat.js";
    tag.onload=resolve;tag.onerror=reject;document.head.appendChild(tag);
  });
  check(location.origin==="https://kharchasaathi.in"&&location.pathname===root+"shop-check");
  let auth,run=0,timer;
  function stop(message){
    run++;
    clearTimeout(timer);
    el("expected").value="";
    el("google").replaceChildren();
    el("choose").hidden=el("authorize").hidden=el("link").hidden=true;
    el("link").onclick=el("authorize").onclick=null;
    el("inspect").disabled=!auth;
    status(message);
  }
  el("probe").onclick=async()=>{
    el("probe").disabled=true;
    const lines=[];
    try{
      for(const [name,path,code,options] of [
        ["GET","authorize",405,{}],["OPTIONS","authorize",204,{method:"OPTIONS"}],
        ["No session","authorize",401,{method:"POST"}],
        ["Invalid session","authorize",401,{method:"POST",headers:{Authorization:"Bearer invalid"}}],
        ["Anonymous invitation","invitation",401,{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({email:"route-check@example.invalid"})}]
      ]){
        const response=await send(path,options);
        lines.push(name+" "+response.status);
        check(response.status===code&&!response.redirected);
        if(code===204)check(response.headers.get("access-control-allow-methods")?.includes("POST"));
        else{
          check(response.headers.get("content-type")?.startsWith("application/json"));
          const data=await response.json();
          check(typeof data.error==="string"&&Object.keys(data).length===1);
        }
      }
      el("results").textContent="5/5 passed · "+lines.join(" · ");
      const config=await send("shop-check/config");
      check(config.ok);
      const options=await config.json();
      check(options.projectId==="kharchasaathi-main");
      await script("app");
      await script("auth");
      firebase.initializeApp(options);
      auth=firebase.auth();
      auth.onAuthStateChanged(user=>stop(user?"Signed in. Enter the shop UID to check this account.":"Sign in to your shop first."));
    }catch{
      if(lines.length!==5 || !el("results").textContent.startsWith("5/5"))
        el("results").textContent="Stopped. Check routing or the API response. "+lines.join(" · ");
      status("Shop check unavailable. No linking started.");
    }
  };
  el("cancel").onclick=()=>stop("Cancelled.");
  window.addEventListener("pagehide",()=>stop("Check the shop again."));
  el("inspect").onclick=async()=>{
    const ticket=++run;
    const uid=el("expected").value.trim(),user=auth.currentUser,email=normalize(user?.email);
    const active=()=>ticket===run && user && user===auth.currentUser && user.tenantId==null &&
      /^[\w-]{1,128}$/.test(uid)&&user.uid===uid&&email&&normalize(user.email)===email&&hasProvider(user,"password",email);
    const fail=()=>{if(ticket===run)stop("Could not verify this shop. Confirm the account and linked providers with the owner.");};
    const linked=()=>user.providerData.some(p=>p.providerId==="google.com");
    const fresh=async()=>{
      check(active()&&!linked());
      const result=await user.getIdTokenResult(true);
      const age=Date.now()/1000-result.claims.auth_time;
      check(active()&&!linked()&&result.signInProvider==="password"&&age>=0&&age<=300);
    };
    el("inspect").disabled=true;
    el("expected").value="";
    try{
      check(active());
      await user.reload();
      check(active());
      if(linked()){
        check(user.emailVerified===true&&hasProvider(user,"google.com",email));
        status("Both sign-in methods are linked. Check access after the owner approves this UID.");
        el("authorize").hidden=false;
        el("authorize").onclick=async()=>{
          el("authorize").disabled=true;
          try{
            check(active());
            const token=await user.getIdToken(true);
            check(active());
            const response=await send("authorize",{method:"POST",headers:{Authorization:"Bearer "+token}});
            check(active());
            if(response.status===403)return stop("Admin access denied (403). No business write requested.");
            check(response.status===200);
            const result=await response.json();
            check(active()&&result.uid===uid&&result.admin===true&&result.lifetimeFree===true&&
              result.entitlementSource==="live-admin-allowlist"&&result.writeLease===false);
            stop("Admin access confirmed for this shop (200). No business write requested.");
          }catch{fail();}finally{el("authorize").disabled=false;}
        };
        return;
      }
      await fresh();
      const deadline=Date.now()+180000,nonce=newNonce();
      const current=()=>active()&&!linked()&&Date.now()<deadline;
      timer=setTimeout(()=>{if(ticket===run)stop("Verification expired.");},180000);
      await googleLibrary();
      check(current());
      let busy=false;
      const callback=async result=>{
        if(busy||!current())return;
        busy=true;
        try{
          const subject=await verifyInvitation(result.credential,email,nonce);
          check(current());
          el("google").replaceChildren();
          status("Invitation verified. Confirm below to link Google, or cancel.");
          el("link").hidden=false;
          el("link").onclick=async()=>{
            if(!current()||el("link").hidden)return;
            el("link").hidden=true;
            try{
              await user.reload();
              await fresh();
              check(current());
              check(await verifyInvitation(result.credential,email,nonce)===subject);
              check(current());
              clearTimeout(timer);
              el("choose").hidden=true;
              status("Linking Google…");
              const credential=firebase.auth.GoogleAuthProvider.credential(result.credential);
              const attached=await user.linkWithCredential(credential);
              await user.reload();
              check(active()&&attached.user.uid===uid&&user.emailVerified===true&&hasProvider(user,"google.com",email,subject));
              stop("Google linked to the original shop. Separate owner approval is still required.");
            }catch{fail();}
          };
        }catch{fail();}
      };
      el("choose").hidden=false;
      status("Original shop matched. Verify Google to continue.");
      window.google.accounts.id.initialize({client_id:webClient,nonce,auto_select:false,callback});
      window.google.accounts.id.renderButton(el("google"),{type:"standard",text:"continue_with",size:"large"});
    }catch{fail();}
  };
})();
