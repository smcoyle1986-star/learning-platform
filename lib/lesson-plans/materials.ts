import type { LessonRecord } from "../lessons/types";
import type { LessonPlanPreferences, LessonPlanStage } from "./types";
import { activityRegistry } from "./activity-registry";

export function lessonMaterials(lesson:LessonRecord,p:LessonPlanPreferences,stages:LessonPlanStage[]):string {
 const lines=["Before class: Open the selected lesson in Classroom and check the display."];
 const ids=new Set(stages.map(s=>s.patternId));
 const definitions=stages.flatMap(s=>s.patternId ? [activityRegistry.get(s.patternId)].filter(d=>d!==undefined) : []);
 if(definitions.some(d=>d.requirements.includes("print") || d.resourceKind==="offline"))
  lines.push("Print and prepare the selected cards before class.");
 if(definitions.some(d=>d.mode==="speak" && d.resourceKind==="classroom"))
  lines.push("For card handovers or hidden card tasks, prepare a second set of printed cards. For visible choices, use the shared display.");
 if(stages.some(s=>s.tool?.kind==="worksheet")) lines.push("Prepare the requested worksheets and writing materials.");
 if(stages.some(s=>s.tool?.kind==="offline")) lines.push("Prepare the printed cards required by the selected activity.");
 if(["writing","reading","phonics"].includes(p.skillFocus) || ids.has("C18")) lines.push("Provide paper and pencils.");
 if(p.project) lines.push("Project materials: "+(p.project.kind==="visit" ? "Board with the supplied visitor constraint and venue facts." : p.project.kind==="sound" ? "Paper and confirmed word cards." : "Classroom cards and the confirmed model."));
 if(p.selectedCardIds || p.targetLanguage || p.skillFocus==="phonics") {
  const selected=lesson.cards.filter(c=>(!p.selectedCardIds || p.selectedCardIds.includes(c.id)) &&
   (!(p.targetLanguage || p.skillFocus==="phonics") || p.confirmedWords?.includes(c.word)));
  const excluded=lesson.cards.filter(c=>!selected.some(s=>s.id===c.id));
  if(excluded.length) lines.push("Teaching subset excludes: "+excluded.map(c=>c.word).join(", ")+". Use the selected groups only.");
 }
 if(p.targetLanguage && p.confirmedExample) {
  lines.push("Language reference — "+p.targetLanguage,"Complete model: "+p.confirmedExample);
  if(p.substitutionModel) {
   lines.push("Confirmed slot model: "+p.substitutionModel);
   const examples=[...new Set(lesson.cards.filter(c=>(p.confirmedWords ?? []).includes(c.word) && (!p.selectedCardIds || p.selectedCardIds.includes(c.id))).map(c=>p.substitutionModel!.replaceAll("{word}",()=>c.word)))].filter(x=>x!==p.confirmedExample);
   if(examples.length) lines.push("Approved examples: "+examples.join(" / "));
  }
 }
 if(p.skillFocus==="phonics" && p.phonicsSound) lines.push("Confirmed sound and spelling: "+p.phonicsSound);
 return lines.join("\n");
}
