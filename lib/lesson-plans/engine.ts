import type { LessonCard, LessonRecord } from "../lessons/types";
import type { LessonLevel, LessonPlanPreferences, LessonPlanStage, LessonToolRecommendation } from "./types";
import { activityRegistry, checkRequirements, renderActivity, type ActivityDefinition, type StageFunction } from "./activity-registry";
import { buildProject } from "./projects";
import { grammarPreview } from "./grammar-input";

export type ResourceAccess = { game:(id:string)=>boolean; worksheet:(id:string)=>boolean; printable:boolean; planning?:boolean };
export function hash(value:string) {
 let h=2166136261;
 for (const ch of value) h=Math.imul(h ^ ch.charCodeAt(0),16777619);
 return h>>>0;
}
const ageName=(age:LessonPlanPreferences["ageGroup"])=>age==="primary" || age==="lower-primary" ? "lower primary" : age==="upper-primary" ? "upper primary" : age==="early-years" ? "kindergarten" : age;
const nameOf=(resource:string)=>resource.replace(/ (game|worksheet)\.$/,"");
export function activityBounds(id:string) { return activityRegistry.get(id)?.catalogue; }
export class LessonSelectionError extends Error {
 constructor(message:string, public readonly category:"prerequisite"|"resource"|"scheduling"|"selection"="selection", public readonly alternativeDurations: readonly number[] = []) { super(message); }
}
const hasImage=(c:LessonCard)=>Boolean(c.image || c.image_id || c.creator_image_id);
export function eligibilityReason(d:ActivityDefinition, cards:LessonCard[], p:LessonPlanPreferences, level:LessonLevel, access?:ResourceAccess):string|undefined {
 const a=d.catalogue, kind=d.resourceKind;
 if (!a.ages.includes(ageName(p.ageGroup))) return "Age group";
 if (level==="high" && !a.level.includes("independent")) return "Proficiency";
 if (level==="beginner" && !a.level.includes("beginner")) return "Proficiency";
 if (kind==="game" && !access?.planning && !access?.game(d.resourceId)) return "Game access";
 if (kind==="worksheet" && !access?.planning && !access?.worksheet(d.resourceId)) return "Worksheet access";
 if ((kind==="offline" || d.requirements.includes("print")) && !access?.printable) return "Printable access";
 if (!cards.length) return "No cards";
 const missing=checkRequirements(d,cards,p);
 if (missing.length) return "Missing "+missing.join(", ");
 if (d.requirements.includes("image") && !cards.every(hasImage)) return "All cards need images";
 if (d.requirements.includes("verb") && !cards.every(c=>c.type==="verb")) return "Action cards required";
 if (d.requirements.includes("adjective") && !cards.every(c=>c.type==="adjective")) return "Adjective cards required";
 if (d.id==="C07" && (!p.stressContrastConfirmed || new Set(cards.map(c=>c.word.toLowerCase())).size<2))
  return "Confirm at least two words with contrasting stress patterns";
 if (d.id==="C06" && !cards.every(c=>c.type==="phonics" && p.confirmedWords?.includes(c.word))) return "Confirmed phonics cards required";
 return undefined;
}
export function eligiblePatterns(lesson:LessonRecord,p:LessonPlanPreferences,level:LessonLevel,access?:ResourceAccess) {
 return [...activityRegistry.values()].flatMap(d=>{
  const cards=lesson.cards.filter(c=>c.word.trim());
  return eligibilityReason(d,cards,p,level,access) ? [] : [{pattern:d.catalogue,cards}];
 });
}

