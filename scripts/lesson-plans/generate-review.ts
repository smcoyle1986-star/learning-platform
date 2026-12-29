import { buildLessonPlanDraft } from "../../lib/lesson-plans/generate";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "../../lib/lesson-plans/types";
import type { LessonLevel, LessonPlanPreferences } from "../../lib/lesson-plans/types";
import type { LessonRecord } from "../../lib/lessons/types";

const cases: Array<{name:string; words:string[]; type:string; level:LessonLevel; prefs:Partial<LessonPlanPreferences>; access:"guest"|"free"|"premium"}> = [
  {name:"Animals",words:["cat","dog","bird"],type:"noun",level:"beginner",prefs:{ageGroup:"early-years",durationMinutes:30},access:"guest"},
  {name:"School objects",words:["book","pen","ruler","bag"],type:"noun",level:"beginner",prefs:{ageGroup:"lower-primary",durationMinutes:40,gameCount:1},access:"free"},
  {name:"Actions",words:["read","write","draw","sing"],type:"verb",level:"middle",prefs:{ageGroup:"upper-primary",durationMinutes:50,worksheetCount:1,skillFocus:"writing"},access:"premium"},
  {name:"Places",words:["library","park","museum","station"],type:"noun",level:"middle",prefs:{ageGroup:"secondary",classFormat:"small-group",durationMinutes:40,gameCount:1,skillFocus:"speaking"},access:"premium"},
  {name:"Transport",words:["bus","train","taxi","station"],type:"noun",level:"beginner",prefs:{ageGroup:"adult",classFormat:"individual",durationMinutes:30},access:"guest"},
  {name:"Leisure",words:["reading","walking","cooking","music"],type:"mixed",level:"high",prefs:{ageGroup:"adult",classFormat:"small-group",durationMinutes:60,skillFocus:"speaking",gameCount:1,worksheetCount:1},access:"premium"},
  {name:"Food",words:["rice","bread","apple","soup"],type:"noun",level:"middle",prefs:{purpose:"review",durationMinutes:30,ageGroup:"upper-primary"},access:"guest"},
  {name:"Short a",words:["cat","hat","bat"],type:"phonics",level:"beginner",prefs:{ageGroup:"lower-primary",durationMinutes:40,skillFocus:"phonics",confirmedExample:"cat, hat, bat share the short a sound",worksheetCount:1},access:"premium"},
  {name:"Appointments",words:["appointment","schedule","delay","confirm"],type:"mixed",level:"middle",prefs:{ageGroup:"adult",classFormat:"individual",durationMinutes:50,skillFocus:"reading"},access:"guest"},
  {name:"School routines",words:["read","run","draw","sing"],type:"verb",level:"middle",prefs:{ageGroup:"upper-primary",durationMinutes:40,gameCount:1},access:"premium"},
  {name:"Town routes",words:["station","hospital","park","shop"],type:"noun",level:"middle",prefs:{ageGroup:"secondary",durationMinutes:90,skillFocus:"reading",worksheetCount:1},access:"premium"},
  {name:"Community events",words:["park","hall","music","food"],type:"mixed",level:"high",prefs:{ageGroup:"adult",durationMinutes:120,classFormat:"small-group",gameCount:1,worksheetCount:1},access:"premium"},
  {name:"Animal recall",words:["cat","dog","bird"],type:"noun",level:"beginner",prefs:{ageGroup:"lower-primary",durationMinutes:30,purpose:"review"},access:"guest"},
  {name:"Ability questions",words:["swim","dance","sing","draw"],type:"verb",level:"middle",prefs:{ageGroup:"upper-primary",durationMinutes:60,gameCount:1,worksheetCount:1,targetLanguage:"Can you ...?",confirmedExample:"Can you swim? Yes, I can."},access:"premium"},
  {name:"Objects matching",words:["pencil","ruler","book","bag"],type:"noun",level:"beginner",prefs:{ageGroup:"lower-primary",durationMinutes:40,worksheetCount:1},access:"free"},
];
cases.push(
  {name:"Animals comparison adult",words:["cat","dog","bird"],type:"noun",level:"beginner",prefs:{ageGroup:"adult",classFormat:"individual",durationMinutes:30},access:"guest"},
  {name:"Animals comparison review",words:["cat","dog","bird"],type:"noun",level:"beginner",prefs:{ageGroup:"early-years",purpose:"review",durationMinutes:30},access:"guest"},
  {name:"Animals comparison reading",words:["cat","dog","bird"],type:"noun",level:"middle",prefs:{ageGroup:"upper-primary",skillFocus:"reading",durationMinutes:30},access:"guest"},
  {name:"Actions comparison speaking",words:["read","write","draw","sing"],type:"verb",level:"high",prefs:{ageGroup:"secondary",skillFocus:"speaking",purpose:"practice",durationMinutes:40},access:"premium"},
  {name:"Actions comparison writing",words:["read","write","draw","sing"],type:"verb",level:"middle",prefs:{ageGroup:"secondary",skillFocus:"writing",purpose:"practice",durationMinutes:40},access:"premium"},
  {name:"Travel text only",words:["ticket","platform","fare"],type:"noun",level:"middle",prefs:{ageGroup:"adult",classFormat:"individual",durationMinutes:30,skillFocus:"reading"},access:"guest"},
  {name:"Ability questions small group",words:["swim","dance","sing","draw"],type:"verb",level:"middle",prefs:{ageGroup:"upper-primary",durationMinutes:50,targetLanguage:"Can you ...?",confirmedExample:"Can you swim? Yes, I can.",classFormat:"small-group"},access:"premium"},
  {name:"Mixed event planning",words:["park","music","food","walk"],type:"mixed",level:"high",prefs:{ageGroup:"adult",durationMinutes:90,purpose:"practice",classFormat:"small-group",skillFocus:"speaking"},access:"premium"}
);
cases.push(
  {name:"Kitchen objects",words:["cup", "plate", "spoon", "fork", "knife", "bowl", "pan", "pot", "glass", "tray"],type:"noun",level:"beginner",prefs:{"ageGroup": "lower-primary", "durationMinutes": 40},access:"guest"},
  {name:"Travel services",words:["ticket", "platform", "fare", "station", "route", "delay", "transfer", "pass", "seat", "destination"],type:"noun",level:"high",prefs:{"ageGroup": "adult", "skillFocus": "speaking", "purpose": "practice", "durationMinutes": 60, "classFormat": "individual"},access:"guest"},
  {name:"Community places",words:["park", "library", "hall", "museum", "station", "school", "hospital", "shop", "pool", "theatre", "market", "cafe", "hotel", "office", "bank", "gallery"],type:"noun",level:"middle",prefs:{"ageGroup": "secondary", "skillFocus": "reading", "durationMinutes": 90},access:"premium"},
  {name:"Action questions",words:["swim", "dance", "sing", "draw", "read", "run", "jump", "walk"],type:"verb",level:"middle",prefs:{"ageGroup": "upper-primary", "targetLanguage": "Can you ...?", "confirmedExample": "Can you swim? Yes, I can.", "durationMinutes": 50},access:"premium"},
  {name:"Short a extended",words:["cat", "hat", "bat", "mat", "sat", "rat", "pat", "fat"],type:"phonic",level:"beginner",prefs:{"ageGroup": "lower-primary", "skillFocus": "phonics", "durationMinutes": 40},access:"premium"},
  {name:"Event planning extended",words:["park", "hall", "music", "food", "walk", "games", "library", "museum", "tickets", "transport", "seating", "entrance", "schedule", "budget", "access", "weather"],type:"mixed",level:"high",prefs:{"ageGroup": "adult", "skillFocus": "speaking", "durationMinutes": 120, "classFormat": "small-group"},access:"premium"},
);
console.log("# Phase 2H generated review lessons\n\nSynthetic fixture vocabulary and simulated entitlement snapshots. These plans are direct engine output. Weekly Free access is simulated for the indicated resource.\n");
console.log("# Primary controlled comparisons · identical 8-card set\n");
const words=["cup","plate","spoon","fork","knife","bowl","pan","pot"];
const comparisons:Array<{name:string;level:LessonLevel;prefs:Partial<LessonPlanPreferences>;access:"guest"|"free"|"premium"; words?:string[]; type?:string}>=[
 {name:"Kindergarten beginner",level:"beginner",prefs:{ageGroup:"early-years",durationMinutes:40},access:"guest"},
 {name:"Adult beginner",level:"beginner",prefs:{ageGroup:"adult",classFormat:"individual",skillFocus:"speaking",durationMinutes:40},access:"guest"},
 ...(["beginner","middle","high"] as const).map(level=>({name:"Speaking "+level,level,prefs:{ageGroup:"adult" as const,skillFocus:"speaking" as const,durationMinutes:40 as const,classFormat:"small-group" as const},access:"premium" as const})),
 ...(["teach","practice","review"] as const).map(purpose=>({name:"Purpose "+purpose,level:"middle" as const,prefs:{ageGroup:"upper-primary" as const,purpose,durationMinutes:40 as const},access:"guest" as const})),
 ...(["individual","small-group","whole-class"] as const).map(classFormat=>({name:"Format "+classFormat,level:"middle" as const,prefs:{ageGroup:"secondary" as const,classFormat,skillFocus:"listening" as const,durationMinutes:40 as const},access:"free" as const})),
 ...(["reading","writing","listening","speaking"] as const).map(skillFocus=>({name:"Skill "+skillFocus,level:"middle" as const,prefs:{ageGroup:"upper-primary" as const,skillFocus,durationMinutes:40 as const},access:"premium" as const})),
 ...(["guest","free","premium"] as const).map(access=>({name:"Resources "+access,level:"middle" as const,prefs:{ageGroup:"upper-primary" as const,durationMinutes:40 as const,gameCount:1 as const,worksheetCount:1 as const},access})),
 {name:"Confirmed grammar",level:"beginner",words:["swim","dance","sing","draw","read","run","jump","walk"],type:"verb",prefs:{ageGroup:"upper-primary",durationMinutes:40,targetLanguage:"Can you ...?",confirmedExample:"Can you swim? Yes, I can.",substitutionModel:"Can you {word}? Yes, I can."},access:"premium"},
 {name:"Confirmed short a",level:"beginner",words:["cat","hat","bat","mat","sat","rat","pat","fat"],type:"phonics",prefs:{ageGroup:"lower-primary",durationMinutes:40,skillFocus:"phonics",phonicsSound:"/æ/ spelled a"},access:"premium"}
];
for(const c of comparisons) {
 const selected=c.words ?? words;
 const lesson:LessonRecord={id:"controlled",name:c.type==="verb" ? "Actions" : c.type==="phonics" ? "Short a" : "Kitchen objects",cards:selected.map((word,i)=>({id:String(i),word,type:c.type ?? "noun",image:"/fixture/"+i+".png"}))};
 const prefs={...defaults,...c.prefs,...(c.prefs.targetLanguage || c.prefs.skillFocus==="phonics" ? {confirmedWords:selected} : {})};
 const permissions={game:(id:string)=>c.access==="premium" || c.access==="free" && id==="image-reveal",worksheet:(id:string)=>c.access==="premium" || c.access==="free" && id==="matching",printable:true};
 console.log("## "+c.name+"\n\n"+JSON.stringify({level:c.level,access:c.access,preferences:prefs})+"\n");
 try {
  const plan=buildLessonPlanDraft(lesson,c.level,0,prefs,permissions);
  console.log(plan.objective+"\n\nMaterials and preparation\n\n"+plan.materials+"\n");
  for(const s of plan.stages) console.log("- **"+s.time+" · "+s.title+"** "+s.teacherAction+" Students: "+s.studentAction+" Check: "+s.checkForUnderstanding+" Support: "+(s.support ?? "")+" Challenge: "+(s.challenge ?? "")+"\n");
 } catch(error) {console.log("Rejected: "+(error as Error).message+"\n");}
}

