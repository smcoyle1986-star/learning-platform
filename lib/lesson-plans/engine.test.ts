import test from "node:test";
import assert from "node:assert/strict";
import { assembleStages, eligibilityReason, LessonSelectionError, activityBounds, suggestActivityReplacement } from "./engine";
import { activityRegistry, renderActivity } from "./activity-registry";
import { buildProject } from "./projects";
import { lessonMaterials } from "./materials";
import { buildLessonPlanDraft } from "./generate";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import type { LessonRecord } from "../lessons/types";

const access={game:()=>true,worksheet:()=>true,printable:true};
const lesson:LessonRecord={id:"fixture",name:"Actions",cards:["read","write","draw","sing"].map((word,i)=>({id:String(i),word,type:"verb",image:"/fixture/"+i+".png"}))};
const inputs={question:"What can you see?",categories:"Teacher confirms categories A and B",contrast:"Teacher confirms the contrast",descriptions:"Two teacher descriptions",statements:"Two teacher statements",context:"Teacher supplied text",labels:"Separate word labels",sequence:"Teacher supplied order",clues:"Teacher supplied clues"};
const grammar={...defaults,targetLanguage:"Can you ...?",confirmedExample:"Can you read? Yes, I can.",substitutionModel:"Can you {word}? Yes, I can.",confirmedWords:lesson.cards.map(c=>c.word)};
test("generated lessons and visit projects give each teaching format a complete procedure",()=>{
 const places:LessonRecord={id:"places",name:"Places",cards:["park","museum","library","school","hospital","bank","zoo","cafe"].map((word,i)=>({id:String(i),word,type:"noun",image:"/fixture/"+i+".png"}))};
 for(const classFormat of ["individual","small-group","whole-class"] as const) {
  const prefs={...defaults,ageGroup:"adult" as const,classFormat,skillFocus:"speaking" as const,durationMinutes:40 as const};
  const stages=assembleStages(places,"middle",0,prefs,access);
  assert(stages.every(s=>s.teacherAction && s.studentAction && s.checkForUnderstanding));
  if(classFormat==="individual") assert(!stages.some(s=>/give each pair|circulate among pairs|ask groups|each group/i.test(s.teacherAction)));
 }
 for(const classFormat of ["individual","small-group"] as const) {
  const p={...defaults,ageGroup:"adult" as const,classFormat,skillFocus:"speaking" as const,project:{kind:"visit" as const,scenario:"An indoor visit",facts:"Park: outdoors. Museum: indoors.",confirmed:true}};
  const project=buildProject(p,places.cards)!;
  const text=project.steps.map(s=>s.action+" "+s.response).join(" ");
  if(classFormat==="individual") {
   assert(!/ask groups|each group|each learner contributes/i.test(text));
   assert.match(text,/teacher|learner/i);
  } else assert.match(text,/groups|group/);
 }
 for(const id of ["C14","G06","G09","G10","G14","P04","P13","W12"]) {
  const result=renderActivity(activityRegistry.get(id)!,lesson.cards,{...defaults,classFormat:"individual",activityInputs:inputs},"middle");
  assert(!/ask the team|after the team|alternate teams|team discussion|team rehearsal|rotate groups|each partner|both partners/i.test(Object.values(result).join(" ")),id);
 }
});
test("all 63 procedures survive rendering and retain their checks",()=>{
 assert.equal(activityRegistry.size,63);
 for(const d of activityRegistry.values()) {
  const r=renderActivity(d,lesson.cards,{...grammar,activityInputs:inputs,phonicsSound:"short a"}, "middle");
  assert(r.teacherAction.startsWith(d.catalogue.steps),d.id);
  assert.equal(r.checkForUnderstanding,d.id==="C02" ? "Check that learners hear and say the intended word." : d.catalogue.assessment,d.id);
  assert(r.studentAction.includes(d.catalogue.participation),d.id);
 }
 for(const [a,b] of [["C03","C04"],["C05","C17"],["C17","C13"],["C13","C21"],["C15","C21"]]) {
  assert.notEqual(renderActivity(activityRegistry.get(a)!,lesson.cards,defaults,"middle").teacherAction,
   renderActivity(activityRegistry.get(b)!,lesson.cards,defaults,"middle").teacherAction);
 }
});
test("essential inputs, age and entitlement are enforced",()=>{
 for(const id of ["C11","C16","C17","C20","W04","W06","W10"]) {
  assert(eligibilityReason(activityRegistry.get(id)!,lesson.cards,defaults,"middle",access),id);
 }
 assert(eligibilityReason(activityRegistry.get("G01")!,lesson.cards,defaults,"middle",{...access,game:()=>false}));
 assert(eligibilityReason(activityRegistry.get("C18")!,lesson.cards,{...defaults,ageGroup:"early-years"},"middle",access));
 assert(eligibilityReason(activityRegistry.get("C01")!,lesson.cards,defaults,"middle",{...access,printable:false}));
 assert.throws(()=>assembleStages(lesson,"middle",0,{...defaults,gameCount:1},{...access,game:()=>false}),LessonSelectionError);
});
test("literal grammar slots never infer inflections or markup",()=>{
 const special={...lesson,cards:[{...lesson.cards[0],word:"<read>"},lesson.cards[1]]};
 const p={...grammar,confirmedExample:"Can you <read>? Yes, I can.",confirmedWords:["<read>","write"]};
 const stages=assembleStages(special,"middle",0,{...p,durationMinutes:30},access);
 assert(stages.some(s=>s.teacherAction.includes("language reference")));
 const materials=lessonMaterials(special,p,stages);
 assert(materials.includes("Can you write? Yes, I can."));
 assert(materials.includes("Can you <read>? Yes, I can."));
 assert.throws(()=>assembleStages(lesson,"middle",0,{...grammar,substitutionModel:undefined},access),LessonSelectionError);
 assert.throws(()=>assembleStages(lesson,"middle",0,{...grammar,substitutionModel:"Can you {word}ed?"},access),LessonSelectionError);
});
test("phonics, skill evidence and timings",()=>{
 const phonics={...lesson,cards:["cat","hat","bat"].map((word,i)=>({id:String(i),word,type:"phonics",image:"/x"}))};
 const p={...defaults,skillFocus:"phonics" as const,phonicsSound:"/æ/ spelled a",confirmedWords:["cat","hat","bat"]};
 assert.throws(()=>assembleStages(phonics,"beginner",0,{...p,confirmedWords:[]},access));
 assert(assembleStages(phonics,"beginner",0,p,access).some(s=>s.teacherAction.includes("blend")));
 for(const skillFocus of ["balanced","speaking","listening","reading","writing"] as const) {
  const prefs={...defaults,skillFocus,gameCount:1 as const,worksheetCount:1 as const};
  const stages=assembleStages(lesson,"middle",0,prefs,access);
  assert.deepEqual(stages,assembleStages(lesson,"middle",0,prefs,access));
  assert.equal(stages.at(-1)?.purpose,"assess");
  assert.equal(stages.filter(s=>s.tool?.kind==="game").length,1);
  assert.equal(stages.filter(s=>s.tool?.kind==="worksheet").length,1);
  assert.match(stages.at(-1)!.time,/–50 min/);
  const patterns=stages.filter(s=>s.patternId);
  for(const [i,s] of patterns.entries()) {
   assert.notEqual(s.patternId,patterns[i-1]?.patternId);
   const b=activityBounds(s.patternId!)!;
   assert(s.tool!.durationMinutes!>=b.min && s.tool!.durationMinutes!<=b.max);
  }
  const last=stages.at(-1)!.teacherAction;
  if(skillFocus==="writing") assert.match(last,/spell|written|write/);
  if(skillFocus==="reading") assert.match(last,/read/);
  if(skillFocus==="listening") assert.match(last,/Say a word/);
  if(skillFocus==="speaking") assert.match(last,/explain/);
 }
});
test("coverage and bounded projects reject missing inputs and infeasible durations",()=>{
 const large={...lesson,cards:Array.from({length:12},(_,i)=>({id:String(i),word:"word"+i,image:"/x"}))};
 const s=assembleStages(large,"middle",0,{...defaults,durationMinutes:60},access);
 for(const c of large.cards) assert(s.some(t=>t.teacherAction.includes(c.word)));
 assert.throws(()=>assembleStages(lesson,"middle",0,{...defaults,durationMinutes:120},access));
 assert.throws(()=>buildProject({...defaults,project:{kind:"visit",confirmed:true}},lesson.cards));
 const visit=buildProject({...defaults,ageGroup:"adult",classFormat:"small-group",project:{kind:"visit",scenario:"A dry afternoon",facts:"Park outside, museum inside",confirmed:true}},lesson.cards)!;
 assert.equal(visit.steps.reduce((n,s)=>n+s.minutes,0),25);
 assert(visit.steps.every(s=>s.action && s.response && s.check));
});
test("age, proficiency and format change actual responses",()=>{
 const d=activityRegistry.get("C04")!;
 const a=renderActivity(d,lesson.cards,{...defaults,ageGroup:"early-years",classFormat:"individual"},"beginner");
 const b=renderActivity(d,lesson.cards,{...defaults,ageGroup:"adult",classFormat:"whole-class"},"high");
 assert.match(a.teacherAction,/first sound/);
 assert.match(b.teacherAction,/explain/);
 assert.match(a.studentAction,/Name or pass/);
 assert.match(b.studentAction,/Name or pass/);
 assert.throws(()=>assembleStages(lesson,"beginner",0,{...defaults,ageGroup:"early-years",skillFocus:"writing"},access));
});

