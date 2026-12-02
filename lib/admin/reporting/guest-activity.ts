import { kstDay } from "./periods";

/** Consented guest browsers with qualifying game interactions only. */
export function guestActivity(rows: {user_id:string|null; anonymous_id:string|null; event_type:string; created_at:string}[]) {
  const days=new Map<string,Set<string>>();
  for(const row of rows) {
    if(row.user_id || !row.anonymous_id || !["meaningful_interaction","classroom_interaction"].includes(row.event_type) || !Number.isFinite(Date.parse(row.created_at))) continue;
    const dates=days.get(row.anonymous_id) ?? new Set<string>();
    dates.add(kstDay(row.created_at)); days.set(row.anonymous_id,dates);
  }
  return {active:days.size, returning:[...days.values()].filter(d=>d.size>1).length};
}
