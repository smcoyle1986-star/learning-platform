import test from "node:test";
import assert from "node:assert/strict";
import { prepareGrammarPreferences, grammarPreview } from "./grammar-input";
import { validatePlanFields } from "./field-validation";
import { assembleStages, eligibilityReason } from "./engine";
import { activityRegistry } from "./activity-registry";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";
import { buildLessonPlanDraft } from "./generate";
import { buildTeachingGuide } from "./teaching-guide";
import { resourceGuidance } from "./resource-guidance";

// The six words from the existing Food starter lesson.
const cards=["apple","banana","bread","rice","milk","egg"].map((word,i)=>({word,type:"noun" as const,id:String(i),image:"/image.png"}));
const lesson={id:"food",name:"Food",cards};
const input={question:"do you like     ?",answer:"yes, i do / no, i don't",decisions:{},reviewed:true};
const prefs={...defaults,targetLanguage:"",grammarInput:input,gameCount:1 as const};
const guest={game:()=>false,worksheet:()=>false,printable:false,planning:true};
test("selected words default to inclusion without confirming unreviewed examples",()=>{
 assert.equal(Object.keys(validatePlanFields({...prefs,grammarInput:{...input,reviewed:false}},cards))[0],"grammarReview");
 const edited={...input,decisions:{"1":"exclude" as const},examples:{"0":"Do you like apples? Yes, I do. / No, I don't."}};
 const p=prepareGrammarPreferences({...prefs,grammarInput:edited},cards);
 assert.deepEqual(p.confirmedWords,cards.filter(c=>c.id!=="1").map(c=>c.word));
 assert.equal(grammarPreview(edited,cards).examples[0].text,edited.examples["0"]);
 assert.equal(prepareGrammarPreferences({...p,durationMinutes:60},cards).confirmedWords?.includes("banana"),false);
 assert.throws(()=>prepareGrammarPreferences({...prefs,grammarInput:{...edited,reviewed:false}},cards));
});
test("Food grammar plans games and worksheets without granting launch access",()=>{
 const p=prepareGrammarPreferences({...prefs,worksheetCount:1},cards);
 const draft=buildLessonPlanDraft(lesson,"beginner",0,p,guest);
 assert.equal(draft.stages.filter(s=>s.tool?.kind==="game").length,1);
 assert.equal(draft.stages.filter(s=>s.tool?.kind==="worksheet").length,1);
 const game=draft.stages.find(s=>s.tool?.kind==="game")!.tool!;
 assert.equal(eligibilityReason(activityRegistry.get(draft.stages.find(s=>s.tool?.kind==="game")!.patternId!)!,cards,p,"beginner",{...guest,planning:false}),"Game access");
 for(const signedIn of [false,true]) {
  const g=resourceGuidance(game,{signedIn,premium:false,game:()=>false,worksheet:()=>false})!;
  assert.equal(g.allowed,false);
  assert(g.alternative.includes("Classroom"));
 }
 assert(resourceGuidance(game,{signedIn:true,premium:true,game:()=>true,worksheet:()=>true})!.allowed);
 const html=buildTeachingGuide(lesson,draft);
 assert(html.includes("Teacher-led alternative"));
 assert(html.includes("Access"));
});
test("planning retains educational prerequisites and custom vocabulary",()=>{
 const custom={...lesson,cards:cards.map(c=>({...c,image:undefined}))};
 const p=prepareGrammarPreferences(prefs,custom.cards);
 assert(assembleStages(custom,"beginner",0,p,guest).some(s=>s.tool?.kind==="game"));
 assert.equal(eligibilityReason(activityRegistry.get("G01")!,custom.cards,p,"beginner",guest),"Missing image");
});
