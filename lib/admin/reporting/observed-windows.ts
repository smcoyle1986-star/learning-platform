import { kstDay, type ReportPeriod } from "./periods";
import type { Observation } from "./observation-summary";
const DAY=86400000;
export function observedWindows(rows:Observation[],period:ReportPeriod) {
 const last=Date.parse(`${kstDay(Date.parse(period.end)-1)}T00:00:00Z`);
 const first=period.start ? Date.parse(`${kstDay(period.start)}T00:00:00Z`) : -Infinity;
 return [1,7,30].map(days=>{
   const start=last-(days-1)*DAY;
   if(first>start) return {days,users:null};
   const users=new Set(rows.filter(r=>{const day=Date.parse(`${r.kst_day}T00:00:00Z`);return day>=start && day<=last;}).map(r=>r.user_id));
   return {days,users:users.size};
 });
}
