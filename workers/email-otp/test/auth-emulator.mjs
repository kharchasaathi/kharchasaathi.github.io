// Integration tests for the demo project only. No changes to the Worker verifier.
import assert from "node:assert/strict";
import {initializeApp,deleteApp} from "firebase/app";
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword,sendEmailVerification,
  getIdTokenResult,reload,signOut,signInWithEmailAndPassword,sendPasswordResetEmail,
  verifyPasswordResetCode,confirmPasswordReset,GoogleAuthProvider,signInWithCredential} from "firebase/auth";
import {lookup} from "../src/index.js";
import {enrollAccount,exercise} from "../pilot-client.mjs";
import {enrollmentReady} from "../src/challenges.js";
import {randomBytes} from "node:crypto";
import {address,project,memoryDatabase,seedDelivery,post,testSigner} from "./worker-fixture.mjs";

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
  const firstPassword=crypto.randomUUID();
  const {user}=await createUserWithEmailAndPassword(auth,email,firstPassword);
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
  await signOut(auth);
  await recover(user.uid,firstPassword);
  await googleLogin(user.uid);
  console.log("Demo password recovery and Google sign-in passed.");
  await prepareAccount();
  console.log("Demo approved mailbox, first account and duplicate protection passed.");
  await pilotFlow();
  await pilotFlow(true);
  console.log("Demo private recovery confirmed without a second send.");
  console.log("Demo Worker and Auth integration passed.");
} finally {
  await signOut(auth);
  await deleteApp(app);
  globalThis.fetch=original;
}

// The same password user can return with the existing link flow or reset
// their password. The emulator must never change the verified user's UID.
async function recover(uid,firstPassword){
  const login=async password=>{
    const {user}=await signInWithEmailAndPassword(auth,email,password);
    assert.equal(user.uid,uid);
    const result=await getIdTokenResult(user,true);
    assert.equal(result.signInProvider,"password");
    assert.equal(result.claims.email_verified,true);
    assert.equal(result.claims.sub,uid);
    await signOut(auth);
  };
  await login(firstPassword);
  await sendPasswordResetEmail(auth,email);
  const messages=await (await fetch(base+"/emulator/v1/projects/"+projectId+"/oobCodes")).json();
  const actions=messages.oobCodes.filter(x=>x.email===email && x.requestType==="PASSWORD_RESET");
  assert.equal(actions.length,1);
  const {oobCode}=actions[0];
  const nextPassword=crypto.randomUUID();
  assert.equal(await verifyPasswordResetCode(auth,oobCode),email);
  await confirmPasswordReset(auth,oobCode,nextPassword);
  await assert.rejects(verifyPasswordResetCode(auth,oobCode),e=>e.code==="auth/invalid-action-code");
  await assert.rejects(signInWithEmailAndPassword(auth,email,firstPassword),
    e=>["auth/wrong-password","auth/invalid-credential"].includes(e.code));
  assert.equal(auth.currentUser,null);
  await login(nextPassword);
}

// Firebase Auth emulator's documented mock Google credential, never a live Google session.
async function googleLogin(passwordUid){
  const identity={sub:"google-demo",email:"google@example.test",email_verified:true};
  let firstUid;
  for(let i=0;i<2;i++){
    const credential=GoogleAuthProvider.credential(JSON.stringify(identity));
    const {user}=await signInWithCredential(auth,credential);
    const token=await getIdTokenResult(user,true);
    assert.equal(token.signInProvider,"google.com");
    assert.equal(token.claims.email_verified,true);
    assert.equal(token.claims.email,identity.email);
    assert.equal(token.claims.sub,user.uid);
    assert.notEqual(user.uid,passwordUid);
    if(i===0)firstUid=user.uid;
    assert.equal(user.uid,firstUid);
    await signOut(auth);
  }
}

async function prepareAccount(){
  const {db,DB}=memoryDatabase();
  seedDelivery(db);
  const key=randomBytes(32).toString("hex");
  const mail="owner"+address.email;
  const settings={DB,OTP_HASH_SECRET:crypto.randomUUID(),OTP_MODE:"pilot",OTP_PILOT_ENROLL_KEY:key,
    EMAIL_FROM:"no-reply@kharchasaathi.in",BREVO_API_KEY:"demo",FIREBASE_WEB_API_KEY:apiKey,
    FIREBASE_PROJECT_ID:project,OTP_PILOT_UNTIL:String(Date.now()+900000),TEST_RECIPIENT:mail,
    OTP_GOOGLE_PILOT:{fetch(){throw Error("Enrollment must not call Google");}}};
  let created=0;
  const input={email:mail,key,current:()=>auth.currentUser,
    approve:async()=>true,readPassword:async()=>crypto.randomUUID(),
    create:async (email,password)=>{created++;return createUserWithEmailAndPassword(auth,email,password);},
    service:{async fetch(url,opt){
      const ok=await enrollmentReady(new Request(url,opt),settings);
      return new Response(null,{status:ok?204:403,headers:{"Cache-Control":"no-store"}});
    }}};
  try{
    await assert.rejects(enrollAccount({...input,email:"other"+mail}));
    assert.equal(await enrollAccount({...input,approve:async()=>false}),null);
    assert.equal(created,0);
    const user=await enrollAccount(input);
    assert.equal(created,1);
    assert.equal(auth.currentUser,user);
    assert.equal(user.emailVerified,false);
    assert.equal((await getIdTokenResult(user,true)).claims.email_verified,false);
    await signOut(auth);
    assert.equal(await enrollAccount(input),null);
    assert.equal(auth.currentUser,null);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM email_otp_challenges").get().n,0);
    const inbox=await (await fetch(base+"/emulator/v1/projects/"+projectId+"/oobCodes")).json();
    assert.equal(inbox.oobCodes.filter(e=>e.email===mail).length,0);
  }finally{
    await signOut(auth);
    db.close();
  }
}

