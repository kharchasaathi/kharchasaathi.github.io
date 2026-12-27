import {verifyFirebaseIdToken,lookupActiveAccount} from "../../admin-auth/src/firebase-identity.js";

const origin="https://kharchasaathi.in";
const base="/api/files";
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
const reply=(status,body={})=>Response.json(body,{status,headers});
const validId=id=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const encoder=new TextEncoder();
function isFile(name,mime,bytes) {
  if(!/^[a-z0-9][a-z0-9 ._-]{0,99}$/i.test(name) || name.includes(".."))return false;
  const ascii=(offset,count)=>String.fromCharCode(...bytes.slice(offset,offset+count));
  switch(mime){
    case "image/png":return /\.png$/i.test(name) && ascii(0,8)==="\x89PNG\r\n\x1a\n";
    case "image/jpeg":return /\.jpe?g$/i.test(name) && ascii(0,3)==="\xff\xd8\xff";
    case "image/webp":return /\.webp$/i.test(name) && ascii(0,4)==="RIFF" && ascii(8,4)==="WEBP";
    case "application/pdf":return /\.pdf$/i.test(name) && ascii(0,5)==="%PDF-";
    default:return false;
  }
}
async function upload(request,bucket,prefix) {
  const id=request.headers.get("x-upload-id");
  if(!validId(id))return reply(400);
  const size=Number(request.headers.get("content-length"));
  const name=request.headers.get("x-file-name")||"";
  const type=request.headers.get("content-type");
  if(!Number.isSafeInteger(size)||size<1||size>25*1024*1024||!request.body)return reply(400);
  const reader=request.body.getReader();
  const data=new Uint8Array(size);
  let pos=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if(pos+value.byteLength>size){await reader.cancel();return reply(400);}
    data.set(value,pos);pos+=value.byteLength;
  }
  if(pos!==size||!isFile(name,type,data))return reply(400);
  // Retry the same upload intent without replacing the original object.
  const digest=await crypto.subtle.digest("SHA-256",data);
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const stored=await bucket.put(prefix+id,data,{customMetadata:{name,type,hash},
    httpMetadata:{contentType:"application/octet-stream"},onlyIf:{etagDoesNotMatch:"*"}});
  if(stored)return reply(201,{id,size});
  const original=await bucket.head(prefix+id),meta=original?.customMetadata;
  if(original?.size===size && meta?.name===name && meta.type===type && meta.hash===hash)
    return reply(200,{id,size});
  return reply(409);
}
async function proof(secret,uid,id,until,value) {
  if(typeof secret!=="string" || encoder.encode(secret).length<32)throw Error("Link unavailable");
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
  const payload=encoder.encode(JSON.stringify(["download",uid,id,until]));
  if(value===undefined){
    const tag=await crypto.subtle.sign("HMAC",key,payload);
    return [...new Uint8Array(tag)].map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  if(!/^[a-f0-9]{64}$/.test(value||""))return false;
  return crypto.subtle.verify("HMAC",key,Uint8Array.from(value.match(/../g),s=>parseInt(s,16)),payload);
}

// Match the protected Firestore pair, including the original timestamp or deadline.
// A profile alone was historically writable by its owner.
export function customerCanUpload(fields,now,proof) {
  if(!fields || !proof || fields.accountType?.stringValue==="admin" ||
     (fields.subscriptionExempt && fields.subscriptionExempt.booleanValue!==false))return false;
  const plan=fields.plan?.stringValue;
  const paid=fields.subscriptionActive ? fields.subscriptionActive.booleanValue : false;
  const kind=proof.kind?.stringValue;
  if(kind==="trial"){
    const stamp=fields.trialStartedAt?.timestampValue;
    if(fields.plan || paid!==false || typeof stamp!=="string" || stamp!==proof.start?.timestampValue)return false;
    const start=Date.parse(stamp);
    return start<=now && now<start+14*86400000;
  }
  const end=proof.end?.integerValue;
  if(typeof end!=="string" || !/^[0-9]+$/.test(end) ||
     !Number.isSafeInteger(Number(end)) || Number(end)<=now)return false;
  if(kind==="legacyTrial")return plan==="free_trial" && paid===false && fields.trialEndsAt?.integerValue===end;
  return kind==="paid" && paid===true && plan!=="free_trial" && fields.subscriptionEndsAt?.integerValue===end;
}

async function identity(request,env) {
  const token=request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/)?.[1];
  if(!token)return null;
  let claims;
  try {claims=await verifyFirebaseIdToken(token);} catch{return null;}
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub)||claims.ksLeaseWriter===true || claims.firebase?.tenant!=null || claims.tenant_id!=null ||
     !await lookupActiveAccount(env,token,claims))return null;
  const uid=claims.sub;
  if(request.method!=="POST" || new URL(request.url).pathname!==base)return {uid};
  const authHeaders={Authorization:"Bearer "+token};
  /** @type {RequestInit} */
  const options={headers:authHeaders,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)};
  const root="https://firestore.googleapis.com/v1/projects/kharchasaathi-main/databases/(default)/documents/";
  const profile=await fetch(root+"users/"+uid,options);
  if(!profile.ok)return {uid,canUpload:false};
  const access=await fetch(root+"_customerAccess/"+uid,options);
  if(access.ok && customerCanUpload((await profile.json()).fields,Date.now(),(await access.json()).fields))
    return {uid,canUpload:true};
  // A failed proof read is not a missing proof. Admin fallback uses a private
  // service binding, never a public hostname or a browser-supplied admin flag.
  if((!access.ok && access.status!==404) || !env.ADMIN_AUTH?.fetch)return {uid,canUpload:false};
  const check=await env.ADMIN_AUTH.fetch(new Request(origin+"/api/admin-auth/authorize",{
    method:"POST",headers:authHeaders,redirect:"error",signal:AbortSignal.timeout(7000)}));
  const data=check.ok?await check.json():{};
  return {uid,canUpload:data.uid===uid && data.admin===true && data.lifetimeFree===true &&
    data.entitlementSource==="live-admin-allowlist"};
}

