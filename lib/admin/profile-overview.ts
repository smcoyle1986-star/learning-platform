import "server-only";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
/** On-demand only; no per-row directory lookups or mutation/reconciliation. */
export async function getProfileOverview(userId:string) {
 const db=getSupabaseAdmin();
 const [auth,verification,attribution,lessonUse,gameUse,classroomUse]=await Promise.all([
  db.auth.admin.getUserById(userId),
  db.rpc("get_classendo_verification_grace",{p_user_id:userId}),
  db.from("signup_attributions").select("utm_source,referrer_host,landing_path").eq("user_id",userId).maybeSingle(),
  db.from("classendo_product_observations").select("occurred_at").eq("user_id",userId).not("resource_id","is",null).order("occurred_at",{ascending:false}).limit(1),
  db.from("free_game_events").select("created_at").eq("user_id",userId).eq("event_type","meaningful_interaction").order("created_at",{ascending:false}).limit(1),
  db.from("analytics_events").select("created_at").eq("user_id",userId).in("event_type",["classroom_interaction","lesson_set_created","worksheet_saved","worksheet_pdf_exported"]).order("created_at",{ascending:false}).limit(1),
 ]);
 const completeActivity=!lessonUse.error && !gameUse.error && !classroomUse.error;
 const dates=[lessonUse.data?.[0]?.occurred_at,gameUse.data?.[0]?.created_at,classroomUse.data?.[0]?.created_at].filter((d):d is string=>typeof d === "string").sort();
 return {provider:auth.error ? null : String(auth.data.user?.app_metadata?.provider ?? "unknown"),verification:verification.error ? null : verification.data as {verified?:boolean;verifiedAt?:string|null}|null,
  source:attribution.error ? null : attribution.data?.utm_source ?? attribution.data?.referrer_host ?? null,landing:attribution.error ? null : attribution.data?.landing_path ?? null,
  lastMeaningful:completeActivity ? dates.at(-1) ?? null : null,activityAvailable:completeActivity};
}
