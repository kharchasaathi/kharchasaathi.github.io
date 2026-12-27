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
// At cutover compare against frozen Auth. After registration opens, compare
// only against an independently retained copy of the original policy.
async function launchVersion(expected,request){
  const name=root+"_trialPolicy/launch";
  const url=new URL("https://firestore.googleapis.com/v1/"+name);
  const response=await request(url,{
    method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)
  });
  check(response.status===200 && !response.redirected && expected.size>0);
  const doc=await response.json();
  only(doc,["name","fields","createTime","updateTime"]);
  check(doc.name===name && typeof doc.updateTime==="string" && Number.isFinite(Date.parse(doc.updateTime)));
  const f=doc.fields;
  only(f,["state","authCount","prelaunch"]);
  only(f.state,["stringValue"]);
  only(f.authCount,["integerValue"]);
  only(f.prelaunch,["mapValue"]);
  only(f.prelaunch.mapValue,["fields"]);
  check(f.state.stringValue==="sealed-v1" && f.authCount.integerValue===String(expected.size));
  const keys=f.prelaunch.mapValue.fields;
  check(keys && typeof keys==="object" && !Array.isArray(keys) && same(new Set(Object.keys(keys)),expected));
  for(const value of Object.values(keys)){
    only(value,["booleanValue"]);
    check(value.booleanValue===true);
  }
  return doc.updateTime;
}

// Keep the original private copy off the command line, disk and logs. The
// operator supplies the plain three-field document over a protected pipe.
// This verifies a restore; it can neither create a policy nor grant access.
export async function readProtectedRoster(input){
  try{
    const chunks=[];
    let bytes=0;
    for await(const part of input){
      const chunk=Buffer.from(part);
      bytes+=chunk.length;
      check(bytes<=65536);
      chunks.push(chunk);
    }
    const copy=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));
    only(copy,["state","authCount","prelaunch"]);
    check(copy.state==="sealed-v1" && Number.isInteger(copy.authCount) &&
      copy.authCount>0 && copy.authCount<=100);
    const map=copy.prelaunch;
    check(map && typeof map==="object" && !Array.isArray(map));
    const ids=new Set(Object.keys(map));
    check(ids.size===copy.authCount);
    for(const id of ids)check(id.length>0 && id.length<=128 && !id.includes("/") && map[id]===true);
    return ids;
  }catch{
    throw Error(failure);
  }
}

export async function verifyPolicyRecovery(input,request){
  try{
    const ids=await readProtectedRoster(input);
    const previous=await launchVersion(ids,request);
    check(previous===await launchVersion(ids,request));
    return {recoveryMatched:ids.size};
  }catch{
    throw Error(failure);
  }
}
export async function reconcileCounts(request,{
  checkLaunchPolicy=false, expectedRoster, createdVersion, checkProfileVersions, onStableRoster
}={}){
  try{
    const first={};
    for(const source of sources)first[source]=await list(source,request);
    if(expectedRoster!==undefined)check(same(expectedRoster,first.auth.ids));
    const version=checkLaunchPolicy?await launchVersion(first.auth.ids,request):null;
    if(createdVersion!==undefined)check(checkLaunchPolicy && createdVersion===version);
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
    if(checkProfileVersions)check(checkProfileVersions(first.users.versions));
    const auth=first.auth.ids, profiles=first.users.ids;
    if(checkLaunchPolicy)check(version===await launchVersion(auth,request));
    const proofs=first._customerAccess.ids, grants=first._accessGrants.ids;
    // Give the private cutover command a copy only after both passes agree.
    // Never add identifiers to the CLI result or any diagnostic.
    if(onStableRoster)onStableRoster(new Set(auth));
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
  const recovery=process.argv.length===4 && process.argv[3]==="--verify-policy-recovery";
  if(process.env.CI || process.env.GITHUB_ACTIONS || (recovery && process.stdin.isTTY) ||
      (!checkLaunchPolicy && !recovery && process.argv.length!==3) ||
      process.argv[2]!=="--read-only="+project){
    console.error("No read performed. See the private account review instructions.");
    process.exitCode=2;
  }else{
    try{
      const require=createRequire(new URL("../functions/package.json",import.meta.url));
      const {applicationDefault}=require("firebase-admin/app");
      const credential=applicationDefault();
      const request=async (url,options)=>{
        const {access_token}=await credential.getAccessToken();
        check(typeof access_token==="string" && access_token.length);
        return fetch(url,{...options,headers:{Authorization:"Bearer "+access_token}});
      };
      const result=recovery?await verifyPolicyRecovery(process.stdin,request)
        :await reconcileCounts(request,{checkLaunchPolicy});
      console.log(JSON.stringify(result));
      if(!recovery && (!result.auth || result.authOnly || result.profileOnly || result.orphanProofs ||
          result.orphanGrants || result.missingParents))process.exitCode=1;
    }catch{
      console.error(failure);
      process.exitCode=2;
    }
  }
}
