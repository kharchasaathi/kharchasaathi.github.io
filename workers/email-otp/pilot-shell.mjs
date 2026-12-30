// Use only via private-stage.py in an approved interactive owner terminal.
import {getPlatformProxy} from "wrangler";
import {readFileSync,writeFileSync} from "node:fs";
import {createInterface} from "node:readline/promises";
import {Writable} from "node:stream";
import {initializeApp,deleteApp} from "firebase/app";
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword,signOut,reload} from "firebase/auth";
import {exercise,serviceConfig} from "./pilot-client.mjs";

async function hidden(label) {
  if(!process.stdin.isTTY || !process.stderr.isTTY)throw Error();
  const terminal=createInterface({input:process.stdin,terminal:true,historySize:0,
    output:new Writable({write(_data,_type,done){done();}})});
  process.stderr.write(label);
  try {return await terminal.question("");}
  finally {terminal.close();process.stderr.write("\n");}
}

async function run() {
  const action=process.argv[2];
  if(!process.env.CLOUDFLARE_API_TOKEN || !["closed","ready","verify","resume"].includes(action))throw Error();
  const configPath=action+"-"+crypto.randomUUID()+".json";
  writeFileSync(configPath,JSON.stringify(serviceConfig(process.env.CLOUDFLARE_ACCOUNT_ID,action!=="closed")),
    {flag:"wx",mode:0o600});
  const proxy=await getPlatformProxy({configPath,persist:false,remoteBindings:true});
  try {
    const service=proxy.env.TARGET;
    const origin="https://kharchasaathi.in";
    const check=await service.fetch(origin+"/api/email-otp/check",{
      method:"POST",redirect:"error",headers:{Origin:origin,"Content-Type":"application/json"},body:"{}"
    });
    if(action==="closed"){
      if(check.status!==403 || (await check.text())!=="Closed")throw Error();
      return;
    }
    if(check.status!==401 || (await check.json()).ok!==false)throw Error();
    if(action==="ready")return;
    const {FIREBASE_WEB_API_KEY:apiKey}=JSON.parse(readFileSync("public-web-config.json","utf8"));
    const app=initializeApp({projectId:"kharchasaathi-main",apiKey});
    const auth=initializeAuth(app,{persistence:inMemoryPersistence});
    try {
      const email=(await hidden("Approved test email (hidden): ")).trim().toLowerCase();
      if(!/^[^@\s]+\+ks03@gmail\.com$/.test(email))throw Error();
      const {user}=await signInWithEmailAndPassword(auth,email,await hidden("Test Firebase password (hidden): "));
      const resume=action==="resume";
      const confirmed=await exercise({service,user,current:()=>auth.currentUser,resume,
        approve:async()=>resume
          ? await hidden("Verify the previous code without sending mail? Type VERIFY: ")==="VERIFY"
          : await hidden("Approved one test email and account verification? Type SEND: ")==="SEND",
        readCode:()=>hidden("Enter the six digits from this delivery (hidden): "),
        refresh:()=>reload(user),progress:message=>process.stderr.write(message+"\n")});
      if(!confirmed)throw Error();
    } finally {
      await signOut(auth);
      await deleteApp(app);
    }
  } finally {await proxy.dispose();}
}

try {await run();}
catch {process.exitCode=1;}
