// Private dashboard-only entry point. Bundle using npm run probe. Never route.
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
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const mail = url.pathname === "/stage/mail";
    if (request.method !== "POST" || (!mail && url.pathname !== "/stage/check") || url.search ||
        env.OTP_MODE || env.FIREBASE_SERVICE_ACCOUNT_JSON ||
        !env.OTP_HASH_SECRET || env.OTP_HASH_SECRET.length < 32 || !env.DB ||
        (mail && (!ready(env) || !env.TEST_RECIPIENT))) return new Response("Closed", {status:403});
    try {
      const result = await probe(env, mail);
      return Response.json(result, {status:result.status,headers:{"cache-control":"no-store"}});
    } catch { return new Response("Check bindings", {status:503}); }
  }
};
