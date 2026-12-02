import { kstDay } from "./periods";

/** Successful, ownership-verified observations only. No content or search text. */
export type ProductObservation = {
  id: string; userId: string; at: string; kind: "lesson_created" | "lesson_used" | "worksheet_created" | "game_used" | "classroom_used";
  lessonId?: string | null;
};
export type RegistrationCohort = { userId: string; registeredAt: string };
export type ProductOutcome = {
  userId: string; registeredAt: string; productAt: string | null; firstLessonAt: string | null;
  coreAt: string | null; reuseAt: string | null;
};
const time = (value: string) => Date.parse(value);

/** Caller supplies only authorised users, validated observations, and the known coverage interval. */
export function productOutcomes(users: RegistrationCohort[], observations: ProductObservation[]): ProductOutcome[] {
  const events = new Map<string, ProductObservation[]>();
  const ids = new Set<string>();
  for (const item of observations) {
    if (!item.id || ids.has(item.id) || !Number.isFinite(time(item.at))) continue;
    ids.add(item.id);
    const list=events.get(item.userId) ?? []; list.push(item); events.set(item.userId,list);
  }
  return users.filter(user => Number.isFinite(time(user.registeredAt))).map(user => {
    const list=(events.get(user.userId) ?? []).filter(item=>time(item.at)>=time(user.registeredAt)).sort((a,b)=>time(a.at)-time(b.at));
    const saves=new Map<string,number>(); const uses=new Map<string,string>();
    let productAt:string|null=null, firstLessonAt:string|null=null, coreAt:string|null=null, reuseAt:string|null=null;
    for (const event of list) {
      const id=event.lessonId ?? "";
      if (event.kind === "lesson_created") {
        if (!id) continue;
        productAt ??= event.at; firstLessonAt ??= event.at;
        if (!saves.has(id)) saves.set(id,time(event.at));
      } else if (event.kind === "worksheet_created" || event.kind === "game_used" || event.kind === "classroom_used") {
        productAt ??= event.at;
      } else if (event.kind === "lesson_used") {
        if (!id) continue;
        productAt ??= event.at;
        const savedAt=saves.get(id);
        if (savedAt === undefined || savedAt > time(event.at)) continue;
        coreAt ??= event.at;
        const first=uses.get(id);
        if (first && kstDay(first) < kstDay(event.at)) reuseAt ??= event.at;
        else if (!first) uses.set(id,event.at);
      }
    }
    return {userId:user.userId,registeredAt:user.registeredAt,productAt,firstLessonAt,coreAt,reuseAt};
  });
}

export function matureActivationRate(outcomes: ProductOutcome[], field: "productAt" | "coreAt", asOf: string, coverageStart: string | null) {
  const end=time(asOf), coverage=coverageStart ? time(coverageStart) : NaN;
  if (!Number.isFinite(end) || !Number.isFinite(coverage)) return {state:"unavailable" as const, numerator:null,denominator:null};
  const mature=outcomes.filter(item=>time(item.registeredAt)>=coverage && time(item.registeredAt)+7*86400000<=end);
  if (!mature.length) return {state:"unavailable" as const,numerator:null,denominator:0};
  const numerator=mature.filter(item=>item[field] && time(item[field]!) < time(item.registeredAt)+7*86400000).length;
  return {state:"ready" as const,numerator,denominator:mature.length};
}

/** Median only for observed outcomes; absence is unknown, never zero. */
export function observedMedianHours(outcomes:ProductOutcome[], field:"productAt"|"coreAt"|"firstLessonAt") {
  const hours=outcomes.flatMap(item=>item[field] ? [(time(item[field]!)-time(item.registeredAt))/3600000] : []).filter(n=>Number.isFinite(n) && n>=0).sort((a,b)=>a-b);
  if(!hours.length) return null;
  const mid=Math.floor(hours.length/2); return hours.length%2 ? hours[mid] : (hours[mid-1]+hours[mid])/2;
}

export function weeklyActivationCohorts(outcomes:ProductOutcome[], asOf:string, coverageStart:string|null) {
 const groups=new Map<string,ProductOutcome[]>();
 for(const outcome of outcomes) {
  const monday=new Date(`${kstDay(outcome.registeredAt)}T00:00:00Z`); monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
  const key=monday.toISOString().slice(0,10), list=groups.get(key) ?? []; list.push(outcome); groups.set(key,list);
 }
 return [...groups].sort(([a],[b])=>b.localeCompare(a)).map(([week,items])=>({week,registrations:items.length,product:matureActivationRate(items,"productAt",asOf,coverageStart),core:matureActivationRate(items,"coreAt",asOf,coverageStart)}));
}
