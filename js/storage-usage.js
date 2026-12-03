/* =========================================================
   KHARCHASAATHI — PER-ACCOUNT FIRESTORE USAGE ESTIMATE
   Reads only the signed-in user's own Firestore documents.
   Estimate follows Firestore document-size rules but excludes
   index entries and is not the Firebase billing meter.
========================================================= */
(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const encoder=new TextEncoder();
  const strSize=v=>encoder.encode(String(v)).length+1;
  const valueSize=v=>{
    if(v===null||v===undefined)return 1;
    if(typeof v==="boolean")return 1;
    if(typeof v==="number")return 8;
    if(typeof v==="string")return strSize(v);
    if(v instanceof Date)return 8;
    if(v&&typeof v.toMillis==="function")return 8;
    if(Array.isArray(v))return v.reduce((n,x)=>n+valueSize(x),0);
    if(typeof v==="object")return Object.entries(v).reduce((n,[k,x])=>n+strSize(k)+valueSize(x),0);
    return strSize(v);
  };
  const docSize=doc=>{
    const data=doc.data()||{};
    const path=doc.ref.path||"";
    const nameBytes=path.split("/").reduce((n,p)=>n+strSize(p),0)+16;
    const fields=Object.entries(data).reduce((n,[k,v])=>n+strSize(k)+valueSize(v),0);
    return nameBytes+fields+32;
  };
  const fmt=n=>{
    if(!Number.isFinite(n)||n<=0)return "0 B";
    const units=["B","KB","MB","GB","TB"],i=Math.min(Math.floor(Math.log(n)/Math.log(1024)),4);
    return (n/Math.pow(1024,i)).toFixed(i?2:0)+" "+units[i];
  };
  async function measureCollection(ref){
    let bytes=0,count=0,last=null;
    while(true){
      let q=ref.orderBy(firebase.firestore.FieldPath.documentId()).limit(300);
      if(last)q=q.startAfter(last);
      const snap=await q.get({source:"server"});
      if(snap.empty)break;
      snap.docs.forEach(d=>{bytes+=docSize(d);count++;});
      last=snap.docs[snap.docs.length-1];
      if(snap.size<300)break;
    }
    return {bytes,count};
  }
  async function measureArchives(ref){
    const headers=await measureCollection(ref);
    let bytes=headers.bytes,count=headers.count,ledgerDocuments=0;
    const snapshots=await ref.get({source:"server"});
    for(const archive of snapshots.docs){
      const records=await measureCollection(archive.ref.collection("ledger"));
      bytes+=records.bytes;count+=records.count;ledgerDocuments+=records.count;
    }
    return {bytes,count,ledgerDocuments};
  }
  async function measure(){
    const user=window.auth?.currentUser;
    if(!user||!window.db||!window.__cloudReady){
      throw new Error("Sign in and wait for cloud sync before measuring storage.");
    }
    const root=window.db.collection("users").doc(user.uid);
    const [data,ledger,postings,archives,userDoc]=await Promise.all([
      measureCollection(root.collection("data")),
      measureCollection(root.collection("ledger")),
      measureCollection(root.collection("ledgerPostings")),
      measureArchives(root.collection("resetArchives")),
      root.get({source:"server"})
    ]);
    const total=data.bytes+ledger.bytes+postings.bytes+archives.bytes;
    const quota=Number(userDoc.data()?.storageQuotaBytes)||0;
    return {data,ledger,postings,archives,total,quota,remaining:quota?Math.max(0,quota-total):null,percent:quota?Math.min(100,total/quota*100):null};
  }
  function showResult(result){
    const breakdown=[
      ["Business data documents",result.data],
      ["Daily Ledger history",result.ledger],
      ["Credit payment posting receipts",result.postings],
      ["Reset safety archives ("+result.archives.ledgerDocuments+" ledger records)",result.archives]
    ];
    const list=$("ksStorageBreakdown");
    if(list)list.innerHTML=breakdown.map(([name,x])=>'<div class="ks-storage-row"><span>'+name+' ('+x.count+' docs)</span><strong>'+fmt(x.bytes)+'</strong></div>').join("");
    $("ksStorageUsed")&&( $("ksStorageUsed").textContent=fmt(result.total) );
    $("ksStorageRemaining")&&($("ksStorageRemaining").textContent=result.quota?fmt(result.remaining):"Admin limit not assigned");
    $("ksStorageUpdated")&&($("ksStorageUpdated").textContent="Measured "+new Date().toLocaleString());
    const note=$("ksStorageNote");
    if(note){
      note.textContent=result.quota
        ?"Your assigned app-level limit is "+fmt(result.quota)+". Remaining app allowance: "+fmt(result.remaining)+". This is a document-size estimate excluding Firestore index storage; Firebase billing remains project-wide."
        :"This measurement covers all Firestore documents currently stored under your signed-in account (business data, live Daily Ledger, credit posting receipts and retained Reset safety archives). No per-user limit has been assigned yet. Ask the administrator to assign storageQuotaBytes. Index entries and Firestore billing overhead are excluded.";
    }
  }
  async function run(){
    const button=$("ksStorageRefresh");
    if(button){button.disabled=true;button.textContent="Measuring cloud data…";}
    try{showResult(await measure());}
    catch(error){console.error("Storage usage measurement failed:",error);const note=$("ksStorageNote");if(note)note.textContent="Could not measure cloud storage: "+error.message;}
    finally{if(button){button.disabled=false;button.textContent="↻ Measure full cloud usage";}}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    const button=$("ksStorageRefresh");
    if(button){button.textContent="↻ Measure full cloud usage";button.addEventListener("click",run);}
    const note=$("ksStorageNote");
    if(note)note.textContent="Press “Measure full cloud usage” to count all Firestore documents for this signed-in account, including historical Daily Ledger records and retained Reset archives. This performs server reads and is an estimate excluding index entries.";
    $("ksStorageUsed")&&($("ksStorageUsed").textContent="Not measured");
    $("ksStorageRemaining")&&($("ksStorageRemaining").textContent="Admin limit not assigned");
  });
  window.measureAccountStorageUsage=measure;
})();