test("manageable groups cover every selected card and disclose exclusions",()=>{
 for(const count of [8,12,16,20]) {
  const cards=Array.from({length:count},(_,i)=>({id:String(i),word:"item-"+i,image:"/x"}));
  const l={...lesson,cards};
  // A longer feasible slot may require an explicit project or a smaller subset.
  const p={...defaults,durationMinutes:60 as const};
  try {
   const stages=assembleStages(l,"middle",0,p,access);
   const teaching=stages.filter(s=>s.patternId && s.purpose!=="assess");
   for(const card of cards) assert(teaching.some(s=>s.teacherAction.includes(card.word)));
  } catch(error) {assert(error instanceof LessonSelectionError);}
  const selected=cards.slice(0,4).map(c=>c.id);
  const stages=assembleStages(l,"middle",0,{...defaults,selectedCardIds:selected},access);
   assert.match(lessonMaterials(l,{...defaults,selectedCardIds:selected},stages),/Teaching subset excludes/);
 }
});
test("real billing predicates constrain requested resources",async()=>{
 const {buildBillingAccessSnapshot,normalizeSubscriptionRecord,canAccessGame,canAccessWorksheetType}=await import("../billing/access");
 const free=buildBillingAccessSnapshot({userId:"synthetic",now:new Date("2026-12-29T12:00:00Z")});
 const premium=buildBillingAccessSnapshot({userId:"synthetic",subscription:normalizeSubscriptionRecord({user_id:"synthetic",subscription_status:"active",subscription_tier:"premium"})});
 for(const snapshot of [free,premium]) {
  const permissions={game:(id:string)=>canAccessGame(snapshot,id),worksheet:(id:string)=>canAccessWorksheetType(snapshot,id as Parameters<typeof canAccessWorksheetType>[1]),printable:true};
  for(const d of activityRegistry.values()) {
   if(d.id==="G01" && !permissions.game("image-reveal")) assert.equal(eligibilityReason(d,lesson.cards,defaults,"middle",permissions),"Game access");
  }
  const stages=assembleStages(lesson,"middle",0,{...defaults,ageGroup:"upper-primary",gameCount:1,worksheetCount:1},permissions);
  assert.equal(stages.filter(s=>s.tool?.kind==="game").length,1);
  assert.equal(stages.filter(s=>s.tool?.kind==="worksheet").length,1);
  for(const stage of stages) {
   if(stage.tool?.kind==="game") assert(permissions.game(stage.tool.id));
   if(stage.tool?.kind==="worksheet") assert(permissions.worksheet(stage.tool.id));
  }
 }
});
test("fixed seeds preserve procedure and variants do not invent language",()=>{
 const prefs={...defaults,durationMinutes:40 as const};
 const baseline=assembleStages(lesson,"middle",0,prefs,access);
 const signatures=new Set<string>();
 for(let variant=0;variant<20;variant++) {
  const stages=assembleStages(lesson,"middle",variant,prefs,access);
  signatures.add(stages.map(s=>s.patternId).join(","));
  for(const s of stages.filter(s=>s.patternId)) {
   assert(s.teacherAction.startsWith(activityRegistry.get(s.patternId!)!.catalogue.steps.replace("the teacher's supplied question","the prompt below")));
   assert(!s.teacherAction.includes("I choose read because"));
  }
 }
 assert.deepEqual(baseline,assembleStages(lesson,"middle",0,prefs,access));
 assert(signatures.size>1);
});

