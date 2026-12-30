import type { LessonCard } from "../lessons/types";
import type { LessonPlanPreferences } from "./types";
import { grammarPreview, readGrammarInput, grammarReviewed } from "./grammar-input";
import { activityRegistry } from "./activity-registry";

export type PlanFieldErrors = Record<string,string>;

/** UI preflight only. The generator remains the authority on educational compatibility. */
export function validatePlanFields(p:LessonPlanPreferences, cards:LessonCard[] | undefined):PlanFieldErrors {
 const errors:PlanFieldErrors={};
 if(!cards?.length) errors.vocabulary="Choose vocabulary to start your lesson.";
 const selected=(cards??[]).filter(c=>(!p.selectedCardIds || p.selectedCardIds.includes(c.id)) && c.word.trim());
 if(cards?.length && !selected.length) errors.words="Select at least one word to teach.";
 if(p.targetLanguage!==undefined && p.skillFocus!=="phonics") {
  const input=readGrammarInput(p);
  if(!input.answer.trim()) errors.answer="Enter a target answer or sentence.";
  if(input.question.includes("{word}")) errors.question="Use a blank or ellipsis for the missing word.";
  if(input.answer.includes("{word}")) errors.answer="Use a blank or ellipsis for the missing word.";
  if(p.grammarInput && cards?.length && input.answer.trim()) {
   const preview=grammarPreview(input,selected);
   if(!preview.model) {
    if(preview.models.length) errors.grammarModel="Choose the example card.";
    else errors[input.question.trim() ? "question" : "answer"]="Add a card word or a blank (___) to the question or answer.";
   } else {
    if(input.decisions[preview.model.id]==="exclude") errors["grammar-"+preview.model.id]="Include the example card, or choose another example.";
    if(!grammarReviewed(input,selected)) errors.grammarReview="Check the examples and confirm they are correct.";
    for(const c of selected) if(input.decisions[c.id]!=="exclude" && input.examples?.[c.id]!==undefined && !input.examples[c.id].trim()) errors["grammar-"+c.id]="Enter an example or leave this card out.";
   }
  }
  if(!p.grammarInput && input.answer.trim() && (!p.confirmedExample?.trim() || !p.confirmedWords?.length))
   errors.answer="Confirm the target example and matching cards.";
 }
 if(p.skillFocus==="phonics") {
  if(!p.phonicsSound?.trim()) errors.sound="Enter the sound and spelling.";
  const confirmed=selected.filter(c=>p.confirmedWords?.includes(c.word));
  if(cards?.length && (!confirmed.length || confirmed.some(c=>c.type!=="phonics")))
   errors.phonicsCards=selected.some(c=>c.type==="phonics")
    ? "Select matching phonics cards." : "Choose phonics vocabulary, then confirm matching words.";
 }
 if(p.preferredActivityId==="C07" && !p.stressContrastConfirmed)
  errors.stress="Confirm that the words have different stress patterns.";
 const activity=p.preferredActivityId ? activityRegistry.get(p.preferredActivityId) : undefined;
 for(const key of activity?.requirements ?? []) {
  if(!["question","categories","contrast","descriptions","statements","context","labels","sequence","clues"].includes(key)) continue;
  const input=key as keyof NonNullable<LessonPlanPreferences["activityInputs"]>;
  if(key==="question" && (p.confirmedExample?.trim() || p.grammarInput?.answer.trim() || ["C13","C21","W11"].includes(activity!.id))) continue;
  if(!p.activityInputs?.[input]?.trim()) errors["activity-"+input]="Enter "+input+" for this activity.";
 }
 if(p.project?.kind==="visit") {
  if(!p.project.scenario?.trim()) errors.scenario="Enter the visitor's needs.";
  if(!p.project.facts?.trim()) errors.facts="Enter facts for both places.";
 }
 if(p.project && !p.project.confirmed) errors.project="Confirm the inputs and matching cards.";
 return errors;
}
