/* =========================================================
   KHARCHASAATHI — CREDIT BOOK / KHATA
   Customer-wise credit ledger. Sales remain the source of
   truth; this module stores linked sale entries and manual
   legacy entries separately in the user's Firestore data.
========================================================= */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const money=v=>"₹"+(Number(v)||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normPhone=v=>{let d=String(v||"").replace(/\D/g,"");if(d.length>10&&d.startsWith("91"))d=d.slice(-10);if(d.length===11&&d.startsWith("0"))d=d.slice(1);return d;};
const today=()=>window.todayDate?window.todayDate():new Date().toISOString().slice(0,10);
const uid=()=>window.uid?window.uid("khata"):("khata_"+Math.random().toString(36).slice(2,10));
const entries=()=>Array.isArray(window.creditBookEntries)?window.creditBookEntries:(window.creditBookEntries=[]);
const save=()=>{window.cloudSaveDebounced?.("creditBookEntries",entries());window.dispatchEvent(new Event("credit-book-updated"));};
function customerIdFor(name,phone){
 const p=normPhone(phone), matches=[...new Set(entries().filter(x=>normPhone(x.phone)===p&&p).map(x=>x.customerId))];
 if(!matches.length)return uid();
 if(matches.length===1){
   const prior=entries().find(x=>x.customerId===matches[0]);
   if(String(prior?.customerName||"").trim().toLowerCase()===String(name||"").trim().toLowerCase()||!name)return matches[0];
   return confirm('ఈ ఫోన్ నంబర్ ఇప్పటికే "'+(prior?.customerName||"Customer")+'" ఖాతాలో ఉంది. "'+name+'" కూడా అదే కస్టమరా?\n\nOK = అదే కస్టమర్ ఖాతాలో జోడించు\nCancel = వేరే ఖాతా సృష్టించు')?matches[0]:uid();
 }
 const labels=matches.map(id=>{const e=entries().find(x=>x.customerId===id);return e?.customerName||"Customer";});
 const answer=prompt("ఈ ఫోన్ నంబర్‌కు ఒకటి కంటే ఎక్కువ ఖాతాలు ఉన్నాయి. సరైన కస్టమర్ నంబర్ ఎంచుకోండి:\n"+labels.map((n,i)=>(i+1)+". "+n).join("\n")+"\n0. కొత్త ఖాతా");
 const index=Number(answer)-1;
 return Number.isInteger(index)&&index>=0&&index<matches.length?matches[index]:uid();
}
function customerSummary(){
 const map=new Map();
 entries().forEach(e=>{
   if(!e||!e.customerId)return;
   let c=map.get(e.customerId);
   if(!c){c={id:e.customerId,name:e.customerName||"Unnamed customer",phone:e.phone||"",debit:0,paid:0,balance:0,oldest:"",count:0,entries:[]};map.set(e.customerId,c);}
   if(e.customerName)c.name=e.customerName;
   if(e.phone)c.phone=e.phone;
   c.entries.push(e);c.count++;
   if(e.kind==="payment"){}
   else {c.debit+=Number(e.amount)||0;c.paid+=Number(e.paidAmount)||0;if((Number(e.amount)||0)>(Number(e.paidAmount)||0)&&(!c.oldest||String(e.date)<c.oldest))c.oldest=e.date;}
 });
 return [...map.values()].map(c=>({...c,balance:Math.max(0,c.debit-c.paid)})).filter(c=>c.debit>0||c.entries.length);
}
function daysOld(date){if(!date)return 0;const d=new Date(date+"T00:00:00");return Math.max(0,Math.floor((new Date(today()+"T00:00:00")-d)/86400000));}
function addSale(sale){
 if(!sale||String(sale.status).toLowerCase()!=="credit")return true;
 if(entries().some(e=>e.saleId===sale.id))return true;
 const name=String(sale.customer||"").trim(),phone=normPhone(sale.phone);
 if(!name||phone.length!==10){alert("Credit sale కోసం కస్టమర్ పేరు మరియు సరైన 10 అంకెల మొబైల్ నంబర్ తప్పనిసరి.");return false;}
 const cid=customerIdFor(name,phone);
 entries().push({id:uid(),customerId:cid,customerName:name,phone,kind:"sale",source:"sale",saleId:sale.id,description:[sale.product||"Product",sale.type||"",sale.subcategory||""].filter(Boolean).join(" · "),date:sale.date||today(),time:sale.time||"",amount:Number(sale.total||sale.subtotal||0),paidAmount:Number(sale.creditPaidAmount||0),note:"Auto-added from credit sale",createdAt:Date.now()});
 sale.creditCustomerId=cid;
 save();return true;
}
function markSalePaid(saleId,mode){
 const sale=(window.sales||[]).find(s=>s.id===saleId);if(!sale)return false;
 let e=entries().find(x=>x.saleId===saleId);
 // Recover a missing linked book row safely when a legacy/older sale is cleared.
 if(!e){
   const name=String(sale.customer||"").trim(),phone=normPhone(sale.phone);
   if(!name||phone.length!==10)return false;
   const cid=sale.creditCustomerId||customerIdFor(name,phone);
   e={id:uid(),customerId:cid,customerName:name,phone,kind:"sale",source:"sale",saleId,description:[sale.product||"Product",sale.type||""].filter(Boolean).join(" · "),date:sale.date||today(),time:sale.time||"",amount:Number(sale.total||sale.subtotal||0),paidAmount:0,note:"Recovered from cleared credit sale",createdAt:Date.now()};
   entries().push(e);
 }
 const amount=Math.max(0,Number(e.amount)||Number(sale.total)||0);
 const wasAlreadySettled=(Number(e.paidAmount)||0)+0.001>=amount;
 const alreadyRecorded=entries().some(x=>x.kind==="payment"&&x.source==="sale-credit-collection"&&x.saleId===saleId);
 e.paidAmount=amount;e.lastPaymentDate=today();e.status="paid";
 sale.creditPaidAmount=amount;sale.creditBookSynced=true;
 // A customer-level payment row already documents khata collections; do not add
 // a second sale-level payment row when that same collection settles this sale.
 if(!wasAlreadySettled&&!alreadyRecorded){
   entries().push({id:uid(),customerId:e.customerId,customerName:e.customerName,phone:e.phone,kind:"payment",source:"sale-credit-collection",saleId,description:"Credit cleared — "+(sale.product||"Credit sale"),date:today(),time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),amount,note:mode||sale.paymentMode||"Cash",createdAt:Date.now()});
 }
 save();return true;
}
function notifyPendingCustomerBalances(paidCustomerId){
 const pending=customerSummary().filter(c=>c.balance>0).sort((a,b)=>b.balance-a.balance);
 if(!pending.length)return;
 const lines=pending.map(c=>"• "+c.name+" ("+c.phone+") — "+money(c.balance));
 const total=pending.reduce((sum,c)=>sum+c.balance,0);
 const title="ఇతర కస్టమర్ల పెండింగ్ బాకీలు";
 const message=title+"\n\n"+lines.join("\n")+"\n\nమొత్తం పెండింగ్: "+money(total);
 // Display a reminder only; never alter another customer's balance.
 alert(message);
}
function reconcileClearedSales(){
 let changed=false;
 (window.sales||[]).forEach(s=>{
   if(String(s.status).toLowerCase()==="paid"&&s.fromCredit&&s.id){
     const e=entries().find(x=>x.saleId===s.id);
     const paymentExists=entries().some(x=>x.kind==="payment"&&x.source==="sale-credit-collection"&&x.saleId===s.id);
     if(!e||Number(e.paidAmount||0)+0.001<Number(e.amount||s.total||0)||!paymentExists){
       if(markSalePaid(s.id,s.paymentMode||"Cash"))changed=true;
     }
   }
 });
 if(changed)save();
}
function addManual(){
 const name=$("cbManualName")?.value.trim(),phone=normPhone($("cbManualPhone")?.value),desc=$("cbManualDesc")?.value.trim(),amount=Number($("cbManualAmount")?.value),date=$("cbManualDate")?.value||today(),note=$("cbManualNote")?.value.trim()||"";
 if(!name||phone.length!==10||!desc||!Number.isFinite(amount)||amount<=0){alert("కస్టమర్ పేరు, సరైన 10 అంకెల నంబర్, వివరాలు, సరైన మొత్తం నమోదు చేయండి.");return;}
 const cid=customerIdFor(name,phone);
 entries().push({id:uid(),customerId:cid,customerName:name,phone,kind:"manual",source:"manual",description:desc,date,amount,paidAmount:0,note,createdAt:Date.now()});
 save();["cbManualName","cbManualPhone","cbManualDesc","cbManualAmount","cbManualNote"].forEach(id=>{if($(id))$(id).value="";});
 render();alert("పాత బకాయి ఖాతా బుక్‌లో నమోదు అయింది.");
}
function recordPayment(cid){
 const c=customerSummary().find(x=>x.id===cid);if(!c||c.balance<=0)return;
 const raw=prompt(c.name+" — మొత్తం బకాయి "+money(c.balance)+"\nఇప్పుడు అందుకున్న మొత్తం నమోదు చేయండి:");
 if(raw===null||raw.trim()==="")return;
 const amountRaw=Number(raw);if(!Number.isFinite(amountRaw)||amountRaw<=0||Math.abs(amountRaw*100-Math.round(amountRaw*100))>1e-7)return alert("చెల్లింపు మొత్తాన్ని రెండు దశాంశాల వరకు మాత్రమే నమోదు చేయండి.");const amount=Math.round(amountRaw*100)/100;if(amount>c.balance+0.001)return alert("చెల్లింపు మొత్తం బకాయి కంటే ఎక్కువ కాకూడదు.");
 const modeRaw=prompt("Payment mode: Cash / UPI","Cash");if(!modeRaw)return;
 const mode=modeRaw.trim().toLowerCase()==="upi"?"UPI":"Cash";
 let remaining=Math.round(amount*100)/100;
 const due=c.entries.filter(e=>e.kind!=="payment"&&(Number(e.amount)||0)>(Number(e.paidAmount)||0)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const settled=[];
 due.forEach(e=>{
   if(remaining<=0)return;
   const open=Math.max(0,(Number(e.amount)||0)-(Number(e.paidAmount)||0));
   const take=Math.min(open,remaining);
   e.paidAmount=Math.round(((Number(e.paidAmount)||0)+take)*100)/100;
   remaining=Math.round((remaining-take)*100)/100;
   if(e.saleId){const s=(window.sales||[]).find(x=>x.id===e.saleId);if(s){s.creditPaidAmount=e.paidAmount;if(e.paidAmount+0.001>=Number(e.amount)){s.status="Paid";s.fromCredit=true;s.paymentMode=mode;settled.push(s);}}}
 });
 entries().push({id:uid(),customerId:cid,customerName:c.name,phone:c.phone,kind:"payment",source:"payment",description:"Payment received",date:today(),time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),amount:amount,note:mode,createdAt:Date.now()});
 window.saveSales?.();save();
 if(typeof window.addCollectionEntry==="function")window.addCollectionEntry("Credit Book Payment",c.name+" — "+mode,amount,mode);
 // Recognise sale profit/investment/GST only when the linked credit sale is fully settled.
 settled.forEach(async s=>{
   if(!s.creditLedgerPosted&&typeof window.updateLedgerField==="function"){
     try{if(Number(s.profit||0)===0)s.profit=Number(s.subtotal??s.total)-Number(s.cost||0);
       if(s.profit)await window.updateLedgerField("salesProfit",s.profit);
       if(Number(s.cost)>0)await window.updateLedgerField("salesInvestmentReturn",Number(s.cost));
       if(Number(s.gstAmount)>0)await window.updateLedgerField("gstCollected",Number(s.gstAmount));
       s.creditLedgerPosted=true;
     }catch(err){console.warn("Credit Book ledger posting failed",err);}
   }
 });
 window.dispatchEvent(new Event("ledger-updated"));render();
 alert("చెల్లింపు నమోదు అయింది.");
 // After every credit-book collection, show all customers who still have a balance.
 notifyPendingCustomerBalances(cid);
}
function showCustomer(cid){
 const c=customerSummary().find(x=>x.id===cid);if(!c)return;
 const modal=$("cbCustomerModal"),body=$("cbCustomerDetails");if(!modal||!body)return;
 const rows=[...c.entries].sort((a,b)=>(String(a.date)+String(a.time||"")).localeCompare(String(b.date)+String(b.time||"")));
 body.innerHTML='<div class="cb-profile-head"><div><div class="cb-kicker">CUSTOMER KHATA</div><h3>'+esc(c.name)+'</h3><p>☎ '+esc(c.phone)+'</p></div><div class="cb-due">'+money(c.balance)+'<small>మిగిలిన బకాయి</small></div></div>'+
 '<div class="cb-ledger-paper"><div class="cb-paper-title">ఖాతా వివరాలు / ACCOUNT STATEMENT</div><div class="cb-paper-head"><span>తేదీ</span><span>వివరాలు</span><span>తీసుకున్నది</span><span>చెల్లించింది</span><span>బాకీ</span></div>'+
 rows.map(e=>{const debit=e.kind==="payment"?0:Number(e.amount)||0,pay=e.kind==="payment"?Number(e.amount)||0:0,paidOnEntry=Number(e.paidAmount)||0;return '<div class="cb-paper-row"><span>'+esc(e.date||"—")+'</span><span><b>'+esc(e.description||"Payment")+'</b><small>'+esc(e.note||e.source||"")+'</small></span><span>'+(debit?money(debit):"—")+'</span><span>'+(pay?money(pay):"—")+'</span><span>'+money(e.kind==="payment"?0:Math.max(0,debit-paidOnEntry))+'</span></div>';}).join("")+
 '</div><div class="cb-detail-actions"><button class="cb-btn cb-btn-primary" onclick="creditBookRecordPayment('+JSON.stringify(cid).replace(/"/g,"&quot;")+')">＋ చెల్లింపు నమోదు</button><button class="cb-btn" onclick="creditBookPrintCustomer('+JSON.stringify(cid).replace(/"/g,"&quot;")+')">ప్రింట్ / PDF</button></div>';
 modal.hidden=false;modal.setAttribute("aria-hidden","false");
}
function closeCustomer(){const m=$("cbCustomerModal");if(m){m.hidden=true;m.setAttribute("aria-hidden","true");}}
function render(){
 const root=$("creditBookPanel");if(!root)return;
 const customers=customerSummary(),total=customers.reduce((s,c)=>s+c.balance,0),overdue=customers.filter(c=>c.balance>0).length;
 const byBalance=[...customers].filter(c=>c.balance>0).sort((a,b)=>b.balance-a.balance).slice(0,5);
 const byAge=[...customers].filter(c=>c.balance>0).sort((a,b)=>daysOld(a.oldest)-daysOld(b.oldest)).reverse().slice(0,5);
 const maxBal=Math.max(1,...byBalance.map(c=>c.balance)),maxAge=Math.max(1,...byAge.map(c=>daysOld(c.oldest)));
 const search=($("cbSearch")?.value||"").toLowerCase(),filtered=customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(search)).sort((a,b)=>a.name.localeCompare(b.name));
 $("cbTotalDue").textContent=money(total);$("cbCustomerCount").textContent=String(customers.length);$("cbOverdueCount").textContent=String(overdue);
 $("cbBalanceBars").innerHTML=byBalance.length?byBalance.map(c=>'<div class="cb-bar-row"><span>'+esc(c.name)+'</span><div class="cb-track"><i style="width:'+Math.max(4,c.balance/maxBal*100)+'%"></i></div><b>'+money(c.balance)+'</b></div>').join(""):'<div class="cb-empty">ఇంకా బకాయిలు లేవు</div>';
 $("cbAgeBars").innerHTML=byAge.length?byAge.map(c=>'<div class="cb-bar-row cb-age-row"><span>'+esc(c.name)+'</span><div class="cb-track"><i style="width:'+Math.max(4,daysOld(c.oldest)/maxAge*100)+'%"></i></div><b>'+daysOld(c.oldest)+' రోజులు</b></div>').join(""):'<div class="cb-empty">పెండింగ్ ఖాతాలు లేవు</div>';
 $("cbCustomerRows").innerHTML=filtered.length?filtered.map((c,i)=>'<button class="cb-customer-row" onclick="creditBookOpenCustomer('+JSON.stringify(c.id).replace(/"/g,"&quot;")+')"><span class="cb-serial">'+(i+1)+'</span><span class="cb-customer-name"><b>'+esc(c.name)+'</b><small>☎ '+esc(c.phone||"నంబర్ లేదు")+' · '+c.count+' entries</small></span><span class="cb-balance">'+money(c.balance)+'<small>బకాయి</small></span><span class="cb-arrow">›</span></button>').join(""):'<div class="cb-empty">కస్టమర్ ఖాతాలు ఇంకా లేవు. క్రెడిట్ సేల్ ఆటోమేటిక్‌గా ఇక్కడ కనిపిస్తుంది లేదా పాత బకాయిని Manual Entry ద్వారా నమోదు చేయండి.</div>';
}
function printCustomer(cid){
 const c=customerSummary().find(x=>x.id===cid);if(!c)return;
 const rows=c.entries.map(e=>'<tr><td>'+esc(e.date)+'</td><td>'+esc(e.description||"Payment")+'</td><td>'+(e.kind==="payment"?"—":money(e.amount))+'</td><td>'+(e.kind==="payment"?money(e.amount):money(e.paidAmount))+'</td></tr>').join("");
 const w=window.open("","_blank");if(!w)return alert("Allow pop-ups to print this khata.");
 w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Khata - '+esc(c.name)+'</title><style>body{font:14px Arial;padding:28px;color:#172554}h1{color:#4338ca}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #c7d2fe;padding:10px;text-align:left}th{background:#eef2ff}.total{font-size:22px;color:#b91c1c;text-align:right;margin-top:20px}</style></head><body><h1>KHARCHASAATHI · ఖాతా బుక్</h1><h2>'+esc(c.name)+'</h2><p>'+esc(c.phone)+'</p><table><thead><tr><th>Date</th><th>Details</th><th>Credit</th><th>Paid</th></tr></thead><tbody>'+rows+'</tbody></table><div class="total">Balance Due: '+money(c.balance)+'</div><script>window.print()<\/script></body></html>');w.document.close();
}
function migrateLegacy(){
 let changed=false;
 (window.sales||[]).filter(s=>String(s.status).toLowerCase()==="credit"&&s.customer&&normPhone(s.phone).length===10).forEach(s=>{
   if(!entries().some(e=>e.saleId===s.id)){addSale(s);changed=true;}
 });
 if(changed)render();
}
window.creditBookAddSale=addSale;
window.creditBookMarkSalePaid=markSalePaid;
window.creditBookNotifyPendingBalances=notifyPendingCustomerBalances;
window.creditBookReconcileClearedSales=reconcileClearedSales;
window.creditBookOpenCustomer=showCustomer;
window.creditBookRecordPayment=recordPayment;
window.creditBookCloseCustomer=closeCustomer;
window.creditBookPrintCustomer=printCustomer;
window.renderCreditBook=render;
document.addEventListener("DOMContentLoaded",()=>{
 $("cbManualAdd")?.addEventListener("click",addManual);
 $("cbSearch")?.addEventListener("input",render);
 $("cbCustomerModal")?.addEventListener("click",e=>{if(e.target===$("cbCustomerModal"))closeCustomer();});
 $("cbManualDate").value=today();
 render();
});
window.addEventListener("cloud-data-loaded",()=>{if(!Array.isArray(window.creditBookEntries))window.creditBookEntries=[];migrateLegacy();reconcileClearedSales();render();});
window.addEventListener("credit-book-updated",render);
window.addEventListener("sales-updated",()=>{migrateLegacy();reconcileClearedSales();render();});
})();