// The emulator signs its own tokens differently from production. Test the
// real Auth account lifecycle here and test the signed JWT boundary separately.
import assert from "node:assert/strict";
import {initializeApp,deleteApp} from "firebase/app";
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword,sendEmailVerification,
  getIdTokenResult,reload,signOut} from "firebase/auth";
import {lookup} from "../src/index.js";

const projectId="demo-ks-email-otp";
const apiKey="demo-only";
const base="http://127.0.0.1:9099";
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,"127.0.0.1:9099");
assert.equal(process.env.GCLOUD_PROJECT,projectId);
const app=initializeApp({projectId,apiKey});
const auth=getAuth(app);
connectAuthEmulator(auth,base,{disableWarnings:true});
const original=globalThis.fetch;
const env={FIREBASE_WEB_API_KEY:apiKey};
const email="codes@example.test";
const uri="/identitytoolkit.googleapis.com/v1/";
globalThis.fetch=(input,options)=>{
  const url=new URL(typeof input==="string" ? input : input.url || input.href);
  if(url.origin===base)return original(input,options);
  assert.equal(url.origin,"https://identitytoolkit.googleapis.com");
  assert.equal(url.pathname,"/v1/accounts:lookup");
  return original(base+uri+"accounts:lookup"+url.search,options);
};
try{
  const {user}=await createUserWithEmailAndPassword(auth,email,crypto.randomUUID());
  const before=await getIdTokenResult(user,true);
  assert.equal(user.emailVerified,false);
  assert.equal(before.claims.email_verified,false);
  assert.deepEqual(await lookup(env,before.token,before.claims),{email,uid:user.uid});
  await sendEmailVerification(user);
  const messages=await (await fetch(base+"/emulator/v1/projects/"+projectId+"/oobCodes")).json();
  const actions=messages.oobCodes.filter(x=>x.email===email && x.requestType==="VERIFY_EMAIL");
  assert.equal(actions.length,1);
  const oobCode=actions[0].oobCode;
  const apply=()=>fetch(base+uri+"accounts:update?key="+apiKey,{
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({oobCode})
  });
  assert.equal((await apply()).status,200);
  assert.equal((await apply()).ok,false);
  await lookup(env,before.token,before.claims,true);
  await assert.rejects(lookup(env,before.token,before.claims));
  await reload(user);
  const {claims}=await getIdTokenResult(user,true);
  assert.equal(user.emailVerified,true);
  assert.equal(claims.email_verified,true);
  assert.equal(claims.sub,before.claims.sub);
  assert.equal(claims.email,email);
  console.log("Demo Firebase Auth user, one-use action, reload and refreshed claims passed.");
} finally {
  await signOut(auth);
  await deleteApp(app);
  globalThis.fetch=original;
}
