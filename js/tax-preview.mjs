// Isolated preview only. Never reads, converts, saves or re-prices existing sales.
export const currencies=Object.freeze(["INR","USD","EUR","GBP","AED","SAR","CAD","AUD","JPY","KWD"]);
export function places(currency) {
  if(!currencies.includes(currency))throw Error("Select a supported currency.");
  return new Intl.NumberFormat("en",{style:"currency",currency}).resolvedOptions().maximumFractionDigits;
}
function units(raw,decimals) {
  if(typeof raw!=="string" || raw.length>20 || !/^\d+(?:\.\d+)?$/.test(raw))throw Error("Enter a non-negative decimal amount or rate.");
  const [whole,fraction=""]=raw.split(".");
  if(fraction.length>decimals)throw Error("Too many decimal places. Maximum allowed is "+decimals+".");
  return BigInt(whole+fraction.padEnd(decimals,"0"));
}
// Round a positive rational once, half up.
const round=(n,d)=>(n*2n+d)/(2n*d);
export function preview({amount,currency,rates,mode}) {
  if(!["inclusive","exclusive"].includes(mode)||!Array.isArray(rates)||rates.length<1||rates.length>2)throw Error("Select a tax mode and one or two rates.");
  const price=units(amount,places(currency));
  const weights=rates.map(r=>units(r,2));
  const rate=weights.reduce((a,b)=>a+b,0n);
  if(rate>10000n)throw Error("Combined tax must be 100% or less for this preview.");
  const tax=round(price*rate,10000n+(mode==="inclusive"?rate:0n));
  const total=mode==="inclusive"?price:price+tax;
  if(total>999999999999999n)throw Error("This amount is too large to display accurately.");
  const first=rate===0n?0n:round(tax*weights[0],rate);
  const parts=rates.length===1?[Number(first)]:[Number(first),Number(tax-first)];
  return Object.freeze({currency,mode,rates:Object.freeze([...rates]),parts:Object.freeze(parts),
    net:Number(total-tax),total:Number(total),tax:Number(tax)});
}
export function money(currency,value,locale) {
  const scale=10**places(currency);
  if(!Number.isSafeInteger(value)||value<0||value>999999999999999)throw Error("Amount outside supported range.");
  return new Intl.NumberFormat(locale,{style:"currency",currency}).format(value/scale);
}
