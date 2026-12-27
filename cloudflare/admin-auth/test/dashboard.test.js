import test from "node:test";
import assert from "node:assert/strict";
import {dashboardModule} from "../dashboard-module.mjs";

async function load(name) {
  const code=dashboardModule(name);
  const mod=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
  assert.deepEqual(Object.keys(mod),["default"]);
  return mod.default;
}
const request=(path,host="kharchasaathi.in")=>new Request("https://"+host+path,{method:"POST"});

test("the standalone files module carries identity verification but no admin or lease capabilities",async()=>{
  const source=dashboardModule("files");
  assert.match(source,/function verifyFirebaseIdToken/);
  assert.match(source,/function lookupActiveAccount/);
  assert.doesNotMatch(source,/recordWriteLease|ADMIN_ALLOWLIST|LEASE_WRITER_REFRESH|function isInvited/);
  const worker=await load("files");
  assert.equal((await worker.fetch(request("/api/files"),{})).status,503);
  assert.equal((await worker.fetch(request("/api/files"),{PRIVATE_FILES:{},FILE_LIMIT:{}})).status,401);
  assert.equal((await worker.fetch(request("/api/files","x.workers.dev"),{})).status,403);
});

test("single-file admin and email modules stay closed without live configuration",async()=>{
  const admin=await load("admin"),email=await load("email");
  const auth="/api/admin-auth/authorize";
  assert.equal((await admin.fetch(request(auth),{})).status,401);
  assert.equal((await admin.fetch(request("/api/admin-auth/invitation"),{})).status,503);
  assert.equal((await admin.fetch(request(auth,"x.workers.dev"),{})).status,404);
  assert.equal((await email.fetch(request("/api/email-otp/send"),{DB:{}})).status,503);
  assert.equal((await email.fetch(request("/send","x.workers.dev"),{})).status,404);
  assert.throws(()=>dashboardModule("../secrets"));
});
