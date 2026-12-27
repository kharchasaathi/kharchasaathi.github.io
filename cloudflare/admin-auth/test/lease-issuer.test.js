import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {setupWriter} from "../../../scripts/provision-lease-writer.mjs";

const fixture=mode=>{
  const project="kharchasaathi-main",version="00000000-0000-4000-8000-000000000001";
  const config={uid:"ksw-"+version,webKey:"web-fixture",apiToken:"cf-fixture",account:"0".repeat(32),version};
  const {uid}=config,log=[];
  const deployed="00000000-0000-4000-8000-000000000002";
  const names=["LEASE_WRITER_REFRESH","LEASE_WRITER_UID"];
  let installed=false, user=mode==="taken"?{uid,email:"somebody@example.test"}:null,checks=0;
  const read=()=>structuredClone(user);
  const auth={
    getUser:async id=>{
      assert.equal(id,uid);
      if(!user)throw Object.assign(Error("fixture"),{code:"auth/user-not-found"});
      return read();
    },
    createUser:async input=>{
      log.push("create");
      assert.deepEqual(input,{uid,disabled:true});
      if(mode==="race")throw Error("private response");
      user={...input,providerData:[],metadata:{creationTime:"Wed, 23 Dec 2026 00:00:00 GMT"}};
      return read();
    },
    setCustomUserClaims:async(id,claims)=>{
      assert.equal(id,uid);
      assert.equal(user.disabled,true);
      assert.deepEqual(claims,{ksLeaseWriter:true});
      log.push("role");
      user.customClaims=claims;
    },
    createCustomToken:async id=>{assert.equal(id,uid);return "private-ticket";},
    updateUser:async(id,fields)=>{
      assert.equal(id,uid);
      log.push(fields.disabled?"disable":"enable");
      Object.assign(user,fields);
    },
    revokeRefreshTokens:async id=>{assert.equal(id,uid);log.push("revoke");},
    verifyIdToken:async(id,revoked)=>{
      assert.equal(revoked,true);
      assert.ok(["issued","renewed"].includes(id));
      const active=id==="issued"?"first":"second";
      log.push(active);
      return {uid,sub:uid,aud:project,iss:"https://securetoken.google.com/"+project,
        firebase:{sign_in_provider:"custom",identities:{}},ksLeaseWriter:true,
        ...({first:{ksLeaseWriter:false},second:{sub:"other"},admin:{admin:true},
          contact:{email:"other@example.test"},provider:{firebase:{sign_in_provider:"password"}},
          tenant:{tenant_id:"tenant"}}[mode===active?active:["first","second"].includes(mode)?"":mode]??{})};
    }
  };
  const request=async (url,options)=>{
    const {hostname,pathname,searchParams}=new URL(url);
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    if(hostname==="identitytoolkit.googleapis.com"){
      assert.equal(pathname,"/v1/accounts:signInWithCustomToken");
      assert.equal(searchParams.get("key"),config.webKey);
      assert.equal(options.method,"POST");
      assert.equal(options.headers.authorization,undefined);
      assert.deepEqual(JSON.parse(options.body),{token:"private-ticket",returnSecureToken:true});
      return Response.json({idToken:"issued",refreshToken:"initial"});
    }
    if(hostname==="securetoken.googleapis.com"){
      assert.equal(pathname,"/v1/token");
      assert.equal(options.body.get("refresh_token"),"initial");
      assert.equal(options.headers.authorization,undefined);
      return Response.json({project_id:mode==="project"?"other":project,user_id:uid,id_token:"renewed",refresh_token:"fresh"});
    }
    assert.equal(hostname,"api.cloudflare.com");
    assert.equal(options.headers.authorization,"Bearer "+config.apiToken);
    const base="/client/v4/accounts/"+config.account+"/workers/scripts/kharchasaathi-admin-auth/";
    assert.ok(pathname.startsWith(base));
    const result=data=>Response.json({success:true,errors:[],result:data});
    if(pathname===base+"deployments"){
      assert.equal(options.method,"GET");
      checks++;
      const live=installed||mode==="version"||mode==="drift"&&checks===2;
      return result({deployments:[{created_on:"2026-12-20T00:00:00Z",
        versions:[{percentage:mode==="split"?50:100,version_id:live?deployed:version}]}]});
    }
    if(pathname===base+"secrets"){
      assert.equal(options.method,"GET");
      const found=mode==="preexisting"?names.slice(1):installed&&mode!=="lostRead"?names:[];
      return result([...(mode==="missingKey"?[]:["FIREBASE_WEB_API_KEY"]),...found]
        .map(name=>({name,type:"secret_text"})));
    }
    log.push("bind");
    assert.equal(pathname,base+"secrets-bulk");
    assert.equal(options.method,"PATCH");
    const {secrets}=JSON.parse(options.body);
    assert.deepEqual(Object.keys(secrets).sort(),names);
    assert.deepEqual(secrets.LEASE_WRITER_UID,{name:names[1],type:"secret_text",text:uid});
    assert.deepEqual(secrets.LEASE_WRITER_REFRESH,{name:names[0],type:"secret_text",text:"fresh"});
    if(mode==="lost")throw Error("private provider message");
    if(mode==="denied")return Response.json({success:false,message:"private response"});
    installed=true;
    return result({});
  };
  return {config,auth,request,read,log};
};

