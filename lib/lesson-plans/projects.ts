import type { LessonCard } from "../lessons/types";
import type { LessonPlanPreferences } from "./types";

export type ProjectStep = { minutes:number; action:string; response:string; check:string };
export type BoundedProject = { name:string; min:number; max:number; materials:string; product:string; steps:ProjectStep[] };
export function buildProject(p:LessonPlanPreferences,cards:LessonCard[]):BoundedProject | undefined {
 const project=p.project;
 if (!project) return undefined;
 if (!project.confirmed) throw new Error("Confirm the project inputs before using a project.");
 if (project.kind==="visit") {
  if (!["upper-primary","secondary","adult"].includes(p.ageGroup) || p.classFormat==="whole-class" ||
      cards.length<2 || !cards.slice(0,2).every(c=>c.image || c.image_id || c.creator_image_id) ||
      !project.scenario?.trim() || !project.facts?.trim())
   throw new Error("A class visit needs two pictured venues, a supplied visitor constraint and facts for both venues, and a small group or individual format.");
  return {name:"Plan a class visit",min:20,max:30,materials:"Two venue cards in Classroom, board with the supplied facts",product:"A recommendation supported by a supplied fact",steps:[
   {minutes:4,action:"Show the two venue cards and write the supplied facts on the board. Read the visitor constraint: "+project.scenario+". Facts: "+project.facts+".",response:"Point to each venue as its fact is read.",check:"Match each fact to the correct venue."},
   {minutes:6,action:p.classFormat==="individual"?"Ask the learner to choose a venue. Take the questioner and recorder roles and ask which venue fits the constraint.":"Assign chooser, questioner and recorder. Ask the questioner which venue fits the constraint.",response:"Compare the supplied facts and record a choice and reason.",check:"Check the reason against the supplied facts."},
   {minutes:7,action:p.classFormat==="individual"?"Swap roles with the learner. Rehearse the recommendation together and check the note against the board.":"Swap roles. Ask groups to rehearse their recommendation and check the note against the board.",response:p.classFormat==="individual"?"Ask a question, make a choice and give a reason.":"Each learner contributes a question, choice or reason.",check:"Check that the recommendation addresses the constraint."},
   {minutes:5,action:p.classFormat==="individual"?"Invite the learner to present the recommendation. Report the place and one reason back to the learner.":"Invite each group to present. Ask listeners to report the place and one reason.",response:p.classFormat==="individual"?"Present the recommendation and listen to the teacher's report.":"Present and listen for the supporting fact.",check:"Compare the listener's report with the recommendation."},
   {minutes:3,action:"Ask each learner to choose independently and give one reason.",response:"Give a choice and reason without help.",check:"Record whether the choice follows from a supplied fact."}
  ]};
 }
 if (project.kind==="interview") {
  if (cards.length<2 || !p.confirmedExample?.trim() || !p.substitutionModel?.includes("{word}") ||
      !p.confirmedWords?.length) throw new Error("An action interview needs a confirmed model, literal slot and at least two confirmed items.");
  return {name:"Action interview",min:15,max:25,materials:"Classroom cards and the confirmed question model",product:"A short interview and accurate report",steps:[
   {minutes:3,action:"Display the complete example in the grammar target. Model both turns.",response:"Listen and identify the question and answer.",check:"Check that the answer addresses the question."},
   {minutes:4,action:"Use the teacher-confirmed examples in the grammar target. Rehearse two substitutions.",response:"Ask and answer with the approved words.",check:"Check literal substitutions against the model."},
   {minutes:5,action:"Assign interviewer and respondent; take one role in individual teaching. Swap roles after two questions.",response:"Record the answers and switch roles.",check:"Check that each answer matches its question."},
   {minutes:5,action:"Ask learners to report one answer to a listener. Check the report with the respondent.",response:"Report the answer and correct any mismatch.",check:"Record whether the report matches the interview."}
  ]};
 }
 if (!p.phonicsSound?.trim() || !p.confirmedWords?.length || cards.length<2 || p.ageGroup==="early-years")
  throw new Error("A sound and spelling record needs at least two teacher-confirmed words and literate learners.");
 return {name:"Sound and spelling record",min:15,max:20,materials:"Confirmed word cards and paper",product:"An individually checked sound and spelling list",steps:[
  {minutes:3,action:"Show the confirmed spelling for "+p.phonicsSound+". Model segmenting and blending the first word.",response:"Say the sounds and blend them.",check:"Listen for the sounds in order."},
  {minutes:4,action:"Show the next confirmed words one at a time. Point to the spelling as learners blend.",response:"Segment and blend each word.",check:"Check the sound–spelling correspondence."},
  {minutes:5,action:"Hide the cards. Say the confirmed words for learners to segment and write.",response:"Write the spellings independently.",check:"Collect the first attempts before revealing."},
  {minutes:4,action:"Reveal the labels and ask learners to compare, correct and read their list.",response:"Correct a spelling and blend the word.",check:"Record independent segmentation and spelling separately."}
 ]};
}
