import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {preview,money,places} from "../js/tax-preview.mjs";
const sale={currency:"INR",amount:"118.00",rates:["9","9"],mode:"inclusive"};
test("Indian tax preview agrees with the existing engine for ordinary new-sale fixtures",()=>{
  const window={gstSettings:{enabled:true},addEventListener(){}};
  vm.runInNewContext(readFileSync("js/gst-engine.js","utf8"),{window,console});
  for(const [amount,mode] of [["118","inclusive"],["100","exclusive"],["99.99","inclusive"],["2.33","exclusive"]]){
    window.gstSettings.priceMode=mode;
    const gst=window.gstEngine.calculateSale(Number(amount),18,"intra","taxable");
    const r=preview({...sale,amount,mode});
    assert.equal(r.total,Math.round(100*gst.total));
    assert.equal(r.tax,Math.round(100*gst.gstAmount));
    assert.equal(r.net+r.tax,r.total);
    assert.equal(r.parts[0]+r.parts[1],r.tax);
  }
});
test("use the selected currency's 0, 2 or 3 minor digits",()=>{
  for(const [currency,amount,end,d] of [["JPY","101",111,0],["USD","1.05",116,2],["KWD","1.005",1106,3]]){
    assert.equal(places(currency),d);
    const value=preview({...sale,currency,amount,mode:"exclusive",rates:["10"]});
    assert.equal(value.total,end);
    assert.ok(money(currency,end,"en-US").includes(["111","1.16","1.106"][d===0?0:d-1]));
  }
});
test("allocate residual minor units once across additive components",()=>{
  for(const mode of ["inclusive","exclusive"])for(const rates of [["2.5","7.75"],["0","0"],["9","9"],["0","18"]]){
    for(let i=1;i<1100;i++){
      const value=preview({...sale,amount:(i/100).toFixed(2),mode,rates});
      assert.equal(value.parts.reduce((a,b)=>a+b,0),value.tax);
      assert.equal(value.net+value.tax,value.total);
      assert.equal(mode==="inclusive"?value.total:value.net,i);
    }
  }
});
test("invalid units, precision and rates cannot silently change totals",()=>{
  for(const changes of [{amount:"-1"},{amount:"1e3"},{amount:"0.001"},{amount:"1.00",currency:"JPY"},
    {currency:"ZZZ"},{mode:"unknown"},{rates:["-1"]},{rates:["70","45"]},{rates:["0.001"]},{amount:"9007199254740993"}]){
    assert.throws(()=>preview({...sale,...changes}));
  }
});
test("changing inputs leaves the prior preview intact and tax-off unchanged",()=>{
  const input={...sale,rates:["9","9"]};
  const old=preview(input);
  input.rates[0]="0";input.rates[1]="0";input.currency="USD";
  const current=preview(input);
  assert.equal(old.currency,"INR");assert.equal(old.tax,1800);
  assert.deepEqual(old.rates,["9","9"]);assert.equal(current.tax,0);assert.equal(current.total,11800);
  assert.throws(()=>old.parts.push(10));
});
