import assert from "node:assert/strict";
import {createTestHarness} from "wrangler";
import {fileURLToPath} from "node:url";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {join,relative} from "node:path";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {bundleLive} from "../bundle-live.mjs";

// Only local requests and fixture credentials. No connection to a Cloudflare account.
const service="local-otp-target";
const compatibility_date="2026-12-08";
const disabled=[
  ["expired",{OTP_PILOT_UNTIL:String(Date.now()-1000)}],
  ["unset",{}],
  ["future",{OTP_PILOT_UNTIL:String(Date.now()+3600000)}]
];
const root=fileURLToPath(new URL("../",import.meta.url));
const folder=mkdtempSync(join(root,".test-dashboard-"));
const entry=join(folder,"worker.mjs");

// Exercise the pinned Wrangler client itself. Reject the very first request on
// loopback. No preview upload, Service call, account creation or email is possible.
async function checkSessionScope() {
  const requests=[];
  const api=createServer((req,res)=>{
    requests.push([req.method,req.url]);
    res.writeHead(403,{"Content-Type":"application/json","Connection":"close"});
    res.end(JSON.stringify({success:false,errors:[{code:10000,message:"Authentication error"}]}));
  });
  const account="a".repeat(32);
  api.listen(0,"127.0.0.1");
  try {
    await once(api,"listening");
    const child=spawn(process.execPath,[join(root,"pilot-shell.mjs"),"closed"],{
      cwd:folder,stdio:"ignore",timeout:20000,env:{PATH:process.env.PATH,HOME:folder,CI:"true",
        WRANGLER_SEND_METRICS:"false",WRANGLER_LOG:"none",CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false",
        CLOUDFLARE_API_BASE_URL:"http://127.0.0.1:"+api.address().port+"/client/v4",
        CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:"local-fixture-only"}
    });
    const [exit]=await once(child,"close");
    assert.deepEqual(requests,[["GET","/client/v4/accounts/"+account+
      "/workers/scripts/kharchasaathi-email-otp-staging/subdomain/edge-preview"]]);
    assert.equal(exit,29);
    console.log("Wrangler requested only the staging Worker on loopback and stopped on simulated denial.");
  } finally {
    api.close();
    api.closeAllConnections();
  }
}

async function checkAccessRedirect() {
  const child=spawn(process.execPath,["--import",join(root,"test/access-redirect.mjs"),
    join(root,"pilot-shell.mjs"),"closed"],{
    cwd:folder,stdio:"ignore",timeout:20000,env:{PATH:process.env.PATH,HOME:folder,CI:"true",
      WRANGLER_SEND_METRICS:"false",WRANGLER_LOG:"none",CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false",
      CLOUDFLARE_API_BASE_URL:"https://api.example.invalid/client/v4",
      CLOUDFLARE_ACCOUNT_ID:"b".repeat(32),CLOUDFLARE_API_TOKEN:"local-fixture-only"}
  });
  const [exit]=await once(child,"close");
  assert.equal(exit,30,"An Access redirect must stop the non-interactive client at ACCESS_REQUIRED.");
  console.log("Wrangler recognized the simulated Access redirect and stopped before Service invocation.");
}

function harness(){
  return createTestHarness({
    root,
    workers:[
      {config:{name:"local-otp-caller",main:"test/binding-caller.js",compatibility_date,
        services:[{binding:"ORDINARY",service},{binding:"PRIVATE",service,entrypoint:"EmailPilot"},
          {binding:"DISABLED",service:"local-disabled-release"},
          {binding:"DASHBOARD",service:"local-dashboard-release"},
          {binding:"INTERNAL",service:"local-private-test"},
          ...disabled.map(([id])=>({binding:id.toUpperCase(),service:service+"-"+id,entrypoint:"EmailPilot"}))]}},
      {config:{name:service,main:"src/staging.js",compatibility_date,vars:{
        OTP_MODE:"pilot",OTP_PILOT_UNTIL:String(Date.now()+900000)}}},
      {config:{name:"local-disabled-release",main:"src/live.js",compatibility_date,vars:{OTP_MODE:"off"}}},
      {config:{name:"local-dashboard-release",main:relative(root,entry),compatibility_date}},
      {config:{name:"local-private-test",main:"test/private-runtime.js",compatibility_date,
        d1_databases:[{binding:"ISOLATED",database_name:"local-test",database_id:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"}]}},
      ...disabled.map(([id,vars])=>({config:{name:service+"-"+id,main:"src/staging.js",compatibility_date,
        vars:{OTP_MODE:"pilot",...vars}}}))
    ]
  });
}
let server;
try {
  await checkSessionScope();
  await checkAccessRedirect();
  writeFileSync(entry,bundleLive(),{mode:0o600,flag:"wx"});
  server=harness();
  await server.listen();
  const internal=await server.fetch("/private-test");
  assert.deepEqual(await internal.json(),{before:1,after:5,values:{ordinary:403,denied:403,privateCall:204,done:1}});
  console.log("Loopback private service in Wrangler passed with local D1. HTTP 403, 403, 204.");
  const ordinary=await server.fetch("/ordinary");
  assert.equal(ordinary.status,403);
  assert.equal(ordinary.headers.get("Cache-Control"),"no-store");
  for(const [id] of disabled){
    const denied=await server.fetch("/"+id);
    assert.equal(denied.status,403);
    assert.equal(denied.headers.get("Cache-Control"),"no-store");
  }
  // Reaching the private path does not grant access to an unconfigured service.
  const privateCheck=await server.fetch("/private");
  assert.equal(privateCheck.status,503);
  assert.deepEqual(await privateCheck.json(),{ok:false});
  assert.equal((await server.fetch("/unknown")).status,404);
  for(const path of ["/disabled","/dashboard"]){
    const stopped=await server.fetch(path);
    assert.equal(stopped.status,503);
    assert.equal(stopped.headers.get("Cache-Control"),"no-store");
    assert.equal(stopped.headers.get("X-Content-Type-Options"),"nosniff");
    assert.deepEqual(await stopped.json(),{ok:false});
  }
  console.log("Dashboard module with no bindings and disabled source both returned 503 in local Wrangler.");
  console.log("Expired, missing and implausible pilot deadlines closed. Release off verified.");
  console.log("Wrangler local service binding reached only the named pilot entrypoint. Default closed.");
} finally {
  try { await server?.close(); }
  finally { rmSync(folder,{recursive:true,force:true}); }
}
