import catalogue from "./catalogue.json";
import resources from "./resource-contracts.json";
import { responseDemand } from "./activity-adaptations";
import type { LessonCard } from "../lessons/types";
import type { LessonLevel, LessonPlanPreferences } from "./types";

export type StageFunction = "model" | "recognise" | "read" | "write" | "speak" | "listen" | "decode" | "segment" | "grammar" | "apply" | "assess";
type Requirement = "image" | "text" | "verb" | "adjective" | "phonics" | "question" | "categories" | "contrast" | "descriptions" | "target" | "statements" | "context" | "print" | "private" | "labels" | "sequence" | "clues";
type Mode = "observe" | "listen" | "point" | "recall" | "read" | "speak" | "write" | "sort" | "move";
type Contract = readonly [Mode, readonly StageFunction[], readonly Requirement[]];
// Each contract supplements the catalogue's original procedure and resource controls.
// Unknown teacher content is never inferred from a word label.
const contracts: Record<string, Contract> = {
 C01:["point",["model","recognise"],["image","print"]],
 C02:["listen",["model","listen"],["image"]],
 C03:["point",["recognise","listen"],["image"]],
 C04:["recall",["recognise","assess"],["image"]],
 C05:["read",["read","model"],["text"]],
 C06:["read",["decode","model"],["image","phonics"]],
 C07:["listen",["listen","model"],["image"]],
 C08:["move",["recognise","listen"],["image","verb"]],
 C09:["recall",["recognise","assess"],["image"]],
 C10:["move",["listen","recognise"],["image"]],
 C11:["sort",["apply","speak"],["categories"]],
 C12:["speak",["speak","apply"],["image","adjective","contrast"]],
 C13:["speak",["speak","grammar","read","model"],["question"]],
 C14:["speak",["speak","apply"],["private","clues"]],
 C15:["speak",["grammar","model"],["target"]],
 C16:["listen",["listen","assess"],["image","statements"]],
 C17:["sort",["read","apply"],["text","categories"]],
 C18:["write",["write","segment"],["image"]],
 C19:["recall",["assess"],[]],
 C20:["speak",["speak","apply"],["descriptions"]],
 C21:["speak",["speak","grammar"],["question"]],
 G01:["point",["apply","recognise"],["image"]],
 G02:["recall",["apply","recognise"],["image"]],
 G03:["observe",["apply","recognise"],["image"]],
 G04:["recall",["apply","recognise"],["image"]],
 G05:["speak",["apply","write","read"],[]],
 G06:["speak",["apply","speak"],["question"]],
 G07:["move",["apply","recognise"],[]],
 G08:["recall",["apply","assess"],[]],
 G09:["speak",["apply","recognise"],[]],
 G10:["recall",["apply","assess"],[]],
 G11:["speak",["apply","recognise"],[]],
 G12:["recall",["apply","assess"],[]],
 G13:["read",["apply","read"],["text"]],
 G14:["speak",["apply"],[]],
 G15:["listen",["apply","listen"],["image"]],
 W01:["point",["apply","recognise"],["image"]],
 W02:["read",["apply","read"],["text"]],
 W03:["write",["apply","write"],["image"]],
 W04:["read",["apply","grammar"],["target"]],
 W05:["write",["apply","speak"],["question"]],
 W06:["read",["apply","read"],["statements"]],
 W07:["speak",["apply","speak"],["question"]],
 W08:["write",["apply","write"],["clues"]],
 W09:["write",["apply","write"],["image"]],
 W10:["read",["apply","read"],["context","question"]],
 P01:["sort",["apply","recognise"],["image","print","categories"]],
 P02:["read",["apply","read"],["image","print","labels"]],
 P03:["point",["apply","listen"],["image","print"]],
 P04:["speak",["apply","speak"],["image","print","private","clues"]],
 P05:["sort",["apply","speak"],["image","print","sequence"]],
 P06:["read",["apply","read"],["image","print","labels"]],
 P07:["move",["apply","recognise"],["image","print","verb"]],
 P08:["recall",["apply","recognise"],["image","print"]],
 P09:["speak",["apply","speak"],["print","context","question"]],
 P10:["listen",["apply","listen"],["image","print"]],
 P11:["listen",["apply","listen"],["image","print","descriptions"]],
 P12:["write",["apply","grammar"],["print","labels","target"]],
 P13:["speak",["apply","recognise"],["image","print"]],
 P14:["speak",["apply","speak"],["print","question"]],
 P15:["recall",["apply","assess"],["image","print"]],
 W11:["speak",["apply","speak"],["question"]],
 W12:["speak",["apply","speak"],["private"]],
};
export type ActivityDefinition = {
 id:string; resourceKind:"classroom"|"game"|"worksheet"|"offline"; resourceId:string; resourceSkills:readonly string[]; requestedResourceSkills:readonly string[]; catalogue:typeof catalogue[number]; mode:Mode; functions:readonly StageFunction[];
 requirements:readonly Requirement[];
 preparation:"ready"|"confirmed"|"additional";
};
export const activityRegistry: ReadonlyMap<string,ActivityDefinition> = new Map(catalogue.map(p=>{
 const [mode,functions,requirements]=contracts[p.id];
 const preparation = requirements.some(r=>["question","categories","contrast","descriptions","statements","context","labels","sequence","clues"].includes(r)) ? "additional" : requirements.includes("target") || requirements.includes("phonics") ? "confirmed" : "ready";
 const resource=resources[p.id as keyof typeof resources];
 if (!resource || !functions) throw new Error("Missing activity contract: "+p.id);
 return [p.id,{id:p.id,resourceKind:resource.kind as ActivityDefinition["resourceKind"],resourceId:resource.id,resourceSkills:resource.skills,requestedResourceSkills:resource.requestedSkills,catalogue:p,mode,functions,requirements,preparation}];
}));
export function checkRequirements(d:ActivityDefinition,cards:LessonCard[],p:LessonPlanPreferences):string[] {
 const image=(c:LessonCard)=>Boolean(c.image || c.image_id || c.creator_image_id);
 const supplied=p.activityInputs ?? {};
 return d.requirements.filter(r=>{
  switch(r) {
   case "image": return !cards.some(image);
   case "text": return !cards.some(c=>c.word.trim());
   case "verb": return !cards.some(c=>c.type==="verb");
   case "adjective": return !cards.some(c=>c.type==="adjective");
   case "phonics": return !p.phonicsSound?.trim() || !p.confirmedWords?.length;
   case "target": return !p.confirmedExample?.trim();
   case "question": return !supplied.question?.trim() && !p.confirmedExample?.trim() && !["C13","C21","W11"].includes(d.id);
   case "print": return false; // Essential printing is explicitly listed in the procedure.
   case "private": return false; // Teacher can face the display to one learner or use a private board.
   case "labels": return !supplied.labels;
   case "sequence": return !supplied.sequence;
   default: return !supplied[r as keyof typeof supplied]?.trim();
  }
 });
}

