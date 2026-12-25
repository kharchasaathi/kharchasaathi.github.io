// Optional, approval-gated Firebase Auth identity. This identity must have only
// the ksLeaseWriter claim. The Firestore server timestamp sets the lease clock.
// The principal is never an Admin user, the requester or a service account.
export async function recordWriteLease(env,claims,project) {
  if (!env.LEASE_WRITER_REFRESH || !env.LEASE_WRITER_UID || !env.FIREBASE_WEB_API_KEY ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub) || claims.sub===env.LEASE_WRITER_UID) {
    throw Error("Write authorization unavailable");
  }
  const url=new URL("https://securetoken.googleapis.com/v1/token");
  url.searchParams.set("key",env.FIREBASE_WEB_API_KEY);
  const exchange=await fetch(url.href,{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4000),
    headers:{"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({grant_type:"refresh_token",refresh_token:env.LEASE_WRITER_REFRESH})
  });
  if(!exchange.ok)throw Error("Write authorization unavailable");
  const result=await exchange.json();
  if(!result.id_token || result.user_id!==env.LEASE_WRITER_UID)throw Error("Invalid writer");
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
  if(!commit.ok || (await commit.json()).writeResults?.length!==1) throw Error("Grant commit failed");
}
