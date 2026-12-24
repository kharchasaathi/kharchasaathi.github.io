// Read-only, versioned data export. A checksum detects damage, not ownership.
// No import authority is derived from file contents, timestamps or plan labels.
export const limit = 16 * 1024 * 1024;
const rowLimit = 5000;
const groups = ["data","settings","ledger","ledgerPostings","resetArchives"];
const utf8 = new TextEncoder();
function requireValid(condition, detail = "Invalid export") {
  if (!condition) throw Error(detail);
}
async function checksum(body) {
  const bytes = await crypto.subtle.digest("SHA-256", utf8.encode(JSON.stringify(body)));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
}
function checkPath(path) {
  const parts = typeof path === "string" ? path.split("/") : [];
  requireValid(((parts.length === 2 && groups.includes(parts[0])) ||
    (parts.length === 4 && parts[0] === "resetArchives" && parts[2] === "ledger")) &&
    parts.every(p => p && p !== "." && p !== ".." && !/[\x00-\x1f]/.test(p)), "Unsupported path");
}
// Wrap maps and timestamps separately so user fields cannot be mistaken for type tags.
function convert(v, Timestamp, decode, depth=0) {
  requireValid(depth<=45, "Nested data too deep");
  if (v === null || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "number") {
    requireValid(Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v)));
    return v;
  }
  const walk = child => convert(child,Timestamp,decode,depth+1);
  if (Array.isArray(v)) return v.map(walk);
  if (!decode && v instanceof Timestamp) return {stamp:[v.seconds,v.nanoseconds]};
  requireValid(typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype, "Unsupported field");
  if (!decode) return {fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x)]))};
  requireValid(Object.keys(v).length===1);
  if (Array.isArray(v.stamp)) {
    requireValid(v.stamp.length===2 && v.stamp.every(Number.isSafeInteger));
    return new Timestamp(...v.stamp);
  }
  requireValid(v.fields && typeof v.fields==="object" && !Array.isArray(v.fields));
  return Object.fromEntries(Object.entries(v.fields).map(([k,x])=>[k,walk(x)]));
}
export async function exportOwner({root,uid,check,idField,Timestamp,now=()=>new Date()}) {
  requireValid(typeof uid==="string" && uid);
  const body={product:"KharchaSaathi",version:1,uid,started:now().toISOString(),rows:[]};
  let size=0;
  async function page(ref, prefix) {
    let cursor;
    do {
      check();
      let query=ref.orderBy(idField).limit(100);
      if (cursor) query=query.startAfter(cursor);
      const snap=await query.get({source:"server"});
      check();
      requireValid(!snap.metadata.fromCache && !snap.metadata.hasPendingWrites, "Sync required");
      for (const doc of snap.docs) {
        const path=prefix+"/"+doc.id;
        checkPath(path);
        const row={path,data:convert(doc.data(),Timestamp,false)};
        size+=utf8.encode(JSON.stringify(row)).length+1;
        requireValid(size<=limit && body.rows.length<rowLimit,"Export too large");
        body.rows.push(row);
        if (prefix==="resetArchives") await page(doc.ref.collection("ledger"),path+"/ledger");
      }
      cursor=snap.docs.length===100 ? snap.docs.at(-1) : null;
    } while (cursor);
  }
  for (const group of groups) await page(root.collection(group),group);
  body.finished=now().toISOString();
  const text=JSON.stringify({body,digest:await checksum(body)});
  check();
  requireValid(utf8.encode(text).length<=limit,"Export too large");
  return text;
}
export async function checkCopy(text,{uid,Timestamp,check}) {
  check();
  requireValid(typeof text==="string" && text.length<=limit && utf8.encode(text).length<=limit);
  const {body,digest}=JSON.parse(text);
  requireValid(uid && body.uid===uid && body.product==="KharchaSaathi" && body.version===1 &&
    Array.isArray(body.rows) && body.rows.length<=rowLimit && digest===await checksum(body));
  check();
  const copy=new Map();
  for (const {path,data} of body.rows) {
    checkPath(path);
    requireValid(!copy.has(path),"Duplicate path");
    const fields=convert(data,Timestamp,true);
    requireValid(fields && Object.getPrototypeOf(fields)===Object.prototype);
    copy.set(path,fields);
  }
  return copy;
}
export function planText(profile,now=Date.now()) {
  if (profile.accountType==="admin") return "Contact the owner to verify admin access.";
  const paid=profile.plan!=="free_trial" && profile.subscriptionActive===true;
  const end=paid ? profile.subscriptionEndsAt : profile.plan==="free_trial" ?
    profile.trialEndsAt : profile.plan==null ? profile.trialStartedAt?.toMillis?.()+14*86400000 : null;
  if (!Number.isSafeInteger(end) || end<=0 || end>8640000000000000) return "No current end date could be confirmed.";
  return (paid?"Subscription":"Trial")+(now>=end?" ended ":" ends ")+new Date(end).toLocaleString("en-IN")+".";
}
