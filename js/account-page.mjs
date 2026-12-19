import {exportOwner,checkCopy,planText,limit} from "./account-export.mjs";

const byId=id=>document.getElementById(id);
const plan=byId("plan"),save=byId("save"),copy=byId("copy"),result=byId("result"),exit=byId("exit");
let session,version=0;
function enable(enabled) {
  save.disabled=copy.disabled=!enabled;
}
function clear() {
  version++;
  session=null;
  enable(false);
  exit.disabled=true;
  plan.textContent="Sign in to check your account.";
  result.textContent="";
  copy.value="";
}
function observe(user) {
  clear();
  if (!user) return;
  exit.disabled=false;
  const id=version;
  const check=()=>{
    if (version!==id || window.auth.currentUser?.uid!==user.uid) throw Error("Session changed");
  };
  const root=window.db.collection("users").doc(user.uid);
  plan.textContent="Checking your account…";
  (async()=>{
    await user.reload();
    check();
    const token=await user.getIdTokenResult(true);
    check();
    if (token.claims.email_verified!==true && token.claims.phoneVerified!==true) {
      plan.textContent="Verify your account before accessing business records.";
      return;
    }
    session={uid:user.uid,check,root,Timestamp:firebase.firestore.Timestamp,
      idField:firebase.firestore.FieldPath.documentId()};
    enable(true);
    const profile=await root.get({source:"server"});
    check();
    if (profile.metadata.fromCache || profile.metadata.hasPendingWrites) throw Error();
    plan.textContent=planText(profile.data() || {});
  })().catch(()=>{
    if (id===version) plan.textContent="Account status unavailable. Reconnect or sign in again.";
  });
}
async function run(task) {
  const owner=session;
  if (!owner || save.disabled) return;
  enable(false);
  try {
    owner.check();
    await task(owner);
  } catch {
    if (session===owner) result.textContent="Unable to finish. Check your connection, account, file and size limits. No records were changed.";
  } finally {
    if (session===owner) {copy.value="";enable(true);}
  }
}
save.onclick=()=>run(async owner=>{
  result.textContent="Reading saved records…";
  const text=await exportOwner(owner);
  const records=await checkCopy(text,owner);
  owner.check();
  const url=URL.createObjectURL(new Blob([text],{type:"application/json"}));
  try {
    const a=document.createElement("a");
    a.href=url;
    a.download="KharchaSaathi-"+new Date().toISOString().slice(0,10)+".json";
    document.body.append(a);a.click();a.remove();
    result.textContent="Download requested for "+records.size+" documents. Select the saved file below to check it.";
  } finally {setTimeout(()=>URL.revokeObjectURL(url),30000);}
});
copy.onchange=()=>run(async owner=>{
  const file=copy.files[0];
  if (!file || file.size>limit) throw Error();
  const records=await checkCopy(await file.text(),owner);
  owner.check();
  const counts=Object.create(null);
  for (const path of records.keys()) {
    const section=path.split("/")[0];
    counts[section]=(counts[section]||0)+1;
  }
  result.textContent="File check passed for "+records.size+" documents. "+
    Object.entries(counts).map(([name,n])=>name+" ("+n+")").join(", ")+". No data was restored.";
});
exit.onclick=async()=>{
  clear();
  try {await window.auth.signOut();location.replace("/login.html");}
  catch {plan.textContent="Sign out failed. Reload to try again.";}
};
window.addEventListener("pagehide",clear);
window.addEventListener("pageshow",e=>{if(e.persisted)observe(window.auth.currentUser);});
window.auth.onAuthStateChanged(observe,clear);