test("requested activity uses its own procedure and rejects missing preparation",()=>{
 const d=activityRegistry.get("C11")!;
 assert.throws(()=>assembleStages(lesson,"middle",0,{...defaults,preferredActivityId:"C11"},access));
 const stages=assembleStages(lesson,"middle",0,{...defaults,preferredActivityId:"C11",activityInputs:{categories:"School activities and leisure activities; teacher confirms each placement."}},access);
 const stage=stages.find(s=>s.patternId==="C11");
 assert(stage?.teacherAction.startsWith(d.catalogue.steps));
 assert(stage?.teacherAction.includes("School activities"));
 assert.throws(()=>assembleStages(lesson,"middle",0,{...defaults,preferredActivityId:"G01"},access));
});

test("stress comparison needs explicit contrasting-stress confirmation",()=>{
 const d=activityRegistry.get("C07")!;
 const mono={...lesson,cards:["cat","dog"].map((word,i)=>({id:String(i),word,image:"/x",type:"noun"}))};
 assert.match(eligibilityReason(d,mono.cards,defaults,"middle",access)!,/stress/);
 assert.throws(()=>assembleStages(mono,"middle",0,{...defaults,preferredActivityId:"C07"},access),LessonSelectionError);
});
test("scheduling suggestions are feasible with the original set and counts",()=>{
 const p={...defaults,ageGroup:"adult" as const,skillFocus:"reading" as const,durationMinutes:120 as const};
 try {assembleStages(lesson,"middle",0,p,access);assert.fail("Expected a scheduling constraint");}
 catch(error) {
  assert(error instanceof LessonSelectionError);
  assert.equal(error.category,"scheduling");
  assert(error.alternativeDurations.length > 0);
  const match=error.message.match(/Feasible with the same cards and resources: ([0-9, ]+) minutes/);
  assert(match);
  assert.deepEqual(error.alternativeDurations,match[1].split(",").map(Number));
  for(const n of error.alternativeDurations)
   assert(assembleStages(lesson,"middle",0,{...p,durationMinutes:n as typeof p.durationMinutes},access).length);
 }
});
test("age and proficiency change actual spoken demands",()=>{
 const p={...defaults,durationMinutes:30 as const,skillFocus:"speaking" as const};
 const young=assembleStages(lesson,"beginner",0,{...p,ageGroup:"early-years"},access);
 const adult=assembleStages(lesson,"beginner",0,{...p,ageGroup:"adult"},access);
 const high=assembleStages(lesson,"high",0,{...p,ageGroup:"adult"},access);
 assert(young.some(s=>s.teacherAction.includes("What is it?")));
 assert(adult.some(s=>s.teacherAction.includes("Which card do you need?")));
 assert(adult.at(-1)!.teacherAction.includes("request a card"));
 assert(high.at(-1)!.teacherAction.includes("paraphrase"));
});

