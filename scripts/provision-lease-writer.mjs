// Private operator command. No import in the app, no deployed endpoint and no CI writes.
// Provision before freezing the Auth inventory. Never promote an existing account.
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {isDeepStrictEqual} from "node:util";

const project="kharchasaathi-main", worker="kharchasaathi-admin-auth";
const uidKey="LEASE_WRITER_UID", refreshKey="LEASE_WRITER_REFRESH";
const role={ksLeaseWriter:true};
const stop="Writer setup unavailable. No changes requested.";
const review="Writer setup incomplete. Check Auth and Worker state privately before any retry.";
function check(value){if(!value)throw Error(stop);}
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const options=()=>({cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
function isolated(user,uid,disabled,claims){
  return user?.uid===uid && user.disabled===disabled && user.tenantId==null &&
    !user.email && !user.phoneNumber && !user.providerData?.length &&
    !user.multiFactor?.enrolledFactors?.length && isDeepStrictEqual(user.customClaims??{},claims);
}
function tokenMatches(token,uid){
  const f=token?.firebase;
  return token?.aud===project && token.iss==="https://securetoken.google.com/"+project &&
    token.sub===uid && token.uid===uid && token.ksLeaseWriter===true &&
    token.tenant_id==null && f?.tenant==null && f?.sign_in_provider==="custom" &&
    !Object.keys(f.identities??{}).length &&
    !["email","admin","phoneVerified","phone_number"].some(k=>Object.hasOwn(token,k));
}
function activeVersion({deployments}){
  check(Array.isArray(deployments)&&deployments.length>0);
  const sorted=[...deployments].sort((a,b)=>Date.parse(b.created_on)-Date.parse(a.created_on));
  check(sorted.every(d=>Number.isFinite(Date.parse(d.created_on))));
  if(sorted.length>1)check(Date.parse(sorted[0].created_on)>Date.parse(sorted[1].created_on));
  const versions=sorted[0].versions;
  check(Array.isArray(versions)&&versions.length===1&&versions[0].percentage===100&&uuid.test(versions[0].version_id));
  return versions[0].version_id;
}

// Test adapters inject synthetic Auth records and fetch responses. Neither
// the CLI nor the caller receives a UID, token, credential or provider error.
export async function setupWriter(config,auth,request,{create=false}={}){
  let attempted=false,createdAt;
  const {uid,webKey,account,apiToken,version}=config;
  const api="https://api.cloudflare.com/client/v4/accounts/"+account+"/workers/scripts/"+worker+"/";
  async function cf(path,body){
    const headers={authorization:"Bearer "+apiToken};
    const init={...options(),method:body?"PATCH":"GET",headers};
    if(body){
      headers["Content-Type"]="application/json";
      init.body=JSON.stringify(body);
    }
    const response=await request(api+path,init);
    check(response.status===200&&!response.redirected);
    const data=await response.json();
    check(data?.success===true&&!data.errors?.length);
    return data.result;
  }
  async function inspect(installed){
    const deployed=activeVersion(await cf("deployments"));
    check(installed?deployed!==version:deployed===version);
    const list=await cf("secrets");
    check(Array.isArray(list));
    const has=name=>list.some(item=>item.name===name && item.type==="secret_text");
    check(has("FIREBASE_WEB_API_KEY"));
    for(const name of [uidKey,refreshKey]){
      if(installed)check(has(name));
      else check(!list.some(s=>s.name===name));
    }
  }
  async function read(){
    try{return await auth.getUser(uid);}
    catch(err){if(err?.code==="auth/user-not-found")return null;throw err;}
  }
  try{
    check(typeof create==="boolean"&&typeof uid==="string"&&uid.startsWith("ksw-")&&
      uuid.test(uid.slice(4))&&/^[a-f0-9]{32}$/.test(account)&&uuid.test(version));
    check([apiToken,webKey].every(v=>typeof v==="string"&&v.length>0&&!/\s/.test(v)));
    check(await read()===null);
    await inspect(false);
    if(!create)return {mode:"preview",unused:true,bindingsAbsent:true};

    attempted=true;
    const principal=await auth.createUser({uid,disabled:true});
    check(isolated(principal,uid,true,{}));
    check(Number.isFinite(Date.parse(principal.metadata?.creationTime)));
    createdAt=principal.metadata.creationTime;
    const same=async (disabled,claims)=>{
      const user=await read();
      check(isolated(user,uid,disabled,claims) && user.metadata.creationTime===createdAt);
    };
    await same(true,{});
    await auth.setCustomUserClaims(uid,role);
    await same(true,role);
    const ticket=await auth.createCustomToken(uid);
    check(typeof ticket==="string"&&ticket.length>0);
    await auth.updateUser(uid,{disabled:false});
    await same(false,role);
    const login=new URL("https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken");
    login.searchParams.set("key",webKey);
    const response=await request(login.href,{...options(),method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({token:ticket,returnSecureToken:true})});
    check(response.status===200&&!response.redirected);
    const {idToken,refreshToken}=await response.json();
    check(typeof idToken==="string" && typeof refreshToken==="string" && refreshToken.length>0);
    check(tokenMatches(await auth.verifyIdToken(idToken,true),uid));
    // Rehearse an actual refresh before allowing a credential into the Worker.
    const endpoint=new URL("https://securetoken.googleapis.com/v1/token");
    endpoint.searchParams.set("key",webKey);
    const renewed=await request(endpoint.href,{...options(),method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({grant_type:"refresh_token",refresh_token:refreshToken})});
    check(renewed.status===200&&!renewed.redirected);
    const data=await renewed.json();
    check(data.user_id===uid && [project,"116390837159"].includes(data.project_id) &&
      typeof data.refresh_token==="string" && data.refresh_token.length>0 &&
      typeof data.id_token==="string" && tokenMatches(await auth.verifyIdToken(data.id_token,true),uid));
    await same(false,role);
    await inspect(false);
    const secret=(name,text)=>({name,type:"secret_text",text});
    await cf("secrets-bulk",{secrets:{[uidKey]:secret(uidKey,uid),[refreshKey]:secret(refreshKey,data.refresh_token)}});
    await inspect(true);
    await same(false,role);
    return {mode:"installed",isolated:true,refreshVerified:true,bindingsPresent:true};
  }catch{
    // No automatic retry or deletion. On an ambiguous PATCH the credential
    // can be present. Disable and revoke only the account this run created.
    if(createdAt){
      try{
        const user=await read();
        if(user?.uid===uid && user.metadata?.creationTime===createdAt &&
          (isolated(user,uid,user.disabled,role)||isolated(user,uid,user.disabled,{}))){
          try{await auth.updateUser(uid,{disabled:true});}finally{await auth.revokeRefreshTokens(uid);}
        }
      }catch{ /* Manual reconciliation is required in all ambiguous cases. */ }
    }
    throw Error(attempted?review:stop);
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const env=process.env,args=process.argv.slice(2);
  try{
    const create=args[0]==="--install="+project;
    check(!env.CI&&!env.GITHUB_ACTIONS&&!env.FIREBASE_AUTH_EMULATOR_HOST&&!env.FIRESTORE_EMULATOR_HOST&&
      !env.NODE_DEBUG&&!env.DEBUG&&args.length===2&&(create||args[0]==="--preview="+project)&&
      args[1]==="--worker="+worker);
    const require=createRequire(new URL("../functions/package.json",import.meta.url));
    const {initializeApp,applicationDefault}=require("firebase-admin/app");
    const {getAuth}=require("firebase-admin/auth");
    const auth=getAuth(initializeApp({projectId:project,credential:applicationDefault()}));
    const result=await setupWriter({uid:env.KS_NEW_WRITER_UID,webKey:env.FIREBASE_WEB_API_KEY,
      account:env.CLOUDFLARE_ACCOUNT_ID,apiToken:env.CLOUDFLARE_API_TOKEN,
      version:env.KS_APPROVED_WORKER_VERSION},auth,fetch,{create});
    console.log(JSON.stringify(result));
  }catch(error){
    console.error(error?.message===review?review:stop);
    process.exitCode=2;
  }
}
