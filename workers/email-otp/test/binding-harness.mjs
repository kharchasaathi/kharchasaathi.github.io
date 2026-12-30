import assert from "node:assert/strict";
import {createTestHarness} from "wrangler";
import {fileURLToPath} from "node:url";

// No real Cloudflare credentials, D1 IDs, secrets, outgoing requests or remote bindings.
const service="local-otp-target";
const compatibility_date="2026-12-08";
const disabled=[
  ["expired",{OTP_PILOT_UNTIL:String(Date.now()-1000)}],
  ["unset",{}],
  ["future",{OTP_PILOT_UNTIL:String(Date.now()+3600000)}]
];
const server=createTestHarness({
  root:fileURLToPath(new URL("../",import.meta.url)),
  workers:[
    {config:{name:"local-otp-caller",main:"test/binding-caller.js",compatibility_date,
      services:[{binding:"ORDINARY",service},{binding:"PRIVATE",service,entrypoint:"EmailPilot"},
        {binding:"DISABLED",service:"local-disabled-release"},
        ...disabled.map(([id])=>({binding:id.toUpperCase(),service:service+"-"+id,entrypoint:"EmailPilot"}))]}},
    {config:{name:service,main:"src/staging.js",compatibility_date,vars:{
      OTP_MODE:"pilot",OTP_PILOT_UNTIL:String(Date.now()+900000)}}},
    {config:{name:"local-disabled-release",main:"src/live.js",compatibility_date,vars:{OTP_MODE:"off"}}},
    ...disabled.map(([id,vars])=>({config:{name:service+"-"+id,main:"src/staging.js",compatibility_date,
      vars:{OTP_MODE:"pilot",...vars}}}))
  ]
});
try {
  await server.listen();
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
  const stopped=await server.fetch("/disabled");
  assert.equal(stopped.status,503);
  assert.equal(stopped.headers.get("Cache-Control"),"no-store");
  assert.deepEqual(await stopped.json(),{ok:false});
  console.log("Expired, missing and implausible pilot deadlines closed. Release off verified.");
  console.log("Wrangler local service binding reached only the named pilot entrypoint. Default closed.");
} finally {
  await server.close();
}
