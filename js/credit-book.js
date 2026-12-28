/* =========================================================
   KHARCHASAATHI — CUSTOMER CREDIT KHATA BOOK
   Backward-compatible v1: keeps creditBookEntries as the
   source of persistence; pages and balances are derived.
========================================================= */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const PAGE_SIZE=12;
const paymentLocks=new Set();
const money=window.KSMoney.format;
const round=window.KSMoney.round;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normPhone=v=>{let d=String(v||"").replace(/\D/g,"");if(d.length>10&&d.startsWith("91"))d=d.slice(-10);if(d.length===11&&d.startsWith("0"))d=d.slice(1);return d;};
const today=()=>window.todayDate?window.todayDate():new Date().toISOString().slice(0,10);
function validDate(value){const m=String(value||"").match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/);if(!m)return false;const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3]);}
function cloudWritable(){return Boolean(window.auth?.currentUser&&window.__cloudReady);}
const uid=()=>window.uid?window.uid("khata"):("khata_"+Date.now().toString(36)+Math.random().toString(36).slice(2,8));
const entries=()=>Array.isArray(window.creditBookEntries)?window.creditBookEntries:(window.creditBookEntries=[]);
const save=()=>{window.cloudSaveDebounced?.("creditBookEntries",entries());window.dispatchEvent(new Event("credit-book-updated"));};
const dateLabel=v=>{if(!v)return "—";const p=String(v).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:String(v);};
function customerIdFor(name,phone){
 const p=normPhone(phone),matches=[...new Set(entries().filter(x=>normPhone(x.phone)===p&&p).map(x=>x.customerId))];
 if(!matches.length)return uid();
 if(matches.length===1){
  const prior=entries().find(x=>x.customerId===matches[0]);
  if(String(prior?.customerName||"").trim().toLowerCase()===String(name||"").trim().toLowerCase()||!name)return matches[0];
  return confirm('This phone number is already linked to "'+(prior?.customerName||"Customer")+' account. "'+name+'" the same customer?\n\nOK = use the existing account\nCancel = create a separate account')?matches[0]:uid();
 }
 const labels=matches.map(id=>{const e=entries().find(x=>x.customerId===id);return e?.customerName||"Customer";});
 const answer=prompt("More than one account uses this phone number. Choose an account:\n"+labels.map((n,i)=>(i+1)+". "+n).join("\n")+"\n0. Create a new account");
 const index=Number(answer)-1;
 return Number.isInteger(index)&&index>=0&&index<matches.length?matches[index]:uid();
}
function customerSummary(){
 const map=new Map();
 entries().forEach(e=>{
  if(!e||!e.customerId)return;
  let c=map.get(e.customerId);
  if(!c){c={id:e.customerId,name:e.customerName||"Unnamed customer",phone:e.phone||"",debit:0,paid:0,balance:0,oldest:"",lastDate:"",count:0,entries:[]};map.set(e.customerId,c);}
  if(e.customerName)c.name=e.customerName;if(e.phone)c.phone=e.phone;
  c.entries.push(e);c.count++;
  if(e.date&&(!c.lastDate||String(e.date)>c.lastDate))c.lastDate=String(e.date);
  if(e.kind!=="payment"&&e.kind!=="customer"){
   const amount=Math.max(0,Number(e.amount)||0),paid=Math.min(amount,Math.max(0,Number(e.paidAmount)||0));
   c.debit+=amount;c.paid+=paid;
   if(amount>paid&&(!c.oldest||String(e.date)<c.oldest))c.oldest=String(e.date);
  }
 });
 return [...map.values()].map(c=>({...c,debit:round(c.debit),paid:round(c.paid),balance:round(Math.max(0,c.debit-c.paid))})).filter(c=>c.entries.length);
}
function getCustomer(cid){return customerSummary().find(c=>c.id===cid);}
function daysOld(date){if(!date)return 0;const d=new Date(date+"T00:00:00");return Math.max(0,Math.floor((new Date(today()+"T00:00:00")-d)/86400000));}
function addSale(sale,book=entries()){
 if(!sale||String(sale.status).toLowerCase()!=="credit")return true;
 if(book.some(e=>e.saleId===sale.id))return false;
 const name=String(sale.customer||"").trim(),phone=normPhone(sale.phone);
 if(!name||phone.length!==10){alert("A credit sale requires a customer name and a valid 10-digit mobile number.");return false;}
 const cid=sale.creditCustomerId||customerIdFor(name,phone);
 book.push({id:uid(),customerId:cid,customerName:name,phone,currency:window.KSMoney.code,kind:"sale",source:"sale",saleId:sale.id,description:[sale.product||"Product",sale.type||"",sale.subcategory||""].filter(Boolean).join(" · "),date:sale.date||today(),time:sale.time||"",qty:Number(sale.qty)||0,amount:round(sale.total||sale.subtotal||0),paidAmount:round(sale.creditPaidAmount||0),note:"Auto-added from credit sale",createdAt:Date.now()});
 sale.creditCustomerId=cid;if(book===entries())save();return true;
}
function markSalePaid(saleId,mode,collectionAmount,paymentId,draft){
 const book=draft?.creditBookEntries||entries();
 const sale=(draft?.sales||window.sales||[]).find(s=>s.id===saleId);if(!sale)return false;
 const id=String(paymentId||("legacy-credit-clear:"+saleId));
 const duplicate=book.find(x=>x&&x.kind==="payment"&&(x.paymentId===id||x.id===id));
 if(duplicate){
  // Replaying a known reference cannot change a previously saved balance.
  return duplicate.saleId===saleId && (duplicate.currency??"INR")===window.KSMoney.code &&
    (collectionAmount===undefined || (window.KSMoney.valid(collectionAmount) && round(collectionAmount)===duplicate.amount)) &&
    (!duplicate.paymentMode || duplicate.paymentMode===(mode||sale.paymentMode||"Cash"));
 }
 let recovered=false;
 let e=book.find(x=>x.saleId===saleId && x.kind!=="payment");
 if(!e){
  const name=String(sale.customer||"").trim(),phone=normPhone(sale.phone);
  if(!name||phone.length!==10)return false;
  const cid=sale.creditCustomerId||customerIdFor(name,phone);
  e={id:uid(),customerId:cid,customerName:name,phone,currency:window.KSMoney.code,kind:"sale",source:"sale",saleId,description:[sale.product||"Product",sale.type||""].filter(Boolean).join(" · "),date:sale.date||today(),time:sale.time||"",qty:Number(sale.qty)||0,amount:round(sale.total||sale.subtotal||0),paidAmount:round(sale.creditPaidAmount||0),note:"Recovered from credit sale",createdAt:Date.now()};
  recovered=true;
 }
 const total=round(Number(e.amount)||Number(sale.total)||0);
 if((sale.currency??"INR")!==window.KSMoney.code || (e.currency??"INR")!==window.KSMoney.code ||
    !window.KSMoney.valid(total) || total<=0 || round(sale.total)!==total)return false;
 if(paymentId===undefined){
  const legacyRows=book.filter(x=>x&&x.kind==="payment"&&x.source==="sale-credit-collection"&&x.saleId===saleId);
  if(legacyRows.length){
   if(recovered)book.push(e);
   const recorded=round(legacyRows.reduce((sum,x)=>sum+(Number(x.amount)||0),0));
   e.paidAmount=Math.min(total,Math.max(Number(e.paidAmount)||0,recorded));
   sale.creditPaidAmount=e.paidAmount;sale.creditBookSynced=true;sale.fromCredit=true;
   sale.status=e.paidAmount>=total?"Paid":"Credit";
   if(!draft)save();return true;
  }
 }
 if(draft&&((sale.creditCustomerId&&e.customerId!==sale.creditCustomerId)||
    (sale.creditPaidAmount!=null && round(sale.creditPaidAmount)!==round(e.paidAmount||0))||
    book.some(r=>r!==e&&r.kind!=="payment"&&r.saleId===saleId)))return false;
 const paidBefore=Math.min(total,Math.max(Number(e.paidAmount)||0,Number(sale.creditPaidAmount)||0));
 const outstanding=round(total-paidBefore);
 if(collectionAmount!==undefined&&!window.KSMoney.valid(collectionAmount))return false;
 const amount=collectionAmount===undefined?outstanding:round(collectionAmount);
 if(amount<=0||amount>outstanding)return false;
 if(recovered)book.push(e);
 const nextPaid=round(Math.min(total,paidBefore+amount));
 e.paidAmount=nextPaid;e.lastPaymentDate=today();e.status=nextPaid>=total?"paid":"partial";
 sale.creditPaidAmount=nextPaid;sale.creditBookSynced=true;sale.fromCredit=true;
 sale.status=nextPaid>=total?"Paid":"Credit";
 sale.paymentMode=mode||sale.paymentMode||"Cash";
 book.push({id,paymentId:id,customerId:e.customerId,customerName:e.customerName,phone:e.phone,currency:window.KSMoney.code,kind:"payment",source:"sale-credit-collection",saleId,description:"Credit sale payment — "+(sale.product||"Sale"),date:today(),time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),amount,note:mode||sale.paymentMode||"Cash",paymentMode:mode||sale.paymentMode||"Cash",allocations:[{saleId,amount,priorPaid:paidBefore}],accountingPostingVersion:paymentId===undefined?0:1,ledgerPosted:false,createdAt:Date.now()});
 if(!draft)save();return true;
}
function notifyPendingCustomerBalances(paidCustomerId){
 const pending=customerSummary().filter(c=>c.balance>0&&c.id!==paidCustomerId).sort((a,b)=>String(a.oldest||"9999").localeCompare(String(b.oldest||"9999")));
 if(!pending.length)return;
 const lines=pending.map(c=>"• "+c.name+" ("+c.phone+") — "+money(c.balance));
 const total=pending.reduce((sum,c)=>sum+c.balance,0);
 alert("Other customers’ pending balances\n\n"+lines.join("\n")+"\n\nTotal pending: "+money(total));
}
function reconcileClearedSales(){
 // A paid historical invoice is not evidence of a new payment. In particular,
 // reloading after a dedicated reset must never recreate the customer's book.
 const book=entries();
 return (window.sales||[]).filter(s=>{
  if(!s?.fromCredit||String(s.status).toLowerCase()!=="paid")return false;
  const debit=book.find(e=>e.kind!=="payment"&&e.saleId===s.id);
  return debit && round(debit.paidAmount||0)<round(debit.amount);
 });
}
async function addCustomer(name,phone){
 if(!cloudWritable()){alert("Cloud connection is not ready. No customer account was saved. Please wait and try again.");return;}
 name=String(name||"").trim();phone=normPhone(phone);
 if(name.length<2||phone.length!==10){alert("Enter a customer name and a valid 10-digit mobile number.");return;}
 const cid=customerIdFor(name,phone);
 const existing=entries().find(e=>e.customerId===cid);
 if(existing){closeAction();showCustomer(cid);return;}
 const draft=window.KSFinance.draft("creditBookEntries");
 draft.values.creditBookEntries.push({id:uid(),customerId:cid,customerName:name,phone,currency:window.KSMoney.code,kind:"customer",source:"manual-customer",description:"Customer account created",date:today(),amount:0,paidAmount:0,createdAt:Date.now()});
 if(await draft.save()){closeAction();render();showCustomer(cid);}
}
async function addCreditLines(cid,form){
 if(!cloudWritable()){alert("Cloud connection is not ready. No credit entry was saved. Please wait and try again.");return;}
 const c=getCustomer(cid);if(!c)return;
 const date=form.querySelector('[name="creditDate"]')?.value||today();
 if(!validDate(date)||date>today()){alert("Enter a valid credit entry date.");return;}
 const note=String(form.querySelector('[name="creditNote"]')?.value||"").trim();
 const lines=[...form.querySelectorAll("[data-cb-line]")].map(row=>({
  description:String(row.querySelector('[name="description"]')?.value||"").trim(),
  qty:Number(row.querySelector('[name="qty"]')?.value)||0,
  amount:Number(row.querySelector('[name="amount"]')?.value)
 }));
 if(!lines.length){alert("Enter at least one item description and a valid amount.");return;}
 if(lines.some(x=>!x.description||!Number.isFinite(x.amount)||!window.KSMoney.valid(x.amount)||x.amount<=0||!Number.isFinite(x.qty)||x.qty<0)){alert("Enter a valid non-negative quantity and positive amount for every item.");return;}
 const draft=window.KSFinance.draft("creditBookEntries");
 lines.forEach(line=>draft.values.creditBookEntries.push({id:uid(),customerId:cid,customerName:c.name,phone:c.phone,currency:window.KSMoney.code,kind:"manual",source:"manual",description:line.description,date,qty:line.qty||0,amount:line.amount,paidAmount:0,note,createdAt:Date.now()}));
 if(await draft.save()){closeAction();showCustomer(cid);render();}
}
async function editManualEntry(entryId,form){
 if(!cloudWritable()){alert("Cloud connection is not ready. No changes were saved. Please wait and try again.");return;}
 const draft=window.KSFinance.draft("creditBookEntries");
 const e=draft.values.creditBookEntries.find(x=>x.id===entryId&&x.kind==="manual"&&!x.saleId);if(!e)return;
 const description=String(form.querySelector('[name="description"]')?.value||"").trim();
 const date=form.querySelector('[name="creditDate"]')?.value||"";
 const amount=Number(form.querySelector('[name="amount"]')?.value);
 const qty=Number(form.querySelector('[name="qty"]')?.value)||0;
 if(!description||!validDate(date)||date>today()||(e.lastPaymentDate&&date>e.lastPaymentDate)||!Number.isFinite(amount)||!window.KSMoney.valid(amount)||amount<=0||!Number.isFinite(qty)||qty<0){alert("Enter a valid date, description, quantity and positive amount.");return;}
 if(amount<(Number(e.paidAmount)||0)){alert("The revised amount cannot be less than the amount already paid. Review the payment record first.");return;}
 e.description=description;e.date=date;e.amount=amount;e.qty=qty;e.updatedAt=Date.now();
 if(await draft.save()){closeAction();showCustomer(e.customerId);render();}
}
async function allocatePayment(cid,amount,date,mode,note){
 const lockKey=String(cid||"");
 if(!lockKey||paymentLocks.has(lockKey))return false;
 paymentLocks.add(lockKey);
 const submitButton=$("cbActionContent")?.querySelector('button[type="submit"]');
 const originalLabel=submitButton?.textContent||"Save Payment";
 if(submitButton){submitButton.disabled=true;submitButton.textContent="Saving…";}
 try{
  const c=getCustomer(cid);if(!c||c.balance<=0)return false;
  if(!window.KSMoney.valid(amount)){alert("Invalid payment amount.");return false;}
  amount=round(amount);
  if(!Number.isFinite(amount)||!window.KSMoney.valid(amount)||amount<=0||amount>c.balance){alert("Payment cannot exceed the current outstanding balance.");return false;}
  if(!validDate(date)){alert("Enter a valid payment date.");return false;}
  if(!["Cash","UPI"].includes(mode)){alert("Choose Cash or UPI.");return false;}
  if(!window.auth?.currentUser||!window.__cloudReady){alert("Cloud connection is not ready. No payment was recorded.");return false;}
  if(date>today()){alert("A payment cannot be in the future.");return false;}
  const draft=window.KSFinance.draft("creditBookEntries","sales","collections");
  const book=draft.values.creditBookEntries;
  const paymentId=uid(),allocations=[];
  if(!paymentId||book.some(e=>e&&(e.paymentId===paymentId||e.id===paymentId))){
   alert("This payment reference is already in use. Refresh and check the receipt.");return false;
  }
  let remaining=amount;
  const due=book.filter(e=>e.customerId===cid&&e.kind!=="payment"&&e.kind!=="customer"&&(Number(e.amount)||0)>(Number(e.paidAmount)||0)).sort((a,b)=>String(a.date).localeCompare(String(b.date))||Number(a.createdAt||0)-Number(b.createdAt||0));
  const allocatable=round(due.reduce((sum,e)=>sum+Math.max(0,(Number(e.amount)||0)-(Number(e.paidAmount)||0)),0));
  if(amount>allocatable){alert("Payment exceeds the allocatable outstanding balance. No records were changed.");return false;}
  // Plan all debits first. A missing sale late in the allocation must leave earlier balances untouched.
  const changes=[],seen=new Set();
  const inconsistent=()=>{alert("Payment details changed. Refresh and check the linked sales before collecting.");return false;};
  for(const e of due){
   if(remaining<=0)break;
   if(e.date&&e.date>date)return inconsistent();
   if((e.currency??"INR")!==window.KSMoney.code || !window.KSMoney.valid(e.amount) ||
      !window.KSMoney.valid(e.paidAmount??0) || Number(e.paidAmount??0)<0)return inconsistent();
   const priorPaid=round(e.paidAmount??0),open=round(Number(e.amount)-priorPaid);
   const take=Math.min(open,remaining);
   if(take<=0)return inconsistent();
   let sale;
   if(e.saleId){
    sale=draft.values.sales.find(s=>s.id===e.saleId);
    if(!sale || String(sale.status).toLowerCase()!=="credit" || seen.has(e.saleId) || (sale.currency??"INR")!==window.KSMoney.code ||
       !window.KSMoney.valid(sale.total) || round(sale.total)!==round(e.amount) ||
       (sale.creditPaidAmount!=null && round(sale.creditPaidAmount)!==priorPaid) ||
       (sale.creditCustomerId && sale.creditCustomerId!==cid))return inconsistent();
    seen.add(e.saleId);
    allocations.push({saleId:e.saleId,amount:take,priorPaid});
   }else if(e.kind==="sale")return inconsistent();
   changes.push({e,sale,next:round(priorPaid+take)});
   remaining=round(remaining-take);
  }
  if(remaining!==0)return inconsistent();
  for(const {e,sale,next} of changes){
   e.paidAmount=next;e.lastPaymentDate=date;
   if(sale){
    sale.creditPaidAmount=next;sale.fromCredit=true;
    sale.status=next>=Number(e.amount)?"Paid":"Credit";
    if(sale.status==="Paid" && sale.cost!=null){
      sale.profit=round(Number(sale.subtotal??(sale.total-(sale.gstAmount||0)))-Number(sale.cost));
    }
    sale.paymentMode=mode;sale.creditBookSynced=true;

   }
  }
  const paymentEntry={id:paymentId,paymentId,customerId:cid,customerName:c.name,phone:c.phone,currency:window.KSMoney.code,kind:"payment",source:"payment",description:"Payment received",date,time:new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),amount,note:mode+(note?" · "+note:""),paymentMode:mode,allocations,accountingPostingVersion:1,ledgerPosted:false,createdAt:Date.now()};
  book.push(paymentEntry);
  draft.collect("Credit Book Payment",c.name+" — "+mode,amount,mode,paymentId,date);
  if(!await draft.save({payment:paymentEntry}))return false;
  closeAction();showCustomer(cid);render();
  alert("Payment recorded.");
  notifyPendingCustomerBalances(cid);
  return true;
 }catch(error){
  alert("Payment not confirmed. Reload the shop and check the receipt before retrying.");
  return false;
 }finally{
  paymentLocks.delete(lockKey);
  if(submitButton){submitButton.disabled=false;submitButton.textContent=originalLabel;}
 }
}
function statementEvents(c){
 const debit=c.entries.filter(e=>e.kind!=="payment"&&e.kind!=="customer"&&(Number(e.amount)||0)>0).map(e=>({type:"debit",date:e.date||"",time:e.time||"",amount:round(e.amount),description:e.description||"Credit entry",qty:Number(e.qty)||0,entry:e,createdAt:Number(e.createdAt)||0}));
 const targetPaid=round(debit.reduce((s,x)=>s+Math.min(x.amount,Math.max(0,Number(x.entry.paidAmount)||0)),0));
 let remaining=targetPaid;
 const paymentRows=c.entries.filter(e=>e.kind==="payment").sort((a,b)=>String(a.date||"").localeCompare(String(b.date||""))||String(a.time||"").localeCompare(String(b.time||""))||Number(a.createdAt||0)-Number(b.createdAt||0));
 const payments=[];
 paymentRows.forEach(e=>{
  const amount=Math.min(Math.max(0,Number(e.amount)||0),remaining);
  if(amount>0){payments.push({type:"payment",date:e.date||"",time:e.time||"",amount:round(amount),description:e.description||"Payment received",entry:e,createdAt:Number(e.createdAt)||0});remaining=round(remaining-amount);}
 });
 if(remaining>0){
  const lastDate=paymentRows.reduce((d,e)=>String(e.date||"")>d?String(e.date):d,"")||c.entries.reduce((d,e)=>String(e.lastPaymentDate||e.date||"")>d?String(e.lastPaymentDate||e.date):d,"");
  payments.push({type:"payment",date:lastDate||today(),time:"",amount:remaining,description:"Legacy payment — previous record",entry:null,createdAt:Number.MAX_SAFE_INTEGER});
 }
 // Manual entries have no time string. When timestamps are available,
 // preserve the actual entry order instead of sorting by a 12-hour label.
 return [...debit,...payments].sort((a,b)=>
   String(a.date).localeCompare(String(b.date)) ||
   (a.createdAt||0)-(b.createdAt||0) ||
   String(a.time).localeCompare(String(b.time)) ||
   Number(a.type==="payment")-Number(b.type==="payment"));

}
function buildCustomerPages(c){
 const events=statementEvents(c),pages=[];let balance=0;
 for(let i=0;i<events.length;i+=PAGE_SIZE){
  const group=events.slice(i,i+PAGE_SIZE),opening=round(balance);let credit=0,paid=0;
  const rows=group.map(ev=>{
   if(ev.type==="debit"){credit=round(credit+ev.amount);balance=round(balance+ev.amount);}
   else{paid=round(paid+ev.amount);balance=round(balance-ev.amount);}
   return {...ev,runningBalance:round(balance)};
  });
  pages.push({number:pages.length+1,opening,credit,paid,closing:round(balance),rows});
 }
 return pages.length?pages:[{number:1,opening:0,credit:0,paid:0,closing:0,rows:[]}];
}
function openAction(html){
 const modal=$("cbActionModal"),content=$("cbActionContent");if(!modal||!content)return;
 content.innerHTML=html;modal.hidden=false;modal.setAttribute("aria-hidden","false");
}
function closeAction(){const m=$("cbActionModal");if(m){m.hidden=true;m.setAttribute("aria-hidden","true");}}
function openCustomerForm(){
 openAction('<form id="cbCustomerForm" class="cb-action-form"><div class="cb-action-head"><div><span class="cb-kicker">NEW ACCOUNT</span><h3>Add Customer</h3><p>Enter the customer details to create an independent ledger account.</p></div><button type="button" class="cb-icon-close" data-action="close-action">×</button></div><label>Customer Name<input name="name" maxlength="100" required placeholder="Full name"></label><label>Mobile Number<input name="phone" maxlength="15" inputmode="tel" required placeholder="10-digit number"></label><div class="cb-form-actions"><button type="button" class="cb-btn" data-action="close-action">Cancel</button><button class="cb-btn cb-btn-primary" type="submit">Save Customer</button></div></form>');
}
function openCreditForm(cid){
 const c=getCustomer(cid);if(!c)return;
 openAction('<form id="cbCreditForm" data-customer="'+esc(cid)+'" class="cb-action-form"><div class="cb-action-head"><div><span class="cb-kicker">NEW CREDIT ENTRY</span><h3>Add Credit / Previous Balance</h3><p>'+esc(c.name)+' · '+esc(c.phone)+'</p></div><button type="button" class="cb-icon-close" data-action="close-action">×</button></div><label>Entry Date<input type="date" name="creditDate" value="'+today()+'" required></label><div class="cb-lines-head"><b>Items / Details</b><button type="button" class="cb-btn cb-btn-small" data-action="add-line">＋ Add Another Item</button></div><div id="cbCreditLines">'+creditLineMarkup()+'</div><label>Note (optional)<input name="creditNote" maxlength="240" placeholder="Previous balance / transaction details"></label><div class="cb-form-actions"><button type="button" class="cb-btn" data-action="close-action">Cancel</button><button class="cb-btn cb-btn-primary" type="submit">Save Credit Entry</button></div></form>');
}
function creditLineMarkup(){return '<div class="cb-credit-line" data-cb-line><label>Item / Description<input name="description" maxlength="160" required placeholder="Product / Service"></label><div class="cb-line-bottom"><label>Qty (optional)<input name="qty" type="number" min="0" step="0.01" placeholder="1"></label><label>Amount ({currency})<input name="amount" type="number" min="'+window.KSMoney.step+'" step="'+window.KSMoney.step+'" required placeholder="'+window.KSMoney.fixed(0)+'"></label><button type="button" class="cb-remove-line" data-action="remove-line" aria-label="Remove line">×</button></div></div>';}
function openPaymentForm(cid){
 const c=getCustomer(cid);if(!c||c.balance<=0){alert("This customer has no outstanding balance.");return;}
 openAction('<form id="cbPaymentForm" data-customer="'+esc(cid)+'" class="cb-action-form"><div class="cb-action-head"><div><span class="cb-kicker">RECEIVE PAYMENT</span><h3>Record Payment</h3><p>'+esc(c.name)+' · '+esc(c.phone)+'</p></div><button type="button" class="cb-icon-close" data-action="close-action">×</button></div><div class="cb-payment-due"><small>Current Outstanding</small><b>'+money(c.balance)+'</b></div><label>Payment Date<input type="date" name="paymentDate" value="'+today()+'" required></label><label>Amount Received ({currency})<input name="amount" type="number" min="'+window.KSMoney.step+'" max="'+c.balance+'" step="'+window.KSMoney.step+'" required placeholder="'+window.KSMoney.fixed(0)+'"></label><label>Payment Method<select name="mode"><option value="Cash">Cash</option><option value="UPI">UPI</option></select></label><label>Note / Reference (optional)<input name="note" maxlength="160" placeholder="UPI reference / note"></label><div class="cb-form-actions"><button type="button" class="cb-btn" data-action="close-action">Cancel</button><button class="cb-btn cb-btn-primary" type="submit">Save Payment</button></div></form>');
}
function openEditForm(entryId){
 const e=entries().find(x=>x.id===entryId&&x.kind==="manual"&&!x.saleId);if(!e)return;
 openAction('<form id="cbEditForm" data-entry="'+esc(entryId)+'" class="cb-action-form"><div class="cb-action-head"><div><span class="cb-kicker">EDIT HISTORICAL ENTRY</span><h3>Edit Historical Entry</h3><p>All page balances will be recalculated automatically after saving.</p></div><button type="button" class="cb-icon-close" data-action="close-action">×</button></div><label>Date<input type="date" name="creditDate" value="'+esc(e.date||today())+'" required></label><label>Item / Description<input name="description" maxlength="160" value="'+esc(e.description||"")+'" required></label><label>Quantity<input name="qty" type="number" min="0" step="0.01" value="'+(Number(e.qty)||"")+'"></label><label>Amount ({currency})<input name="amount" type="number" min="'+window.KSMoney.step+'" step="'+window.KSMoney.step+'" value="'+window.KSMoney.fixed(e.amount)+'" required></label><div class="cb-form-actions"><button type="button" class="cb-btn" data-action="close-action">Cancel</button><button class="cb-btn cb-btn-primary" type="submit">Save Changes</button></div></form>');
}
function showCustomer(cid){
 const c=getCustomer(cid);if(!c)return;
 const modal=$("cbCustomerModal"),body=$("cbCustomerDetails");if(!modal||!body)return;
 const pages=buildCustomerPages(c);
 body.innerHTML='<div class="cb-profile-head"><div><div class="cb-kicker">CUSTOMER KHATA</div><h3>'+esc(c.name)+'</h3><p>☎ '+esc(c.phone)+'</p><small>Last transaction: '+dateLabel(c.lastDate)+'</small></div><div class="cb-due">'+money(c.balance)+'<small>Current Outstanding</small></div></div><div class="cb-detail-toolbar"><button class="cb-btn cb-btn-primary" data-action="add-credit" data-customer="'+esc(cid)+'">＋ Add Credit</button><button class="cb-btn" data-action="record-payment" data-customer="'+esc(cid)+'">Record Payment</button><button class="cb-btn" data-action="print-customer" data-customer="'+esc(cid)+'">🖨️ Print / PDF</button></div><div class="cb-pages">'+pages.map(page=>'<article class="cb-page"><div class="cb-page-heading"><b>Customer Ledger · PAGE '+page.number+'</b><span>Page '+page.number+'</span></div><div class="cb-page-opening">Opening Balance <b>'+money(page.opening)+'</b></div><div class="cb-ledger-scroll"><table class="cb-ledger-table"><thead><tr><th>Date</th><th>Details</th><th>Credit (+)</th><th>Payment (−)</th><th>Balance</th><th></th></tr></thead><tbody>'+page.rows.map(row=>'<tr><td>'+dateLabel(row.date)+'</td><td><b>'+esc(row.description)+'</b>'+(row.qty?'<small>Qty: '+row.qty+'</small>':'')+(row.entry?.note?'<small>'+esc(row.entry.note)+'</small>':'')+'</td><td class="cb-debit">'+(row.type==="debit"?money(row.amount):"—")+'</td><td class="cb-credit">'+(row.type==="payment"?money(row.amount):"—")+'</td><td><b>'+money(row.runningBalance)+'</b></td><td>'+(row.type==="debit"&&row.entry?.kind==="manual"&&!row.entry?.saleId?'<button class="cb-edit-entry" data-action="edit-entry" data-entry="'+esc(row.entry.id)+'" aria-label="Edit entry">✎</button>':'')+'</td></tr>').join("")+'</tbody></table></div><div class="cb-page-totals"><span>Page Credit <b>'+money(page.credit)+'</b></span><span>Page Payments <b>'+money(page.paid)+'</b></span><span>Closing Balance <b>'+money(page.closing)+'</b></span></div></article>').join("")+'</div><p class="cb-ledger-note">Edit Sales-linked entries in the Sales module. Manual and historical entries can be edited here. Page opening and closing balances are recalculated automatically.</p>';
 modal.hidden=false;modal.setAttribute("aria-hidden","false");
}
function closeCustomer(){const m=$("cbCustomerModal");if(m){m.hidden=true;m.setAttribute("aria-hidden","true");}}
function render(){
 const root=$("creditBookPanel");if(!root)return;
 const notice=$("cbLinkReview");
 if(notice){
  const missing=unlinkedSales(),mismatch=reconcileClearedSales();
  notice.hidden=!missing.length&&!mismatch.length;
  notice.textContent=[missing.length?missing.length+" earlier credit sale(s) are outside these totals. Review them in Sales before collecting.":"",
    mismatch.length?mismatch.length+" settled invoice(s) have an unmatched customer balance. Check the original receipts before collecting.":""].filter(Boolean).join(" ");
 }
 const customers=customerSummary(),total=round(customers.reduce((s,c)=>s+c.balance,0)),pending=customers.filter(c=>c.balance>0).length;
 const due=$("cbTotalDue"),count=$("cbCustomerCount"),overdue=$("cbOverdueCount");
 if(due)due.textContent=money(total);if(count)count.textContent=String(customers.length);if(overdue)overdue.textContent=String(pending);
 const search=String($("cbSearch")?.value||"").trim().toLowerCase();
 const filtered=customers.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(search)).sort((a,b)=>a.name.localeCompare(b.name));
 const list=$("cbCustomerRows");
 if(list)list.innerHTML=filtered.length?filtered.map((c,i)=>'<button class="cb-customer-row" data-action="open-customer" data-customer="'+esc(c.id)+'"><span class="cb-serial">'+(i+1)+'</span><span class="cb-customer-name"><b>'+esc(c.name)+'</b><small>☎ '+esc(c.phone||"No phone number")+' · Last transaction '+dateLabel(c.lastDate)+'</small><small>Total credit '+money(c.debit)+' · Paid '+money(c.paid)+'</small></span><span class="cb-balance">'+money(c.balance)+'<small>Outstanding</small></span><span class="cb-arrow">›</span></button>').join(""):'<div class="cb-empty">No customer accounts yet. Add a customer, then enter an opening balance or a new credit entry.</div>';
}
function printCustomer(cid){
 const c=getCustomer(cid);if(!c)return;
 const pages=buildCustomerPages(c);
 const pageHtml=pages.map(p=>'<section class="page"><h3>Customer Ledger · Page '+p.number+'</h3><p>Opening Balance: '+money(p.opening)+'</p><table><thead><tr><th>Date</th><th>Details / Reference</th><th>Credit</th><th>Payment</th><th>Balance</th></tr></thead><tbody>'+p.rows.map(r=>{const meta=r.entry?[r.type==="payment"&&r.entry.paymentMode?"Mode: "+r.entry.paymentMode:"",r.entry.note||""].filter(Boolean).join(" · "):"";return '<tr><td>'+dateLabel(r.date)+'</td><td>'+esc(r.description)+(r.qty?' · Qty '+r.qty:"")+(meta?'<small>'+esc(meta)+'</small>':"")+"</td><td>"+(r.type==="debit"?money(r.amount):"—")+"</td><td>"+(r.type==="payment"?money(r.amount):"—")+"</td><td>"+money(r.runningBalance)+"</td></tr>";}).join("")+'</tbody></table><p class="closing">Page Credit: '+money(p.credit)+' | Payments: '+money(p.paid)+' | Closing Balance: '+money(p.closing)+'</p></section>').join("");
 const business=window.ksBusinessProfile||{};
 const businessName=business.businessName||business.name||"KHARCHASAATHI";
 const businessMeta=[business.address,business.location,business.phone,business.email,business.gstin?"Tax ID: "+business.gstin:""].filter(Boolean).map(esc).join("<br>");
 const w=window.open("","_blank");if(!w){alert("Allow browser pop-ups to print or save as PDF.");return;}
 w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Khata - '+esc(c.name)+'</title><style>body{font:13px Arial,sans-serif;color:#172033;padding:22px}h1{margin:0;color:#3730a3}.meta{margin:8px 0 20px;line-height:1.6}.page{page-break-after:always;margin-bottom:24px}.page:last-of-type{page-break-after:auto}h3{background:#eef2ff;padding:10px;border:1px solid #c7d2fe}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;vertical-align:top}th{background:#f1f5f9}.closing{text-align:right;font-weight:bold;margin-top:12px}.grand{font-size:18px;text-align:right;font-weight:bold;color:#991b1b}@media print{body{padding:0}.page:not(:last-of-type){break-after:page}}</style></head><body><h1>'+esc(businessName)+' · Customer Khata Book</h1><div class="meta">'+businessMeta+'<br><b>Customer:</b> '+esc(c.name)+'<br><b>Mobile:</b> '+esc(c.phone)+'<br><b>Generated:</b> '+dateLabel(today())+'</div>'+pageHtml+'<p class="grand">Total Outstanding: '+money(c.balance)+'</p><script>window.onload=()=>window.print()<\\/script></body></html>');
 w.document.close();
}
function unlinkedSales(){
 const linked=new Set(entries().filter(e=>e.kind!=="payment").map(e=>e.saleId));
 return (window.sales||[]).filter(s=>String(s.status).toLowerCase()==="credit" &&
   s.id && !linked.has(s.id) && Number(s.total)>Number(s.creditPaidAmount||0));
}
function handleActionClick(event){
 const button=event.target.closest("[data-action]");if(!button)return;
 const action=button.dataset.action,cid=button.dataset.customer;
 if(action==="close-action")closeAction();
 if(action==="open-customer")showCustomer(cid);
 if(action==="add-credit")openCreditForm(cid);
 if(action==="record-payment")openPaymentForm(cid);
 if(action==="print-customer")printCustomer(cid);
 if(action==="edit-entry")openEditForm(button.dataset.entry);
 if(action==="add-line")$("cbCreditLines")?.insertAdjacentHTML("beforeend",creditLineMarkup());
 if(action==="remove-line"){const lines=$$("cbCreditLines");if(lines?.children.length>1)button.closest("[data-cb-line]")?.remove();}
}
function $$(id){return $(id);}
function init(){
 $("cbSearch")?.addEventListener("input",render);
 $("cbAddCustomer")?.addEventListener("click",openCustomerForm);
 $("cbCustomerModal")?.addEventListener("click",e=>{if(e.target===$("cbCustomerModal"))closeCustomer();handleActionClick(e);});
 $("creditBookPanel")?.addEventListener("click",handleActionClick);
 $("cbActionModal")?.addEventListener("click",e=>{if(e.target===$("cbActionModal"))closeAction();handleActionClick(e);});
 $("cbActionContent")?.addEventListener("submit",async e=>{
  e.preventDefault();const form=e.target;
  try{
  if(form.id==="cbCustomerForm")await addCustomer(form.elements.name.value,form.elements.phone.value);
  if(form.id==="cbCreditForm")await addCreditLines(form.dataset.customer,form);
  if(form.id==="cbPaymentForm")await allocatePayment(form.dataset.customer,form.elements.amount.value,form.elements.paymentDate.value,form.elements.mode.value,form.elements.note.value.trim());
  if(form.id==="cbEditForm")await editManualEntry(form.dataset.entry,form);
  }catch(err){alert(window.KSFinance.message);}
 });
 $("cbManualDate")&&($("cbManualDate").value=today());
 render();
}
window.creditBookAddSale=addSale;
window.creditBookMarkSalePaid=markSalePaid;
window.creditBookNotifyPendingBalances=notifyPendingCustomerBalances;
window.creditBookReconcileClearedSales=reconcileClearedSales;
window.creditBookOpenCustomer=showCustomer;
window.creditBookRecordPayment=cid=>openPaymentForm(cid);
window.creditBookCloseCustomer=closeCustomer;
window.creditBookPrintCustomer=printCustomer;
window.renderCreditBook=render;
document.addEventListener("DOMContentLoaded",init);
window.addEventListener("cloud-data-loaded",()=>{if(!Array.isArray(window.creditBookEntries))window.creditBookEntries=[];render();});
window.addEventListener("credit-book-updated",render);
// Separate realtime snapshots may arrive in either order. Never synthesize
// a debit or payment while the companion book still shows an earlier version.
window.addEventListener("sales-updated",render);
})();