export function renderActivity(d:ActivityDefinition,cards:LessonCard[],p:LessonPlanPreferences,level:LessonLevel):{
 teacherAction:string; studentAction:string; checkForUnderstanding:string; support:string; challenge:string;
} {
 const inputs=p.activityInputs ?? {};
 const supplied=Object.entries(inputs).filter(([k,v])=>d.requirements.includes(k as Requirement) && typeof v==="string" && v.trim()).map(([k,v])=>k+": "+v).join(" · ");
 // The original procedure is always the first instruction. Adaptations never replace it.
 const rawProcedure=p.ageGroup==="early-years" && d.id==="C02"
   ? "Cover the label. Show the picture, say the word naturally and ask children to echo and point."
   : d.id==="C19" && ["writing","listening"].includes(p.skillFocus)
   ? "Use a small sample one card at a time. Keep the labels hidden, say the word and record each learner's response before revealing."
   : d.catalogue.steps;
 const individualProcedures:Record<string,string>={
  C14:"Privately select a card and describe it without showing it. Ask the learner to identify it, then swap roles and confirm on screen.",
  G06:"Spin and follow the landed Act, Read, Spell or Scramble task. For Spell enter letters; for Scramble place tiles. Ask and answer the teacher-supplied question together, then swap roles.",
  G09:"Take turns with the learner. Choose a column to open its flashcard. Answer, reveal the word if needed, and mark the response using the game controls. A correct response drops the token; an incorrect response misses the turn.",
  G10:"Take turns with the learner. Choose a column to open a flashcard. After the response, mark it using the game controls. Correct drops the token and incorrect misses the turn. Note missed cards for final recall.",
  G14:"Take turns with the learner. Start a board and follow the displayed game rules. Require an answer before each move.",
  P04:"Print two matching sets. Give the learner one subset and keep the other. Take turns describing and identifying missing items.",
  P13:"Print small sets at stations. Demonstrate a short naming task, then guide the learner between stations on a timer.",
  W12:"Give the learner and teacher a board each and demonstrate a coordinate. Take turns calling a coordinate and identifying the vocabulary at the corresponding square, then follow the worksheet's ship or empty-board setup. Pause to correct a confused coordinate and replay it."
 };
 const procedure=p.classFormat==="individual" && individualProcedures[d.id] ? individualProcedures[d.id] : ["C13","C21"].includes(d.id) && !inputs.question && !p.targetLanguage
  ? rawProcedure.replace("the teacher's supplied question","the prompt below")
  : rawProcedure;
 const question = (p.ageGroup==="early-years" ? "What is it? Show the picture and accept a spoken word." : "") || inputs.question || (p.targetLanguage && p.confirmedExample ? "Use the question in the language reference in Target language." : "") || (p.ageGroup==="adult" && level==="beginner" ? "Which card do you need? Ask the learner to point and say ‘This one, please.’" : level==="beginner"
   ? "What word is on the card?"
   : level==="middle" ? "Can you describe the word so your partner can identify it?"
   : "How can you explain the word without naming it, and what detail helped you identify it?");
 const demand=p.ageGroup==="early-years" && ["C13","C21"].includes(d.id)
   ? "Model a short spoken turn, then invite a spoken or pointing response."
   : p.ageGroup==="adult" && level==="beginner" && d.id==="C13"
   ? "Model ‘Which card do you need?’ and ‘This one, please’ while pointing. Swap roles."
   : responseDemand(d.id,level);
 const format=p.classFormat==="individual"
   ? (d.mode==="speak" || d.requirements.includes("private") ? "The teacher takes the other role." : "")
   : p.classFormat==="small-group"
   ? (d.mode==="speak" || d.mode==="sort" ? "Swap the active role after each turn." : "")
   : d.mode==="speak" ? "Have listeners report the answer before the next speaker."
   : d.mode==="write" ? "Collect an individual response from everyone."
   : d.mode==="point" || d.mode==="move" ? "Take a signal from everyone before revealing."
   : "";
 const age=p.ageGroup==="early-years" ? "Keep responses oral, by pointing or by gesture." : "";
 const check=d.id==="C02" ? "Check that learners hear and say the intended word." : d.catalogue.assessment;
 const support=p.classFormat==="individual" && ["G09","G14"].includes(d.id) ? "Rehearse the answer together before the turn." : d.id==="C02" ? "Say the word slowly once, then naturally." : d.catalogue.support;
 const challenge=d.id==="C02" ? "Hide the label and ask learners to repeat the word after a pause."
   : d.id==="C13" || d.id==="C21" ? (p.ageGroup==="adult" && level==="beginner" ? "Swap roles and request a different card." : "Swap questioner and respondent; check that the reply answers the question.")
   : d.catalogue.challenge;
 return {
  teacherAction:procedure+(d.id==="G15" ? " Use Vocabulary mode." : "")+(demand ? " "+demand : "")+(["C13","C21"].includes(d.id) ? (p.targetLanguage ? " Use the question in Target language." : " Use this prompt: "+question) : "")+(supplied ? " Teacher-provided context: "+supplied+"." : "")+(d.requirements.includes("target") ? " Use the language reference in Target language." : ""),
  studentAction:(d.catalogue.participation+" "+format).trim(),
  checkForUnderstanding:check,
  support:support+(p.supportLevel==="high" && d.mode!=="write" ? " Demonstrate the first turn together." : "")+(age ? " "+age : ""),
  challenge:p.ageGroup==="early-years" ? "Invite a spoken or gestural response without the model." : p.supportLevel==="challenge" && ["read","write","speak","recall"].includes(d.mode)
     ? "Repeat the task without the model and check the response." : challenge,
 };
}
