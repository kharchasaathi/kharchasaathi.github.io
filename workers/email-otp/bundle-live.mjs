// Single module for the Cloudflare dashboard. Never embed settings or secrets.
// Rebuild from the reviewed SHA. Deploy with no route, preview or credentials.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const read=name=>readFileSync(new URL("./src/"+name+".js",import.meta.url),"utf8");

export function bundleLive(){
  const shared=read("challenges")
    .replace("export {base64url, fromBase64url};\n","")
    .replace(/\/\/ Temporary, named staging entry only\.[\s\S]*?(?=const DAY)/,"")
    .replace(/^export /gm,"");
  const handlers=read("index")
    .replace(/^import .* from "\.\/challenges.js";\n/,"")
    .replace("export async function lookup","async function lookup")
    .replace("export default {","const worker = {");
  const boundary=read("live").replace('import worker from "./index.js";\n',"");
  const result=shared+"\n"+handlers+"\n"+boundary;
  assert.deepEqual(result.match(/^export .+$/gm),["export default {"]);
  assert.doesNotMatch(result,/^import |enrollmentReady|\bEmailPilot\b|X-KS-Enrollment|TEST_RECIPIENT\s*=\s*["']/m);
  assert.match(result,/^const worker = \{/m);
  assert.match(boundary,/if\(!active\(env\)\)return/);
  return result;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))process.stdout.write(bundleLive());
