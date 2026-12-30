// Local operator only. No HTTP listener, forwarding proxy, token file or public URL.
const origin="https://kharchasaathi.in";
const project="kharchasaathi-main";
function requireCheck(condition) {
  if(!condition)throw Error("Private check stopped.");
}

export function serviceConfig(account,entrypoint=true) {
  requireCheck(/^[a-f0-9]{32}$/.test(account));
  return {
    name:"ks-local-pilot-client",account_id:account,compatibility_date:"2026-12-08",
    workers_dev:false,preview_urls:false,observability:{enabled:false},
    services:[{binding:"TARGET",service:"kharchasaathi-email-otp-staging",remote:true,
      ...(entrypoint?{entrypoint:"EmailPilot"}:{})}]
  };
}

// Get a fresh signed-in user for every request. Do not perform any Firestore
// calls or write account data. No automatic resends or action-link fallback.
export async function exercise({service,user,current,approve,readCode,refresh,progress=()=>{},resume=false}) {
  const {uid,email}=user;
  requireCheck(user===current() && uid && /^[^@\s]+\+ks03@gmail\.com$/.test(email));
  const assertIdentity=async verified=>{
    requireCheck(user===current() && user.email===email && user.uid===uid && user.emailVerified===verified);
    const {token,claims,signInProvider}=await user.getIdTokenResult(true);
    requireCheck(user===current() && token && signInProvider==="password" && claims.aud===project &&
      claims.iss==="https://securetoken.google.com/"+project && claims.sub===uid &&
      claims.email===email && claims.email_verified===verified);
    return token;
  };
  async function call(path,token,body,accepted) {
    requireCheck(user===current() && user.email===email && user.uid===uid);
    const response=await service.fetch(origin+"/api/email-otp/"+path,{
      method:"POST",redirect:"error",headers:{Origin:origin,Authorization:"Bearer "+token,
        "Content-Type":"application/json"},body:JSON.stringify(body)
    });
    requireCheck(accepted.includes(response.status) && response.headers.get("Cache-Control")==="no-store");
    const data=await response.json();
    requireCheck(Object.keys(data).length===1 && data.ok===(response.status===200));
  }
  // A verified account after a dropped response is useful evidence, but cannot
  // prove the challenge, replay denial or the path that changed the account.
  async function reconcile() {
    try {
      requireCheck(user===current() && user.email===email && user.uid===uid);
      await refresh();
      await assertIdentity(true);
    } catch {
      progress("KS_VERIFICATION_UNCONFIRMED");
      return false;
    }
    progress("KS_VERIFIED_REVIEW_REQUIRED");
    return false;
  }
  requireCheck(typeof resume==="boolean");
  if(user.emailVerified && resume)return reconcile();
  if(resume){
    // The last available pilot send can still finish. The send preflight
    // deliberately fails once the budget is full. Never call it in this path.
    await assertIdentity(false);
    progress("KS_RESUME_WITHOUT_SEND");
    if(!await approve())return false;
  }else{
    await call("check",await assertIdentity(false),{},[200]);
    progress("KS_PRIVATE_ACCOUNT_READY");
    if(!await approve())return false;
    try {await call("send",await assertIdentity(false),{},[200]);}
    catch {
      progress("KS_DELIVERY_UNCONFIRMED");
      return false;
    }
    progress("KS_ONE_SEND_ACCEPTED");
  }
  const code=await readCode();
  requireCheck(typeof code==="string" && /^\d{6}$/.test(code));
  const wrong=String((Number(code[0])+1)%10)+code.slice(1);
  try {
    await call("verify",await assertIdentity(false),{otp:wrong},[400]);
    const original=await assertIdentity(false);
    await call("verify",original,{otp:code},[200]);
    // Only a confirmed success permits the deliberate replay check.
    await call("verify",original,{otp:code},[401,400]);
  } catch {
    return reconcile();
  }
  await refresh();
  await assertIdentity(true);
  progress("KS_PRIVATE_EMAIL_VERIFIED");
  return true;
}
