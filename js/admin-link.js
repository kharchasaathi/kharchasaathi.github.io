(() => {
  "use strict";
  const {webClient,element,normalize,requireMatch,hasProvider,googleLibrary,newNonce,verifyInvitation}=window.ksAdminProof;

  window.ksStartInvitedGoogle=async(email,auth,ready,back,message)=>{
    const container=element("newGoogle"), cancel=element("cancelGoogleBtn");
    const original=auth.currentUser, deadline=Date.now()+180000;
    const failure="Could not confirm this invitation. Check with the owner before trying again.";
    let closed=false,busy=false,timer;
    const active=()=>!closed && Date.now()<deadline && auth.currentUser===original;
    function finish(){
      closed=true;
      clearTimeout(timer);
      container.replaceChildren();
      cancel.disabled=true;
    }
    function end(note){
      if(closed)return;
      finish();
      back();
      message(note);
    }
    cancel.disabled=false;
    cancel.onclick=()=>end("Setup cancelled.");
    timer=setTimeout(()=>end("Verification expired. Start again."),180000);
    try{
      requireMatch(location.origin==="https://kharchasaathi.in" && firebase.app().options.projectId==="kharchasaathi-main");
      const nonce=newNonce();
      await googleLibrary();
      requireMatch(active());
      const callback=async response=>{
        if(closed || busy)return;
        busy=true;
        let user,started=false;
        try{
          requireMatch(active());
          const subject=await verifyInvitation(response.credential,email,nonce);
          requireMatch(active());
          // Do not start a Firebase session for an unknown or unverified address.
          finish();
          started=true;
          window.__ksAdminEnrollmentPending=true;
          const credential=firebase.auth.GoogleAuthProvider.credential(response.credential);
          user=(await auth.signInWithCredential(credential)).user;
          await user.reload();
          requireMatch(auth.currentUser===user && user.tenantId==null && user.emailVerified===true &&
            normalize(user.email)===email && hasProvider(user,"google.com",email,subject));
          ready(user);
        }catch{
          if(!closed)return end(failure);
          if(!started)return;
          if(user && auth.currentUser===user)try{await auth.signOut();}catch{}
          window.__ksAdminEnrollmentPending=false;
          back();
          message(failure,"error");
        }
      };
      window.google.accounts.id.initialize({client_id:webClient,nonce,callback,auto_select:false});
      window.google.accounts.id.renderButton(container,{type:"standard",text:"continue_with",size:"large"});
    }catch{end(failure);}
  };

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
        const nonce=newNonce();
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
            const subject=await verifyInvitation(response.credential,email,nonce);
            sameAccount();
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