test("resource contracts preserve stable identifiers and access gates",()=>{
 const game=activityRegistry.get("G06")!;
 assert.equal(game.resourceKind,"game");
 assert.equal(game.resourceId,"spin-and-speak");
 assert(game.resourceSkills.includes("grammar"));
 assert.equal(eligibilityReason(game,lesson.cards,defaults,"middle",{...access,game:()=>false}),"Game access");
 for(const d of activityRegistry.values()) assert(d.resourceId && d.resourceKind);
});

test("older speakers exchange information and assess the listener's choice",()=>{
 const stages=assembleStages(lesson,"high",0,{...defaults,ageGroup:"adult",skillFocus:"speaking",durationMinutes:40},access);
 assert(stages.some(s=>s.teacherAction.includes("privately selects one")));
 assert(stages.at(-1)!.checkForUnderstanding.includes("identification"));
});

test("complete grammar and phonics assessments record independent attempts before support",()=>{
 const grammarStages=assembleStages(lesson,"beginner",0,{...grammar,durationMinutes:40},access);
 const phonicsLesson={...lesson,cards:["cat","hat","bat","mat"].map((word,i)=>({id:String(i),word,type:"phonics",image:"/x"}))};
 const phonicsStages=assembleStages(phonicsLesson,"beginner",0,{...defaults,durationMinutes:40,skillFocus:"phonics",phonicsSound:"short a",confirmedWords:["cat","hat","bat","mat"]},access);
 for(const stages of [grammarStages,phonicsStages]) {
  const last=stages.at(-1)!;
  assert.match(last.teacherAction,/independent/);
  assert.match(last.support!,/independent response first/);
  assert.match(last.support!,/second attempt/);
  assert.equal(last.purpose,"assess");
 }
});

