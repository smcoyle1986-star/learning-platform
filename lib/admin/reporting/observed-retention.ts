import { kstDay } from "./periods";
import type { Observation } from "./observation-summary";
const DAY=86400000;
const date=(day:string)=>Date.parse(`${day}T00:00:00Z`);

/** First recorded activity within the supplied window, not lifetime first use. */
export function observedRetention(rows:Observation[], end:string) {
  const byUser=new Map<string,Set<string>>();
  for(const row of rows) { const dates=byUser.get(row.user_id) ?? new Set<string>(); dates.add(row.kst_day); byUser.set(row.user_id,dates); }
  const endMs=Date.parse(end); const currentKstDay=date(kstDay(endMs));
  const lastCompletedDay=currentKstDay-DAY;
  let returning=0,lastRecorded30=0,recordedAfterGap=0; const cohorts=new Map<string,{start:string; users:number; eligible1:number; returned1:number; eligible4:number; returned4:number}>();
  for(const dates of byUser.values()) {
    const sorted=[...dates].sort(); if(!sorted.length) continue;
    if(sorted.length>1) returning++;
    if(lastCompletedDay-date(sorted[sorted.length-1])>=30*DAY) lastRecorded30++;
    if(sorted.some((day,index)=>index>0 && date(day)-date(sorted[index-1])>=30*DAY)) recordedAfterGap++;
    const first=date(sorted[0]); const monday=new Date(first); monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    const key=monday.toISOString().slice(0,10);
    const cohort=cohorts.get(key) ?? {start:key,users:0,eligible1:0,returned1:0,eligible4:0,returned4:0}; cohort.users++;
    if(lastCompletedDay-first>=13*DAY) {cohort.eligible1++; if(sorted.some(d=>date(d)-first>=7*DAY && date(d)-first<14*DAY)) cohort.returned1++;}
    if(lastCompletedDay-first>=34*DAY) {cohort.eligible4++; if(sorted.some(d=>date(d)-first>=28*DAY && date(d)-first<35*DAY)) cohort.returned4++;}
    cohorts.set(key,cohort);
  }
  return {returning,lastRecorded30,recordedAfterGap,cohorts:[...cohorts.values()].sort((a,b)=>b.start.localeCompare(a.start))};
}
