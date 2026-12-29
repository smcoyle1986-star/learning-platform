import "server-only";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { checkOrigin, checkedSnapshot, dbError, planUser, PlanApiError, planError, readBody, requirePremium, uuid } from "./server";

export async function listPlans(request:Request) {
 try {
  const owner=await planUser(request);
  const url=new URL(request.url),q=(url.searchParams.get("q")??"").trim().slice(0,120);
  const offset=Number(url.searchParams.get("offset")??0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>100000) throw new PlanApiError(400,"Invalid page.");
  let query=getSupabaseAdmin().from("lesson_plan_saves").select("id,name,revision,snapshot_version,generator_version,created_at,updated_at,level:snapshot->draft->>level,purpose:snapshot->draft->preferences->>purpose,skill_focus:snapshot->draft->preferences->>skillFocus,target_language:snapshot->draft->preferences->>targetLanguage,duration:snapshot->draft->preferences->>durationMinutes,age_group:snapshot->draft->preferences->>ageGroup")
   .eq("owner_id",owner).order("updated_at",{ascending:false}).order("id").range(offset,offset+23);
  if(q) query=query.ilike("name","%"+q.replace(/[\\%_]/g,"\\$&")+"%");
  const {data,error}=await query;if(error) dbError(error);
  return NextResponse.json({items:data??[]},{headers:{"Cache-Control":"private, no-store"}});
 } catch(error){return planError(error);}
}
export async function getPlan(request:Request,id:string) {
 try {
  const owner=await planUser(request);
  if(!uuid(id)) throw new PlanApiError(404,"Plan not found.");
  const {data,error}=await getSupabaseAdmin().from("lesson_plan_saves").select("*").eq("owner_id",owner).eq("id",id).maybeSingle();
  if(error) dbError(error);
  if(!data) throw new PlanApiError(404,"Plan not found.");
  return NextResponse.json(data,{headers:{"Cache-Control":"private, no-store"}});
 } catch(error){return planError(error);}
}
export async function mutatePlan(request:Request,action:"create"|"update"|"rename"|"delete",id?:string) {
 try {
  checkOrigin(request);
  const owner=await planUser(request), body=await readBody(request);
  const planId=action==="create"?body.id:id;
  if(!uuid(planId)) throw new PlanApiError(400,"Invalid plan ID.");
  if(action!=="delete") await requirePremium(owner);
  const revision=body.revision;
  if(action!=="create" && (!Number.isSafeInteger(revision)||Number(revision)<1)) throw new PlanApiError(400,"Invalid revision.");
  const name=typeof body.name==="string"?body.name.trim():null;
  if((action==="create"||action==="rename") && (!name || name.length>120)) throw new PlanApiError(400,"Enter a plan name of up to 120 characters.");
  const snapshot=action==="create"||action==="update"?await checkedSnapshot(body.snapshot,owner):null;
  const generator=snapshot?.draft.provenance?.generator??"legacy-unknown";
  const {data,error}=await getSupabaseAdmin().rpc("mutate_lesson_plan",{
   p_owner:owner,p_action:action,p_id:planId,p_revision:revision??null,p_name:name,
   p_snapshot:snapshot,p_version:snapshot?1:null,p_generator:snapshot?generator:null
  });
  if(error) dbError(error);
  return NextResponse.json(data,{headers:{"Cache-Control":"private, no-store"}});
 } catch(error){return planError(error);}
}