test("whole lessons include teaching groups, preparation and protect resource access",()=>{
 const cards=["cup","plate","spoon","fork","knife","bowl","pan","pot"].map((word,i)=>({id:String(i),word,type:"noun",image:"/x"}));
 const l={...lesson,cards};
 const prefs={...defaults,ageGroup:"adult" as const,skillFocus:"speaking" as const,durationMinutes:40 as const};
 const withPrint=buildLessonPlanDraft(l,"middle",0,prefs,access);
 assert.match(withPrint.materials,/printed cards for each pair/);
 assert.match(withPrint.stages.find(s=>s.purpose==="speak")!.teacherAction,/privately selects/);
 for(const c of cards) assert(withPrint.stages.some(s=>s.teacherAction.includes(c.word)));
 const withoutPrint=buildLessonPlanDraft(l,"middle",0,prefs,{...access,printable:false});
 assert(!withoutPrint.materials.includes("printed cards"));
 assert(!withoutPrint.stages.some(s=>s.teacherAction.includes("hidden printed card")));
 const mixed={...l,cards:cards.map((c,i)=>i===0?{...c,image:undefined}:c)};
 assert.throws(()=>assembleStages(mixed,"beginner",0,{...defaults,ageGroup:"early-years"},access),LessonSelectionError);
 assert.throws(()=>buildLessonPlanDraft(l,"middle",0,{...prefs,gameCount:1},{...access,game:()=>false}),LessonSelectionError);
});

test("replacement uses the same role, time, access and instructional rules",()=>{
 const p={...defaults,ageGroup:"upper-primary" as const};
 const draft=buildLessonPlanDraft(lesson,"middle",1,p,access);
 const candidates=draft.stages.map(stage=>({stage, replacement:suggestActivityReplacement(lesson,"middle",1,p,access,stage)}));
 const pair=candidates.find(x=>x.replacement);
 assert(pair?.replacement);
 assert.notEqual(pair.stage.patternId,pair.replacement.patternId);
 assert.equal(pair.stage.purpose,pair.replacement.purpose);
 assert.equal(pair.stage.tool?.kind,pair.replacement.tool?.kind);
 assert.equal(pair.stage.tool?.durationMinutes,pair.replacement.tool?.durationMinutes);
 assert(pair.replacement.teacherAction);
});
