import catalogue from "./catalogue.json";
import type { LessonCard, LessonRecord } from "@/lib/lessons/types";
import type { LessonLevel, LessonPlanPreferences, LessonPlanStage, LessonToolRecommendation } from "./types";

export type ResourceAccess = { game: (id: string) => boolean; worksheet: (id: string) => boolean; printable: boolean };
const gameIds: Record<string,string> = { "Image Reveal":"image-reveal", "Memory Flip":"memory-flip", "Spin and Speak":"spin-and-speak", "Four Corners":"four-corners", "Connect Four":"connect-four", "KaBoom!":"kaboom", "Whack-a-Word":"whack-a-word", Conquer:"conquer", "Yes or No?":"yes-or-no" };
const worksheetIds: Record<string,string> = { Matching:"matching", Wordsearch:"wordsearch", Writing:"writing", "Sentence Scramble":"sentence-scramble", "Question Builder":"questions", Reading:"reading", "Tic-Tac-Toe":"tic-tac-toe", Crossword:"crossword", Bullseye:"bullseye", Battleship:"battleship" };
const nameOf = (resource: string) => resource.replace(/ (game|worksheet)\.$/, "");
export function hash(value: string) {
  let h = 2166136261;
  for (const ch of value) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
type Pattern = typeof catalogue[number];
const byId = new Map(catalogue.map(p => [p.id,p]));
export function activityBounds(id: string) { return byId.get(id); }
const ageName = (age: LessonPlanPreferences["ageGroup"]) => age === "primary" || age === "lower-primary" ? "lower primary" : age === "upper-primary" ? "upper primary" : age === "early-years" ? "kindergarten" : age;
function usableCards(p: Pattern, cards: LessonCard[], prefs: LessonPlanPreferences) {
  const id = p.id;
  const req = p.requirements.toLowerCase();
  const image = id.startsWith("P") || /^C(01|02|03|04|06|07|08|09|10|12|16|18|21)$/.test(id)
    || ["G01","G02","G03","G04","W01","W04","W05","W06","W09","W10"].includes(id);
  const text = /text|letters|spelling|written|sentence/.test(req) || id === "C06" || id === "C17";
  const types = (type: string) => cards.filter(c => (c.type ?? "").toLowerCase().includes(type));
  let selected = cards.filter(c => c.word?.trim() && (!image || Boolean(c.image || c.image_id || c.creator_image_id)) && (!text || Boolean(c.word?.trim())));
  if (["C08","P07"].includes(id)) selected = selected.filter(c => /verb/i.test(c.type ?? ""));
  if (id === "C06") {
    // Sound correspondence requires an explicit teacher-confirmed example.
    if (!prefs.phonicsSound?.trim() || !prefs.confirmedWords?.length) return [];
    selected = selected.filter(c => /phonic/i.test(c.type ?? ""));
  }
  if (["C12"].includes(id)) selected = types("adjective").filter(c => selected.includes(c));
  if (["G05","G06"].includes(id)) selected = selected.filter(c => /^[a-z ]+$/i.test(c.word));
  if (["C15","P12","W04"].includes(id) && !prefs.confirmedExample?.trim()) return [];
  return selected;
}
export function eligiblePatterns(lesson: LessonRecord, prefs: LessonPlanPreferences, level: LessonLevel, access?: ResourceAccess) {
  return catalogue.flatMap(p => {
    if (!p.ages.includes(ageName(prefs.ageGroup))) return [];
    if (level === "high" && !p.level.includes("independent")) return [];
    if (level === "beginner" && !p.level.includes("beginner")) return [];
    if (prefs.ageGroup === "early-years" && ["C06","C17","C18","P02","P06","P12"].includes(p.id) && !lesson.cards.every(c=>Boolean(c.word?.trim()))) return [];
    const kind = p.id[0];
    const label = nameOf(p.resource);
    if (kind === "G" && !access?.game(gameIds[label] ?? "")) return [];
    if (kind === "W" && !access?.worksheet(worksheetIds[label] ?? "")) return [];
    if (kind === "P" && !access?.printable) return [];
    const cards = usableCards(p, lesson.cards, prefs);
    const minCards = ["C09","C11","C12","C14","P01","P04","P05","P12"].includes(p.id) ? 3 : 1;
    if (cards.length < minCards) return [];
    if (p.id === "C11" && new Set(cards.map(c => c.type)).size < 2) return [];
    return [{pattern:p,cards}];
  });
}


export class LessonSelectionError extends Error {}

type Role = "model" | "recognise" | "read" | "write" | "speak" | "listen" | "decode" | "segment" | "grammar" | "apply" | "assess";
type Slot = { ids: string[]; role: Role; minutes: number };
type Task = { pattern: Pattern; cards: LessonCard[]; role: Role; minutes: number; instructions: string; check: string };

const slot = (ids:string, role:Role, minutes:number):Slot => ({ids:ids.split(" "),role,minutes});
// Each slot has a distinct instructional function. Minutes are planning budgets.
const sequences: Record<string, Slot[]> = {
  teach: [slot("C02 C01 C05","model",5),slot("C03 C10 C04","recognise",5)],
  practice: [slot("C04 C05","recognise",5),slot("C08 C12 C07","model",5)],
  review: [slot("C04 C05","recognise",5),slot("C02 C05","model",5)],
  speaking: [slot("C02 C05","model",4),slot("C13 C21","speak",7)],
  listening: [slot("C02 C05","model",4),slot("C03 C10","listen",6)],
  reading: [slot("C05","read",6),slot("C17","read",7)],
  writing: [slot("C05 C02","model",4),slot("C18","write",6)],
  grammar: [slot("C15","grammar",6),slot("C13 C21","speak",7)],
  phonics: [slot("C06","decode",7),slot("C18","segment",6)],
};
const roleChecks: Record<Role,string> = {
  model:"Check that learners connect the word to its meaning.",
  recognise:"Record independent choices before showing the answer.",
  read:"Check the word or sentence actually read and the meaning identified.",
  write:"Inspect the written response for meaning and the taught spelling or form.",
  speak:"Check that the listener understands the message and the speaker uses the intended language.",
  listen:"Record which spoken clues learners understood without seeing the answer.",
  decode:"Listen for separate phonemes blended into the word.",
  segment:"Check that the learner segments the sounds and represents the taught spelling.",
  grammar:"Check the confirmed structure and the meaning of the response.",
  apply:"Check the product against the stated task and record one next step.",
  assess:"Collect one independent response from each learner against the objective.",
};

export function assembleStages(lesson:LessonRecord, level:LessonLevel, variant:number, prefs:LessonPlanPreferences, access?:ResourceAccess):LessonPlanStage[] {
  if (!lesson.cards.length) throw new LessonSelectionError("Select vocabulary before generating a plan.");
  if (prefs.durationMinutes >= 90 && new Set(lesson.cards.map(c=>c.word.trim().toLowerCase())).size < 2)
    throw new LessonSelectionError("A long comparison project needs at least two distinct items. Choose a shorter lesson or provide project material.");
  const eligible=eligiblePatterns(lesson,prefs,level,access);
  const words=new Set((prefs.confirmedWords ?? []).map(w=>w.trim().toLowerCase()));
  const confirmed=lesson.cards.filter(c=>words.has(c.word.trim().toLowerCase()));
  const phonics=prefs.skillFocus==="phonics";
  const grammar=Boolean(prefs.targetLanguage?.trim());
  if (phonics && (!prefs.phonicsSound?.trim() || !confirmed.length || confirmed.some(c=>!/phonic/i.test(c.type ?? ""))))
    throw new LessonSelectionError("Confirm the sound and matching phonics words, or choose another skill.");
  if (grammar && (!prefs.confirmedExample?.trim() || !confirmed.length))
    throw new LessonSelectionError("Confirm the model and compatible words for the grammar target.");
  if (grammar && phonics) throw new LessonSelectionError("Choose phonics or the grammar target as the primary task.");
  const young=prefs.ageGroup==="early-years";
  if (young && prefs.skillFocus==="writing")
    throw new LessonSelectionError("Choose an oral or picture outcome for kindergarten, or select an appropriate literacy age group.");
  const cards=grammar || phonics ? confirmed : lesson.cards.filter(c=>c.word.trim());
  const skill=phonics ? "phonics" : grammar ? "grammar" : prefs.skillFocus==="balanced" ? prefs.purpose : prefs.skillFocus;
  const sequence=sequences[skill] ?? sequences[prefs.purpose];
  const tasks:Task[]=[];
  const used=new Set<string>();
  const seed=hash(lesson.id+JSON.stringify(prefs)+level+variant);
  function make(s:Slot):Task {
    const choices=s.ids.map(id=>eligible.find(e=>e.pattern.id===id)).filter((e):e is NonNullable<typeof e>=>Boolean(e))
      .filter(e=>!used.has(e.pattern.id))
      .sort((a,b)=>hash(seed+":"+a.pattern.id)-hash(seed+":"+b.pattern.id));
    const item=choices[0];
    if (!item) throw new LessonSelectionError("The selected cards cannot support the "+s.role+" stage. Add suitable cards or revise the skill.");
    used.add(item.pattern.id);
    return {pattern:item.pattern,cards:cards.filter(c=>item.cards.some(x=>x.id===c.id)),role:s.role,minutes:s.minutes,instructions:"",check:roleChecks[s.role]};
  }
  for (const s of sequence) tasks.push(make(s));
  // Apply the learning in a different response mode before the final check.
  if (skill!=="phonics") {
    const application = skill==="reading" ? slot("C17 C13","read",6)
      : skill==="writing" ? slot("C18 C13","write",5)
      : skill==="listening" ? slot("C03 C10","listen",4)
      : skill==="grammar" ? slot("C21 C13","speak",8)
      : skill==="speaking" ? slot("C21 C13","speak",8)
      : young ? slot("C04 C03","recognise",4) : slot("C13 C21","speak",5);
    tasks.push(make(application));
  }

  // Resources serve the application stage. Require a specific usable resource and
  // avoid activities needing unprovided questions, categories or authored texts.
  const allowedGames=grammar ? ["G05","G06","G09","G10"] : ["G01","G03","G05","G09","G13"];
  const allowedSheets=grammar ? ["W04","W05"] : ["W01","W02","W03","W09"];
  for (const [prefix,count,allowed] of [["G",prefs.gameCount,allowedGames],["W",prefs.worksheetCount,allowedSheets]] as const) {
    const selected=new Set<string>();
    for (let i=0;i<count;i++) {
      const item=eligible.filter(e=>e.pattern.id.startsWith(prefix) && (allowed as readonly string[]).includes(e.pattern.id) && !selected.has(e.pattern.resource))
        .sort((a,b)=>hash(seed+":"+a.pattern.id)-hash(seed+":"+b.pattern.id))[0];
      if (!item) throw new LessonSelectionError("Requested resources cannot support this sequence. Revise the count or select compatible content.");
      selected.add(item.pattern.resource);
      tasks.push({pattern:item.pattern,cards:grammar ? confirmed : item.cards,role:"apply",minutes:5,instructions:"",check:roleChecks.apply});
    }
  }
  if (!phonics && !grammar && !young && (skill==="speaking")) {
    if (!used.has("C21")) tasks.push(make(slot("C21","speak",8)));
  }
  const setup=3, pause=prefs.durationMinutes>=90 ? 10 : 0;
  const available=prefs.durationMinutes-setup-pause;
  const final=make(slot("C19","assess",3));
  tasks.push(final);
  const minimum=tasks.reduce((n,t)=>n+t.pattern.min,0);
  const maximum=tasks.reduce((n,t)=>n+t.pattern.max,0);
  const projectMinutes=[0,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90].find(n =>
    (n===0 || prefs.durationMinutes>=40) && available-n>=minimum && available-n<=maximum
      && (prefs.durationMinutes<90 || n>=25));
  if (projectMinutes===undefined)
    throw new LessonSelectionError("This progression cannot fit the selected duration and resources. Choose another duration or revise the resource counts.");
  const budget=available-projectMinutes;
  for (const task of tasks) task.minutes=task.pattern.min;
  let extra=budget-minimum;
  // Distribute practice time within the selected stages' bounds.
  while (extra>0) {
    for (const task of tasks) {
      if (extra && task.minutes<task.pattern.max) { task.minutes++; extra--; }
    }
  }
  const sample=cards.slice(0,6).map(c=>c.word).join(", ");
  const target=grammar ? (prefs.confirmedExample ?? "") : "";
  const prompts=grammar && prefs.targetLanguage?.includes("...") ? cards.slice(0,6).map(c=>prefs.targetLanguage!.replace("...",c.word)).join(" / ") : "";
  let cursor=0;
  const stages:LessonPlanStage[]=[{id:"setup",time:"0–3 min",title:"Prepare the lesson",purpose:"Preparation",teacherAction:"Open the tray and check visibility. Distribute any required materials.",studentAction:"Prepare materials.",checkForUnderstanding:"Check access to the display."}];
  cursor=setup;
  for (const [i,t] of tasks.entries()) {
    if (t.role==="assess" && projectMinutes) {
      const product=phonics ? "a decoded and spelled word list" : young ? "an oral choice with picture pointing" : grammar ? "a dialogue using the confirmed target" : skill==="writing" ? "a short written text" : skill==="reading" ? "a checked word and meaning record" : "a spoken recommendation";
      stages.push({id:"project",time:cursor+"–"+(cursor+projectMinutes)+" min",title:"Apply learning to a project",purpose:"Apply the lesson outcome",
        teacherAction:"Use these cards: "+cards.map(c=>c.word).join(", ")+". Set a fictional scenario in which learners choose and explain two relevant items. Learners prepare "+product+". Spend the first third choosing evidence, the next third drafting or rehearsing, and the final third checking the explanation and revising. Model the first choice using the confirmed target where applicable.",
        studentAction:prefs.classFormat==="individual" ? "Discuss the draft with the teacher and revise it." : "Compare drafts with a partner and revise one part.",
        checkForUnderstanding:"Check the product against the lesson objective and record a revision."});
      cursor+=projectMinutes;
    }

    if (pause && i===Math.floor(tasks.length/2)) {
      stages.push({id:"break",time:cursor+"–"+(cursor+pause)+" min",title:"Break",purpose:"Rest",teacherAction:"Pause for ten minutes.",studentAction:"Rest.",checkForUnderstanding:"Check readiness to resume."});
      cursor+=pause;
    }
    const p=t.pattern;
    const labels=t.cards.slice(0,6).map(c=>c.word).join(", ") || sample;
    const wordsList=t.cards.map(c=>c.word);
    const kind=p.id[0]==="G" ? "game" : p.id[0]==="W" ? "worksheet" : "classroom";
    const label=nameOf(p.resource);
    const tool:LessonToolRecommendation={kind,id:kind==="game" ? gameIds[label] : kind==="worksheet" ? worksheetIds[label] : p.id,
      label:kind==="classroom" ? p.resource : label,reason:p.name,durationMinutes:t.minutes,
      settings:kind==="classroom" ? {displayMode:p.resource.includes("image+text") ? "image+text" : p.resource.includes("text") || !t.cards.some(c=>c.image || c.image_id || c.creator_image_id) ? "text" : "image"} : undefined};
    const spoken=young ? "Children may point or speak." : prefs.classFormat==="individual" ? "The teacher takes the other role." : "Partners alternate roles.";
    let instruction="";
    if (phonics && t.role==="decode") instruction="Say "+prefs.phonicsSound+". Point to the confirmed spelling, segment each word into phonemes and blend it. Learners repeat, then decode without hearing the word.";
    else if (phonics && t.role==="segment") instruction="Say each confirmed word without showing it. Learners segment the sounds, write the letters and blend to check.";
    else if (phonics && t.role==="assess") instruction="Show one confirmed word without saying it. Ask the learner to segment and blend independently.";
    else if (grammar && ["grammar","speak","assess"].includes(t.role)) instruction="Use the confirmed model "+target+". "+(prompts ? "Practise these confirmed prompts "+prompts+". " : "")+"Ask and answer using the model, then remove it for the final response.";
    else if (t.instructions==="extended") instruction=t.role==="write" ? "Write a short text using the selected words. Reread it and revise one sentence for clarity." : t.role==="read" ? "Read the displayed words, group them by their printed type where available, and explain one choice. Reread without the labels." : t.role==="decode" ? "Decode the confirmed words in a new order, then write and check them." : "Choose a word for a fictional situation. Make a recommendation and give a reason. Listeners ask for clarification, then speakers revise their recommendation.";
    else if (kind==="game") instruction=p.steps+" Use the revealed card to check the response before the next turn."+(grammar ? " Then practise the confirmed model "+target+" with the compatible card." : "");
    else if (kind==="worksheet") instruction=p.steps+" Model the first item, then check individual answers."+(grammar ? " Prepare the confirmed model "+target+" before class." : "");
    else if (t.role==="model") instruction="Display "+labels+". Say each word and establish meaning using the image or a teacher explanation. Check one example before removing labels.";
    else if (t.role==="recognise" || t.role==="listen") instruction="Show the selected cards in Classroom. Say one word without pointing. Learners identify it, then check against the label.";
    else if (t.role==="read") instruction="Show the words in text mode. Learners read each word silently and say it aloud. Match it to its picture if available, then check the label.";
    else if (t.role==="write") instruction="Show a word and its label, then hide it. Learners write the word from memory and compare with the label. Repeat with the next selected word.";
    else if (t.role==="speak") instruction=young ? "Show a card and model its name. Learners name or point to a matching card."
      : "Use the cards to choose an item for a fictional situation. Model “I choose "+(t.cards[0]?.word ?? "this")+" because …” and give a reason. Learners explain a choice, answer “Why?” and switch roles.";
    else if (t.role==="assess") instruction="Present the selected cards in a new order without a model. Ask for an independent "+(skill==="writing" ? "written word" : skill==="reading" ? "reading and meaning match" : skill==="speaking" ? "spoken recommendation with a reason" : "identification")+". Record responses.";
    else instruction=p.steps;
    if (t.role==="assess" && grammar) instruction="Hide the model. Ask each learner to use the confirmed structure with a selected word. Check the form and intended meaning. "+target+" "+prompts;
    if (t.role==="assess" && !grammar && !phonics && skill==="listening") instruction="Hide the labels. Say a selected word without pointing and ask learners to identify the matching picture or written word.";
    if (t.role==="assess" && !grammar && !phonics && skill==="writing") instruction="Say a selected word without showing it. Ask each learner to write it independently, then compare after collecting responses.";
    if (t.role==="assess" && !grammar && !phonics && skill==="reading") instruction="Show a selected written word without saying it. Ask each learner to read it and identify its meaning.";
    if (t.role==="assess" && !grammar && !phonics && skill==="speaking") instruction="Ask each learner to recommend an item for the fictional situation and give a reason. The listener reports the choice.";
    const check=t.role==="assess" && grammar ? "Check the confirmed structure and meaning in the independent response."
      : t.role==="assess" && phonics ? "Check independent segmentation and blending."
      : t.role==="assess" && skill==="speaking" ? "Check that the listener understands the recommendation and reason."
      : t.role==="assess" && skill==="writing" ? "Inspect the independently written words." : t.role==="assess" && skill==="reading" ? "Check the learner reads and identifies the word meaning." : t.check;
    stages.push({id:"activity-"+i,patternId:p.id,time:cursor+"–"+(cursor+t.minutes)+" min",title:p.name,purpose:t.role,teacherAction:instruction+" Cards "+labels+".",
      studentAction:spoken,checkForUnderstanding:check,support:young ? "Offer two pictures." : t.role==="assess" ? "Allow a second attempt after recording the independent response." : "Keep the model visible for the first attempt.",
      challenge:young ? "Invite a spoken answer." : "Remove the model for an independent attempt.",tool});
    cursor+=t.minutes;
  }
  return stages;
}
