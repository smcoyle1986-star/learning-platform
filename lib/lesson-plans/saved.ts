import type { LessonRecord } from "../lessons/types";
import type { LessonPlanDraft } from "./types";

export type PlanSnapshot = { version: 1; lesson: LessonRecord; draft: LessonPlanDraft };
export type SavedPlan = {
 id:string; name:string; revision:number; snapshot_version:number; generator_version:string;
 created_at:string; updated_at:string; snapshot:PlanSnapshot;
};
export type SavedPlanSummary = Omit<SavedPlan,"snapshot">;
export type SavedPlanCard = SavedPlanSummary & {
 level: LessonPlanDraft["level"]; purpose: string; skill_focus: string;
 target_language: string|null; duration: string; age_group: string;
};

export function makePlanSnapshot(lesson:LessonRecord, draft:LessonPlanDraft):PlanSnapshot {
 const {pendingPreferences: _p,pendingLevel: _l,pendingLessonId: _i,pendingSourceSnapshot: _ps,savedPlan: _s,sourceSnapshot: _v,...applied}=draft;
 return {version:1,lesson:{id:lesson.id,name:lesson.name,cards:lesson.cards.map(c=>({...c}))},draft:applied};
}
export function openPlanSnapshot(plan:SavedPlan):LessonPlanDraft {
 if(plan.snapshot_version!==1 || plan.snapshot.version!==1) throw new Error("This plan uses an unsupported format.");
 return {...plan.snapshot.draft, sourceSnapshot:plan.snapshot.lesson,
  savedPlan:{id:plan.id,revision:plan.revision,name:plan.name}};
}
export const HANDOFF_KEY="classendo-lesson-plan-handoff:v1";
export const HANDOFF_TTL=30*60*1000;
export function makeHandoff(lesson:LessonRecord,draft:LessonPlanDraft,now=Date.now()) {
 return {createdAt:now, snapshot:makePlanSnapshot(lesson,draft)};
}
export function readHandoff(raw:string|null,now=Date.now()):PlanSnapshot|null {
 try {
  const h=JSON.parse(raw??"null");
  if(!h || typeof h.createdAt!=="number" || now<h.createdAt || now-h.createdAt>HANDOFF_TTL ||
     h.snapshot?.version!==1 || !Array.isArray(h.snapshot?.lesson?.cards) || !Array.isArray(h.snapshot?.draft?.stages)) return null;
  return h.snapshot as PlanSnapshot;
 } catch {return null;}
}
