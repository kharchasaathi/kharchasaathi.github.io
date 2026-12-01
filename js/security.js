/* ==========================================================
   security.js — Firebase-authenticated UI verification
   No browser-stored passwords or local security secrets.
   Sensitive account changes are reauthenticated with Firebase.
========================================================== */
console.log("🔐 security.js loaded (Firebase reauthentication)");

function getUserEmail(){return window.auth?.currentUser?.email || "";}
window.getUserEmail=getUserEmail;

function isLoggedIn(){return !!window.auth?.currentUser;}
window.isLoggedIn=isLoggedIn;

async function askAdminPassword(){
  const user=window.auth?.currentUser;
  if(!user?.email || !window.firebase?.auth){alert("Please sign in again to continue.");return false;}
  const password=prompt("Confirm your account password:");
  if(!password)return false;
  try{
    const credential=firebase.auth.EmailAuthProvider.credential(user.email,password);
    await user.reauthenticateWithCredential(credential);
    return true;
  }catch(error){
    console.warn("Firebase reauthentication failed:",error);
    alert(error?.code==="auth/wrong-password"||error?.code==="auth/invalid-credential"?"Incorrect password.":"Could not verify your account. Please sign in again.");
    return false;
  }
}
window.askAdminPassword=askAdminPassword;

async function updateAdminPassword(){
  const user=window.auth?.currentUser;
  if(!user){alert("Please sign in again.");return false;}
  if(!await askAdminPassword())return false;
  const next=prompt("Enter your new account password (minimum 6 characters):");
  if(!next || next.length<6){alert("Password must contain at least 6 characters.");return false;}
  try{await user.updatePassword(next);alert("Account password updated successfully.");return true;}
  catch(error){console.warn("Firebase password update failed:",error);alert("Password update failed. Please sign in again and retry.");return false;}
}
window.updateAdminPassword=updateAdminPassword;
window.resetAdminPassword=updateAdminPassword;

async function secureToggle(elementId){
  if(!await askAdminPassword())return;
  const el=document.getElementById(elementId);
  if(el)el.style.display=el.style.display==="none"?"":"none";
}
window.secureToggle=secureToggle;

async function unlockProfitWithPassword(){
  if(!await askAdminPassword())return;
  window.profitLocked=false;
  if(typeof applyProfitVisibility==="function")applyProfitVisibility();
  alert("Profit column unlocked.");
}
window.unlockProfitWithPassword=unlockProfitWithPassword;