// Exercise both unmodified Worker handlers with a second demo user. The
// emulator emits unsigned JWTs. Sign a test copy locally and translate only
// that exact token back to the original on the loopback lookup request.
async function pilotFlow(resume=false){
  const recipient=resume ? "recovery"+address.email : address.email;
  const {user}=await createUserWithEmailAndPassword(auth,recipient,crypto.randomUUID());
  const before=await getIdTokenResult(user,true);
  assert.equal(before.claims.email_verified,false);
  const {sign,jwk}=await testSigner();
  const token=await sign({...before.claims,aud:project,iss:"https://securetoken.google.com/"+project});
  const {db,DB}=memoryDatabase();
  seedDelivery(db);
  let sent=0,issued=0,applied=0,code;
  const pilot={
    DB,OTP_MODE:"pilot",TEST_RECIPIENT:recipient,OTP_HASH_SECRET:crypto.randomUUID(),
    EMAIL_FROM:"no-reply@kharchasaathi.in",BREVO_API_KEY:"demo-only",
    FIREBASE_PROJECT_ID:project,FIREBASE_WEB_API_KEY:apiKey,
    OTP_GOOGLE_PILOT:{async fetch(url,opt){
      assert.equal(url,"https://identitytoolkit.googleapis.com/v1/projects/"+project+"/accounts:sendOobCode");
      assert.deepEqual(JSON.parse(opt.body),{requestType:"VERIFY_EMAIL",email:user.email,returnOobLink:true});
      assert.equal(++issued,1);
      // Simulate the privileged transport with the emulator's email action.
      await sendEmailVerification(user);
      const inbox=await (await fetch(base+"/emulator/v1/projects/"+projectId+"/oobCodes")).json();
      const actions=inbox.oobCodes.filter(x=>x.email===user.email && x.requestType==="VERIFY_EMAIL");
      assert.equal(actions.length,1);
      const link=new URL("https://example.test/action?mode=verifyEmail");
      link.searchParams.set("oobCode",actions[0].oobCode);
      return Response.json({oobLink:link.href,email:user.email});
    }}
  };
  globalThis.fetch=async(input,options)=>{
    const url=new URL(typeof input==="string" ? input : input.url || input.href);
    if(url.origin===base)return original(input,options);
    if(url.href==="https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
      return Response.json({keys:[jwk]});
    const body=JSON.parse(options.body);
    if(url.href==="https://api.brevo.com/v3/smtp/email"){
      assert.deepEqual(body.to,[{email:user.email}]);
      assert.equal(++sent,1);
      code=body.textContent.match(/\b\d{6}\b/)[0];
      return Response.json({messageId:"simulated"},{status:201});
    }
    assert.equal(url.origin,"https://identitytoolkit.googleapis.com");
    assert.equal(url.search,"?key="+apiKey);
    if(url.pathname==="/v1/accounts:lookup"){
      assert.ok(body.idToken===token);
      body.idToken=before.token;
    }else{
      assert.equal(url.pathname,"/v1/accounts:update");
      assert.deepEqual(Object.keys(body),["oobCode"]);
      assert.equal(++applied,1);
    }
    return original(base+uri+url.pathname.slice(4)+url.search,{...options,body:JSON.stringify(body)});
  };
  try {
    const verify=otp=>post(pilot,{otp},{token,path:"/api/email-otp/verify"});
    assert.equal((await post(pilot,{},{token})).status,200);
    assert.equal(sent,1);
    if(resume){
      // The SDK still uses the demo Auth service. Only the temporary signed
      // test token above reaches the Worker, as in the concurrent test.
      const actor={uid:user.uid,email:recipient,emailVerified:user.emailVerified,
        async getIdTokenResult(fresh){
          assert.equal(fresh,true);
          const result=await getIdTokenResult(user,true);
          assert.equal(result.claims.sub,before.claims.sub);
          assert.equal(result.claims.aud,projectId);
          return {...result,token,claims:{...result.claims,aud:project,iss:"https://securetoken.google.com/"+project}};
        }};
      const statuses=[];
      const ok=await exercise({user:actor,current:()=>auth.currentUser===user ? actor : null,
        resume:true,approve:async()=>true,readCode:async()=>code,
        refresh:async()=>{await reload(user);actor.emailVerified=user.emailVerified;},
        service:{async fetch(url,options){
          assert.equal(new URL(url).pathname,"/api/email-otp/verify");
          assert.ok(options.headers.Authorization==="Bearer "+token);
          const response=await verify(JSON.parse(options.body).otp);
          statuses.push(response.status);
          return response;
        }}});
      assert.deepEqual(statuses,[400,200,401]);
      assert.equal(ok,true);
      assert.equal(sent,1);
      assert.equal(issued,1);
      assert.equal(applied,1);
      assert.equal(user.emailVerified,true);
      assert.equal(auth.currentUser.uid,before.claims.sub);
      return;
    }
    assert.equal((await verify(code==="000000"?"111111":"000000")).status,400);
    assert.equal(issued,0);
    const results=await Promise.all([verify(code),verify(code)]);
    assert.equal(results.filter(r=>r.status===200).length,1);
    assert.equal(issued,1);
    assert.equal(applied,1);
    assert.equal((await verify(code)).status,401);
    assert.equal(applied,1);
    await reload(user);
    const {claims}=await getIdTokenResult(user,true);
    assert.equal(user.emailVerified,true);
    assert.equal(claims.email_verified,true);
    assert.equal(claims.sub,before.claims.sub);
    assert.equal(claims.email,address.email);
  } finally {
    globalThis.fetch=original;
    db.close();
  }
}
