import test from "node:test";
import assert from "node:assert/strict";
import { assembleStages, eligiblePatterns, LessonSelectionError, activityBounds } from "./engine";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import type { LessonRecord } from "../lessons/types";

const lesson: LessonRecord = {id:"fixture",name:"Classroom actions",cards:[
  {id:"1",word:"read",type:"verb",image:"/read.png"},
  {id:"2",word:"write",type:"verb",image:"/write.png"},
  {id:"3",word:"draw",type:"verb",image:"/draw.png"},
  {id:"4",word:"sing",type:"verb",image:"/sing.png"},
]};
const access = {game:()=>true,worksheet:()=>true,printable:true};
test("catalogue selection respects access and images",()=>{
  const text = {...lesson,cards:lesson.cards.map(c=>({...c,image:null}))};
  assert(!eligiblePatterns(text,defaults,"beginner").some(p=>p.pattern.id==="C01"));
  assert.throws(()=>assembleStages(lesson,"beginner",0,{...defaults,gameCount:1}),LessonSelectionError);
  assert.throws(()=>assembleStages(lesson,"beginner",0,{...defaults,worksheetCount:1}),LessonSelectionError);
});
test("duration, counts and deterministic selection across settings",()=>{
  for (const durationMinutes of [30,40,50,60,90,120] as const) {
    for (const classFormat of ["individual","small-group","whole-class"] as const) {
      const prefs={...defaults,durationMinutes,classFormat,gameCount:1 as const,worksheetCount:1 as const};
      const stages=assembleStages(lesson,"middle",2,prefs,access);
      assert.deepEqual(stages,assembleStages(lesson,"middle",2,prefs,access));
      assert.equal(stages.filter(s=>s.tool?.kind==="game").length,1);
      assert.equal(stages.filter(s=>s.tool?.kind==="worksheet").length,1);
      assert.equal(Number(stages.at(-1)!.time.match(/–(\d+)/)?.[1]),durationMinutes);
      assert.equal(stages.reduce((n,s)=>{ const m=s.time.match(/(\d+)–(\d+)/)!; return n+Number(m[2])-Number(m[1]); },0),durationMinutes);
    }
  }
});
test("variants and targets do not invent grammar",()=>{
  const a=assembleStages(lesson,"middle",0,defaults,access);
  const b=assembleStages(lesson,"middle",1,defaults,access);
  assert.notDeepEqual(a.map(s=>s.patternId),b.map(s=>s.patternId));
  assert(!eligiblePatterns(lesson,{...defaults,targetLanguage:"Can you ...?"},"middle",access).some(p=>p.pattern.id==="C15"));
});

test("confirmed phonics and grammar close with aligned assessment",()=>{
  const phonics={...lesson,cards:lesson.cards.slice(0,3).map((c,i)=>({...c,word:["cat","hat","bat"][i],type:"phonic"}))};
  assert.throws(()=>assembleStages(phonics,"beginner",0,{...defaults,skillFocus:"phonics"},access),LessonSelectionError);
  const sound=assembleStages(phonics,"beginner",0,{...defaults,skillFocus:"phonics",phonicsSound:"/æ/ spelled a",confirmedWords:["cat","hat","bat"]},access);
  assert(sound.some(s=>s.teacherAction.includes("blend")));
  assert.equal(sound.at(-1)?.patternId,"C19");
  const grammar=assembleStages(lesson,"middle",0,{...defaults,targetLanguage:"Can you ...?",confirmedExample:"Can you read? Yes, I can.",confirmedWords:["read","write","draw","sing"]},access);
  assert(grammar.some(s=>s.teacherAction.includes("Can you write?")));
  assert.equal(grammar.at(-1)?.patternId,"C19");
  assert(grammar.at(-1)?.checkForUnderstanding.includes("confirmed"));
});

test("long lessons reject insufficient vocabulary and unconfirmed targets",()=>{
  assert.throws(()=>assembleStages({...lesson,cards:lesson.cards.slice(0,1)},"beginner",0,{...defaults,durationMinutes:120},access),LessonSelectionError);
  assert.throws(()=>assembleStages(lesson,"middle",0,{...defaults,targetLanguage:"Can you ...?"},access),LessonSelectionError);
});

test("educational sequences have bounded distinct activities and a final aligned check",()=>{
  for (const skillFocus of ["balanced","speaking","listening","reading","writing"] as const) {
    for (const durationMinutes of [30,50,90,120] as const) {
      const stages=assembleStages(lesson,"middle",1,{...defaults,skillFocus,durationMinutes},access);
      const patterns=stages.filter(s=>s.patternId);
      for (let i=1;i<patterns.length;i++) assert.notEqual(patterns[i].patternId,patterns[i-1].patternId);
      assert.equal(stages.at(-1)?.patternId,"C19");
      for (const stage of patterns) {
        const bounds=activityBounds(stage.patternId!)!;
        const minutes=stage.tool!.durationMinutes!;
        assert(minutes>=bounds.min && minutes<=bounds.max);
      }
      if (skillFocus==="writing") assert(stages.at(-1)?.teacherAction.includes("write"));
      if (skillFocus==="reading") assert(stages.at(-1)?.teacherAction.includes("read"));
      if (skillFocus==="speaking") assert(stages.at(-1)?.teacherAction.includes("recommend"));
    }
  }
});
test("kindergarten excludes writing and inaccessible resource requests",()=>{
  assert.throws(()=>assembleStages(lesson,"beginner",0,{...defaults,ageGroup:"early-years",skillFocus:"writing"},access),LessonSelectionError);
  assert.throws(()=>assembleStages(lesson,"beginner",0,{...defaults,gameCount:1},{game:()=>false,worksheet:()=>false,printable:false}),LessonSelectionError);
});