console.log("# Original 29 scenarios\n");
for (const [i,c] of cases.entries()) {
 const lesson:LessonRecord={id:"review-"+i,name:c.name,cards:c.words.map((word,j)=>({id:String(j),word,type:c.type==="phonic" ? "phonics" : c.type,image:(i===8 || i===20)?null:"/fixture/"+j+".png"}))};
 const access={game:(id:string)=>c.access==="premium" || (c.access==="free" && id==="image-reveal"),worksheet:(id:string)=>c.access==="premium" || (c.access==="free" && id==="matching"),printable:true};
 // The free game scenario explicitly models an available weekly game.
 try {
 const plan=buildLessonPlanDraft(lesson,c.level,i,{...defaults,...c.prefs,
   ...(c.prefs.targetLanguage ? {confirmedWords:c.words,substitutionModel:"Can you {word}? Yes, I can."} : {}),
   ...(c.prefs.skillFocus === "phonics" ? {confirmedWords:c.words,phonicsSound:"/æ/ spelled a"} : {})
 },access);
 console.log("## "+(i+1)+". "+c.name+"\n\n"+JSON.stringify({level:c.level,access:c.access,preferences:plan.preferences})+"\n\n"+plan.objective+"\n\nMaterials and preparation\n\n"+plan.materials+"\n");
 for(const s of plan.stages) console.log(("- **"+s.time+" · "+s.title+"** "+s.teacherAction+" Students: "+s.studentAction+" Check: "+s.checkForUnderstanding+(s.support ? " Support: "+s.support : "")+(s.challenge ? " Challenge: "+s.challenge : "")).trimEnd());
 } catch(error) {
  console.log("## "+(i+1)+". "+c.name+" · rejected\n\n"+(error as Error).message+"\n");
 }
}

