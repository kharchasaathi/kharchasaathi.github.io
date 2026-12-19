"use strict";
// The callable framework verifies an ID token. Explicit revocation checking
// is still required before issuing signed object URLs or deleting data.
async function verifiedStorageOwner(request,auth) {
  const uid=request.auth?.uid;
  const token=request.rawRequest?.headers?.authorization?.match(/^Bearer ([^\s]+)$/)?.[1];
  if(!uid || !token)return null;
  try {
    const current=await auth.verifyIdToken(token,true);
    if(current.uid===uid && current.ksLeaseWriter!==true &&
       (current.email_verified===true || current.phoneVerified===true))return uid;
  } catch { /* no fallback on a revoked identity or unavailable verifier */ }
  return null;
}
module.exports={verifiedStorageOwner};