test("issuer preview cannot change Auth, install secrets or disclose identifiers",async()=>{
  const {config,auth,request,read,log}=fixture();
  assert.deepEqual(await setupWriter(config,auth,request),{mode:"preview",unused:true,bindingsAbsent:true});
  assert.equal(read(),null);assert.deepEqual(log,[]);
});
test("only a fresh, disabled, custom-only identity can install two encrypted bindings",async()=>{
  const {config,auth,request,read,log}=fixture();
  const result=await setupWriter(config,auth,request,{create:true});
  assert.deepEqual(result,{mode:"installed",isolated:true,refreshVerified:true,bindingsPresent:true});
  assert.deepEqual(log,["create","role","enable","first","second","bind"]);
  assert.equal(read().disabled,false);
  await assert.rejects(setupWriter(config,auth,request,{create:true}));
  assert.equal(read().disabled,false);assert.equal(log.length,6);
});
test("issuer setup refuses existing accounts, existing credentials, version drift and split traffic",async()=>{
  for(const mode of ["taken","preexisting","version","split","missingKey","race","badUid","badVersion"]){
    const {config,auth,request,log}=fixture(mode);
    if(mode==="badUid")config.uid="ordinaryCustomer";
    if(mode==="badVersion")config.version="short";
    await assert.rejects(setupWriter(config,auth,request,{create:true}),err=>!err.message.includes("private response"));
    assert.deepEqual(log,mode==="race"?["create"]:[],mode);
  }
});
test("provider, role or account drift and ambiguous responses stop installation and isolate only the new principal",async()=>{
  for(const mode of ["first","second","admin","contact","provider","tenant","project","drift","lost","denied","lostRead"]){
    const {config,auth,request,read,log}=fixture(mode);
    await assert.rejects(setupWriter(config,auth,request,{create:true}),{message:"Writer setup incomplete. Check Auth and Worker state privately before any retry."});
    assert.equal(read().disabled,true,mode);
    assert.deepEqual(log.slice(-2),["disable","revoke"],mode);
    assert.equal(log.filter(v=>v==="bind").length,["lost","denied","lostRead"].includes(mode)?1:0,mode);
  }
});
test("operator command never installs from CI, an emulator or implicit input",()=>{
  const args=["--install=kharchasaathi-main","--worker=kharchasaathi-admin-auth"];
  for(const [argv,env] of [[[],{}],[args,{CI:"true"}],[args,{GITHUB_ACTIONS:"true"}],
    [args,{FIREBASE_AUTH_EMULATOR_HOST:"localhost:9099"}],[args,{DEBUG:"*"}],
    [[args[0]],{}],[["--install=other",args[1]],{}],[[...args,"extra"],{}]]){
    const result=spawnSync(process.execPath,["scripts/provision-lease-writer.mjs",...argv],{env,encoding:"utf8"});
    assert.equal(result.status,2);assert.equal(result.stdout,"");
    assert.equal(result.stderr.trim(),"Writer setup unavailable. No changes requested.");
  }
});
