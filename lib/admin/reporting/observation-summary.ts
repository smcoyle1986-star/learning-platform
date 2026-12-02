export type Observation = { id:string; user_id:string; kind:"classroom"|"game"|"worksheet"|"worksheet_export"; resource_id:string|null; resource_key:string|null; kst_day:string; occurred_at:string; access_at_event:string };
export function summarizeObservations(rows:Observation[]) {
  const users=new Set<string>(); const days=new Map<string,Set<string>>(); const tools=new Map<string,{users:Set<string>;count:number}>();
  const userDays=new Map<string,Set<string>>();
  const lessonDays=new Map<string,Set<string>>(); const access=new Map<string,Set<string>>();
  const resources=new Map<string,{kind:string; key:string; count:number; users:Set<string>}>();
  for(const row of rows) {
    users.add(row.user_id);
    const day=days.get(row.kst_day) ?? new Set<string>(); day.add(row.user_id); days.set(row.kst_day,day);
    const tool=tools.get(row.kind) ?? {users:new Set<string>(),count:0}; tool.users.add(row.user_id); tool.count++; tools.set(row.kind,tool);
    const activeDays=userDays.get(row.user_id) ?? new Set<string>(); activeDays.add(row.kst_day); userDays.set(row.user_id,activeDays);
    const tier=access.get(row.access_at_event) ?? new Set<string>(); tier.add(row.user_id); access.set(row.access_at_event,tier);
    if(row.resource_key) { const key=`${row.kind}:${row.resource_key}`; const item=resources.get(key) ?? {kind:row.kind,key:row.resource_key,count:0,users:new Set<string>()}; item.count++; item.users.add(row.user_id); resources.set(key,item); }
    if(row.resource_id && (row.kind === "classroom" || row.kind === "game")) {const key=`${row.user_id}:${row.resource_id}`;const dates=lessonDays.get(key) ?? new Set<string>();dates.add(row.kst_day);lessonDays.set(key,dates);}
  }
  const frequency=new Map<number,number>();
  for(const dates of userDays.values()) frequency.set(dates.size,(frequency.get(dates.size) ?? 0)+1);
  return { recordedUsers:users.size, recordedUserIds:users, recordedObservations:rows.length,
    usedLessons:lessonDays.size, reusedLessons:[...lessonDays.values()].filter(d=>d.size>1).length,
    trend:[...days].sort(([a],[b])=>a.localeCompare(b)).map(([day,ids])=>({day,users:ids.size})),
    tools:[...tools].map(([tool,item])=>({tool,users:item.users.size,activities:item.count})),
    averageActiveDays:users.size ? [...userDays.values()].reduce((sum,d)=>sum+d.size,0)/users.size : null,
    frequency:[...frequency].sort(([a],[b])=>a-b).map(([days,count])=>({days,count})),
    access:[...access].map(([tier,ids])=>({tier,users:ids.size})),
    resources:[...resources.values()].map(({kind,key,count,users})=>({kind,key,count,users:users.size})).sort((a,b)=>b.count-a.count || a.key.localeCompare(b.key)) };
}
