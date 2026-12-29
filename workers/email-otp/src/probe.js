// Private one-shot staging entry point. Bundle using npm run probe. Never route.
// No Firebase bindings, caller-specified recipient or client verification grant.
import {ready, sendCode, consumeCode, deliver, allowIp} from "./challenges.js";

async function probe(env, mail) {
  const id = crypto.randomUUID();
  const recipient = {uid:id,email:mail ? env.TEST_RECIPIENT : id+"@example.invalid"};
  let value;
  const now = Date.now();
  const send = async (e, address, code) => {
    value = code;
    return mail ? deliver(e, address, code) : true;
  };
  const status = await sendCode(env, recipient, send, now);
  if (status !== 200) return {status};
  const wrong = value === "000000" ? "111111" : "000000";
  const invalid = !await consumeCode(env, recipient, wrong);
  const correct = await consumeCode(env, recipient, value);
  const replay = !await consumeCode(env, recipient, value);
  const cooldown = await sendCode(env, recipient, async () => false, now+59999) === 429;
  const checks = {invalid, correct, replay, cooldown};
  if (!mail) {
    const ok = async (_, __, code) => {value=code;return true;};
    const later = now+60000;
    const accepted = await sendCode(env, recipient, ok, later) === 200;
    checks.expiry = accepted && !await consumeCode(env, recipient, value, () => later+300000);
    const third = await sendCode(env, recipient, ok, later+300000) === 200;
    for (let i=0; i<5; i++)
      await consumeCode(env, recipient, value === "000000" ? "111111" : "000000", () => later+300000);
    checks.attempts = third && !await consumeCode(env, recipient, value, () => later+300001);
    checks.addressLimit = await sendCode(env, recipient, ok, later+360000) === 429;
    let count = 0;
    for (let i=0; i<21; i++) if (await allowIp(env, id, now)) count++;
    checks.ipLimit = count === 20;
  }
  return {status:Object.values(checks).every(Boolean) ? 200 : 409, checks, mailAccepted:mail};
}
// Use only on the isolated, unrouted staging service. The Access policy
// stays intact. Neither HTTP requests nor repeated trigger ticks can send.
// Write only pass/fail flags into a distinct keyspace on the test database.
async function record(env, label, value) {
  const row = await env.DB.prepare(`
    INSERT INTO otp_rate_limits(rate_key,window_start,hits) VALUES (?,?,?)
    ON CONFLICT(rate_key) DO NOTHING RETURNING hits
  `).bind("p3.check.1."+label, Date.now(), Number(value)).first();
  return !!row;
}
async function run(env) {
  if (env.OTP_MODE || env.FIREBASE_SERVICE_ACCOUNT_JSON !== undefined ||
      env.OTP_GOOGLE_PILOT !== undefined || env.OTP_GOOGLE_LIVE !== undefined || !env.TEST_RECIPIENT ||
      !ready(env) || !await record(env,"started",1)) return;
  try {
    for (const name of ["simulation","delivery"]) {
      const result = await probe(env, name === "delivery");
      await record(env,name+".status",result.status);
      for (const [key,value] of Object.entries(result.checks || {})) await record(env,name+"."+key,value);
      if (result.status !== 200) return;
    }
    await record(env,"finished",1);
  } catch { await record(env,"error",1); }
}

export default {
  fetch() { return new Response("Closed", {status:403}); },
  async scheduled(_event,env) { await run(env); }
};
