// Produce a single ES module for each disconnected dashboard editor.
// Only the fixed import graph below is supported. No deployment or env reads.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const modules={
  admin:["src/firebase-identity.js","src/write-lease.js","src/limited-writer.js","src/invitation-identity.js","src/index.js"],
  files:["src/firebase-identity.js","../private-files/src/worker.mjs"],
  email:["../../workers/email-otp/src/index.js"]
};
export function dashboardModule(target) {
  if(target==="admin-check" || target==="grant-check"){
    const read=p=>readFileSync(new URL(p,import.meta.url),"utf8").replace(/\r\n/g,"\n");
    const service=dashboardModule("admin").replace(/^export default \{/m,"const adminService={");
    if(target==="grant-check"){
      const handler=read("controlled/handler.js")
        .replace("/api/admin-auth/shop-check","/api/admin-auth/grant-check")
        .replace("connect-src 'self' ","connect-src 'self' https://firestore.googleapis.com ")
        .replace(/\/\/ Firebase popup[\s\S]*?export default \{/,"export default {")
        .replace(/^    if\(request.method==="POST".*confirmShop.*$/m,"");
      if(handler.includes("confirmShop") || handler.includes("shop-check"))throw Error("Unexpected setup code");
      return [service,"const shopHtml="+JSON.stringify(read("controlled/grant.html"))+";",
        "const shopClient="+JSON.stringify(read("controlled/grant-check.js"))+";",handler].join("\n");
    }
    const client=read("../../js/admin-invitation.js")+"\n"+read("controlled/shop-client.js");
    return [service,"const shopHtml="+JSON.stringify(read("controlled/shop.html"))+";",
      "const shopClient="+JSON.stringify(client)+";",read("controlled/handler.js")].join("\n");
  }
  if(!Object.hasOwn(modules,target)) throw Error("Choose admin, admin-check, files or email");
  const loaded=new Set();
  const chunks=modules[target].map(path=>{
    const file=new URL(path,import.meta.url);
    const source=readFileSync(file,"utf8").replace(/\r\n/g,"\n");
    const chunk=source.replace(/^import \{[\w, ]+\} from "([^"]+)";\n/gm,(_,rel)=>{
      if(!loaded.has(new URL(rel,file).href))throw Error("Unexpected module dependency");
      return "";
    }).replace(/^export \{[\w,\s]+\};$/gm,"")
      .replace(/^export ((?:async )?function )/gm,"$1").trim();
    if(/^\s*(?:import\b|export (?!default \{))/m.test(chunk))throw Error("Unsupported module syntax");
    loaded.add(file.href);
    return chunk;
  });
  const script=chunks.join("\n\n");
  if(script.match(/^export default \{/gm)?.length!==1)throw Error("Expected one Worker entry point");
  return script;
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  process.stdout.write(dashboardModule(process.argv[2])+"\n");
}
