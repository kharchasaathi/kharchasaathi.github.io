import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const events = {}, saves=[];
const win = {
  addEventListener(type, fn) { events[type] = fn; },
  dispatchEvent(event) { events[event.type]?.(event); },
  cloudSaveDebounced(key, value) { saves.push({key, value}); }
};
const ctx = vm.createContext({
  window:win, document:{getElementById:()=>null,querySelectorAll:()=>[]}, Event, console
});
vm.runInContext(fs.readFileSync("js/currency.js","utf8"),ctx);
vm.runInContext(fs.readFileSync("js/gst-engine.js","utf8"),ctx);
const api=win.gstEngine;
const base={enabled:true,priceMode:"exclusive",taxName:"VAT",defaultRate:"8.875"};
const sale=(amount,rate,category)=>api.calculateSale(amount,rate,undefined,category);
api.setSettings(base);
assert.equal(api.getSettings().supplyType,"single");
assert.equal(api.getSettings().businessState,"");
assert.equal(api.rateForProduct({gstRate:null}),8.875);
assert.equal(api.rateForProduct({gstRate:0}),0);
assert.equal(api.rateForProduct({gstRate:"5.125"}),5.125);
const saved=sale(100,8.875);
assert.deepEqual([saved.taxName,saved.taxableValue,saved.gstAmount,saved.total,saved.cgst,saved.sgst,saved.igst],
                 ["VAT",100,8.88,108.88,0,0,0]);
assert.equal(sale(100,125).total,225);
assert.equal(sale(100,0).gstAmount,0);
for (const type of ["exempt","nil-rated","non-gst","zero-rated"]) assert.equal(sale(100,8.875,type).gstAmount,0);
for (const raw of ["-1","", "1e2","7..2","1.2345678","NaN","5%","0x10",true,Infinity]) {
  assert.throws(()=>api.parseRate(raw),String(raw));
}
assert.equal(api.parseRate("7,25"),7.25);
assert.equal(api.parseRate(".125"),.125);
assert.equal(api.parseRate("٠٫٥"),.5);
assert.throws(()=>api.setSettings({...base,defaultRate:-1}));
assert.equal(api.getSettings().defaultRate,8.875);
assert.equal(saves.length,1);
assert.equal(saves[0].key,"gstSettings");
win.dispatchEvent({type:"cloud-data-loaded"});
assert.equal(api.getSettings().taxName,"VAT");
win.dispatchEvent({type:"gst-settings-loaded",detail:{}});
assert.equal(api.getSettings().enabled,false);
assert.equal(api.getSettings().defaultRate,0);
assert.equal(api.getSettings().taxName,"");
assert.equal(saves.length,1);
assert.equal(saved.taxName,"VAT");
assert.equal(saved.total,108.88);
assert.equal(sale(100,10).total,100);
assert.throws(()=>sale(Infinity,10));
assert.throws(()=>sale(-1,10));
api.setSettings({...base,priceMode:"inclusive"});
assert.deepEqual([sale(110,10).taxableValue,sale(110,10).gstAmount,sale(110,10).total],[100,10,110]);
assert.equal(sale(.03,20).taxableValue,.02);
assert.equal(sale(.03,20).gstAmount,.01);
assert.equal(sale(10.05,10).gstAmount,.91);
let cases=0;
for (const priceMode of ["inclusive","exclusive"]) {
  for (const supplyType of ["single","intra","inter"]) {
    api.setSettings({...base,priceMode,supplyType});
    for (const rate of [0,0.000001,.25,5,7.25,8.875,12.345678,18,50,100,105]) {
      for(let cents=1;cents<=2000;cents+=7) {
        const r=sale(cents/100,rate);
        const net=Math.round(r.taxableValue*100), tax=Math.round(r.gstAmount*100);
        const total=Math.round(r.total*100);
        assert.equal(net+tax,total);
        assert.equal(priceMode==="inclusive"?total:net,cents);
        assert.equal(Math.round(100*(r.cgst+r.sgst+r.igst)),supplyType==="single"?0:tax);
        cases++;
      }
    }
  }
}
console.log(cases+" tax cases passed, including fractional rates, overrides, compatibility and account isolation.");

