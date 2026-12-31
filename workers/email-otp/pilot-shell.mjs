// Use only via private-stage.py in an approved interactive owner terminal.
import {readFileSync,writeFileSync} from "node:fs";
import {createInterface} from "node:readline/promises";
import {Writable} from "node:stream";
import {initializeApp,deleteApp} from "firebase/app";
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,
  signOut,reload} from "firebase/auth";
import {enrollAccount,exercise,serviceConfig,sessionExit} from "./pilot-client.mjs";

const tell=process.stderr.write.bind(process.stderr);
if(process.env.KS_OWNER_ACCESS==="1"){
  // Preserve the real TTY for Wrangler detection, but keep SDK output private.
  // Only our fixed prompts and progress codes use the saved writer.
  const quiet=(_chunk,encoding,done)=>{
    const callback=typeof encoding==="function"?encoding:done;
    if(callback)queueMicrotask(callback);
    return true;
  };
  process.stdout.write=process.stderr.write=quiet;
}

async function hidden(label) {
  if(!process.stdin.isTTY || !process.stderr.isTTY)throw Error();
  const terminal=createInterface({input:process.stdin,terminal:true,historySize:0,
    output:new Writable({write(_data,_type,done){done();}})});
  tell(label);
  try {return await terminal.question("");}
  finally {terminal.close();tell("\n");}
}

// Only fixed exit codes cross the process boundary. Never relay
// exceptions, request URLs, response bodies or environment values to the UI.
let stop=21;
async function run() {
  const action=process.argv[2];
  if(!process.env.CLOUDFLARE_API_TOKEN || !["closed","ready","verify","resume","enroll"].includes(action))throw Error();
  const {getPlatformProxy}=await import("wrangler");
  const configPath=action+"-"+crypto.randomUUID()+".json";
  writeFileSync(configPath,JSON.stringify(serviceConfig(process.env.CLOUDFLARE_ACCOUNT_ID,action!=="closed")),
    {flag:"wx",mode:0o600});
  stop=22;
  const proxy=await getPlatformProxy({configPath,persist:false,remoteBindings:true});
  try {
    stop=23;
    const service=proxy.env?.TARGET;
    if(typeof service?.fetch!=="function")throw Error();
    const origin="https://kharchasaathi.in";
    stop=24;
    const check=await service.fetch(origin+"/api/email-otp/check",{
      method:"POST",redirect:"error",headers:{Origin:origin,"Content-Type":"application/json"},body:"{}"
    });
    if(action==="closed"){
      stop=25;
      if(check.status!==403 || (await check.text())!=="Closed")throw Error();
      return;
    }
    stop=26;
    if(check.status!==401 || (await check.json()).ok!==false)throw Error();
    if(action==="ready")return;
    stop=27;
    const {FIREBASE_WEB_API_KEY:apiKey,OTP_PILOT_ENROLL_KEY:key}=JSON.parse(readFileSync("pilot-secrets.json","utf8"));
    if((action==="enroll")!==(key!==undefined))throw Error();
    const app=initializeApp({projectId:"kharchasaathi-main",apiKey});
    const auth=initializeAuth(app,{persistence:inMemoryPersistence});
    try {
      const email=(await hidden("Approved test email (hidden): ")).trim().toLowerCase();
      if(!/^[^@\s]+\+ks03@gmail\.com$/.test(email))throw Error();
      const progress=message=>tell(message+"\n");
      let user;
      if(action==="enroll"){
        user=await enrollAccount({email,key,service,current:()=>auth.currentUser,progress,
          approve:async()=>await hidden("Create the one approved test Auth account? Type CREATE: ")==="CREATE",
          readPassword:async()=>{
            const password=await hidden("New unique test password, 12–128 characters (hidden): ");
            if(await hidden("Repeat this new test password (hidden): ")!==password)throw Error();
            return password;
          },
          create:(mail,password)=>createUserWithEmailAndPassword(auth,mail,password)});
        if(!user)throw Error();
      }else{
        ({user}=await signInWithEmailAndPassword(auth,email,await hidden("Test Firebase password (hidden): ")));
      }
      const resume=action==="resume";
      const confirmed=await exercise({service,user,current:()=>auth.currentUser,resume,
        approve:async()=>resume
          ? await hidden("Verify the previous code without sending mail? Type VERIFY: ")==="VERIFY"
          : await hidden("Approved one test email and account verification? Type SEND: ")==="SEND",
        readCode:()=>hidden("Enter the six digits from this delivery (hidden): "),
        refresh:()=>reload(user),progress});
      if(!confirmed)throw Error();
    } finally {
      await signOut(auth);
      await deleteApp(app);
    }
  } finally {
    try {await proxy.dispose();}
    catch {stop=28;throw Error();}
  }
}

try {await run();}
catch(error) {
  process.exitCode=stop===22 ? sessionExit(error) : stop;
}