export async function handleFiles(request,env,authenticate=identity,now=Date.now()) {
  try {
    const url=new URL(request.url);
    if(url.origin!==origin || (request.headers.has("origin")&&request.headers.get("origin")!==origin))return reply(403);
    const bucket=env.PRIVATE_FILES;
    if(!bucket||!env.FILE_LIMIT)return reply(503);
    const user=await authenticate(request,env);
    if(!user)return reply(401);
    const {uid}=user;
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(uid))return reply(401);
    const limit=await env.FILE_LIMIT.limit({key:uid});
    if(typeof limit?.success!=="boolean")return reply(503);
    if(!limit.success)return reply(429);
    const prefix="v1/users/"+uid+"/";
    if(url.pathname===base){
      if(request.method==="POST")return user.canUpload ? await upload(request,bucket,prefix) : reply(403);
      if(request.method!=="GET")return reply(405);
      const cursor=url.searchParams.get("cursor")||undefined;
      if(cursor && cursor.length>2048)return reply(400);
      const page=await bucket.list({prefix,cursor,limit:50,include:["customMetadata"]});
      const files=page.objects.filter(o=>o.key.startsWith(prefix) && validId(o.key.slice(prefix.length))).map(o=>({
        id:o.key.slice(prefix.length),name:o.customMetadata?.name||"attachment",type:o.customMetadata?.type,size:o.size
      }));
      return reply(200,{files,next:page.truncated?page.cursor:null});
    }
    const parts=url.pathname.split("/");
    const id=parts[3];
    if(!url.pathname.startsWith(base+"/")||!validId(id))return reply(404);
    const key=prefix+id;
    if(parts.length===5 && parts[4]==="ticket" && request.method==="POST"){
      if(!await bucket.head(key))return reply(404);
      const until=now+60000;
      const tag=await proof(env.FILE_LINK_SECRET,uid,id,until);
      return reply(200,{path:base+"/"+id+"?until="+until+"&tag="+tag});
    }
    if(parts.length!==4)return reply(404);
    if(request.method==="GET"){
      const until=Number(url.searchParams.get("until"));
      if(!Number.isSafeInteger(until)||until<=now||until>now+60000||
        !await proof(env.FILE_LINK_SECRET,uid,id,until,url.searchParams.get("tag")))return reply(403);
      const object=await bucket.get(key);
      if(!object)return reply(404);
      const filename=(object.customMetadata?.name||"attachment").replace(/[^a-z0-9._ -]/gi,"_");
      return new Response(object.body,{headers:{...headers,"content-type":"application/octet-stream",
        "content-disposition":'attachment; filename="'+filename+'"',"content-security-policy":"default-src 'none'; sandbox"}});
    }
    if(request.method==="DELETE"&&!url.search){
      if(!await bucket.head(key))return reply(404);
      if(request.headers.get("x-confirm-delete")!==id)return reply(409);
      await bucket.delete(key);
      return new Response(null,{status:204,headers});
    }
    return reply(405);
  } catch {return reply(503);}
}

export default {fetch(request,env){return handleFiles(request,env);}};
