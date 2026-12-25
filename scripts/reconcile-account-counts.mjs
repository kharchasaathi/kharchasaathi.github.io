// Operator-only, read-only check. No client import, credential arguments, files
// or UID output. The existing offline entitlement inventory stays independent.
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";

const project="kharchasaathi-main";
const root="projects/"+project+"/databases/(default)/documents/";
const sources=["auth","users","_customerAccess","_accessGrants"];
const failure="Account comparison incomplete.";
function check(ok){
  if(!ok)throw Error(failure);
}
function only(value,allowed){
  check(value && typeof value==="object" && !Array.isArray(value) &&
    Object.keys(value).every(key=>allowed.includes(key)));
}

async function list(source,request){
  const auth=source==="auth";
  const prefix=root+source+"/";
  const url=new URL(auth
    ? "https://identitytoolkit.googleapis.com/v1/projects/"+project+"/accounts:batchGet"
    : "https://firestore.googleapis.com/v1/"+root+source);
  url.searchParams.set(auth?"maxResults":"pageSize","25");
  url.searchParams.set("fields",auth?"users(localId),nextPageToken":"documents(name,createTime,updateTime),nextPageToken");
  if(!auth)url.searchParams.set("showMissing","true");
  const key=auth?"users":"documents";
  const ids=new Set(),missing=new Set(),tokens=new Set(),versions=new Map();
  // Bound the cost of this pre-launch check even if a resource grows.
  for(let page=0;page<4;page++){
    const response=await request(new URL(url),{
      method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)
    });
    check(response.status===200 && !response.redirected);
    const data=await response.json();
    only(data,[key,"nextPageToken"]);
    const entries=key in data?data[key]:[];
    check(Array.isArray(entries) && entries.length<=25);
    for(const entry of entries){
      only(entry,auth?["localId"]:["name","createTime","updateTime"]);
      if(!auth)check(typeof entry.name==="string" && entry.name.startsWith(prefix));
      const id=auth?entry.localId:entry.name.slice(prefix.length);
      check(typeof id==="string" && id.length && !id.includes("/") && !ids.has(id) && !missing.has(id));
      if(!auth && !("createTime" in entry) && !("updateTime" in entry)){
        missing.add(id); // showMissing can return a path with only subcollections.
      }else{
        if(!auth)check([entry.createTime,entry.updateTime].every(t=>typeof t==="string" && Number.isFinite(Date.parse(t))));
        if(!auth)versions.set(id,[entry.createTime,entry.updateTime]);
        ids.add(id);
      }
    }
    if(!("nextPageToken" in data) || data.nextPageToken==="")return {ids,missing,versions};
    const next=data.nextPageToken;
    check(typeof next==="string" && !tokens.has(next));
    tokens.add(next);
    url.searchParams.set(auth?"nextPageToken":"pageToken",next);
  }
  throw Error(failure);
}

const same=(a,b)=>a.size===b.size && [...a].every(id=>b.has(id));
// Opt-in cutover check only. The roster must match the complete frozen Auth
// set. After signup opens, new customers must NEVER be added to this roster.
async function launchVersion(auth,request){
  const name=root+"_trialPolicy/launch";
  const url=new URL("https://firestore.googleapis.com/v1/"+name);
  const response=await request(url,{
    method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)
  });
  check(response.status===200 && !response.redirected && auth.size>0);
  const doc=await response.json();
  only(doc,["name","fields","createTime","updateTime"]);
  check(doc.name===name && typeof doc.updateTime==="string" && Number.isFinite(Date.parse(doc.updateTime)));
  const f=doc.fields;
  only(f,["state","authCount","prelaunch"]);
  only(f.state,["stringValue"]);
  only(f.authCount,["integerValue"]);
  only(f.prelaunch,["mapValue"]);
  only(f.prelaunch.mapValue,["fields"]);
  check(f.state.stringValue==="sealed-v1" && f.authCount.integerValue===String(auth.size));
  const keys=f.prelaunch.mapValue.fields;
  check(keys && typeof keys==="object" && !Array.isArray(keys) && same(new Set(Object.keys(keys)),auth));
  for(const value of Object.values(keys)){
    only(value,["booleanValue"]);
    check(value.booleanValue===true);
  }
  return doc.updateTime;
}
export async function reconcileCounts(request,{checkLaunchPolicy=false}={}){
  try{
    const first={};
    for(const source of sources)first[source]=await list(source,request);
    const version=checkLaunchPolicy?await launchVersion(first.auth.ids,request):null;
    // The two services do not share a transaction. Suppress counts on drift.
    for(const source of sources){
      const current=await list(source,request);
      const previous=first[source];
      check(same(previous.ids,current.ids) && same(previous.missing,current.missing));
      // Preserve full precision. Two writes can share the same millisecond.
      for(const [id,[created,updated]] of previous.versions){
        const version=current.versions.get(id);
        check(version && version[0]===created && version[1]===updated);
      }
    }
    const auth=first.auth.ids, profiles=first.users.ids;
    if(checkLaunchPolicy)check(version===await launchVersion(auth,request));
    const proofs=first._customerAccess.ids, grants=first._accessGrants.ids;
    const matched=[...profiles].filter(id=>auth.has(id)).length;
    const orphan=ids=>[...ids].filter(id=>!auth.has(id) || !profiles.has(id)).length;
    return {
      auth:auth.size,profiles:profiles.size,matched,authOnly:auth.size-matched,
      profileOnly:profiles.size-matched,proofs:proofs.size,orphanProofs:orphan(proofs),
      grants:grants.size,orphanGrants:orphan(grants),
      ...(checkLaunchPolicy?{prelaunchMatched:auth.size}:{}),
      missingParents:sources.reduce((n,source)=>n+first[source].missing.size,0)
    };
  }catch{
    // Do not propagate provider bodies, tokens, URLs or identifiers.
    throw Error(failure);
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const checkLaunchPolicy=process.argv.length===4 && process.argv[3]==="--check-launch-policy";
  if(process.env.CI || process.env.GITHUB_ACTIONS || (!checkLaunchPolicy && process.argv.length!==3) ||
      process.argv[2]!=="--read-only="+project){
    console.error("No read performed. See the private account review instructions.");
    process.exitCode=2;
  }else{
    try{
      const require=createRequire(new URL("../functions/package.json",import.meta.url));
      const {applicationDefault}=require("firebase-admin/app");
      const credential=applicationDefault();
      const result=await reconcileCounts(async (url,options)=>{
        const {access_token}=await credential.getAccessToken();
        check(typeof access_token==="string" && access_token.length);
        return fetch(url,{...options,headers:{Authorization:"Bearer "+access_token}});
      },{checkLaunchPolicy});
      console.log(JSON.stringify(result));
      if(!result.auth || result.authOnly || result.profileOnly || result.orphanProofs ||
          result.orphanGrants || result.missingParents)process.exitCode=1;
    }catch{
      console.error(failure);
      process.exitCode=2;
    }
  }
}
