import { NextResponse } from "next/server";
import { checkOrigin, planUser, PlanApiError, planError, readBody } from "@/lib/lesson-plans/server";
import { getBillingAccessForUser, canAccessGame, canAccessWorksheetType } from "@/lib/billing/access";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { suggestActivityReplacement } from "@/lib/lesson-plans/engine";
import { validateSnapshot } from "@/lib/lesson-plans/validate-snapshot";
import type { WorksheetType } from "@/lib/worksheets/types";

export const runtime="nodejs";
export async function POST(request:Request) {
 try {
  checkOrigin(request);
  const owner=await planUser(request);
  const body=await readBody(request);
  if(!validateSnapshot(body.snapshot)) throw new PlanApiError(400,"Invalid lesson snapshot.");
  const snapshot=body.snapshot;
  // Activity changes use opaque source references only. No image is fetched or returned here.
  const stage=snapshot.draft.stages.find(s=>s.id===body.stageId);
  if(!stage) throw new PlanApiError(400,"Activity not found.");
  if(body.action==="edit") {
   const values=body.values as Record<string,unknown>|null;
   const keys=["title","teacherAction","studentAction","checkForUnderstanding","support","challenge"] as const;
   if(!values || typeof values!=="object" || !keys.every(k=>typeof values[k]==="string" && String(values[k]).length<=100000))
    throw new PlanApiError(400,"Invalid activity changes.");
   return NextResponse.json({stage:{...stage,...Object.fromEntries(keys.map(k=>[k,values[k]]))}});
  }
  if(body.action!=="replace") throw new PlanApiError(400,"Invalid action.");
  const access=await getBillingAccessForUser(getSupabaseAdmin(),owner);
  const candidate=suggestActivityReplacement(snapshot.lesson,snapshot.draft.level,snapshot.draft.variant,snapshot.draft.preferences,{
   game:id=>canAccessGame(access,id),worksheet:id=>canAccessWorksheetType(access,id as WorksheetType),printable:true,planning:true
  },stage);
  return NextResponse.json({stage:candidate??null});
 } catch(error){return planError(error);}
}
