import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { productOutcomes, type ProductObservation } from "./product-measures";
import type { Observation } from "./observation-summary";
import type { AcquisitionRecord } from "./acquisition";
import type { ReportPeriod } from "./periods";

/** Lower bounds only: save-event history and consented use observations can both be incomplete. */
export async function recordedActivation(cohort:AcquisitionRecord[], observations:Observation[], period:ReportPeriod) {
  const db=getSupabaseAdmin();
  const users=cohort.flatMap(row=>row.userId && row.registeredAt ? [{userId:row.userId,registeredAt:row.registeredAt}] : []);
  const allowed=new Set(users.map(row=>row.userId));
  const events:ProductObservation[]=observations.filter(row=>allowed.has(row.user_id)).map(row=>({id:`use:${row.id}`,userId:row.user_id,at:row.occurred_at,kind:row.kind === "worksheet" || row.kind === "worksheet_export" ? "worksheet_created" : !row.resource_id ? row.kind === "game" ? "game_used" : "classroom_used" : "lesson_used",lessonId:row.resource_id}));
  for(let offset=0;offset<20000;offset+=500) {
    let query=db.from("analytics_events").select("id,user_id,item_key,created_at,event_type").eq("event_type","lesson_set_created").lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) query=query.gte("created_at",period.start);
    const result=await query; if(result.error) throw result.error;
    for(const row of result.data) if(row.user_id && row.item_key && row.created_at && allowed.has(String(row.user_id))) events.push({id:`save:${row.id}`,userId:String(row.user_id),at:String(row.created_at),kind:"lesson_created",lessonId:String(row.item_key)});
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("Recorded activation limit reached; narrow the date range.");
  }
  const outcomes=productOutcomes(users,events);
  return { outcomes, users:outcomes.length, saved:outcomes.filter(x=>x.firstLessonAt).length, product:outcomes.filter(x=>x.productAt).length, core:outcomes.filter(x=>x.coreAt).length, reused:outcomes.filter(x=>x.reuseAt).length };
}
