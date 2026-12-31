// Only the named Service binding reaches the staging handler. Even an
// accidental public route cannot invoke it through the default entrypoint.
import {WorkerEntrypoint} from "cloudflare:workers";
import worker from "./index.js";
import {enrollmentReady} from "./challenges.js";

const closed = () => new Response("Closed", {status:403,headers:{"Cache-Control":"no-store"}});
export default {fetch:closed};

export class EmailPilot extends WorkerEntrypoint {
  async fetch(request) {
    // An interrupted operator session must not leave the private verifier
    // accepting new requests indefinitely. The ordinary entry stays closed.
    const until=this.env.OTP_PILOT_UNTIL;
    const left=Number(until)-Date.now();
    if (this.env.OTP_MODE !== "pilot" || typeof until!=="string" ||
        !/^[1-9]\d{12}$/.test(until) || left<=0 || left>20*60*1000) return closed();
    if(request.headers.has("X-KS-Enrollment")){
      try{
        if(await enrollmentReady(request,this.env))
          return new Response(null,{status:204,headers:{"Cache-Control":"no-store"}});
      }catch{ /* A missing prerequisite is indistinguishable from a mismatch. */ }
      return closed();
    }
    return worker.fetch(request,this.env);
  }
}
