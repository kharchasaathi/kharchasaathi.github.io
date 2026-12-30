import assert from "node:assert/strict";
import {createTestHarness} from "wrangler";
import {fileURLToPath} from "node:url";

// No real Cloudflare credentials, D1 IDs, secrets, outgoing requests or remote bindings.
const service="local-otp-target";
const compatibility_date="2026-12-08";
const server=createTestHarness({
  root:fileURLToPath(new URL("../",import.meta.url)),
  workers:[
    {config:{name:"local-otp-caller",main:"test/binding-caller.js",compatibility_date,
      services:[{binding:"ORDINARY",service},{binding:"PRIVATE",service,entrypoint:"EmailPilot"}]}},
    {config:{name:service,main:"src/staging.js",compatibility_date,vars:{OTP_MODE:"pilot"}}}
  ]
});
try {
  await server.listen();
  const ordinary=await server.fetch("/ordinary");
  assert.equal(ordinary.status,403);
  assert.equal(ordinary.headers.get("Cache-Control"),"no-store");
  // Reaching the private path does not grant access to an unconfigured service.
  const privateCheck=await server.fetch("/private");
  assert.equal(privateCheck.status,503);
  assert.deepEqual(await privateCheck.json(),{ok:false});
  assert.equal((await server.fetch("/unknown")).status,404);
  console.log("Wrangler local service binding reached only the named pilot entrypoint. Default closed.");
} finally {
  await server.close();
}