for (const [name,prefs] of [
  ["Unconfirmed phonics",{skillFocus:"phonics" as const}],
  ["Guest requested game",{gameCount:1 as const}],
] as const) {
 try {
  buildLessonPlanDraft({id:"invalid",name,cards:[{id:"1",word:"cat",type:"phonics",image:"/fixture/cat.png"}]},"beginner",0,{...defaults,...prefs});
  throw new Error("Expected incompatible selection");
 } catch (error) {
  if (!(error instanceof Error) || error.message === "Expected incompatible selection") throw error;
  console.log("\n## Rejected: "+name+"\n\n"+error.message+"\n");
 }
}

const sets=[
 {name:"Kitchen tools",type:"noun",words:["cup","plate","spoon","fork","knife","bowl","pan","pot","glass","tray","jug","mug"]},
 {name:"Movement",type:"verb",words:["swim","dance","sing","draw","read","run","jump","walk","paint","clap","skip","hop"]},
 {name:"Travel words",type:"noun",words:["ticket","platform","fare","station","route","delay","transfer","pass","seat","destination","bus","train","stop","map","line","gate"]},
 {name:"Describing words",type:"adjective",words:["bright","dark","warm","cold","soft","hard","heavy","light","quiet","loud","wide","narrow","smooth","rough","clean","wet","dry","fast","slow","small"]},
];
console.log("# Additional controlled comparisons\n");
for(const set of sets) for(const [i,settings] of [
 {ageGroup:"early-years",level:"beginner",purpose:"teach",skillFocus:"balanced",classFormat:"whole-class",durationMinutes:40},
 {ageGroup:"lower-primary",level:"beginner",purpose:"practice",skillFocus:"listening",classFormat:"small-group",durationMinutes:50},
 {ageGroup:"upper-primary",level:"middle",purpose:"review",skillFocus:"reading",classFormat:"individual",durationMinutes:50},
 {ageGroup:"secondary",level:"middle",purpose:"teach",skillFocus:"writing",classFormat:"whole-class",durationMinutes:60},
 {ageGroup:"adult",level:"high",purpose:"practice",skillFocus:"speaking",classFormat:"small-group",durationMinutes:60},
].entries()) {
 const {level,...prefs}=settings;
 const lesson:LessonRecord={id:"comparison-"+set.name,name:set.name,cards:set.words.map((word,j)=>({id:String(j),word,type:set.type,...(set.name==="Describing words" && j%4===3 ? {} : {image:"/fixture/"+j+".png"})}))};
 console.log("## "+set.name+" · "+i+"\n\n"+JSON.stringify(settings)+"\n");
 try {
  // The mixed fixture deliberately exposes missing-image constraints.
  const plan=buildLessonPlanDraft(lesson,level as LessonLevel,0,{...defaults,...prefs} as LessonPlanPreferences,{game:()=>true,worksheet:()=>true,printable:true});
  console.log(plan.objective+"\n\nMaterials and preparation\n\n"+plan.materials+"\n");
  for(const s of plan.stages) console.log("- **"+s.time+" · "+s.title+"** "+s.teacherAction+" Students: "+s.studentAction+" Check: "+s.checkForUnderstanding+"\n");
 } catch(error) { console.log("Rejected: "+(error as Error).message+"\n"); }
}

