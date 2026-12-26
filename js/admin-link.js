// Existing shop enrollment never signs in the default app or creates a profile.
// This public Web client ID belongs to the project's enabled Google provider.
(() => {
  "use strict";
  const webClient="116390837159-eee2qfdrnult8ls1mns4k6gmh4mbdtej.apps.googleusercontent.com";
  const element=id=>document.getElementById(id);
  const normalize=s=>String(s||"").trim().toLowerCase();
  const requireMatch=ok=>{if(!ok)throw Error("Account check failed");};
  const hasProvider=(user,provider,email,subject)=>user.providerData.some(p=>
    p.providerId===provider && normalize(p.email)===email && (!subject || p.uid===subject));

  // This is a preflight to avoid attaching the wrong Google account. Firebase
  // verifies the actual credential. Only the Worker can decide Admin access.
  function googleSubject(token,email,nonce){
    requireMatch(typeof token==="string" && token.length<=16384);
    const parts=token.split(".");
    requireMatch(parts.length===3 && parts.every(p=>/^[\w-]+$/.test(p)));
    const payload=parts[1].replace(/-/g,"+").replace(/_/g,"/");
    const bytes=Uint8Array.from(atob(payload.padEnd(Math.ceil(payload.length/4)*4,"=")),c=>c.charCodeAt(0));
    const claims=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
    requireMatch(["https://accounts.google.com","accounts.google.com"].includes(claims.iss) &&
      claims.aud===webClient && claims.nonce===nonce && claims.email_verified===true &&
      normalize(claims.email)===email && typeof claims.sub==="string" && claims.sub &&
      Number.isSafeInteger(claims.exp) && claims.exp>Date.now()/1000);
    return claims.sub;
  }
  function googleLibrary(){
    if(window.google?.accounts?.id)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://accounts.google.com/gsi/client";
      script.onload=resolve;
      script.onerror=reject;
      document.head.appendChild(script);
    });
  }
  window.ksLinkExistingShop=(email,back,message)=>{
    const uidBox=element("linkUid"), password=element("linkPassword"),button=element("verifyShopBtn");
    const cancel=element("cancelLinkBtn"),container=element("linkGoogle");
    const clear=()=>{password.value="";uidBox.value="";};
    let closed=false,submitting=false,app,session,timer;
    const failure="Linking could not be confirmed. Check the original shop account with the owner before retrying.";
    async function close(note,style=""){
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      clear();
      container.replaceChildren();
      button.disabled=cancel.disabled=true;
      try{await session?.signOut();}catch{}
      try{await app?.delete();}catch{}
      back();
      message(note,style);
    }
    clear();
    button.disabled=cancel.disabled=false;
    element("linkFields").hidden=false;
    message("The shop UID is compared on this device. Use your existing password.");
    cancel.onclick=()=>close("Linking cancelled.");
    button.onclick=async()=>{
      if(closed || button.disabled)return;
      const uid=uidBox.value.trim();
      let secret=password.value;
      clear();
      if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!secret){
        message("Enter the exact shop UID and existing password.","error");return;
      }
      button.disabled=true;
      try{
        const options=firebase.app().options;
        requireMatch(location.origin==="https://kharchasaathi.in" && options.projectId==="kharchasaathi-main");
        const nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
        const deadline=Date.now()+180000;
        timer=setTimeout(()=>close("Verification expired. Start again.","error"),180000);
        app=firebase.initializeApp(options,"shop-link-"+nonce);
        session=app.auth();
        await session.setPersistence(firebase.auth.Auth.Persistence.NONE);
        requireMatch(!closed);
        const result=session.signInWithEmailAndPassword(email,secret);
        secret="";
        const {user}=await result;
        function sameAccount(){
          requireMatch(!closed && Date.now()<deadline && session.currentUser===user &&
            user.uid===uid && user.tenantId==null && normalize(user.email)===email &&
            hasProvider(user,"password",email) && !user.providerData.some(p=>p.providerId==="google.com"));
        }
        sameAccount();
        await user.reload();
        sameAccount();
        element("linkFields").hidden=true;
        message("Choose the matching Google account to link it to this shop. Admin access still requires owner approval.");
        await googleLibrary();
        sameAccount();
        const callback=async response=>{
          if(closed || submitting)return;
          submitting=true;
          cancel.disabled=true;
          try{
            sameAccount();
            const subject=googleSubject(response.credential,email,nonce);
            const check=await fetch("/api/admin-auth/invitation",{
              method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
              headers:{"Content-Type":"application/json"},body:JSON.stringify({email})
            });
            requireMatch(check.ok && (await check.json()).eligible===true);
            await user.reload();
            sameAccount();
            clearTimeout(timer);
            message("Linking Google to your shop…");
            const credential=firebase.auth.GoogleAuthProvider.credential(response.credential);
            const linked=await user.linkWithCredential(credential);
            await user.reload();
            requireMatch(linked.user.uid===uid && session.currentUser===user && user.uid===uid &&
              user.tenantId==null && user.emailVerified===true && normalize(user.email)===email &&
              hasProvider(user,"password",email) && hasProvider(user,"google.com",email,subject));
            await close("Google successfully linked. Ask the owner to verify your shop UID before Admin login.","success");
          }catch{await close(failure,"error");}
        };
        window.google.accounts.id.initialize({client_id:webClient,nonce,callback,auto_select:false});
        window.google.accounts.id.renderButton(container,{type:"standard",text:"continue_with",size:"large"});
      }catch{await close(failure,"error");}
      finally{secret="";}
    };
  };
})();
