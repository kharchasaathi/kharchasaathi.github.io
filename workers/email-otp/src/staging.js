// Only the named Service binding reaches the staging handler. Even an
// accidental public route cannot invoke it through the default entrypoint.
import {WorkerEntrypoint} from "cloudflare:workers";
import worker from "./index.js";

const closed = () => new Response("Closed", {status:403,headers:{"Cache-Control":"no-store"}});
export default {fetch:closed};

export class EmailPilot extends WorkerEntrypoint {
  fetch(request) {
    if (this.env.OTP_MODE !== "pilot") return closed();
    return worker.fetch(request,this.env);
  }
}