assert.throws(()=>api.lineAmount(0.001,10));
assert.equal(api.lineAmount(1.11,3),3.33);
win.dispatchEvent({type:"gst-settings-loaded",detail:false});
assert.equal(api.settingsReady(),false);
assert.throws(()=>sale(100,18));
win.dispatchEvent({type:"gst-settings-loaded",detail:null});
assert.equal(api.settingsReady(),true);
assert.equal(api.active(),false);
win.ksBusinessProfile={gstin:"fallback"};
api.setSettings(base);
assert.equal(sale(100,5).taxId,"fallback");
api.setSettings({...base,gstin:"EU-42/a",taxName:"VAT <test>"});
const snapshot=sale(100,8.875);
assert.equal(snapshot.taxId,"EU-42/a");
const boxes={};
let html;
ctx.document.body={style:{}};
ctx.document.getElementById=id=>!id.startsWith("invoice")?null:(boxes[id]??={value:"",querySelector(){return null;},setAttribute(){}});
win.open=()=>({document:{open(){},write(s){html=s;},close(){}}});
win.sales=[
  {id:"old",qty:1,price:118,subtotal:100,total:118,gstRate:18,gstAmount:18,cgst:9,sgst:9},
  {id:"new",qty:1,price:100,subtotal:snapshot.taxableValue,...snapshot,gstRate:snapshot.rate}
];
api.setSettings({...base,defaultRate:40,taxName:"Changed",gstin:"Changed"});
vm.runInContext(fs.readFileSync("js/invoice.js","utf8"),ctx);
await win.openSaleInvoice("old");
win.printSaleInvoiceNow();
for(const item of ["CGST","SGST","₹118.00","₹9.00","18%"])assert.ok(html.includes(item),item);
await win.openSaleInvoice("new");
boxes.invoiceCustomerGstin.value="C/01<test>";
win.printSaleInvoiceNow();
for(const item of ["VAT &lt;test&gt;","EU-42/a","C/01&lt;test&gt;","₹108.88","8.875%","₹8.88"])
  assert.ok(html.includes(item),item);
assert.doesNotMatch(html,/Changed|GST|<test>/);
assert.equal(win.sales.length,2);
console.log("Invoice snapshots, legacy components, escaping, unit prices and failed settings reads passed.");

// A line stores one rate. Taking several batches must not silently apply the
// first batch's rate to differently taxed units. A deliberate override can
// cover taxable units, but can never turn an exempt unit into a taxable one.
api.setSettings(base);
const rows=[
  {qty:1,sold:1,gstRate:15},
  {qty:3,sold:1,gstRate:null},
  {qty:5,sold:0,gstRate:5},
  {qty:4,sold:0,gstCategory:"exempt"}
];
assert.equal(api.rateForBatches(rows,2),8.875);
assert.throws(()=>api.rateForBatches(rows,3),/different tax rates/);
assert.equal(api.rateForBatches(rows,3,"7.5"),7.5);
assert.throws(()=>api.rateForBatches(rows,8,"7.5"),/different tax rates/);
assert.equal(api.rateForBatches(rows,8,"0"),0);
assert.equal(api.rateForBatches(rows.slice(3),1,"5"),0);
assert.equal(rows[1].sold,1);
console.log("Mixed tax rates and exemptions across purchase batches passed.");

// Simulate cached cloud data arriving before the deferred engine script.
for(const [uid,value,enabled,ready] of [
  ["shop-a",base,true,true],["shop-b",base,false,true],
  ["shop-a",false,false,false],["shop-a","bad",false,false],
  ["shop-a",{...base,defaultRate:"bad"},false,false]
]){
  const early={...win,__gstEngineLoaded:false,gstSettings:undefined,
    auth:{currentUser:{uid:"shop-a"}},__pendingTaxSettings:{uid,value}};
  vm.runInNewContext(fs.readFileSync("js/gst-engine.js","utf8"),{window:early,document:ctx.document});
  assert.equal(early.gstEngine.active(),enabled);
  assert.equal(early.gstEngine.settingsReady(),ready);
  assert.equal(early.__pendingTaxSettings,undefined);
}
console.log("Early cloud snapshots are scoped to the current account.");
