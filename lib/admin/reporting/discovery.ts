import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { includeReportEvent, getReportingExclusions } from "./exclusions";
import type { ReportPeriod } from "./periods";
import { discoverySummary, type DiscoveryRow } from "./discovery-summary";

/** Existing consented events describe discovery, never successful use. */
export async function discoveryEvents(period:ReportPeriod, types:string[], exclusions:Awaited<ReturnType<typeof getReportingExclusions>>) {
 const db=getSupabaseAdmin(); const rows:DiscoveryRow[]=[];
 for(let offset=0;offset<20000;offset+=500) {
  let q=db.from("analytics_events").select("id,user_id,anonymous_id,session_key,item_key,item_label,event_type,category,created_at").in("event_type",types).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
  if(period.previous?.start ?? period.start) q=q.gte("created_at",(period.previous?.start ?? period.start)!);
  const result=await q; if(result.error) throw result.error;
  rows.push(...result.data.filter(row=>includeReportEvent(row,exclusions)));
  if(result.data.length<500) break; if(offset===19500) throw new Error("Discovery event limit reached; narrow the date range.");
 }
 return discoverySummary(rows,period);
}
