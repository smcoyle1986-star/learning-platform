import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getReportingExclusions, includeReportEvent } from "./exclusions";
import type { ReportPeriod } from "./periods";

/** Existing confirmed save outcomes; no resource content is fetched. */
export async function savedResourceEvents(period:ReportPeriod, includeInternal:boolean, kind:"lesson"|"worksheet", knownExclusions?:Awaited<ReturnType<typeof getReportingExclusions>>) {
  const db=getSupabaseAdmin(); const exclusions=knownExclusions ?? await getReportingExclusions(includeInternal);
  const rows:{id:string;user_id:string|null;item_key:string|null;event_type:string}[]=[];
  for(let offset=0;offset<20000;offset+=500) {
    let q=db.from("analytics_events").select("id,user_id,item_key,event_type,created_at").in("event_type",kind === "lesson" ? ["lesson_set_created","lesson_set_saved"] : ["worksheet_saved"]).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) q=q.gte("created_at",period.start);
    const result=await q; if(result.error) throw result.error;
    rows.push(...result.data.filter(row=>includeReportEvent(row,exclusions)));
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("Save-event limit reached; narrow the date range.");
  }
  return { events:rows.length, resources:new Set(rows.flatMap(r=>r.item_key ? [r.item_key] : [])).size,
    creators:new Set(rows.flatMap(r=>r.user_id ? [r.user_id] : [])).size,
    created:rows.filter(r=>r.event_type === "lesson_set_created").length,
    updated:rows.filter(r=>r.event_type === "lesson_set_saved").length };
}
