import test from "node:test";
import assert from "node:assert/strict";
import { grammarPreview, prepareGrammarPreferences, type GrammarInput } from "./grammar-input";
import { validatePlanFields } from "./field-validation";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import { assembleStages } from "./engine";
import { lessonMaterials } from "./materials";
import type { LessonCard } from "../lessons/types";
import { makePlanSnapshot, openPlanSnapshot } from "./saved";
import { buildLessonPlanDraft } from "./generate";
import { validateSnapshot } from "./validate-snapshot";

const access={game:()=>true,worksheet:()=>true,printable:true};
const cases=[
 ["Do you like ___?","Yes, I do. / No, I don't.","bread","Do you like bread? Yes, I do. / No, I don't."],
 ["Can you ...?","Yes, I can. / No, I can't.","run","Can you run? Yes, I can. / No, I can't."],
 ["Is this a …?","Yes, it is. / No, it isn't.","banana","Is this a banana? Yes, it is. / No, it isn't."],
 ["What is this?","It's a ___.","banana","What is this? It's a banana."],
 ["What do you want?","I want ___ .","bread","What do you want? I want bread ."],
 ["Have you got a ___?","Yes, I have. / No, I haven't.","banana","Have you got a banana? Yes, I have. / No, I haven't."],
] as const;
for(const [question,answer,word,expected] of cases) test("classroom pattern: "+question,()=>{
 const cards:LessonCard[]=[{id:"a",word},{id:"b",word:word==="banana"?"carrot":"rice"}];
 const input:GrammarInput={question,answer,decisions:{a:"include",b:"include"}};
 const prefs={...defaults,durationMinutes:30 as const,targetLanguage:"",grammarInput:input};
 assert.deepEqual(validatePlanFields(prefs,cards),{});
 const p=prepareGrammarPreferences(prefs,cards);
 assert.equal(p.confirmedExample,expected);
 const lesson={id:"pattern",name:"Pattern",cards};
 const stages=assembleStages(lesson,"beginner",0,p,access);
 assert(stages.length);
 assert(lessonMaterials(lesson,p,stages).includes(expected));
});
test("reported Food input accepts deliberate spaces without changing answers",()=>{
 const cards:LessonCard[]=["apple","banana","bread"].map((word,i)=>({id:String(i),word}));
 const input:GrammarInput={question:"do you like     ?",answer:"yes, i do / no, i don't",decisions:{"0":"include","1":"include","2":"exclude"}};
 const p=prepareGrammarPreferences({...defaults,durationMinutes:30 as const,targetLanguage:"",grammarInput:input},cards);
 assert.equal(p.confirmedExample,"do you like apple? yes, i do / no, i don't");
 assert.equal(p.targetLanguage,"do you like apple?");
 assert.deepEqual(p.confirmedWords,["apple","banana"]);
 assert(assembleStages({id:"food",name:"Food",cards},"beginner",0,p,access).length);
});
test("saved grammar snapshots reopen unchanged without regeneration",()=>{
 const lesson={id:"saved",name:"Food",cards:[{id:"a",word:"bread"},{id:"b",word:"rice"}]};
 const prefs=prepareGrammarPreferences({...defaults,durationMinutes:30,targetLanguage:"",
  grammarInput:{question:"Do you like ___?",answer:"Yes, I do. / No, I don't.",decisions:{a:"include",b:"include"}}},lesson.cards);
 const draft=buildLessonPlanDraft(lesson,"beginner",0,prefs,access);
 draft.notes="Teacher notes";
 const snapshot=makePlanSnapshot(lesson,draft);
 assert(validateSnapshot(snapshot));
 const opened=openPlanSnapshot({id:"plan",name:"Food",revision:1,snapshot_version:1,generator_version:"older",
  created_at:"",updated_at:"",snapshot});
 assert.deepEqual(opened.stages,draft.stages);
 assert.deepEqual(opened.preferences,draft.preferences);
 assert.equal(opened.notes,"Teacher notes");
});
test("repeated blanks use the same literal word, and require confirmation",()=>{
 const cards:LessonCard[]=[{id:"a",word:"bread"},{id:"b",word:"rice"}];
 const input:GrammarInput={question:"Do you like ___?",answer:"I like ___.",decisions:{a:"include",b:"include"}};
 const prefs={...defaults,durationMinutes:30 as const,targetLanguage:"",grammarInput:input};
 const p=prepareGrammarPreferences(prefs,cards);
 assert.equal(p.substitutionModel,"Do you like {word}? I like {word}.");
 const lesson={id:"repeat",name:"Repeat",cards};
 const stages=assembleStages(lesson,"beginner",0,p,access);
 assert(lessonMaterials(lesson,p,stages).includes("Do you like rice? I like rice."));
 assert.throws(()=>prepareGrammarPreferences({...prefs,grammarInput:{...input,decisions:{}}},cards));
 assert.throws(()=>assembleStages(lesson,"beginner",0,{...p,substitutionModel:"Do you like {word}? I like {word}s."},access));
});
test("complete examples and sentence-only retain literal behaviour",()=>{
 const cards:LessonCard[]=[{id:"a",word:"run"},{id:"b",word:"jump"}];
 for(const input of [
  {question:"Can you run?",answer:"Yes, I can.",decisions:{a:"include",b:"include"}},
  {question:"",answer:"I can run.",decisions:{a:"include",b:"include"}}
 ] satisfies GrammarInput[]) {
  const p=prepareGrammarPreferences({...defaults,durationMinutes:30 as const,targetLanguage:"",grammarInput:input},cards);
  assert(p.substitutionModel?.includes("{word}"));
  assert(assembleStages({id:"complete",name:"Complete",cards},"beginner",0,p,access).length);
 }
 assert.equal(grammarPreview({question:"Can you running?",answer:"Yes.",decisions:{}},cards).model,undefined);
});
