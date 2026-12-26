// Existing shops use isolated Auth. New invitees prove Google ownership before Firebase sign-in.
// This public Web client ID belongs to the project's enabled Google provider.
window.ksAdminProof=(() => {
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
  const newNonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
  async function verifyInvitation(token,email,nonce){
    const subject=googleSubject(token,email,nonce);
    const check=await fetch("/api/admin-auth/invitation",{
      method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({email})
    });
    requireMatch(check.ok);
    const result=await check.json();
    requireMatch(result.verified===true && result.eligible===true);
    return subject;
  }

  return Object.freeze({webClient,element,normalize,requireMatch,hasProvider,googleLibrary,newNonce,verifyInvitation});
})();
