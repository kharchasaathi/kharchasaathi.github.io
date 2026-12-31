// Local operator only. No HTTP listener, forwarding proxy, token file or public URL.
import {createHmac} from "node:crypto";
const origin="https://kharchasaathi.in";
const project="kharchasaathi-main";
const staging="kharchasaathi-email-otp-staging";
function requireCheck(condition) {
  if(!condition)throw Error("Private check stopped.");
}

// Report only local numbers. SDK errors can embed account data, URLs and headers.
export function sessionExit(error) {
  let result=22;
  for(let i=0;i<8 && error;i++,error=error.cause){
    const {code,telemetryMessage:message}=error;
    if([9106,10000,10405].includes(code) || message==="remote dev authentication error")return 29;
    if(message==="user access missing service token non interactive")return 30;
    if(message==="user access missing cloudflared")return 31;
    if(error.message==="Failed to authenticate with Cloudflare Access")return 32;
    if(code==="ERR_RUNTIME_FAILURE" || error.reason==="Failed to start ProxyWorker")result=33;
    if(error.reason==="Failed to obtain a preview token")result=34;
    if(message==="remote preview session creation failed" || code===10049)return 34;
    if(["ENOTFOUND","ECONNRESET","ETIMEDOUT","EAI_AGAIN","UND_ERR_CONNECT_TIMEOUT"].includes(code)
      || error.name==="TimeoutError")return 35;
    if(code===10063)return 36;
    if(code===10021)return 38;
    if(typeof code==="number" && code>0)result=37;
  }
  return result;
}

export function serviceConfig(account,entrypoint=true) {
  requireCheck(/^[a-f0-9]{32}$/.test(account));
  return {
    // Wrangler also uses name for its Worker-scoped remote session API.
    // A local alias would request a different resource from the Service binding.
    name:staging,account_id:account,compatibility_date:"2026-12-08",
    workers_dev:false,preview_urls:false,observability:{enabled:false},
    services:[{binding:"TARGET",service:staging,remote:true,
      ...(entrypoint?{entrypoint:"EmailPilot"}:{})}]
  };
}

// The private Worker confirms the fixed mailbox before Firebase is allowed
// to create a user. The password is handed only to the Firebase SDK.
export async function enrollAccount({email,key,current,service,approve,readPassword,create,progress=()=>{}}) {
  requireCheck(current()===null && typeof email==="string" && email===email.toLowerCase() &&
    /^[^@\s]+\+ks03@gmail\.com$/.test(email) && typeof key==="string" && /^[0-9a-f]{64}$/.test(key));
  const proof=createHmac("sha256",key).update("ks03-enroll:"+email).digest("base64url");
  const confirm=async()=>{
    const response=await service.fetch(origin+"/api/email-otp/check",{
      method:"POST",redirect:"error",headers:{Origin:origin,"X-KS-Enrollment":proof}
    });
    requireCheck(response.status===204 && response.headers.get("Cache-Control")==="no-store" &&
      current()===null);
  };
  await confirm();
  progress("KS_TEST_RECIPIENT_MATCHED");
  if(!await approve())return null;
  const password=await readPassword();
  requireCheck(typeof password==="string" && password.length>=12 && password.length<=128);
  await confirm();
  let user;
  try{
    ({user}=await create(email,password));
    requireCheck(user && current()===user && user.uid && user.email===email && user.emailVerified===false);
  }catch{
    // Ambiguous completion and existing accounts both need review. No second
    // signup, automatic login, password reset, account deletion or resend.
    progress("KS_ACCOUNT_REVIEW_REQUIRED");
    return null;
  }
  progress("KS_PILOT_ACCOUNT_CREATED");
  return user;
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
