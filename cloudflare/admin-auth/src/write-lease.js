// Optional, approval-gated Firebase Auth identity. This identity must have only
// the ksLeaseWriter claim. The Firestore server timestamp sets the lease clock.
// The principal is never an Admin user, the requester or a service account.
export async function recordWriteLease(env,claims,project) {
  if (!env.LEASE_WRITER_REFRESH || !env.FIREBASE_WEB_API_KEY ||
      typeof env.LEASE_WRITER_UID!=="string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(env.LEASE_WRITER_UID) ||
      typeof claims.sub!=="string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub) ||
      claims.sub===env.LEASE_WRITER_UID || claims.ksLeaseWriter===true ||
      !Number.isSafeInteger(claims.auth_time) || claims.auth_time<=0 ||
      typeof claims.email!=="string" || !claims.email.length || claims.email.length>254) {
    throw Error("Write authorization unavailable");
  }
  const url=new URL("https://securetoken.googleapis.com/v1/token");
  url.searchParams.set("key",env.FIREBASE_WEB_API_KEY);
  const exchange=await fetch(url.href,{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4000),
    headers:{"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({grant_type:"refresh_token",refresh_token:env.LEASE_WRITER_REFRESH})
  });
  if(exchange.status!==200 || exchange.redirected)throw Error("Write authorization unavailable");
  const result=await exchange.json();
  // The Secure Token endpoint may return the project number, not its alias.
  // The Firestore service still verifies the ID token and enforces the claim.
  if(typeof result.id_token!=="string" || !result.id_token || result.user_id!==env.LEASE_WRITER_UID ||
      !["116390837159","kharchasaathi-main"].includes(result.project_id))throw Error("Invalid writer");
  const db="projects/"+project+"/databases/(default)/documents";
  const commit=await fetch("https://firestore.googleapis.com/v1/"+db+":commit",{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4000),
    headers:{authorization:"Bearer "+result.id_token,"content-type":"application/json"},
    body:JSON.stringify({writes:[{
      update:{name:db+"/_accessGrants/"+claims.sub,fields:{
        email:{stringValue:claims.email},authTime:{integerValue:String(claims.auth_time)}
      }},
      updateTransforms:[{fieldPath:"checkedAt",setToServerValue:"REQUEST_TIME"}]
    }]})
  });
  if(commit.status!==200 || commit.redirected)throw Error("Grant commit failed");
  // A lost or incomplete receipt must not unlock the client. Never retry a
  // write automatically here, even if the service might have committed it.
  const {commitTime,writeResults}=await commit.json();
  const row=writeResults?.[0], changes=row?.transformResults;
  const dates=[commitTime,row?.updateTime,changes?.[0]?.timestampValue];
  if(!Array.isArray(writeResults) || writeResults.length!==1 ||
      !Array.isArray(changes) || changes.length!==1 ||
      !dates.every(s=>typeof s==="string" && Number.isFinite(Date.parse(s))) ||
      Math.abs(Date.parse(dates[2])-Date.parse(commitTime))>=75000 ||
      Math.abs(Date.parse(dates[2])-Date.now())>=75000)throw Error("Grant receipt unavailable");
}
