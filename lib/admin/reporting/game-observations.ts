import { kstDay } from "./periods";
import type { Observation } from "./observation-summary";

export type RegisteredGameEvent={id:string;user_id:string|null;game_key:string|null;account_tier:string|null;created_at:string};
/** De-duplicate a Free Games signal against an existing same-game/day signal. */
export function mergeGameObservations(rows:Observation[], games:RegisteredGameEvent[]) {
 const covered=new Set(rows.filter(r=>r.kind === "game").map(r=>`${r.user_id}:${r.resource_key ?? ""}:${r.kst_day}`));
 const seen=new Set<string>(); const result=[...rows];
 for(const item of games) {
  if(!item.user_id || !item.created_at || !item.game_key) continue;
  const day=kstDay(item.created_at),key=`${item.user_id}:${item.game_key ?? ""}:${day}`;
  if(covered.has(key) || seen.has(key)) continue;
  seen.add(key); result.push({id:`free:${item.id}`,user_id:item.user_id,kind:"game",resource_id:null,resource_key:item.game_key,kst_day:day,occurred_at:item.created_at,access_at_event:item.account_tier || "unknown"});
 }
 return result;
}
