// Only for invitation privacy, never for granting privileges or creating a user.
// Google Identity Services has its own issuer, Web client and keys. Do not
// exchange the token for a Firebase account until the invitation is confirmed.
const googleClientId="116390837159-eee2qfdrnult8ls1mns4k6gmh4mbdtej.apps.googleusercontent.com";
const googleJwks="https://www.googleapis.com/oauth2/v3/certs";
let invitationKeys, invitationRefresh;

async function invitationKey(kid){
  // Share a single refresh per isolate. Never let a user-provided kid select
  // a URL or force a fetch for every unknown key.
  if(!invitationKeys || Date.now()>=invitationKeys.until){
    invitationRefresh??=(async()=>{
      const response=await fetch(googleJwks,{redirect:"error",signal:AbortSignal.timeout(5000)});
      if(!response.ok || response.redirected)throw Error("Verification unavailable");
      const {keys}=await response.json();
      if(!Array.isArray(keys)||!keys.length)throw Error("Verification unavailable");
      const cache=response.headers.get("cache-control")||"";
      const age=Number(response.headers.get("age")||0);
      const seconds=Number(cache.match(/(?:^|,)\s*max-age=(\d+)/i)?.[1]||0)-age;
      const ttl=Number.isFinite(seconds) && !/no-store|no-cache/i.test(cache)?Math.min(300,Math.max(0,seconds)):0;
      return {keys,until:Date.now()+ttl*1000};
    })();
    try{invitationKeys=await invitationRefresh;}finally{invitationRefresh=undefined;}
  }
  return invitationKeys.keys.find(k=>k.kid===kid && k.kty==="RSA" && k.alg==="RS256" && k.use==="sig");
}

function invitationBytes(value){
  const raw=value.replace(/-/g,"+").replace(/_/g,"/");
  return Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,"=")),c=>c.charCodeAt(0));
}

export async function verifiedInvitationEmail(authorization){
  if(!authorization || authorization.length>16391)return null;
  const parts=/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(authorization);
  if(!parts)return null;
  const [,header,payload,signature]=parts;
  let kid,claims,sig;
  try{
    const parse=s=>JSON.parse(new TextDecoder("utf-8",{fatal:true,ignoreBOM:false}).decode(invitationBytes(s)));
    const meta=parse(header);
    kid=meta.kid;
    if(meta.alg!=="RS256" || typeof kid!=="string" || !kid || kid.length>128 || meta.crit)return null;
    claims=parse(payload);
    sig=invitationBytes(signature);
  }catch{return null;}
  const now=Math.floor(Date.now()/1000);
  if(!claims || !["https://accounts.google.com","accounts.google.com"].includes(claims.iss) ||
     claims.aud!==googleClientId || (claims.azp!==undefined && claims.azp!==googleClientId) ||
     typeof claims.sub!=="string" || !claims.sub || claims.sub.length>255 ||
     !Number.isSafeInteger(claims.iat) || claims.iat>now || claims.iat<now-180 ||
     !Number.isSafeInteger(claims.exp) || claims.exp<=now ||
     (claims.nbf!==undefined && (!Number.isSafeInteger(claims.nbf)||claims.nbf>now)) ||
     claims.email_verified!==true || typeof claims.email!=="string")return null;
  const email=claims.email.trim().toLowerCase();
  // A historical verification of a third-party mailbox is insufficient.
  if(!email.endsWith("@gmail.com") && !(typeof claims.hd==="string" && claims.hd.trim()))return null;
  const key=await invitationKey(kid);
  if(!key)return null;
  const publicKey=await crypto.subtle.importKey("jwk",key,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const verified=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",publicKey,sig,new TextEncoder().encode(header+"."+payload));
  return verified && claims.exp>Date.now()/1000 ? email : null;
}
