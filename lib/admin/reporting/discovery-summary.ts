import type { ReportPeriod } from "./periods";
export type DiscoveryRow={item_key:string|null;item_label:string|null;event_type:string;category:string|null;created_at:string;user_id:string|null;anonymous_id:string|null};
export function discoverySummary(rows:DiscoveryRow[],period:ReportPeriod) {
 const groups=new Map<string,{type:string;category:string;label:string;starts:number;previous:number;identities:Set<string>}>();
 for(const row of rows) {
  const label=String(row.item_key || row.item_label || "Unknown").trim().replace(/\s+/g," ").toLocaleLowerCase();
  const category=String(row.category ?? ""),type=String(row.event_type),key=`${type}:${category}:${label}`;
  const item=groups.get(key) ?? {type,category,label,starts:0,previous:0,identities:new Set<string>()};
  if(period.start && Date.parse(row.created_at)<Date.parse(period.start)) item.previous++;
  else {item.starts++;if(row.user_id) item.identities.add(`user:${row.user_id}`);else if(row.anonymous_id) item.identities.add(`guest:${row.anonymous_id}`);}
  groups.set(key,item);
 }
 return [...groups.values()].map(item=>({type:item.type,category:item.category,label:item.category ? `${item.label} (${item.category})` : item.label,starts:item.starts,interactions:item.identities.size,completions:0,previous:period.previous ? item.previous : null}));
}
