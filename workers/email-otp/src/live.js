// Deployment boundary for a separately provisioned live Worker. A staging
// configuration must never turn its private methods into public handlers.
import worker from "./index.js";

function active(env) {
  return env.OTP_MODE==="live" && env.TEST_RECIPIENT===undefined &&
    env.OTP_PILOT_UNTIL===undefined && env.OTP_GOOGLE_PILOT===undefined &&
    env.OTP_PILOT_ENROLL_KEY===undefined &&
    env.FIREBASE_SERVICE_ACCOUNT_JSON===undefined && env.FIREBASE_PROJECT_ID==="kharchasaathi-main" &&
    typeof env.OTP_GOOGLE_LIVE?.fetch==="function" && !!env.FIREBASE_WEB_API_KEY;
}

export default {
  fetch(request,env) {
    if(!active(env))return Response.json({ok:false},{status:503,
      headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    return worker.fetch(request,env);
  },
  async scheduled(event,env) {
    if(active(env))await worker.scheduled(event,env);
  }
};
