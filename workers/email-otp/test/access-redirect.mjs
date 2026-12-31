// Test child only. Use Wrangler's own Miniflare HTTP stack, fake credentials
// and reserved hosts. Do not contact the internet or launch a real login.
import {createRequire} from "node:module";
import assert from "node:assert/strict";

const account="b".repeat(32);
const name="kharchasaathi-email-otp-staging";
assert.equal(process.env.CLOUDFLARE_ACCOUNT_ID,account);
assert.equal(process.env.CLOUDFLARE_API_TOKEN,"local-fixture-only");
assert.equal(process.env.CLOUDFLARE_API_BASE_URL,"https://api.example.invalid/client/v4");
assert.equal(process.env.CI,"true");
const wrangler=createRequire(import.meta.url).resolve("wrangler");
const miniflare=createRequire(wrangler).resolve("miniflare");
const {MockAgent,setGlobalDispatcher}=createRequire(miniflare)("undici");
const mock=new MockAgent();
mock.disableNetConnect();
mock.enableNetConnect(/^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/);
setGlobalDispatcher(mock);
const api=mock.get("https://api.example.invalid");
const path="/client/v4/accounts/"+account+"/workers/scripts/"+name;
const exchange=mock.get("https://exchange.example.invalid");
const ok=result=>({success:true,errors:[],messages:[],result});
api.intercept({method:"GET",path:path+"/subdomain/edge-preview"})
  .reply(200,ok({token:"fixture",exchange_url:"https://exchange.example.invalid/setup"}));
exchange.intercept({method:"GET",path:"/"}).reply(404,"");
exchange.intercept({method:"GET",path:"/setup"}).reply(200,{token:"local-only"});
api.intercept({method:"POST",path:path+"/edge-preview"})
  .reply(200,ok({preview_token:"local-preview"}));
mock.get("https://"+name+".example.invalid")
  .intercept({method:"GET",path:"/?cf_workers_preview_token=local-preview"})
  .reply(302,"",{headers:{location:"https://fixture.cloudflareaccess.com/cdn-cgi/access/login/fixture"}});
process.on("beforeExit",()=>{
  if(mock.pendingInterceptors().length)process.exitCode=80;
});
