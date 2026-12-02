import { kstDay } from "./periods";
export function recordIdentityDay(days:Map<string,Set<string>>,row:{user_id:string|null;anonymous_id:string|null;created_at:string}) {
 const identity=row.user_id ? `user:${row.user_id}` : row.anonymous_id ? `guest:${row.anonymous_id}` : "";
 if(!identity || !Number.isFinite(Date.parse(row.created_at))) return;
 const dates=days.get(identity) ?? new Set<string>();dates.add(kstDay(row.created_at));days.set(identity,dates);
}