// Ordered learning contracts. The IDs are alternatives for a function, not a source of instructions.
type Slot={ids:string[]; role:StageFunction};
const slot=(role:StageFunction,ids:string):Slot=>({role,ids:ids.split(" ")});
const progression:Record<string,Slot[]>={
 teach:[slot("model","C02 C01 C05"),slot("listen","C03 C10"),slot("recognise","C04 C09"),slot("assess","C19")],
 practice:[slot("recognise","C04 C03"),slot("listen","C10 C07"),slot("assess","C19")],
 review:[slot("recognise","C04 C09"),slot("listen","C03 C10"),slot("assess","C19")],
 speaking:[slot("model","C13"),slot("listen","C03 C10"),slot("speak","C21"),slot("assess","C19")],
 listening:[slot("model","C02 C01"),slot("listen","C03 C10"),slot("recognise","C09 C04"),slot("assess","C19")],
 reading:[slot("read","C05"),slot("read","C17 C13"),slot("assess","C19")],
 writing:[slot("model","C05 C02"),slot("write","C18"),slot("assess","C19")],
 grammar:[slot("grammar","C15"),slot("speak","C13 C21"),slot("speak","C21 C13"),slot("assess","C19")],
 phonics:[slot("decode","C06"),slot("segment","C18"),slot("assess","C19")],
};
function confirmedCards(lesson:LessonRecord,p:LessonPlanPreferences) {
 return lesson.cards.filter(c=>p.confirmedWords?.includes(c.word) && c.word.trim());
}
function literalModel(p:LessonPlanPreferences,word:string) {
 return p.substitutionModel?.includes("{word}") ? p.substitutionModel.replaceAll("{word}",()=>word) : p.confirmedExample ?? "";
}
function toolFor(d:ActivityDefinition,minutes:number):LessonToolRecommendation {
 const a=d.catalogue, label=nameOf(a.resource), kind=d.id[0]==="G" ? "game" : d.id[0]==="W" ? "worksheet" : d.id[0]==="P" ? "offline" : "classroom";
 return {kind,id:d.resourceId,
  label:kind==="classroom" ? a.resource : label,reason:a.name,durationMinutes:minutes,
  settings:kind==="classroom" ? {displayMode:a.resource.includes("image+text") ? "image+text" : a.resource.includes("text") ? "text" : "image"} : undefined};
}

