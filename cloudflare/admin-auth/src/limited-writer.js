// A separate, noninteractive Firebase Auth principal. Firestore independently
// pins its UID and the only permitted lease target. Never use a shop session,
// a Google IAM token or any Firebase Admin privilege for these commits.
const identityPattern = /^[a-zA-Z0-9_-]{1,128}$/;
const unavailable = () => { throw Error("Restricted writer unavailable"); };
let cachedService;

function writerSettings(env) {
  if (!env.FIREBASE_WEB_API_KEY || env.LEASE_WRITER_UID || env.LEASE_WRITER_REFRESH ||
      typeof env.KS_LIMITED_WRITER !== "string") unavailable();
  let p;
  try { p = JSON.parse(env.KS_LIMITED_WRITER); } catch { unavailable(); }
  if (!p || typeof p.uid !== "string" || !identityPattern.test(p.uid) ||
      typeof p.owner !== "string" || !identityPattern.test(p.owner) || p.uid === p.owner ||
      typeof p.email !== "string" || !/^ksw-[a-f0-9]{32}@service[.]invalid$/.test(p.email) ||
      typeof p.password !== "string" || p.password.length < 32 || p.password.length > 128 ||
      !Number.isSafeInteger(p.since) || p.since < 1798329600000) unavailable();
  return p;
}

async function writerSession(env,p) {
  if (cachedService?.config === env.KS_LIMITED_WRITER && cachedService.until > Date.now())
    return cachedService.token;
  const url = new URL("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword");
  url.searchParams.set("key",env.FIREBASE_WEB_API_KEY);
  const result = await fetch(url.href,{method:"POST", redirect:"error", cache:"no-store",signal:AbortSignal.timeout(6500), headers:{"content-type":"application/json"},
    body:JSON.stringify({email:p.email,password:p.password,returnSecureToken:true})});
  if (result.status !== 200 || result.redirected) unavailable();
  const data = await result.json();
  if (data.localId !== p.uid || data.email !== p.email || data.mfaPendingCredential ||
      typeof data.idToken !== "string" || !data.idToken || data.tenantId != null ||
      !/^\d+$/.test(data.expiresIn) || Number(data.expiresIn) < 300) unavailable();
  // Keep the short ID token only in memory. Firestore evaluates the private
  // authorization document on every commit, including cached sessions.
  cachedService = {config:env.KS_LIMITED_WRITER,token:data.idToken,
    until:Date.now() + Math.min(2700,Number(data.expiresIn)-120)*1000};
  return data.idToken;
}

async function issueLimitedRecord(env,claims,accountCreatedMs = null) {
  const p = writerSettings(env);
  const trial = accountCreatedMs !== null;
  const now = Date.now();
  const uid = claims.sub;
  if (typeof uid !== "string" || !identityPattern.test(uid) || uid === p.uid ||
      claims.ksLeaseWriter === true || claims.tenant_id != null || claims.firebase?.tenant != null ||
      claims.email_verified !== true || typeof claims.email !== "string" || !claims.email.length ||
      claims.email.length > 254 || !Number.isSafeInteger(claims.auth_time) ||
      claims.auth_time <= 0 || claims.auth_time * 1000 > now) unavailable();
  if (trial) {
    if (uid === p.owner || !Number.isSafeInteger(accountCreatedMs) ||
        accountCreatedMs < p.since || accountCreatedMs > now ||
        accountCreatedMs > claims.auth_time * 1000 + 999) unavailable();
  } else if (uid !== p.owner) unavailable();
  const session = await writerSession(env,p);
  const db="projects/kharchasaathi-main/databases/(default)/documents";
  const path = (trial ? "_trialAdmissions/" : "_accessGrants/") + uid;
  const fields = {email:{stringValue:claims.email},...(trial
    ? {createdMs:{integerValue:String(accountCreatedMs)}} : {authTime:{integerValue:String(claims.auth_time)}})};
  const write = {update:{name:db+"/"+path,fields},
    updateTransforms:[{fieldPath:"checkedAt",setToServerValue:"REQUEST_TIME"}]};
  const result=await fetch("https://firestore.googleapis.com/v1/"+db+":commit",{
    method:"POST", redirect:"error", cache:"no-store",signal:AbortSignal.timeout(6500),headers:{authorization:"Bearer "+session,"content-type":"application/json"},
    body:JSON.stringify({writes:[write]})
  });
  if (result.status===401) cachedService=undefined;
  if (result.status!==200 || result.redirected) unavailable();
  const {commitTime,writeResults}=await result.json();
  const row=writeResults?.[0],stamp=row?.transformResults?.[0]?.timestampValue;
  if (!Array.isArray(writeResults) || writeResults.length!==1 ||
      !Array.isArray(row?.transformResults) || row.transformResults.length!==1 ||
      ![stamp,commitTime,row.updateTime].every(x=>typeof x==="string" && Number.isFinite(Date.parse(x))) ||
      Math.abs(Date.parse(stamp)-Date.parse(commitTime))>10000 ||
      Math.abs(Date.parse(stamp)-Date.now())>20000) unavailable();
}

export { writerSettings, issueLimitedRecord };
