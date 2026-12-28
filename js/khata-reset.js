/* =========================================================
   KHARCHASAATHI — CUSTOMER KHATA BACKUP & DEDICATED RESET
   Reset is allowed only after a backup download is triggered
   and all customer outstanding balances are zero.
========================================================= */
(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  let backupDownloaded=false,backedUp=null;
  const pendingPost=row=>row?.kind==="payment" && (row.ledgerPostingPending ||
    (row.accountingPostingVersion>=1 && row.allocations?.length && row.ledgerPosted!==true));
  function fingerprint(rows){
    return JSON.stringify(rows,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  }
  function eligible(user,rows){
    return user && backedUp?.owner===user && fingerprint(rows)===backedUp.content &&
      !rows.some(row=>pendingPost(row) || !row?.customerId ||
        (row.currency??"INR")!==window.KSMoney.code ||
        (row.kind!=="customer" && (!window.KSMoney.valid(row.amount) || Number(row.amount)<0 ||
         !window.KSMoney.valid(row.paidAmount??0) || Number(row.paidAmount??0)<0 || Number(row.paidAmount??0)>Number(row.amount)))) && window.auth?.currentUser===user && window.__cloudReady &&
      !window.__financialWrite && !window.hasPendingShopWrites?.();
  }
  const money=window.KSMoney.format;
  function summary(){
    const rows=Array.isArray(window.creditBookEntries)?window.creditBookEntries:[];
    const customers=new Map();
    rows.forEach(e=>{
      if(!e?.customerId)return;
      if(!customers.has(e.customerId))customers.set(e.customerId,{name:e.customerName||"Customer",debit:0,paid:0});
      const c=customers.get(e.customerId);
      if(e.customerName)c.name=e.customerName;
      if(e.kind!=="payment"&&e.kind!=="customer"){
        const amount=Math.max(0,Number(e.amount)||0);
        c.debit+=amount;
        c.paid+=Math.min(amount,Math.max(0,Number(e.paidAmount)||0));
      }
    });
    const list=[...customers.values()].map(c=>({...c,balance:Math.max(0,c.debit-c.paid)}));
    const pending=list.filter(c=>window.KSMoney.minor(c.balance)>0);
    return {rows,customers:list.length,pending:pending.length,outstanding:pending.reduce((n,c)=>n+c.balance,0),transactions:rows.length};
  }
  function backup(){
    const user=window.auth?.currentUser;
    if(!user||!window.__cloudReady){alert("Cloud connection is not ready. Please wait and try again.");return false;}
    const payload={
      product:"KharchaSaathi",
      backupType:"customer-khata-book",
      schemaVersion:1,
      exportedAt:new Date().toISOString(),
      businessName:window.ksBusinessProfile?.businessName||window.business?.businessName||"",
      customers:summary().customers,
      outstandingAmount:summary().outstanding,
      entries:summary().rows
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="kharchasaathi-khata-backup-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    backedUp={owner:user,content:fingerprint(payload.entries)};
    backupDownloaded=true;
    updateModal();
    return true;
  }
  function openModal(){
    backupDownloaded=false;backedUp=null;
    const modal=$("cbKhataResetModal");
    if(!modal)return;
    modal.hidden=false;modal.setAttribute("aria-hidden","false");
    const phrase=$("cbKhataResetPhrase");if(phrase)phrase.value="";
    updateModal();
  }
  function closeModal(){
    backupDownloaded=false;backedUp=null;
    const modal=$("cbKhataResetModal");
    if(modal){modal.hidden=true;modal.setAttribute("aria-hidden","true");}
  }
  function updateModal(){
    const s=summary(),box=$("cbKhataResetSummary"),button=$("cbKhataResetConfirm");
    if(box){
      box.innerHTML='<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0">'+
      '<div class="cb-kpi"><small>Customers</small><b>'+s.customers+'</b></div>'+
      '<div class="cb-kpi"><small>Entries</small><b>'+s.transactions+'</b></div>'+
      '<div class="cb-kpi"><small>Pending accounts</small><b>'+s.pending+'</b></div>'+
      '<div class="cb-kpi"><small>Outstanding</small><b>'+money(s.outstanding)+'</b></div></div>'+
      (s.pending?'<p role="alert" style="color:#b91c1c;font-weight:700">Reset blocked: settle all outstanding customer balances first. Customer and payment history will remain intact.</p>':'<p style="color:#15803d;font-weight:700">No outstanding customer balances detected.</p>')+
      '<p style="font-size:13px">'+(backupDownloaded?'Backup download was triggered in this session.':'Download the JSON backup before enabling reset.')+'</p>';
    }
    const ready=eligible(window.auth?.currentUser,s.rows);
    if(box && (s.rows.some(pendingPost)||(backupDownloaded&&!ready))){
      const note=document.createElement("p");
      note.textContent="Finish pending payments and download a fresh backup for this account.";
      box.appendChild(note);
    }
    if(button)button.disabled=Boolean(s.pending)||Boolean(window.__cloudResetInProgress)||!ready||!backupDownloaded||$("cbKhataResetPhrase")?.value.trim()!=="RESET KHATA";
  }
  async function reset(){
    const button=$("cbKhataResetConfirm"),user=window.auth?.currentUser,s=summary();
    if(!button||button.disabled||!user||!window.db||!window.__cloudReady)return;
    if(s.pending){alert("Reset blocked: outstanding customer balances remain.");return;}
    if(!backupDownloaded){alert("Download a Khata backup first.");return;}
    if($("cbKhataResetPhrase")?.value.trim()!=="RESET KHATA")return;
    if(!eligible(user,s.rows)||window.__cloudResetInProgress){updateModal();return;}
    button.disabled=true;button.textContent="Resetting…";
    let paused=false;
    try{
      await window.pauseCloudSavesAndFlush();paused=true;
      // Keep the ledger and ledgerPostings. Compare a new server read in the
      // same transaction, including sales created during the backup dialog.
      const root=window.db.collection("users").doc(user.uid);
      const ref=root.collection("data").doc("creditBookEntries");
      await window.db.runTransaction(async tx=>{
        const [snap,sales]=await Promise.all([tx.get(ref),tx.get(root.collection("data").doc("sales"))]);
        const rows=snap.exists?snap.data().value:[];
        const bills=sales.exists?sales.data().value:[];
        if(!Array.isArray(rows)||!Array.isArray(bills)||!eligible(user,rows)||!eligible(user,summary().rows)||
           !window.__cloudResetInProgress || summary().pending ||
           bills.some(b=>String(b?.status).toLowerCase()==="credit"&&
             window.KSMoney.minor(b.total)>window.KSMoney.minor(b.creditPaidAmount||0)))
          throw Error("Khata changed or has an outstanding sale.");
        for(const entry of rows){
          if(entry.kind!=="payment"||!entry.allocations?.length)continue;
          if(!entry.paymentId||!entry.ledgerPosted)throw Error("Missing sale receipt");
          const posted=await tx.get(root.collection("ledgerPostings").doc(entry.paymentId));
          const record=posted.data();
          if(!posted.exists||record.source!=="credit-payment"||record.paymentId!==entry.paymentId||
             (record.currency??"INR")!==window.KSMoney.code||record.postedDate!==(entry.ledgerPostedDate||entry.date)||
             record.allocations?.length!==entry.allocations.length||
             entry.allocations.some((a,i)=>a.saleId!==record.allocations[i].saleId||a.amount!==record.allocations[i].amount))
            throw Error("Payment history needs review");
        }
        if(!eligible(user,summary().rows)||$("cbKhataResetPhrase")?.value.trim()!=="RESET KHATA")
          throw Error("Review the backup");
        tx.set(ref,{value:[],updated:Date.now()},{merge:true});
      });
      const verify=await ref.get({source:"server"});
      if(user!==window.auth?.currentUser||!window.__cloudReady)throw Error("Shop changed");
      if(!verify.exists||!Array.isArray(verify.data()?.value)||verify.data().value.length!==0){
        throw new Error("Server verification did not confirm an empty Khata snapshot.");
      }
      window.creditBookEntries=[];
      window.dispatchEvent(new Event("credit-book-updated"));
      // Never recreate a customer account from a previously settled invoice.
      window.renderCreditBook?.();
      closeModal();
      alert("Customer Khata Book reset completed and verified. Your downloaded JSON backup is the recovery copy. Daily Ledger and ledger posting receipts were not changed.");
    }catch(error){
      console.error("Khata reset failed:",error);
      alert("Khata reset could not be verified. Do not repeat the reset. Keep your backup and contact support.");
    }finally{
      if(paused)window.resumeCloudSaves?.();
      button.textContent="Reset Khata";
      updateModal();
    }
  }
  window.addEventListener("credit-book-updated",updateModal);
  document.addEventListener("DOMContentLoaded",()=>{
    $("cbExportBackup")?.addEventListener("click",backup);
    $("cbKhataResetBackup")?.addEventListener("click",backup);
    $("cbResetKhata")?.addEventListener("click",openModal);
    $("cbKhataResetClose")?.addEventListener("click",closeModal);
    $("cbKhataResetCancel")?.addEventListener("click",closeModal);
    $("cbKhataResetPhrase")?.addEventListener("input",updateModal);
    $("cbKhataResetConfirm")?.addEventListener("click",reset);
  });
})();