/* Commit one shop action. No subscriptions, new collections or background repair.
 * Drafts are detached from the UI. Firestore can retry a callback after a
 * competing edit, so compare the original books again on every attempt.
 */
(function(){
"use strict";
const money=window.KSMoney;
const message="Could not confirm this entry. Reload and check the latest records before trying again.";
const busy="Another save is in progress. Wait for it to finish, then review the entry.";
const prop=key=>key==="withdrawals"?"__withdrawals":key;
const book=key=>window[prop(key)]||[];
const copy=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>{
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
};
// Loaded books may have display-only legacy defaults. Retain the original
// stored objects for untouched rows, including their exact original dates.
function matches(key,remote,local){
  if(equal(remote,local))return true;
  if(!remote||!local)return false;
  const row={...remote};
  if(key==="stock")window.normalizeStockBatch?.(row);
  const dates=key==="services"?["date_in","date_out"]:["date"];
  for(const k of dates){
    if(row[k]!==local[k] && typeof local[k]==="string" && typeof row[k]!=="object" &&
       window.toInternalIfNeeded?.(row[k])===local[k])row[k]=local[k];
  }
  return equal(row,local);
}
function draft(...keys){
  const user=window.auth?.currentUser,db=window.db,code=money.code,day=window.todayDate?.()||window.ledgerEngine.getDateKey();
  const active=()=>user && window.auth?.currentUser===user && db===window.db &&
    window.__cloudReady && !window.__cloudResetInProgress && code===money.code && (window.todayDate?.()||window.ledgerEngine.getDateKey())===day;
  if(!active()||!db?.runTransaction)throw Error(message);
  const root=db.collection("users").doc(user.uid);
  const before=Object.fromEntries(keys.map(k=>[k,copy(book(k))]));
  const values=copy(before);
  function collect(source,details,amount,mode,id,date=day){
    const row=window.makeCollectionEntry(source,details,amount,mode,id,date);
    if(!row||!id||values.collections.some(c=>c.idempotencyKey===id))throw Error(message);
    values.collections.unshift(row);
  }
  // Only append to a book or edit existing entries. Receipts are prepended.
  // No transaction here can remove history, even after an account reset.
  async function read(tx){
    const loaded=await Promise.all(keys.map(k=>tx.get(root.collection("data").doc(k))));
    if(!active())throw Error(message);
    return loaded.map((snap,i)=>{
      const key=keys[i],old=before[key];
      const remote=snap.exists?snap.data().value:[];
      if(!Array.isArray(remote)||old.length!==remote.length||
         remote.some((row,n)=>!matches(key,row,old[n])))throw Error(message);
      return remote;
    });
  }
  function write(tx,loaded,posting){
    if(!active())throw Error(message);
    const updates={};
    for(const [i,key] of keys.entries()){
      const old=before[key],rows=copy(values[key]);
      if(posting && key==="creditBookEntries"){
        const row=rows.find(e=>e.kind==="payment"&&e.paymentId===posting.id);
        if(!row)throw Error(message);
        Object.assign(row,{ledgerComponents:posting.components,ledgerPosted:true,
          ledgerPostingPending:false,ledgerPostedDate:posting.postedDate});
      }
      if(equal(rows,old))continue;
      if(rows.length<old.length)throw Error(message);
      const offset=["collections","withdrawals"].includes(key)?rows.length-old.length:0;
      for(const [n,prior] of old.entries()){
        const next=rows[n+offset];
        if(!next||next.id!==prior.id)throw Error(message);
        const saved={...loaded[i][n]};
        for(const k of Object.keys(next))if(!equal(prior[k],next[k]))saved[k]=next[k];
        rows[n+offset]=saved;
      }
      tx.set(root.collection("data").doc(key),{value:rows,updated:Date.now()},{merge:true});
      updates[key]=rows;
    }
    return updates;
  }
  async function save({delta={},payment,requireOpen=false,recovery=false}={}){
    if(window.__financialWrite || window.hasPendingShopWrites?.(keys))throw Error(busy);
    if(!active())throw Error(message);
    const run=async()=>{
      if(payment?.allocations?.length){
        const result=await window.postCreditPaymentToLedger({
          paymentId:payment.paymentId,paymentDate:payment.date,allocations:payment.allocations,
          bundle:{read,write,active,recovery}
        });
        if(!result?.updates)throw Error(message);
        return result;
      }
      return db.runTransaction(async tx=>{
        const loaded=await read(tx);
        const ref=root.collection("ledger").doc(day);
        const changes=Object.keys(delta).length>0;
        let ledger;
        if(changes||requireOpen){
          const snap=await tx.get(ref);
          if(!snap.exists || !active())throw Error(message);
          ledger=window.ledgerEngine.adjust(snap.data(),delta);
        }
        const updates=write(tx,loaded);
        if(changes)tx.set(ref,ledger,{merge:true});
        return {updates,ledger};
      });
    };
    const task=run();
    window.__financialWrite=task;
    try{
      const result=await task;
      if(!active())return false;
      // A listener may already have applied the commit, or a newer change.
      for(const [key,rows] of Object.entries(result.updates)){
        if(equal(copy(book(key)),before[key]))window[prop(key)]=rows;
      }
      if(result.ledger)window.ledgerEngine.accept(day,result.ledger);
      for(const name of ["renderStock","renderSales","renderCreditBook","renderCollection","runCollectionAnalytics","renderUniversalBar","renderWithdraw","__svcRefresh"]){
        try{window[name]?.();}catch(err){console.warn("Refresh the saved entry",name,err);}
      }
      for(const event of ["credit-book-updated","collections-updated","ledger-updated"])window.dispatchEvent(new Event(event));
      return true;
    }finally{
      if(window.__financialWrite===task)window.__financialWrite=null;
    }
  }
  return {values,collect,save,day};
}
async function sale(sale,stock,source,details){
  const paid=sale.status==="Paid";
  const job=draft("stock","sales",paid?"collections":"creditBookEntries");
  if(sale.date!==job.day || job.values.sales.some(s=>s.id===sale.id))throw Error(message);
  job.values.stock=stock;
  if(paid){
    job.collect(source,details,sale.total,sale.paymentMode,"paid-sale:"+sale.id);
    sale.collectionLogged=true;
    sale.ledgerPosted=true;
  }else if(!window.creditBookAddSale(sale,job.values.creditBookEntries))throw Error(message);
  job.values.sales.push(sale);
  return job.save({requireOpen:true,delta:paid?{
    salesProfit:sale.profit,salesInvestmentReturn:sale.cost,gstCollected:sale.gstAmount
  }:{}});
}
window.KSFinance=Object.freeze({draft,sale,message});
})();
