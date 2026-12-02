import type { AcquisitionRecord } from "./acquisition";
import { inPeriod, type ReportPeriod } from "./periods";
import { acquisitionChannel } from "./acquisition";
const DAY=86400000;
export function trialConversion(records:AcquisitionRecord[],payments:Map<string,string>,period:ReportPeriod,now:number) {
 const cohort=records.filter(r=>r.trialAt && inPeriod(r.trialAt,period));
 const payment=(r:AcquisitionRecord)=>r.stripeCustomerId ? payments.get(r.stripeCustomerId) ?? null : null;
 const mature30=cohort.filter(r=>Date.parse(r.trialAt!)+30*DAY<=now);
 const matureEnd=cohort.filter(r=>r.trialEndsAt && Date.parse(r.trialEndsAt)+7*DAY<=now);
 const converted=(r:AcquisitionRecord,end:number)=>{const p=payment(r);return Boolean(p && Date.parse(p)>=Date.parse(r.trialAt!) && Date.parse(p)<end);};
 const t30=mature30.filter(r=>converted(r,Date.parse(r.trialAt!)+30*DAY)).length;
 const tEnd=matureEnd.filter(r=>converted(r,Date.parse(r.trialEndsAt!)+7*DAY)).length;
 const registrations=records.filter(r=>inPeriod(r.registeredAt,period));
 const durations=registrations.flatMap(r=>{const p=payment(r);if(!p || !r.registeredAt) return [];const d=Date.parse(p)-Date.parse(r.registeredAt);return d>=0 ? [d/DAY] : [];}).sort((a,b)=>a-b);
 const mid=Math.floor(durations.length/2), median=durations.length ? durations.length%2 ? durations[mid] : (durations[mid-1]+durations[mid])/2 : null;
 const breakdown=(key:(r:AcquisitionRecord)=>string)=>{const counts=new Map<string,{registered:number;paid:number}>();for(const r of registrations){const label=key(r) || "Unknown",item=counts.get(label) ?? {registered:0,paid:0};item.registered++;const p=payment(r);if(p && r.registeredAt && Date.parse(p)>=Date.parse(r.registeredAt)) item.paid++;counts.set(label,item);}return [...counts].map(([label,count])=>({label,...count})).sort((a,b)=>b.registered-a.registered || a.label.localeCompare(b.label));};
 return {t30,eligible30:mature30.length,tEnd,eligibleEnd:matureEnd.length,medianDays:median,freePaid:registrations.filter(r=>!r.trialAt && r.registeredAt && payment(r) && Date.parse(payment(r)!)>=Date.parse(r.registeredAt)).length,
  channels:breakdown(acquisitionChannel),countries:breakdown(r=>r.country ?? "Unknown"),methods:breakdown(r=>r.method)};
}
