/* =========================================================
   KHARCHASAATHI — SALES INVOICE / PRINT BILL
   Uses saved sale values and the signed-in user's Business Profile.
   Printing never creates a second sale, stock movement or collection.
========================================================= */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let activeSale = null, activeProfile = null;

  async function loadBusinessProfile() {
    const user = window.auth && window.auth.currentUser;
    if (user && window.db) {
      try {
        const snap = await window.db.collection("users").doc(user.uid).collection("settings").doc("businessProfile").get();
        if (snap.exists) {
          window.ksBusinessProfile = Object.assign({}, snap.data() || {});
          return window.ksBusinessProfile;
        }
      } catch (error) { console.warn("Invoice profile read failed; using loaded profile.", error); }
    }
    return window.ksBusinessProfile || {};
  }

  function makeInvoiceNumber(sale) {
    if (sale.invoiceNumber) return sale.invoiceNumber;
    const date = String(sale.date || (window.todayDate && window.todayDate()) || "").replace(/[^0-9]/g, "");
    const suffix = String(sale.id || "SALE").replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase().padStart(6, "0");
    sale.invoiceNumber = "KS-" + (date || "INVOICE") + "-" + suffix;
    return sale.invoiceNumber;
  }

  function dateLabel(value) {
    const s = String(value || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const p = s.split("-");
      return p[2] + "/" + p[1] + "/" + p[0];
    }
    return s || new Date().toLocaleDateString("en-IN");
  }

  function amountWords(value, unit) {
    const units = Math.round((Number(value) || 0) * unit.scale);
    const whole = Math.floor(units / unit.scale), fraction = units % unit.scale;
    const one = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
    const ten = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
    function under1000(x) {
      let out = "";
      if (x >= 100) { out += one[Math.floor(x / 100)] + " Hundred "; x %= 100; }
      if (x >= 20) { out += ten[Math.floor(x / 10)] + " "; x %= 10; }
      if (x > 0) out += one[x] + " ";
      return out.trim();
    }
    function indian(x) {
      if (!x) return "Zero";
      const parts = [];
      const crore = Math.floor(x / 10000000); x %= 10000000;
      const lakh = Math.floor(x / 100000); x %= 100000;
      const thousand = Math.floor(x / 1000); x %= 1000;
      if (crore) parts.push(indian(crore) + " Crore");
      if (lakh) parts.push(under1000(lakh) + " Lakh");
      if (thousand) parts.push(under1000(thousand) + " Thousand");
      if (x) parts.push(under1000(x));
      return parts.join(" ");
    }
    if (unit.code === "INR")
      return indian(whole) + " Rupees" + (fraction ? " and " + indian(fraction) + " Paise" : " Only");
    const groups = ["", " Thousand", " Million", " Billion", " Trillion"];
    const words = [];
    for(let n=whole,i=0; n>0; n=Math.floor(n/1000),i++){
      if(n%1000) words.unshift(under1000(n%1000)+groups[i]);
    }
    const part = fraction ? " and "+String(fraction).padStart(unit.digits,"0")+"/"+unit.scale : "";
    return unit.code+" "+(words.join(" ") || "Zero")+part+" Only";
  }

  async function openSaleInvoice(id) {
    const sale = (window.sales || []).find(x => String(x.id) === String(id));
    if (!sale) return alert("Sale record not found. Refresh and try again.");
    activeSale = sale;
    const modal = $("invoiceCustomerModal");
    if (!modal) return alert("Invoice form is unavailable. Please refresh.");
    $("invoiceCustomerName").value = sale.invoiceCustomer && sale.invoiceCustomer.name != null ? sale.invoiceCustomer.name : (sale.customer || "");
    $("invoiceCustomerPhone").value = sale.invoiceCustomer && sale.invoiceCustomer.phone != null ? sale.invoiceCustomer.phone : (sale.phone || "");
    $("invoiceCustomerAddress").value = sale.invoiceCustomer ? (sale.invoiceCustomer.address || "") : "";
    $("invoiceCustomerGstin").value = sale.invoiceCustomer ? (sale.invoiceCustomer.gstin || "") : "";
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const printButton = modal.querySelector(".invoice-btn-primary");
    if (printButton) { printButton.disabled = true; printButton.textContent = "Loading Business Profile…"; }
    activeProfile = await loadBusinessProfile();
    if (printButton) { printButton.disabled = false; printButton.textContent = "🖨️ Preview & Print Bill"; }
  }

  function closeInvoiceForm() {
    const modal = $("invoiceCustomerModal");
    if (modal) { modal.hidden = true; modal.setAttribute("aria-hidden", "true"); }
    document.body.style.overflow = "";
    activeSale = null;
  }

  function buildInvoice(sale, profile, customer) {
    // A reprint always uses the sale snapshot, including legacy INR sales.
    const unit = window.KSMoney.forCode(Object.hasOwn(sale,"currency") ? sale.currency : "INR");
    const money = unit.format;
    const gst = Number(sale.gstAmount || 0);
    const taxable = Number(sale.subtotal != null ? sale.subtotal : Number(sale.qty || 0) * Number(sale.price || 0));
    const total = Number(sale.total != null ? sale.total : taxable + gst);
    // New bills use the sale-time label and amounts. Pre-upgrade bills keep
    // their historical component names. No current percentage enters a reprint.
    const legacy = !Object.hasOwn(sale, "taxName");
    const taxName = legacy ? "GST" : String(sale.taxName || "Tax");
    const gstOn = gst > 0 || (!legacy && Number(sale.gstRate) > 0);
    const businessName = profile.businessName || "Your Business";
    const businessAddress = [profile.address, profile.location, profile.stateName || (window.gstSettings && window.gstSettings.businessState), profile.pincode].filter(Boolean).join(", ");
    const businessPhone = profile.phone || "";
    const businessEmail = profile.email || "";
    const businessGstin = !legacy ? sale.taxId : profile.gstin || (window.gstSettings && window.gstSettings.gstin) || "";
    const customerName = customer.name || "Walk-in Customer";
    const invoiceNo = makeInvoiceNumber(sale);
    const status = String(sale.status || "Paid").toLowerCase() === "credit" ? "CREDIT · PAYMENT DUE" : "PAID";
    let item = '<tr><td class="center">1</td><td><b>' + esc(sale.product || "Product") + '</b><small>' + esc(sale.type || "") + (sale.subcategory ? " · " + esc(sale.subcategory) : "") + '</small></td><td>' + esc(sale.hsn || "—") + '</td><td class="center">' + (Number(sale.qty) || 0) + '</td><td class="right">' + money(sale.price) + '</td><td class="right">' + money(taxable) + '</td>';
    if (gstOn) item += '<td class="right">' + (Number(sale.gstRate) || 0) + '%<br>' + money(gst) + '</td>';
    item += '<td class="right bold">' + money(total) + '</td></tr>';
    let taxRows = "";
    if (gstOn) {
      const rate = Number(sale.gstRate) || 0;
      const line = (name, percent, amount) =>
        '<div><span><bdi>' + esc(name) + '</bdi> (' + percent + '%)</span><b>' + money(amount) + '</b></div>';
      if (Number(sale.igst) > 0) {
        taxRows = line(legacy ? "IGST" : taxName, rate, sale.igst);
      } else if (sale.cgst != null && sale.sgst != null && (Number(sale.cgst) > 0 || Number(sale.sgst) > 0)) {
        taxRows = line(legacy ? "CGST" : taxName + " 1", rate / 2, sale.cgst) +
                  line(legacy ? "SGST" : taxName + " 2", rate / 2, sale.sgst);
      } else {
        taxRows = line(taxName, rate, gst);
      }
    }
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ' + esc(invoiceNo) + '</title><style>' +
      '*{box-sizing:border-box}body{margin:0;background:#eef2ff;color:#172033;font-family:Arial,Helvetica,sans-serif;padding:24px}.sheet{max-width:820px;margin:0 auto;background:#fff;border:2px solid #4f46e5;border-radius:18px;overflow:hidden;box-shadow:0 14px 40px #1e293b20}.top{padding:28px 32px;background:linear-gradient(120deg,#172554,#4338ca 58%,#0f766e);color:#fff;display:flex;justify-content:space-between;gap:20px;align-items:flex-start}.brand h1{font-size:25px;margin:0 0 7px}.brand p{margin:4px 0;font-size:12px;line-height:1.5;color:#e0e7ff}.tag{border:1px solid #ffffff80;border-radius:12px;padding:12px 16px;text-align:right;min-width:150px}.tag b{display:block;font-size:20px;letter-spacing:.08em}.tag span{display:block;margin-top:5px;font-size:11px;color:#dbeafe}.meta{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:20px 28px}.panel{border:1px solid #dbeafe;border-radius:12px;padding:13px;background:#f8fbff}.panel h3{margin:0 0 9px;font-size:11px;color:#4338ca;text-transform:uppercase;letter-spacing:.1em}.panel p{margin:4px 0;font-size:12px;line-height:1.5}.info{text-align:right}.table-wrap{padding:0 28px 18px}table{width:100%;border-collapse:collapse;font-size:12px}thead{background:#e0e7ff;color:#312e81}th{padding:12px 8px;text-align:left;border:1px solid #c7d2fe}td{padding:13px 8px;border:1px solid #e2e8f0;vertical-align:top}td small{display:block;color:#64748b;margin-top:4px}.center{text-align:center}.right{text-align:right;white-space:nowrap}.bold{font-weight:800}.summary-row{display:flex;justify-content:flex-end;padding:0 28px 20px}.summary{width:min(340px,100%);border:1px solid #c7d2fe;border-radius:13px;overflow:hidden}.summary div{display:flex;justify-content:space-between;gap:18px;padding:9px 13px;font-size:12px;border-bottom:1px solid #e0e7ff}.summary .grand{background:#312e81;color:#fff;font-size:17px;font-weight:800;border:0;padding:14px}.words{margin:0 28px 18px;padding:12px 14px;border:1px dashed #a5b4fc;border-radius:10px;background:#f5f7ff;font-size:12px}.words b{color:#312e81}.bottom{margin:0 28px 24px;padding-top:14px;border-top:1px solid #dbeafe;display:flex;justify-content:space-between;gap:20px;font-size:11px;color:#64748b}.sign{text-align:center;min-width:170px;padding-top:32px;border-top:1px solid #94a3b8;color:#312e81;font-weight:700}.print-actions{max-width:820px;margin:14px auto 0;display:flex;justify-content:flex-end}.print-actions button{border:0;border-radius:9px;padding:11px 18px;background:#4338ca;color:#fff;font-weight:700;cursor:pointer}@media(max-width:600px){body{padding:8px}.top{padding:20px;flex-direction:column}.tag{text-align:left}.meta{padding:14px;grid-template-columns:1fr}.info{text-align:left}.table-wrap{padding:0 10px 14px;overflow-x:auto}table{min-width:620px}.summary-row{padding:0 14px 16px}.words{margin:0 14px 14px}.bottom{margin:0 14px 18px;flex-direction:column}.sign{align-self:flex-end}}@media print{body{padding:0;background:#fff}.sheet{max-width:none;border-radius:0;box-shadow:none;break-inside:avoid}.print-actions{display:none}@page{size:A4;margin:12mm}}' +
      '</style></head><body><main class="sheet" style="overflow-wrap:anywhere"><header class="top"><div class="brand"><h1>' + esc(businessName) + '</h1><p>' + esc(businessAddress) + '</p><p>' + (businessPhone ? "Phone: " + esc(businessPhone) : "") + (businessEmail ? " · " + esc(businessEmail) : "") + '</p>' + (businessGstin ? '<p><b>' + (legacy ? "GSTIN" : "Tax ID") + ':</b> ' + esc(businessGstin) + '</p>' : '') + '</div><div class="tag"><b>' + (gstOn ? "TAX INVOICE" : "INVOICE") + '</b><span>ORIGINAL FOR RECIPIENT</span></div></header>' +
      '<section class="meta"><div class="panel"><h3>Bill To</h3><p><b>' + esc(customerName) + '</b></p>' + (customer.phone ? '<p>Phone: ' + esc(customer.phone) + '</p>' : '') + (customer.address ? '<p>' + esc(customer.address) + '</p>' : '') + (customer.gstin ? '<p><b>' + (legacy ? "GSTIN" : "Tax ID") + ':</b> ' + esc(customer.gstin) + '</p>' : '') + '</div><div class="panel info"><h3>Invoice Details · ' + unit.code + '</h3><p><b>Invoice No:</b> ' + esc(invoiceNo) + '</p><p><b>Date:</b> ' + esc(dateLabel(sale.date)) + '</p><p><b>Time:</b> ' + esc(sale.time || "—") + '</p><p><b>Payment:</b> ' + esc(sale.paymentMode || sale.creditMode || "Credit") + '</p><p><b>Status:</b> ' + esc(status) + '</p></div></section>' +
      '<section class="table-wrap"><table><thead><tr><th>#</th><th>Description</th><th>' + (legacy ? "HSN" : "Product code") + '</th><th>Qty</th><th>Rate</th><th>Taxable Value</th>' + (gstOn ? '<th><bdi>' + esc(taxName) + '</bdi></th>' : '') + '<th>Total</th></tr></thead><tbody>' + item + '</tbody></table></section>' +
      '<section class="summary-row"><div class="summary"><div><span>Taxable value</span><b>' + money(taxable) + '</b></div>' + taxRows + '<div class="grand"><span>Grand Total</span><b>' + money(total) + '</b></div></div></section><div class="words"><b>Amount in words:</b> ' + esc(amountWords(total,unit)) + '</div>' +
      '<footer class="bottom"><div>Thank you for your business!<br><span>Computer-generated invoice.</span></div><div class="sign">For ' + esc(businessName) + '<br><br>Authorised Signature</div></footer></main><div class="print-actions"><button onclick="window.print()">Print / Save PDF</button></div><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350));</script></body></html>';
  }

  async function printSaleInvoiceNow() {
    if (!activeSale) return alert("Sale record not found.");
    const customer = {
      name: $("invoiceCustomerName").value.trim(),
      phone: $("invoiceCustomerPhone").value.trim(),
      address: $("invoiceCustomerAddress").value.trim(),
      gstin: $("invoiceCustomerGstin").value.trim()
    };
    const win = window.open("", "_blank", "width=920,height=760");
    if (!win) return alert("Please allow pop-ups for this site to print the invoice.");
    // A print preview must not save an older sales array over a new payment.
    const bill={...activeSale,invoiceCustomer:customer};
    makeInvoiceNumber(bill);
    bill.invoiceIssuedAt=bill.invoiceIssuedAt||Date.now();
    const profile=activeProfile||window.ksBusinessProfile||{};
    if(window.KSFinance && window.__cloudReady){
      const user=window.auth?.currentUser;
      try{
        const draft=window.KSFinance.draft("sales");
        const row=draft.values.sales.find(s=>s.id===bill.id);
        if(!row||row.status!==bill.status||row.total!==bill.total)throw Error("Sale changed");
        Object.assign(row,{invoiceCustomer:customer,invoiceNumber:bill.invoiceNumber,invoiceIssuedAt:bill.invoiceIssuedAt});
        if(!await draft.save()){win.close?.();return;}
      }catch(error){
        if(!user||user!==window.auth?.currentUser){win.close?.();return;}
        alert("Invoice details were not saved. Review the latest sale before using this preview.");
      }
    }
    win.document.open();
    win.document.write(buildInvoice(bill,profile,customer));
    win.document.close();
    closeInvoiceForm();
  }

  window.openSaleInvoice = openSaleInvoice;
  window.closeInvoiceForm = closeInvoiceForm;
  window.printSaleInvoiceNow = printSaleInvoiceNow;
})();