console.log("# Bounded project examples\n");
for(const scenario of [
 {name:"Visit choices",words:["park","museum"],type:"noun",prefs:{ageGroup:"adult",classFormat:"small-group",skillFocus:"speaking",durationMinutes:60,project:{kind:"visit",scenario:"The visitors need an indoor place",facts:"Park: outside. Museum: inside.",confirmed:true}}},
 {name:"Ability interview",words:["swim","dance","sing","draw"],type:"verb",prefs:{ageGroup:"upper-primary",classFormat:"small-group",durationMinutes:60,targetLanguage:"Can you ...?",confirmedExample:"Can you swim? Yes, I can.",substitutionModel:"Can you {word}? Yes, I can.",project:{kind:"interview",confirmed:true}}},
 {name:"Sound record",words:["cat","hat","bat","mat"],type:"phonics",prefs:{ageGroup:"lower-primary",skillFocus:"phonics",durationMinutes:50,phonicsSound:"/æ/ spelled a",project:{kind:"sound",confirmed:true}}},
] as const) {
 const lesson:LessonRecord={id:scenario.name,name:scenario.name,cards:scenario.words.map((word,i)=>({id:String(i),word,type:scenario.type,image:"/fixture/"+i+".png"}))};
 console.log("## "+scenario.name+"\n");
 try {
  const prefs={...defaults,...scenario.prefs,confirmedWords:[...scenario.words]} as LessonPlanPreferences;
  const plan=buildLessonPlanDraft(lesson,"middle",0,prefs,{game:()=>true,worksheet:()=>true,printable:true});
  console.log(plan.objective+"\n\nMaterials and preparation\n\n"+plan.materials+"\n");
  for(const s of plan.stages) console.log("- **"+s.time+" · "+s.title+"** "+s.teacherAction+" Students: "+s.studentAction+" Check: "+s.checkForUnderstanding+"\n");
 } catch(error) {console.log("Rejected: "+(error as Error).message+"\n");}
}
