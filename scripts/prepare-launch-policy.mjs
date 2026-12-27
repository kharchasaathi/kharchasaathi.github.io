// Operator tool for the first cutover only. No automatic execution in CI or in
// the app. The approved, privately retained roster enters through stdin only.
import {createRequire} from "node:module";
import {fstatSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {isDeepStrictEqual} from "node:util";
import {readProtectedRoster,reconcileCounts} from "./reconcile-account-counts.mjs";

const project="kharchasaathi-main";
const root="projects/"+project+"/databases/(default)/documents/_trialPolicy";
const before="Launch check failed before creation.";
const after="Check the existing policy privately. Keep issuance paused.";
const options=()=>({redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
function check(ok){if(!ok)throw Error(before);}

// A quiet table or a closed signup form is insufficient. Never change Auth
// configuration here. The operator also pauses Admin SDK and old profile writers.
async function requireFreeze(request){
  const name="projects/"+project+"/config";
  const url=new URL("https://identitytoolkit.googleapis.com/admin/v2/"+name);
  url.searchParams.set("fields","name,client(permissions)");
  const res=await request(url,{...options(),method:"GET"});
  check(res.status===200 && !res.redirected);
  const d=await res.json();
  check([name,"projects/116390837159/config"].includes(d.name) &&
    d.client?.permissions?.disabledUserSignup===true &&
    d.client.permissions.disabledUserDeletion===true);
}

// Prepare a backup for a first launch without writing to Firebase. Use a
// dedicated protected sink, never stdout. The operator reads the saved copy
// back through the separate preview and create-only commands.
export async function captureLaunchRoster(request,retain){
  try{
    check(typeof retain==="function");
    await requireFreeze(request);
    let members;
    const counts=await reconcileCounts(request,{onStableRoster:ids=>{members=ids;}});
    check(members?.size>0 && members.size===counts.auth && counts.auth<=100 &&
      !counts.missingParents && !counts.profileOnly && !counts.grants && !counts.proofs);
    for(const id of members)check(validMember(id));
    await requireFreeze(request);
    const copy={state:"sealed-v1",authCount:counts.auth,
      prelaunch:Object.fromEntries([...members].sort().map(id=>[id,true]))};
    const data=Buffer.from(JSON.stringify(copy));
    try{
      check(isDeepStrictEqual(members,await readProtectedRoster([data])));
      await retain(data);
    }finally{data.fill(0);}
    return {mode:"capture",auth:counts.auth,profiles:counts.profiles,authOnly:counts.authOnly};
  }catch{throw Error(before);}
}

function validMember(id){return /^[a-zA-Z0-9_-]{1,128}$/.test(id) && !/^__.*__$/.test(id);}
async function review(request,expectedRoster,checkProfileVersions,createdVersion){
  const counts=await reconcileCounts(request,{
    expectedRoster,createdVersion,checkProfileVersions,checkLaunchPolicy:createdVersion!==undefined
  });
  check(counts.auth===expectedRoster.size && !counts.missingParents &&
    !counts.profileOnly && !counts.grants && !counts.proofs);
  await requireFreeze(request);
  return {auth:counts.auth,profiles:counts.profiles,authOnly:counts.authOnly};
}

export async function prepareLaunch(input,request,{create=false}={}){
  let sent=false;
  try{
    check(typeof create==="boolean");
    const ids=await readProtectedRoster(input);
    for(const id of ids)check(validMember(id));
    await requireFreeze(request);
    // Compare the same document IDs and precise timestamps across the create
    // boundary, even when the profile count did not change. Kept in RAM only.
    let previous;
    const unchanged=versions=>{
      previous??=versions;
      return isDeepStrictEqual(previous,versions);
    };
    const counts=await review(request,ids,unchanged);
    if(!create)return {mode:"preview",...counts};

    // A fixed document ID and createDocument give create-only semantics even
    // if another operator raced us. No PATCH, upsert, retry or cleanup on error.
    const url=new URL("https://firestore.googleapis.com/v1/"+root);
    url.searchParams.set("documentId","launch");
    const fields={state:{stringValue:"sealed-v1"},authCount:{integerValue:String(ids.size)},
      prelaunch:{mapValue:{fields:Object.fromEntries([...ids].map(id=>[id,{booleanValue:true}]))}}};
    sent=true;
    const response=await request(url,{...options(),method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({fields})});
    check(response.status===200 && !response.redirected);
    const doc=await response.json();
    check(doc.name===root+"/launch" && typeof doc.updateTime==="string" &&
      Number.isFinite(Date.parse(doc.updateTime)));
    const result=await review(request,ids,unchanged,doc.updateTime);
    return {mode:"created-and-checked",...result};
  }catch{
    throw Error(sent?after:before);
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  const create=args[0]==="--create-only="+project;
  const preview=args[0]==="--preview="+project;
  const capture=args[0]==="--capture="+project;
  if(process.env.CI || process.env.GITHUB_ACTIONS || (!capture && process.stdin.isTTY) ||
    (!create && !preview && !capture) || args.length!==2 || args[1]!=="--writes-paused"){
    console.error("No request made. Use the private first-launch procedure.");
    process.exitCode=2;
  }else{
    try{
      // fd 3 is reserved for a one-way pipe to approved private storage.
      // No regular file, terminal, socket, standard output or fallback.
      if(capture){
        const sink=fstatSync(3);
        check(sink.isFIFO() && [0,1,2].every(fd=>{
          const stream=fstatSync(fd);
          return stream.dev!==sink.dev || stream.ino!==sink.ino;
        }));
      }
      const require=createRequire(new URL("../functions/package.json",import.meta.url));
      const {applicationDefault}=require("firebase-admin/app");
      const credential=applicationDefault();
      const request=async(url,init)=>{
        const {access_token}=await credential.getAccessToken();
        check(typeof access_token==="string" && access_token.length);
        return fetch(url,{...init,headers:{...init.headers,Authorization:"Bearer "+access_token}});
      };
      const result=capture?await captureLaunchRoster(request,data=>writeFileSync(3,data)):
        await prepareLaunch(process.stdin,request,{create});
      console.log(JSON.stringify(result));
    }catch(e){
      console.error(e?.message===after?after:before);
      process.exitCode=2;
    }
  }
}
