import test from "node:test";
import assert from "node:assert/strict";
import { validatePlanFields } from "./field-validation";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import type { LessonCard } from "../lessons/types";

const cards:LessonCard[]=[{id:"a",word:"run",type:"verb"},{id:"b",word:"jump",type:"verb"}];
test("missing vocabulary and multiple independent fields are reported",()=>{
 assert.deepEqual(Object.keys(validatePlanFields(defaults,undefined)),["vocabulary"]);
 const p={...defaults,targetLanguage:"",grammarInput:{question:"",answer:"",decisions:{}},project:{kind:"visit" as const}};
 const errors=validatePlanFields(p,cards);
 for(const key of ["answer","scenario","facts","project"]) assert(key in errors);
});
test("grammar errors clear as targets and individual cards are confirmed",()=>{
 const p={...defaults,targetLanguage:"",grammarInput:{question:"Can you run?",answer:"Yes, I can.",decisions:{}}};
 assert.deepEqual(Object.keys(validatePlanFields(p,cards)),["grammar-a","grammar-b"]);
 assert("question" in validatePlanFields({...p,grammarInput:{...p.grammarInput,question:"Can you swim?"}},cards));
 assert.deepEqual(validatePlanFields({...p,grammarInput:{...p.grammarInput,decisions:{a:"include",b:"include"}}},cards),{});
 assert("grammar-a" in validatePlanFields({...p,grammarInput:{...p.grammarInput,decisions:{a:"exclude",b:"include"}}},cards));
});
test("phonics, word selection and advanced inputs validate independently",()=>{
 const phonics=cards.map(c=>({...c,type:"phonics" as const}));
 const p={...defaults,skillFocus:"phonics" as const,selectedCardIds:[],preferredActivityId:"C07"};
 const errors=validatePlanFields(p,phonics);
 for(const key of ["words","sound","phonicsCards","stress"]) assert(key in errors);
 assert.deepEqual(validatePlanFields({...defaults,skillFocus:"phonics",phonicsSound:"short a",confirmedWords:["run"]},phonics),{});
 assert("phonicsCards" in validatePlanFields({...defaults,skillFocus:"phonics",phonicsSound:"short a",confirmedWords:["run"]},cards));
});
test("valid vocabulary and legacy grammar remain valid",()=>{
 assert.deepEqual(validatePlanFields(defaults,cards),{});
 assert.deepEqual(validatePlanFields({...defaults,targetLanguage:"Can you run?",confirmedExample:"Can you run? Yes.",confirmedWords:["run"]},cards),{});
});