export function assembleStages(lesson:LessonRecord,level:LessonLevel,variant:number,p:LessonPlanPreferences,access?:ResourceAccess, suggest=true, forced?:readonly string[], searching=false, replacement?:{index:number; candidateId:string}):LessonPlanStage[] {
 if (!lesson.cards.length) throw new LessonSelectionError("Select vocabulary before generating a plan.");
 const phonics=p.skillFocus==="phonics", grammar=Boolean(p.targetLanguage?.trim());
 const confirmed=confirmedCards(lesson,p);
 if (phonics && (!p.phonicsSound?.trim() || !confirmed.length || confirmed.some(c=>c.type!=="phonics")))
  throw new LessonSelectionError("Confirm the sound, spelling and matching phonics cards.");
 if (grammar && (!p.confirmedExample?.trim() || !confirmed.length))
  throw new LessonSelectionError("Confirm the complete grammar model and compatible words.");
 if (grammar && confirmed.length>1 && !p.substitutionModel?.includes("{word}"))
  throw new LessonSelectionError("Provide a literal slot model to practise multiple confirmed words, or select one confirmed word.");
 const repeatedApproved=Boolean(p.grammarInput && p.substitutionModel &&
   grammarPreview(p.grammarInput,lesson.cards.filter(c=>!p.selectedCardIds || p.selectedCardIds.includes(c.id))).slot===p.substitutionModel);
 if (grammar && p.substitutionModel && ((p.substitutionModel.split("{word}").length!==2 && !repeatedApproved) || !p.substitutionModel.replaceAll("{word}", "").trim()))
  throw new LessonSelectionError("Use one explicit {word} slot in the confirmed model.");
 if (grammar && p.substitutionModel && !confirmed.some(c=>(
   p.grammarInput?.examples?.[c.id] ?? literalModel(p,c.word)
 )===p.confirmedExample))
  throw new LessonSelectionError("The literal slot model must reproduce the complete confirmed example with one approved word.");
 if (grammar && phonics) throw new LessonSelectionError("Choose phonics or grammar as the primary task.");
 if (p.ageGroup==="early-years" && ["writing","reading"].includes(p.skillFocus))
  throw new LessonSelectionError("Choose an oral or picture outcome for kindergarten, or select a literacy age group.");
 const selected=p.selectedCardIds ? lesson.cards.filter(c=>p.selectedCardIds!.includes(c.id)) : lesson.cards;
 const cards=(grammar || phonics ? confirmed.filter(c=>selected.some(s=>s.id===c.id)) : selected).filter(c=>c.word.trim());
 if (!cards.length) throw new LessonSelectionError("Select cards with word labels.");
 const skill=phonics ? "phonics" : grammar ? "grammar" : p.skillFocus==="balanced" ? p.purpose : p.skillFocus;
 const informationGap=Boolean(access?.printable) && skill==="speaking" && !p.project && cards.length>=2 &&
  ["secondary","adult"].includes(p.ageGroup) && level!=="beginner";
 let project:ReturnType<typeof buildProject>;
 try { project=buildProject(p,cards); } catch(e) { throw new LessonSelectionError((e as Error).message); }
 if(p.project?.kind==="sound" && !phonics || p.project?.kind==="interview" && !grammar || p.project?.kind==="visit" && skill!=="speaking")
  throw new LessonSelectionError("Choose the matching phonics, confirmed grammar or speaking objective for this project.");
 const seed=hash(lesson.id+JSON.stringify(p)+level+variant);
 const candidates=[...activityRegistry.values()].filter(d=>!eligibilityReason(d,cards,p,level,access));
 const get=(id:string)=>candidates.find(d=>d.id===id);
 const chosen:Array<{d:ActivityDefinition;role:StageFunction;minutes:number;cards:LessonCard[]}>=[];
 const ageProgressions:Record<string,Record<string,Slot[]>>={
  "early-years":{
   teach:[slot("model","C02"),slot("listen","C03 C10"),slot("recognise","C04 C09"),slot("assess","C19")],
   practice:[slot("recognise","C04 C09"),slot("listen","C10 C03"),slot("assess","C19")],
   review:[slot("recognise","C09 C04"),slot("listen","C03 C10"),slot("assess","C19")]
  },
  adult:{
   teach:[slot("model","C02 C05"),slot("listen","C03 C10"),slot("speak","C13 C21"),slot("assess","C19")],
   practice:[slot("recognise","C04 C05"),slot("speak","C21 C13"),slot("assess","C19")],
   review:[slot("recognise","C04 C05"),slot("speak","C13 C21"),slot("assess","C19")]
  }
 };
 const adultBeginnerSpeaking=p.ageGroup==="adult" && level==="beginner" && skill==="speaking";
 const sequence=adultBeginnerSpeaking
  ? [slot("model","C13"),slot("listen","C03 C10"),slot("speak","C21"),slot("assess","C19")]
  : ageProgressions[p.ageGroup]?.[skill] ?? progression[skill] ?? progression[p.purpose];
 for (const [position,s] of sequence.entries()) {
  const options=s.ids.map(get).filter((d):d is ActivityDefinition=>Boolean(d))
   .filter(d=>d.functions.includes(s.role) && d.id!==chosen.at(-1)?.d.id && !chosen.some(t=>t.d.id===d.id));
  // Keep the reviewed instructional preference; the seed only breaks ties below in resource selection.
  const d=forced ? options.find(d=>d.id===forced[position]) :
   options.length ? options[variant===0 ? 0 : hash(lesson.id+level+variant+":"+s.role)%options.length] : undefined;
  if (!d && !searching && !forced) {
   let attempts=0;
   const visit=(index:number,ids:string[]):LessonPlanStage[] | undefined=>{
    if(attempts>=64) return undefined;
    if(index===sequence.length) {
     attempts++;
     try { return assembleStages(lesson,level,variant,p,access,false,ids,true); }
     catch(error) { if(!(error instanceof LessonSelectionError)) throw error; return undefined; }
    }
    for(const id of sequence[index].ids) {
     const candidate=get(id);
     if(candidate && candidate.functions.includes(sequence[index].role) && !ids.includes(id)) {
      const result=visit(index+1,[...ids,id]);
      if(result) return result;
     }
    }
   };
   const result=visit(0,[]);
   if(result) return result;
  }
  if (!d) {
   const reasons=s.ids.map(id=>[id,eligibilityReason(activityRegistry.get(id)!,cards,p,level,access) ?? "already used"]).map(([id,reason])=>activityRegistry.get(id)!.catalogue.name+": "+reason).join("; ");
   throw new LessonSelectionError("No compatible "+s.role+" activity for these cards. "+reasons+". Choose an activity with the needed content or revise the skill.","prerequisite");
  }
  chosen.push({d,role:s.role,minutes:d.catalogue.min,cards});
 }
 // Purpose changes the entry task while the skill keeps its own evidence.
 if(p.skillFocus!=="balanced" && !grammar && !phonics && !adultBeginnerSpeaking && !(skill==="speaking" && p.purpose==="teach")) {
  const entry=p.purpose==="review" ? ["C04","C05"] : p.purpose==="practice" ? ["C03","C04"] : ["C02","C05"];
  const d=entry.map(get).find((d):d is ActivityDefinition=>Boolean(d && !chosen.some(t=>t.d.id===d.id)));
  if(d && chosen.reduce((n,t)=>n+t.d.catalogue.min,0)+d.catalogue.min+3<=p.durationMinutes)
   chosen.unshift({d,role:p.purpose==="teach" ? "model" : "recognise",minutes:d.catalogue.min,cards});
 }
 const resourceFits=(d:ActivityDefinition)=> {
  if(d.id===p.preferredActivityId && ["teach","practice","review"].includes(skill)) return true;
  const resourceSkill=skill==="teach" || skill==="practice" || skill==="review" ? "balanced" : skill;
  return d.resourceSkills.includes(resourceSkill) ||
   (d.id===p.preferredActivityId && d.requestedResourceSkills.includes(resourceSkill));
 };
 const preferred=p.preferredActivityId ? get(p.preferredActivityId) : undefined;
 if(p.preferredActivityId && !preferred) {
  const definition=activityRegistry.get(p.preferredActivityId);
  throw new LessonSelectionError("The requested activity is unavailable. "+(definition ? eligibilityReason(definition,cards,p,level,access) ?? "" : "Unknown activity."));
 }
 if(preferred && /^[GPW]/.test(preferred.id) && preferred.id[0]!=="P" &&
    (!resourceFits(preferred) || (preferred.id[0]==="G" ? !p.gameCount : !p.worksheetCount)))
  throw new LessonSelectionError("The selected resource must fit the objective and the requested resource count.");
 if(preferred && /^[CP]/.test(preferred.id) && !chosen.some(t=>t.d.id===preferred.id)) {
  const roles:Record<string,StageFunction[]>={
   balanced:["recognise","model","listen","speak","apply"],teach:["model","recognise","listen","apply"],
   practice:["recognise","speak","apply","listen"],review:["recognise","speak","apply","listen"],
   speaking:["speak"],listening:["listen"],reading:["read"],writing:["write"],
   grammar:["grammar","speak"],phonics:["decode","segment","read"]
  };
  const role=roles[skill]?.find(r=>preferred.functions.includes(r));
  if(!role) throw new LessonSelectionError("The selected activity does not serve this lesson objective.");
  chosen.splice(chosen.length-1,0,{d:preferred,role,minutes:preferred.catalogue.min,cards});
 }
 const resources:typeof chosen=[];
 for (const [kind,count] of [["G",p.gameCount],["W",p.worksheetCount]] as const) {
  const used=new Set<string>();
  for(let i=0;i<count;i++) {
   const d=candidates.filter(d=>d.resourceKind===(kind==="G" ? "game" : "worksheet") && resourceFits(d) && !used.has(d.catalogue.resource))
    .sort((a,b)=>Number(b.id===preferred?.id)-Number(a.id===preferred?.id) || hash(seed+":"+a.id)-hash(seed+":"+b.id))[0];
   if(!d) throw new LessonSelectionError("The requested "+(kind==="G" ? "games" : "worksheets")+" cannot all serve this objective with the available access and content. Try an explicitly lower count or provide the required activity inputs.","resource");
   used.add(d.catalogue.resource);
   resources.push({d,role:"apply",minutes:d.catalogue.min,cards});
  }
 }
 chosen.splice(chosen.length-1,0,...resources);
 // Each stage works through manageable groups of four. Budget additional groups explicitly.
 const groupExtra=Math.max(0,Math.ceil(cards.length/4)-1);
 for(const t of chosen) t.minutes+=t.role==="assess" ? 0 : groupExtra;
 // Optional stages have distinct instructional functions. Add only when the base
 // progression cannot accommodate the requested time, and never repeat an ID.
 const extensions:Record<string,Slot[]>={
  teach:[slot("listen","C10 C03"),slot("speak","C13 C21"),slot("recognise","C09"),slot("write","C18"),slot("model","C05")],
  practice:[slot("speak","C13 C21"),slot("recognise","C09"),slot("write","C18"),slot("listen","C10 C03")],
  review:[slot("speak","C13 C21"),slot("recognise","C10"),slot("write","C18"),slot("listen","C10 C03")],
  speaking:[slot("speak","C13 C21"),slot("listen","C10 C03")],
  listening:[slot("listen","C10 C03"),slot("recognise","C09"),slot("speak","C13 C21")],
  reading:[slot("speak","C21"),slot("write","C18")],
  writing:[slot("read","C13"),slot("speak","C21")],
  grammar:[slot("speak","C21 C13"),slot("recognise","C04"),slot("listen","C10 C03")],
  phonics:[slot("read","C05"),slot("listen","C03"),slot("recognise","C04"),slot("listen","C02")]
 };
 const cap=(t:typeof chosen[number])=>Math.min(t.d.catalogue.max,
  p.ageGroup==="early-years" ? Math.max(t.minutes,5+Math.ceil(cards.length/4)*2)
   : Math.max(t.minutes,t.d.catalogue.min+Math.ceil(cards.length/4)*2+3));
 const extraBudget=p.durationMinutes-3-(p.durationMinutes>=90 ? 10 : 0)-(project?.steps.reduce((n,s)=>n+s.minutes,0) ?? 0);
 for(const extension of extensions[skill] ?? []) {
  if(chosen.reduce((n,t)=>n+cap(t),0)>=extraBudget) break;
  const d=extension.ids.map(get).find((d):d is ActivityDefinition=>Boolean(d && d.functions.includes(extension.role) && !chosen.some(t=>t.d.id===d.id)));
  if(d) chosen.splice(chosen.length-1,0,{d,role:extension.role,minutes:d.catalogue.min,cards});
 }
 const setup=3, pause=p.durationMinutes>=90 ? 10 : 0;
 const projectTime=project ? project.steps.reduce((n,s)=>n+s.minutes,0) : 0;
 if(project && (projectTime<project.min || projectTime>project.max)) throw new LessonSelectionError("Project duration is outside its bounds.");
 const available=p.durationMinutes-setup-pause-projectTime;
 const min=chosen.reduce((n,t)=>n+t.minutes,0);
 // Cap short oral rounds for young learners and limit lexical tasks to the
 // number of meaningful turns available. Projects retain their own bounds.
 const caps=chosen.map(cap);
 const max=caps.reduce((n,m)=>n+m,0);
 if(chosen.some(t=>t.minutes>t.d.catalogue.max) || available<min || available>max) {
  // Explore a bounded set of alternative stage contracts before declaring
  // scheduling failure. Each branch still passes the same eligibility gates.
  if(!searching && !forced) {
   let attempts=0;
   const alternatives:string[][]=[];
   const visit=(index:number,ids:string[])=>{
    if(alternatives.length>=64) return;
    if(index===sequence.length) { alternatives.push(ids); return; }
    const slot=sequence[index];
    for(const id of slot.ids) {
     const d=get(id);
     if(d && d.functions.includes(slot.role) && !ids.includes(id)) visit(index+1,[...ids,id]);
    }
   };
   visit(0,[]);
   for(const ids of alternatives) {
    if(++attempts>64) break;
    try { return assembleStages(lesson,level,variant,p,access,false,ids,true); }
    catch(error) { if(!(error instanceof LessonSelectionError)) throw error; }
   }
  }
  const low=setup+pause+projectTime+min, high=setup+pause+projectTime+max;
  const reason=chosen.some(t=>t.minutes>t.d.catalogue.max)
   ? "A stage exceeds its activity limit for "+cards.length+" cards."
   : available<min ? "The selected cards and resources need at least "+low+" minutes for this progression."
   : "The selected sequence supports at most "+high+" minutes. The bounded search may not cover every possible sequence. More time needs a compatible bounded project or a different learning objective.";
  const alternatives:number[]=[];
  if(suggest) for(const durationMinutes of [30,40,50,60,90,120] as const) {
   if(durationMinutes===p.durationMinutes) continue;
   try {assembleStages(lesson,level,variant,{...p,durationMinutes},access,false); alternatives.push(durationMinutes);} catch { /* infeasible */ }
  }
  alternatives.sort((a,b)=>Math.abs(a-p.durationMinutes)-Math.abs(b-p.durationMinutes));
  throw new LessonSelectionError(reason+(alternatives.length ? " Feasible with the same cards and resources: "+alternatives.join(", ")+" minutes." : " No available duration fits these settings. Supply suitable project inputs or revise the objective or resource counts."),"scheduling",alternatives);
 }
 let extra=available-min;
 while(extra>0) for(const [i,t] of chosen.entries()) if(extra && t.minutes<caps[i]) {t.minutes++;extra--;}
 // A replacement is rendered through the same instructional rules as the plan.
 // Keep the allocated time, role and resource type, and recheck access.
 if(replacement) {
  const original=chosen[replacement.index], candidate=get(replacement.candidateId);
  if(!original || !candidate || !candidate.functions.includes(original.role) ||
     candidate.resourceKind!==original.d.resourceKind ||
     chosen.some(t=>t.d.id===candidate.id) ||
     !candidate.catalogue.skills.some(s=>original.d.catalogue.skills.includes(s)) ||
     original.minutes<candidate.catalogue.min || original.minutes>candidate.catalogue.max ||
     (["game","worksheet"].includes(candidate.resourceKind) &&
      (!resourceFits(candidate) || chosen.some(t=>t!==original && t.d.resourceKind===candidate.resourceKind && t.d.resourceId===candidate.resourceId))))
   throw new LessonSelectionError("This activity cannot be replaced with that choice.");
  original.d=candidate;
 }
 let cursor=3;
 const stages:LessonPlanStage[]=[{id:"setup",time:"0–3 min",title:"Orient learners",purpose:"Orientation",
  teacherAction:(p.ageGroup==="early-years" ? "Show two cards and demonstrate the response signal." : "Open Classroom and demonstrate the response expected in the first task."),
  studentAction:p.ageGroup==="early-years" ? "Point or copy the signal." : "Try the response signal.",
  checkForUnderstanding:"Check that learners can see or hear the prompt."}];
 const add=(s:Omit<LessonPlanStage,"time">,minutes:number)=>{stages.push({...s,time:cursor+"–"+(cursor+minutes)+" min"});cursor+=minutes;};
 for(const [i,t] of chosen.entries()) {
  if(i===Math.floor(chosen.length/2) && pause) add({id:"break",title:"Break",purpose:"Rest",teacherAction:"Pause for ten minutes.",studentAction:"Rest.",checkForUnderstanding:"Check readiness to resume."},pause);
  if(t.role==="assess" && project) {
   for(const [j,s] of project.steps.entries()) add({id:"project-"+j,title:project.name+" · "+(j+1),purpose:"Project",teacherAction:s.action,studentAction:s.response,checkForUnderstanding:s.check},s.minutes);
  }
  const rendered=renderActivity(t.d,t.cards,p,level);
  const groups=Array.from({length:Math.ceil(cards.length/4)},(_,n)=>cards.slice(n*4,n*4+4).map(c=>c.word.replaceAll("_"," ")).join(", "));
  let action=rendered.teacherAction;
  if(p.ageGroup==="early-years" && groups.length>1 && t.role!=="assess")
   action+=" Allow about "+Math.floor(t.minutes/groups.length)+" minutes per picture group.";

  // List the teaching set once at the first activity. Subsequent stages use
  // the same ordered groups unless the task requires a different set.
  if(i===0) action+=" Use these groups for each task: "+groups.join(" / ")+".";

  if(grammar && !t.d.requirements.includes("target") && !["C13","C21"].includes(t.d.id) && ["grammar","speak","assess","apply","recognise","listen"].includes(t.role))
   action+=" Use the confirmed language reference in Target language"+(t.role==="assess" ? " with the model hidden." : ".");
  if(phonics && t.role!=="assess") {
   const phonicsAction=t.role==="decode" ? "Point to the confirmed spelling in Target language. Say each sound, then blend."
    : t.role==="segment" ? "Say the word with the label hidden. Learners segment it, write the spelling, then reveal to check."
    : t.role==="read" ? "Ask learners to decode the written word before revealing the picture."
    : "";
   action=t.role==="segment" ? "Say the confirmed word with its label hidden. Learners segment it, write the spelling and reveal it to check."
    : action+(phonicsAction ? " "+phonicsAction : "");
   if(t.role==="read") {
    rendered.studentAction="Decode the written word, then identify its meaning.";
    rendered.checkForUnderstanding="Listen for the sound sequence and check that the learner identifies the word.";
   }
  }
  if(t.role==="assess") {
   const evidence=p.project?.kind==="visit" ? "Ask each learner to recommend a venue and give a reason from the supplied facts. Record whether the reason fits the visitor constraint." : grammar ? "Ask each learner to use the confirmed model independently. Check form and meaning." :
    phonics ? "Show a confirmed word without saying it. Record independent segmentation and blending." :
    skill==="writing" ? "Say a word without showing its spelling. Collect each learner's written word and check spelling." :
    skill==="reading" ? "Show a written word without saying it. Ask each learner to read it and identify its meaning." :
    skill==="listening" ? "Say a word without pointing. Ask each learner to select its matching card." :
    skill==="speaking" ? (level==="beginner" && p.ageGroup==="adult"
     ? "Ask each learner to request a card. Record whether the listener points to the intended card."
     : level==="beginner" ? "Ask each learner to answer the card question aloud without an answer model. Record whether the listener identifies the word."
     : level==="middle" ? "Ask each learner to explain a selected word without naming it. Record whether the listener identifies it."
     : "Ask each learner to paraphrase a selected word without naming it. The listener asks for clarification and reports the meaning. Record whether the explanation and clarification resolve the meaning.") :
    "Ask each learner to identify a selected word independently before revealing.";
   action=(["speaking","reading","writing","listening","grammar","phonics"].includes(skill) || p.project?.kind==="visit"
    ? "Use a small sample one card at a time. Record each learner's first response. " : rendered.teacherAction+" ")+evidence;
   rendered.checkForUnderstanding="Record the independent response before offering any cue.";
   rendered.studentAction=p.project?.kind==="visit" ? "Give an independent choice and a reason from the supplied facts."
    : grammar ? "Use the confirmed model independently in an exchange."
    : phonics ? "Segment and blend the written word independently."
    : skill==="writing" ? "Write the word independently before the answer is revealed."
    : skill==="reading" ? "Read the written word and identify its meaning."
    : skill==="listening" ? "Listen and select the matching card."
    : skill==="speaking" ? (level==="beginner" && p.ageGroup==="adult" ? "Request a card and point to the card requested."
     : level==="beginner" ? "Answer the card question aloud and listen to the reply." : "Explain the word aloud and listen to the listener's interpretation.")
    : "Identify the selected word before the answer is revealed.";
  } else if(t.role==="speak" && !grammar) {
   action+=p.project?.kind==="visit" ? " Compare the two venues using the supplied visit facts. Ask which fits the visitor constraint and why."
    : level==="beginner" && p.ageGroup==="adult" ? " Ask for a card using ‘This one, please.’ The listener points to it on the display. Swap roles."
    : level==="beginner" ? " Ask the speaker the card question. The listener points to the matching card."
    : " Ask the speaker to explain the card without naming it. The listener identifies it and asks for clarification if needed.";
  }
  if(t.d.id==="W01" && skill==="listening") action+=" Cover the written words. Say one word at a time and ask learners to match the picture before uncovering the word column.";
  if(t.d.id[0]==="G" && skill==="speaking") action+=" After the game turn, have a listener identify the card from the speaker's explanation and ask for clarification.";
  if(t.d.id[0]==="G" && skill==="listening") action+=" Say the card word without pointing before the turn. Ask listeners to identify it, then reveal the answer.";
  if(t.d.id[0]==="G" && skill==="writing") action+=" After the landed task, hide the label and collect the learner's written spelling before revealing.";
  if(["G05","G06"].includes(t.d.id) && grammar) action+=" After the landed task, use the confirmed model with an approved card. The spin determines the game task, not the grammar form.";
  if(t.role==="assess" && ["writing","listening","speaking","reading","grammar","phonics"].includes(skill))
   rendered.support="Record the independent response first. Offer a cue only on a second attempt.";
  if(skill==="writing" && ["C13","C21"].includes(t.d.id))
   action+=" After the exchange, ask learners to write the words they heard and compare with the labels.";
  if(skill==="reading" && ["C13","C21"].includes(t.d.id))
   action+=" Ask learners to read the card before answering. Check meaning after the response.";
  if(grammar) {
   rendered.support="Keep the confirmed model visible for the first rehearsal.";
   rendered.challenge="Hide the model and use another approved substitution without changing the frame.";
  }
  if(phonics) {
   rendered.support="Point to the spelling while saying each sound together.";
   rendered.challenge="Segment and blend another confirmed word without a spoken model.";
  }
  if(t.role==="assess") rendered.support="Record the independent response first. Offer a cue only on a second attempt.";
  if(t.role==="assess" && skill==="speaking" && level==="beginner" && p.ageGroup==="adult")
   rendered.challenge="Request a different card without the model.";
  if(informationGap && t.role==="speak") {
   action=p.classFormat==="individual"
    ? "Model an exchange by describing a card without naming it. Share a set of printed cards with the learner. Take turns privately selecting and describing a card. The other person chooses from the remaining cards and asks for clarification if needed."
    : "Model an exchange by describing a card without naming it. Give each pair a set of printed cards. The speaker privately selects one. The listener chooses from the other cards and asks for clarification if needed. Swap roles. "+
      (p.classFormat==="whole-class" ? "Demonstrate for the class, then circulate among pairs." : "Circulate among pairs.");
   if(i===0) action+=" Use these groups for each task: "+groups.join(" / ")+".";
   rendered.studentAction="Describe the hidden card, identify it from the description, then swap roles.";
   rendered.checkForUnderstanding="Check whether the listener selects the intended card and uses the clarification.";
  }
  if(informationGap && t.role==="assess") {
   action="Give the speaker a hidden printed card. Ask for "+(level==="high" ? "a paraphrase" : "a description")+" without its name. The listener selects the matching card and asks for clarification if needed. Record the first choice and whether clarification resolves it.";
   rendered.studentAction="Describe or identify the hidden card, then exchange roles.";
   rendered.checkForUnderstanding="Record accurate identification and successful clarification for each learner.";
  }
  add({id:"activity-"+i,patternId:t.d.id,title:t.d.catalogue.name,purpose:t.role,teacherAction:action,
   studentAction:rendered.studentAction,checkForUnderstanding:rendered.checkForUnderstanding,
   support:rendered.support,challenge:rendered.challenge,tool:toolFor(t.d,t.minutes)},t.minutes);
 }
 if(cursor!==p.durationMinutes || stages.at(-1)?.purpose!=="assess") throw new LessonSelectionError("The lesson schedule could not be validated.");
 return stages;
}

export function suggestActivityReplacement(lesson:LessonRecord, level:LessonLevel, variant:number,
 p:LessonPlanPreferences, access:ResourceAccess, stage:LessonPlanStage):LessonPlanStage|undefined {
 if(!stage.patternId || !stage.tool?.durationMinutes || !/^activity-\d+$/.test(stage.id)) return undefined;
 const index=Number(stage.id.slice("activity-".length));
 const original=activityRegistry.get(stage.patternId);
 if(!original) return undefined;
 for(const candidate of activityRegistry.values()) {
  if(candidate.id===original.id || candidate.resourceKind!==original.resourceKind ||
     !candidate.catalogue.skills.some(s=>original.catalogue.skills.includes(s))) continue;
  try {
   const stages=assembleStages(lesson,level,variant,p,access,true,undefined,false,
    {index,candidateId:candidate.id});
   const result=stages.find(s=>s.patternId===candidate.id && s.purpose===stage.purpose);
   if(result && result.tool?.durationMinutes===stage.tool.durationMinutes) return result;
  } catch(error) { if(!(error instanceof LessonSelectionError)) throw error; }
 }
 return undefined;
}
