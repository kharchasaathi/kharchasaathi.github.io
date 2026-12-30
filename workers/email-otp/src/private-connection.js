// Temporary staging check. No Internet calls, credentials or email delivery.
import {WorkerEntrypoint} from "cloudflare:workers";

const endpoint="https://kharchasaathi.in/api/email-otp/check";
const reply=status=>new Response(status===403?"Closed":null,
  {status,headers:{"Cache-Control":"no-store"}});

export class EmailPilot extends WorkerEntrypoint {
  fetch(req) {
    const ticket=this.ctx.props?.ticket;
    return reply(req.url===endpoint && req.method==="POST" &&
      typeof ticket==="string" && ticket.length===36 &&
      req.headers.get("X-Private-Check")===ticket ? 204 : 403);
  }
}

export default {
  fetch(){return reply(403);},
  async scheduled(event,env,ctx) {
    if (!env.DB || !env.TEST_RECIPIENT || env.OTP_MODE || env.OTP_GOOGLE_LIVE ||
        !Number.isFinite(event.scheduledTime) || event.scheduledTime>=Date.parse("2026-12-31T00:00:00Z")) return;
    const access=await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM otp_rate_limits WHERE rate_key='p3.check.1.finished' AND hits=1 AND NOT EXISTS (SELECT 1 FROM otp_rate_limits WHERE rate_key IN ('p3.live.dispatch','p3.private.1.done'))"
    ).first();
    if(access?.n!==1)return;
    const value=async (target,ticket)=>{
      try{
        const res=await target.fetch(endpoint,{method:"POST",headers:{"X-Private-Check":ticket}});
        if(res.headers.get("Cache-Control")!=="no-store")return -1;
        if(res.status===403 && await res.text()!=="Closed")return -2;
        return res.status;
      }catch{return -3;}
    };
    const ticket=crypto.randomUUID();
    const ordinary=await value(ctx.exports.default,ticket);
    const denied=await value(ctx.exports.EmailPilot,ticket);
    const privateCall=await value(ctx.exports.EmailPilot({props:{ticket}}),ticket);
    const rows={ordinary,denied,privateCall,done:Number(ordinary===403 && denied===403 && privateCall===204)};
    await env.DB.batch(Object.entries(rows).map(([name,status])=>env.DB.prepare(
      "INSERT INTO otp_rate_limits(rate_key,window_start,hits) VALUES(?,?,?) ON CONFLICT(rate_key) DO NOTHING"
    ).bind("p3.private.1."+name,Date.now(),status)));
  }
};
