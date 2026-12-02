import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getReportingExclusions, includeReportEvent } from "./exclusions";
import type { ReportPeriod } from "./periods";

import { summarizeObservations, type Observation } from "./observation-summary";
import { mergeGameObservations, type RegisteredGameEvent } from "./game-observations";
import { kstDay } from "./periods";

/** Read only the selected event window; explicit finite safeguards fail closed. */
export async function getProductObservations(period:ReportPeriod, includeInternal=false, knownExcluded?:Set<string>) {
  const db=getSupabaseAdmin();
  const [coverage,excluded]=await Promise.all([db.from("classendo_product_coverage").select("recorded_from").eq("id",true).maybeSingle(),knownExcluded ? Promise.resolve({users:knownExcluded,anonymous:new Set<string>(),sessions:new Set<string>()}) : getReportingExclusions(includeInternal)]);
  if(coverage.error) throw coverage.error;
  if(!coverage.data?.recorded_from) throw new Error("Product observation coverage is unavailable.");
  const rows:Observation[]=[];
  for(let offset=0;offset<20000;offset+=500) {
    // Legacy staging worksheet previews lack a stable resource ID.
    let query=db.from("classendo_product_observations").select("id,user_id,kind,resource_id,resource_key,kst_day,occurred_at,access_at_event").not("resource_id","is",null).lt("occurred_at",period.end).order("occurred_at",{ascending:true}).order("id",{ascending:true}).range(offset,offset+499);
    if(period.start) query=query.gte("occurred_at",period.start);
    const result=await query; if(result.error) throw result.error;
    const page=result.data as Observation[];
    rows.push(...page.filter(row=>includeReportEvent(row,excluded)));
    if(page.length<500) break;
    if(offset===19500) throw new Error("Product observation limit reached; narrow the date range.");
  }
  const pdfDays=new Set<string>();
  for(let offset=0;offset<20000;offset+=500) {
    let q=db.from("analytics_events").select("id,user_id,item_key,created_at").eq("event_type","worksheet_pdf_exported").not("user_id","is",null).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) q=q.gte("created_at",period.start);
    const result=await q; if(result.error) throw result.error;
    for(const item of result.data) {
      if(!item.user_id || !item.created_at || !includeReportEvent(item,excluded)) continue;
      const day=kstDay(item.created_at),key=`${item.user_id}:${item.item_key ?? ""}:${day}`;
      if(pdfDays.has(key)) continue;
      pdfDays.add(key);rows.push({id:`pdf:${item.id}`,user_id:item.user_id,kind:"worksheet_export",resource_id:null,resource_key:item.item_key,kst_day:day,occurred_at:item.created_at,access_at_event:"unknown"});
    }
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("PDF observation limit reached; narrow the date range.");
  }
  const classroomDays=new Set(rows.filter(r=>r.kind === "classroom").map(r=>`${r.user_id}:${r.kst_day}`));
  for(let offset=0;offset<20000;offset+=500) {
    let q=db.from("analytics_events").select("id,user_id,created_at").eq("event_type","classroom_interaction").not("user_id","is",null).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) q=q.gte("created_at",period.start);
    const result=await q; if(result.error) throw result.error;
    for(const item of result.data) {
      if(!item.user_id || !item.created_at || !includeReportEvent(item,excluded)) continue;
      const day=kstDay(item.created_at),key=`${item.user_id}:${day}`;
      if(classroomDays.has(key)) continue;
      classroomDays.add(key); rows.push({id:`classroom:${item.id}`,user_id:item.user_id,kind:"classroom",resource_id:null,resource_key:null,kst_day:day,occurred_at:item.created_at,access_at_event:"unknown"});
    }
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("Classroom observation limit reached; narrow the date range.");
  }
  // Reuse the existing qualifying Free Games signal for signed-in teachers.
  // A saved-lesson signal for the same game/day takes precedence to avoid
  // counting the two instrumentation paths twice.
  const games:RegisteredGameEvent[]=[];
  for(let offset=0;offset<20000;offset+=500) {
    let q=db.from("free_game_events").select("id,user_id,game_key,account_tier,created_at").eq("event_type","meaningful_interaction").not("user_id","is",null).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) q=q.gte("created_at",period.start);
    const result=await q; if(result.error) throw result.error;
    games.push(...result.data.filter(item=>includeReportEvent(item,excluded)));
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("Game observation limit reached; narrow the date range.");
  }
  const merged=mergeGameObservations(rows,games);
  return { ...summarizeObservations(merged), observations:merged, coverageStart:String(coverage.data.recorded_from), incomplete:true as const };
}
