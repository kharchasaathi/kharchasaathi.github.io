// Offline only. One redacted root profile per line. Never log records or parse errors.
import {createInterface} from "node:readline";
import {pathToFileURL} from "node:url";
const day = 86400000;
const fields = new Set(["accountType","subscriptionExempt","subscriptionActive","plan","trialStartedAt",
  "trialEndsAt","subscriptionEndsAt"]);
export function category(p, now) {
  if (!p || typeof p !== "object" || Array.isArray(p) ||
      Object.keys(p).some(k => !fields.has(k))) return "invalidOrNotRedacted";
  if (p.accountType === "admin" || p.subscriptionExempt === true) return "adminReview";
  if (("subscriptionActive" in p && typeof p.subscriptionActive !== "boolean") ||
      ("subscriptionExempt" in p && p.subscriptionExempt !== false)) return "malformed";
  const dated=(kind,end)=>!Number.isSafeInteger(end) || end <= 0 ? "malformed" :
    kind+(now < end ? "Current" : "Expired");
  if (p.plan === "free_trial") {
    if (p.subscriptionActive) return "conflict";
    if (!Number.isSafeInteger(p.trialStartedAt) || p.trialStartedAt <= 0 ||
        !Number.isSafeInteger(p.trialEndsAt) || p.trialStartedAt > now ||
        p.trialEndsAt < p.trialStartedAt) return "reviewDates";
    // Old clients sampled Date.now() twice. Flag differences, never rewrite them.
    if (p.trialEndsAt - p.trialStartedAt !== 14*day) return "reviewDuration";
    return dated("numericTrial",p.trialEndsAt);
  }
  if (p.subscriptionActive) return dated("paid",p.subscriptionEndsAt);
  if (p.plan == null && p.trialStartedAt != null) {
    const t = p.trialStartedAt;
    if (!Number.isSafeInteger(t.seconds) || !Number.isInteger(t.nanoseconds) ||
        t.nanoseconds<0 || t.nanoseconds>=1e9 || t.seconds<=0) return "malformed";
    const start=t.seconds*1000+t.nanoseconds/1e6;
    if (start>now) return "reviewDates";
    return start+14*day>now ? "timestampTrialCurrent":"timestampTrialExpired";
  }
  return "inactiveOrUnclassified";
}
export async function inventory(input, now=Date.now()) {
  const counts=Object.create(null);
  let total=0;
  for await(const line of createInterface({input,crlfDelay:Infinity})){
    if (!line.trim()) continue;
    let key="invalidOrNotRedacted";
    try {key=category(JSON.parse(line),now);} catch { /* no raw input in errors */ }
    counts[key]=(counts[key]??0)+1;
    total++;
  }
  return {total,counts,provenance:"unverified"};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const result=await inventory(process.stdin);
  console.log(JSON.stringify(result));
  if(!result.total || result.counts.invalidOrNotRedacted) process.exitCode=1;
}
