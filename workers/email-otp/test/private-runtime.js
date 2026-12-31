// Wrangler harness only. The real module has no HTTP trigger.
import check from "../src/private-connection.js";
export {EmailPilot} from "../src/private-connection.js";
export default {
  async fetch(request,env,ctx){
    if(request.url!=="https://local.test/run")return check.fetch(request,env,ctx);
    const DB=env.ISOLATED;
    await DB.prepare("CREATE TABLE IF NOT EXISTS otp_rate_limits(rate_key TEXT PRIMARY KEY,window_start INTEGER,hits INTEGER)").run();
    await DB.prepare("INSERT OR IGNORE INTO otp_rate_limits VALUES('p3.check.1.finished',1,1)").run();
    const config={DB,TEST_RECIPIENT:"fixture@example.test"};
    const count=async()=> (await DB.prepare("SELECT COUNT(*) n FROM otp_rate_limits").first()).n;
    await check.scheduled({scheduledTime:Date.parse("2027-01-01T00:00:00Z")},config,ctx);
    const before=await count();
    const event={scheduledTime:Date.parse("2026-12-30T08:00:00Z")};
    await check.scheduled(event,config,ctx);
    await check.scheduled(event,config,ctx);
    const {results}=await DB.prepare("SELECT rate_key,hits FROM otp_rate_limits WHERE rate_key GLOB 'p3.private.1.*'").all();
    return Response.json({before,after:await count(),values:Object.fromEntries(results.map(r=>[r.rate_key.split(".").at(-1),r.hits]))});
  }
};
