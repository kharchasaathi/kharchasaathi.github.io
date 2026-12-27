// Optional dashboard bundle only. Do not route the setup page in the normal Worker.
const checkRoot="https://kharchasaathi.in/api/admin-auth/shop-check";
function controlledResponse(body,type,status=200){
  return new Response(body,{status,headers:{
    "Content-Type":type+"; charset=utf-8","Cache-Control":"private, no-store",
    "Content-Security-Policy":[
      "default-src 'none'","base-uri 'none'","form-action 'none'","frame-ancestors 'none'",
      "script-src 'self' https://www.gstatic.com/firebasejs/9.6.11/ https://apis.google.com",
      "style-src 'unsafe-inline' https://accounts.google.com/gsi/style",
      "connect-src 'self' https://accounts.google.com/gsi/ https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com",
      "frame-src https://accounts.google.com/gsi/ https://kharchasaathi-main.firebaseapp.com/__/auth/"
    ].join("; "),
    "Cross-Origin-Opener-Policy":"same-origin-allow-popups","Referrer-Policy":"strict-origin-when-cross-origin",
    "X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","X-Robots-Tag":"noindex, nofollow"
  }});
}
// Firebase popup linking starts only from a verified, recent shop password
// session. No submitted address, cross-origin requests or binding by first use.
async function confirmShop(request,env){
  const deny=(status,step="CHECK")=>controlledResponse(
    JSON.stringify({error:"Shop check unavailable.",step}),"application/json",status);
  if(request.headers.get("origin")!==ALLOWED_ORIGIN)return deny(403,"ORIGIN");
  // Empty POSTs may arrive as a stream. Check actual bytes without buffering
  // or parsing user data. A stream error must never permit a link.
  if(request.body!==null){
    try{
      const reader=request.body.getReader();
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        if(value.byteLength>0){await reader.cancel();return deny(403,"PAYLOAD");}
      }
    }catch{return deny(403,"PAYLOAD");}
  }
  const auth=request.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))return deny(401,"SESSION");
  const ip=request.headers.get("CF-Connecting-IP");
  if(!ip||!env.INVITATION_LIMIT||!env.ADMIN_ALLOWLIST)return deny(503);
  try{
    if(!await withinLimit(env.INVITATION_LIMIT,ip))return deny(429,"LIMIT");
    let claims;
    const token=auth.slice(7);
    try{claims=await verifyFirebaseIdToken(token);}catch{return deny(401,"SESSION");}
    const email=normalizeEmail(claims.email);
    if(!validAdminUid(claims.sub)||claims.sub===env.LEASE_WRITER_UID||claims.ksLeaseWriter===true||
      claims.firebase?.tenant!=null||claims.tenant_id!=null||claims.firebase?.sign_in_provider!=="password"||
      !email.endsWith("@gmail.com")||!Array.isArray(claims.firebase.identities?.email)||
      !claims.firebase.identities.email.map(normalizeEmail).includes(email))return deny(403,"IDENTITY");
    if(Math.floor(Date.now()/1000)-claims.auth_time>300)return deny(403,"RECENT_LOGIN");
    const user=await lookupActiveAccount(env,token,claims);
    if(!user)return deny(403,"ACCOUNT");
    if(!Array.isArray(user.providerUserInfo)||
        !user.providerUserInfo.some(p=>p.providerId==="password"&&normalizeEmail(p.email)===email)||
        user.providerUserInfo.some(p=>p.providerId==="google.com"))return deny(403,"PROVIDER");
    const record=await adminEntry(env,email);
    if(record!=="enabled")return deny(403,"INVITATION");
    return controlledResponse('{"ready":true}',"application/json");
  }catch{return deny(503);}
}

export default {
  async fetch(request,env){
    if(request.method==="POST"&&request.url===checkRoot+"/ready")return confirmShop(request,env);
    if(request.method==="GET"){
      if(request.url===checkRoot)return controlledResponse(shopHtml,"text/html");
      if(request.url===checkRoot+".js")return controlledResponse(shopClient,"text/javascript");
      if(request.url===checkRoot+"/config"){
        // Only public Web metadata from the original Hosting project. No Worker settings.
        try{
          const result=await fetch("https://kharchasaathi-main.web.app/__/firebase/init.json",{
            // New server request. No forwarded headers, cookies or shop identity.
            redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)
          });
          if(!result.ok||result.redirected)throw Error();
          const {projectId,authDomain,appId,apiKey}=await result.json();
          if(projectId!=="kharchasaathi-main"||authDomain!=="kharchasaathi-main.firebaseapp.com"||
              appId!=="1:116390837159:web:a9c45a99d933849f4c9482"||typeof apiKey!=="string"||!apiKey)throw Error();
          return controlledResponse(JSON.stringify({projectId,authDomain,appId,apiKey}),"application/json");
        }catch{return controlledResponse("{}","application/json",503);}
      }
    }
    return adminService.fetch(request,env);
  }
};
