import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";

export function fixture(t) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url),"utf8"));
  t.after(()=>db.close());
  const env={
    DB:{prepare(sql){
      const stmt = db.prepare(sql);
      return {bind(...values){ return {
        first: async()=>stmt.get(...values),
        run: async()=>({meta:stmt.run(...values)})
      }; }};
    }},
    OTP_HASH_SECRET:crypto.randomUUID(), FIREBASE_SERVICE_ACCOUNT_JSON:"{}",
    ALLOWED_ORIGIN:"https://local.invalid",BREVO_API_KEY:"mock",EMAIL_FROM:"local@example.test",
    FIREBASE_PROJECT_ID:"only-tests"
  };
  const email="example@example.test";
  const send = (path, body) => worker.fetch(new Request("https://worker.invalid/"+path,{
    method:"POST", headers:{Origin:env.ALLOWED_ORIGIN,"CF-Connecting-IP":"192.0.2.9"},
    body:JSON.stringify(body)
  }),env);
  return {db,send,email};
}

test("real SQLite: leading zeros, one verification winner, opaque signup receipt", async t=>{
  const {db,send,email}=fixture(t);
  t.mock.method(crypto,"getRandomValues",a=>{a[0]=17;return a;});
  t.mock.method(globalThis,"fetch",async(_,options)=>{
    assert.match(JSON.parse(options.body).textContent,/code is 000017/);
    return Response.json({});
  });
  assert.equal((await send("send",{email})).status,200);
  const results=await Promise.all([1,2].map(()=>send("verify",{email,otp:"000017"})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const {claimProof}=await results.find(r=>r.ok).json();
  assert.match(claimProof,/^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(db.prepare("SELECT otp_hash FROM email_otp_challenges").get().otp_hash,claimProof);
  assert.equal((await send("verify",{email,otp:"000017"})).status,409);
});

test("real SQLite: rate limits and cooldown survive retries",async t=>{
  const {db,send,email}=fixture(t);
  t.mock.method(globalThis,"fetch",async()=>Response.json({}));
  assert.equal((await send("send",{email})).status,200);
  assert.equal((await send("send",{email})).status,429);
  db.exec("UPDATE email_otp_challenges SET created_at=created_at-61000");
  assert.equal((await send("send",{email})).status,200);
  db.exec("UPDATE email_otp_challenges SET created_at=created_at-61000");
  assert.equal((await send("send",{email})).status,429);
  for(let i=0;i<16;i++) assert.equal((await send("send",{email:i+email})).status,200);
  assert.equal((await send("send",{email:"blocked"+email})).status,429);
});

test("real SQLite: provider outage cannot leave an accepted verification",async t=>{
  const {db,send,email}=fixture(t);
  t.mock.method(globalThis,"fetch",async()=>{throw Error("offline");});
  assert.equal((await send("send",{email})).status,503);
  assert.equal(db.prepare("SELECT delivery FROM email_otp_challenges").get().delivery,"failed");
  assert.equal((await send("verify",{email,otp:"000123"})).status,400);
});

test("same-site route supports the prefixed paths and never handles another API",async t=>{
  const {send,email}=fixture(t);
  t.mock.method(crypto,"getRandomValues",a=>{a[0]=11;return a;});
  t.mock.method(globalThis,"fetch",async()=>Response.json({}));
  assert.equal((await send("api/admin-auth/send",{email})).status,404);
  assert.equal((await send("api/email-otp/send",{email})).status,200);
  assert.equal((await send("api/email-otp/verify",{email,otp:"000011"})).status,200);
  assert.equal((await send("api/email-otp/claim",{})).status,401);
});
