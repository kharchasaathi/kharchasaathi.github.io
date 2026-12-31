import assert from "node:assert/strict";
import {createTestHarness} from "wrangler";
import {fileURLToPath} from "node:url";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {join,relative} from "node:path";
import {bundleLive} from "../bundle-live.mjs";

// No real Cloudflare credentials, D1 IDs, secrets, outgoing requests or remote bindings.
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
