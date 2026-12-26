// Produce a single ES module for each disconnected dashboard editor.
// Only the fixed import graph below is supported. No deployment or env reads.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const modules={
  admin:["src/firebase-identity.js","src/write-lease.js","src/invitation-identity.js","src/index.js"],
  files:["src/firebase-identity.js","../private-files/src/worker.mjs"],
  email:["../../workers/email-otp/src/index.js"]
};
export function dashboardModule(target) {
  if(!Object.hasOwn(modules,target)) throw Error("Choose admin, files or email");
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
