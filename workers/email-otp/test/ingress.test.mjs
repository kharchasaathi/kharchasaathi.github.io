import {test} from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const origin = "https://staging.example.test";
const request = (path, body, base = origin, site = origin) => new Request(base + path, {
  method: "POST", headers: {Origin: site, "Content-Type":"application/json"}, body
});
function offline(t) {
  const io = t.mock.fn(() => { throw Error("Unexpected provider or D1 access"); });
  t.mock.method(globalThis, "fetch", io);
  t.after(() => assert.equal(io.mock.callCount(),0));
  return {DB:{prepare:io}, OTP_HASH_SECRET:crypto.randomUUID(), ALLOWED_ORIGIN:origin,
    FIREBASE_PROJECT_ID:"isolated", FIREBASE_SERVICE_ACCOUNT_JSON:"{}",
    BREVO_API_KEY:"test", EMAIL_FROM:"test@example.invalid"};
}

test("default and preview Worker hosts refuse requests without consulting a binding", async () => {
  let reads=0;
  const env=new Proxy({}, {get(){reads++; throw Error("Unexpected binding");}});
  for (const host of ["otp.example.workers.dev", "preview-otp.example.workers.dev.", "workers.dev"]) {
    for (const path of ["/send", "/api/email-otp/verify", "/api/email-otp/claim"]) {
      const r=await worker.fetch(request(path, "{}", "https://"+host),env);
      assert.equal(r.status,404);
      assert.equal(r.headers.get("cache-control"),"no-store");
    }
  }
  assert.equal(reads,0);
});

test("a D1 binding alone cannot send, verify or claim a code",async t=>{
  const {DB}=offline(t);
  for (const action of ["send","verify","claim"]) {
    const r=await worker.fetch(request("/api/email-otp/"+action,"{}"),{DB});
    assert.equal(r.status,503);
    assert.deepEqual(await r.json(),{error:"SERVICE_NOT_CONFIGURED"});
  }
});

test("invalid or oversized input is rejected before email, account lookup or SQL",async t=>{
  const env=offline(t);
  const inputs=[undefined, "{", "null", "[]", JSON.stringify({email:["x@example.test"]}),
    JSON.stringify({email:"x@example.test",pad:"అ".repeat(1500)}), new Uint8Array([0xc3,0x28])];
  for(const body of inputs) {
    for (const path of ["/api/email-otp/send","/verify"]) {
      const r=await worker.fetch(request(path,body),env);
      assert.equal(r.status,400);
      assert.equal(r.headers.get("cache-control"),"no-store");
    }
  }
  const claim=request("/api/email-otp/claim","x".repeat(5000));
  claim.headers.set("Authorization","Bearer test");
  assert.equal((await worker.fetch(claim,env)).status,400);
  assert.equal((await worker.fetch(request("/verify",JSON.stringify({
    email:"user@example.invalid",otp:["012345"]
  })),env)).status,400);
});

test("unknown paths, foreign origins and undersized secrets do no work",async t=>{
  const env=offline(t);
  assert.equal((await worker.fetch(request("/other","broken"),env)).status,404);
  assert.equal((await worker.fetch(request("/send","{}",origin,"https://other.example.test"),env)).status,403);
  const r=await worker.fetch(request("/send",'{"email":"x@example.test"}'),{...env,OTP_HASH_SECRET:"short"});
  assert.equal(r.status,503);
  assert.equal((await r.json()).error,"SERVICE_NOT_CONFIGURED");
});
