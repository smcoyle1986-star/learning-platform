import test from "node:test";
import assert from "node:assert/strict";
import { grammarPreview, prepareGrammarPreferences, readGrammarInput, type GrammarInput } from "./grammar-input";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import { assembleStages } from "./engine";
import type { LessonCard } from "../lessons/types";

const cards:LessonCard[]=["run","jump","car"].map((word,i)=>({id:String(i),word,image:"/image.png"}));
const input:GrammarInput={question:"Can you run?",answer:"Yes, I can.",modelCardId:"0",decisions:{"0":"include","1":"include","2":"exclude"}};
const prefs={...defaults,targetLanguage:"",grammarInput:input};
test("question and answer map only explicitly approved literal sentences",()=>{
 const preview=grammarPreview(input,cards);
 assert.equal(preview.slot,"Can you {word}? Yes, I can.");
 assert.equal(preview.examples[1].text,"Can you jump? Yes, I can.");
 const p=prepareGrammarPreferences(prefs,cards);
 assert.deepEqual(p.confirmedWords,["run","jump"]);
 assert.equal(p.confirmedExample,"Can you run? Yes, I can.");
 const stages=assembleStages({id:"test",name:"Mixed",cards}, "middle",0,p,{game:()=>true,worksheet:()=>true,printable:true});
 assert(stages.length);
});
test("sentence-only and literal matching do not infer inflections",()=>{
 const sentence={...input,question:"",answer:"I can run."};
 assert.equal(prepareGrammarPreferences({...prefs,grammarInput:sentence},cards).substitutionModel,"I can {word}.");
 assert.equal(grammarPreview({...input,question:"Can you running?",answer:"Yes."},cards).model,undefined);
 assert.throws(()=>prepareGrammarPreferences({...prefs,grammarInput:{...input,answer:""}},cards),/target answer/);
 assert.throws(()=>prepareGrammarPreferences({...prefs,grammarInput:{...input,decisions:{"0":"include"}}},cards),/Review the examples/);
 assert.throws(()=>prepareGrammarPreferences({...prefs,grammarInput:{...input,decisions:{"0":"exclude","1":"include","2":"exclude"}}},cards),/Review the examples|example card/);
});
test("legacy and non-grammar settings are untouched",()=>{
 const legacy={...defaults,targetLanguage:"Can you?",confirmedExample:"Can you run? Yes, I can.",substitutionModel:"Can you {word}? Yes, I can.",confirmedWords:["run"]};
 assert.equal(prepareGrammarPreferences(legacy,cards),legacy);
 assert.equal(readGrammarInput(legacy).question,"Can you run?");
 const phonics={...defaults,skillFocus:"phonics" as const,grammarInput:input};
 assert.equal(prepareGrammarPreferences(phonics,cards),phonics);
 assert.equal(prepareGrammarPreferences(defaults,cards),defaults);
});
test("literal matching supports punctuation and Unicode safely",()=>{
 const special=[{id:"x",word:"café"},{id:"y",word:"a+b"}];
 const preview=grammarPreview({question:"Is it café?",answer:"Yes.",decisions:{},modelCardId:"x"},special);
 assert.equal(preview.examples[1].text,"Is it a+b? Yes.");
});
test("teacher-confirmed natural sentences survive generation without inflection guesses",()=>{
 const food=["apple","banana"].map((word,i)=>({id:String(i),word,image:"/image.png"}));
 const grammarInput:GrammarInput={question:"Do you like ___?",answer:"Yes, I do. / No, I don't.",
  decisions:{"0":"include","1":"include"},
  examples:{"0":"Do you like apples? Yes, I do. / No, I don't.","1":"Do you like bananas? Yes, I do. / No, I don't."}};
 const p=prepareGrammarPreferences({...defaults,targetLanguage:"",grammarInput},food);
 assert.equal(p.confirmedExample,grammarInput.examples!["0"]);
 assert.equal(grammarPreview(grammarInput,food).examples[1].text,grammarInput.examples!["1"]);
 assert(assembleStages({id:"food",name:"Food",cards:food},"beginner",0,p,{game:()=>true,worksheet:()=>true,printable:true}).length);
});
