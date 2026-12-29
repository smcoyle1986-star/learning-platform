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

export function assembleStages(lesson: LessonRecord, level: LessonLevel, variant: number, prefs: LessonPlanPreferences, access?: ResourceAccess): LessonPlanStage[] {
  if (!lesson.cards.length) throw new LessonSelectionError("Select vocabulary before generating a plan.");
  if (prefs.durationMinutes >= 90 && lesson.cards.length < 3)
    throw new LessonSelectionError("A long lesson needs at least three suitable cards. Add vocabulary or shorten the lesson.");
  const eligible = eligiblePatterns(lesson,prefs,level,access);
  const seed = hash(lesson.id + JSON.stringify(prefs) + level + variant);
  const used = new Set<string>();
  const result: Array<{p:Pattern; cards:LessonCard[]}> = [];
  const grammarWords = new Set((prefs.confirmedWords ?? []).map(w=>w.trim().toLowerCase()));
  const grammarCards = lesson.cards.filter(c=>grammarWords.has(c.word.trim().toLowerCase()));
  const phonics = prefs.skillFocus === "phonics";
  if (phonics && (!prefs.phonicsSound?.trim() || !grammarCards.length || !grammarCards.every(c=>/phonic/i.test(c.type ?? ""))))
    throw new LessonSelectionError("Confirm the sound and the vocabulary sharing its spelling before generating a phonics lesson.");
  const grammar = Boolean(prefs.targetLanguage?.trim() && prefs.confirmedExample?.trim() && grammarCards.length);
  if (prefs.targetLanguage?.trim() && !grammar)
    throw new LessonSelectionError("Confirm the model and select the words that fit the target language.");
  const young = ageName(prefs.ageGroup) === "kindergarten";
  const adult = prefs.ageGroup === "adult";
  const rank = (p:Pattern, purpose:string) => (p.purpose === purpose ? 30 : 0)
    + (prefs.skillFocus !== "balanced" && p.skills.includes(prefs.skillFocus) ? 25 : 0)
    - (used.has(p.id) ? 1000 : 0);
  function add(id:string, cardsOverride?:LessonCard[]) {
    const item=eligible.find(e=>e.pattern.id===id);
    if (!item || used.has(id)) return false;
    used.add(id); result.push({p:item.pattern,cards:cardsOverride ?? item.cards}); return true;
  }
  function choose(prefix:string, purpose:string) {
    const item=eligible.filter(e=>e.pattern.id.startsWith(prefix) && !used.has(e.pattern.id)
      && e.pattern.purpose===purpose && !["C19","C20"].includes(e.pattern.id))
      .sort((a,b)=>rank(b.pattern,purpose)-rank(a.pattern,purpose)
        || hash(seed+":"+a.pattern.id)-hash(seed+":"+b.pattern.id))[0];
    return item ? add(item.pattern.id) : false;
  }
  if (phonics) { add("C06",grammarCards); add("C18",grammarCards); }
  else if (grammar) { add("C15",grammarCards); add("C13",grammarCards); }
  else if (prefs.purpose === "review") { if (!add("C04")) add("C05"); }
  else if (prefs.purpose === "practice") { if (!add("C04")) add("C05"); }
  else if (young) { if (!add("C01")) add("C05"); add("C03"); }
  else if (adult) { if (!add("C05")) add("C02"); add("C13"); }
  else { if (!add("C02")) add("C05"); }
  if (!result.length) throw new LessonSelectionError("No suitable display for these cards.");
  const resourceStages: typeof result = [];
  for (const [prefix,count] of [["G",prefs.gameCount],["W",prefs.worksheetCount]] as const) {
    const chosenResources=new Set<string>();
    for (let i=0;i<count;i++) {
      const candidates=eligible.filter(e=>e.pattern.id.startsWith(prefix) && !chosenResources.has(e.pattern.resource)
        && (!grammar || ["G05","G06","G09","G10","W04","W05","W10"].includes(e.pattern.id)))
        .sort((a,b)=>rank(b.pattern,"practice")-rank(a.pattern,"practice")
          || hash(seed+":"+a.pattern.id)-hash(seed+":"+b.pattern.id));
      const item=candidates[0];
      if (!item) throw new LessonSelectionError("Requested resources cannot support this lesson. Revise the counts or provide compatible content.");
      chosenResources.add(item.pattern.resource);
      used.add(item.pattern.id); resourceStages.push({p:item.pattern,cards:grammar ? grammarCards : item.cards});
    }
  }
  if (!phonics && !grammar) {
    if (young) add("C10");
    else if (prefs.skillFocus==="reading") add("C17");
    else if (prefs.skillFocus==="writing") add("C18");
    else if (prefs.skillFocus==="speaking") add("C13");
    else if (adult) add("C13");
    else choose("C","practice");
  }
  result.push(...resourceStages);
  // Select a final check only after all practice has been scheduled.
  const exit=eligible.find(e=>e.pattern.id==="C19");
  if (exit) { used.add("C19"); result.push({p:exit.pattern,cards:grammar || phonics ? grammarCards : exit.cards}); }
  const final = exit ? result.pop() : undefined;
  const reserve = prefs.durationMinutes >= 90 ? 10 : 0;
  const setup = 3;
  const available = prefs.durationMinutes - reserve - setup;
  // Longer sessions revisit a skill with a new response demand.
  const rounds = Math.max(0, Math.ceil((prefs.durationMinutes - 25) / 10));
  for (let round=0; round<rounds; round++) {
    if (result.reduce((n,r)=>n+r.p.min,0) + 3 >= prefs.durationMinutes - 13) break;
    const id = grammar ? (round%2 ? "C13" : "C15") : phonics ? "C06"
      : prefs.skillFocus === "reading" ? "C17" : prefs.skillFocus === "writing" ? "C18"
      : prefs.skillFocus === "speaking" ? "C13" : (round+variant)%2 ? "C04" : "C16";
    const item=eligible.find(e=>e.pattern.id===id);
    if (item) result.push({p:item.pattern,cards:grammar || phonics ? grammarCards : item.cards});
  }
  const orderedFinal = final ? [final] : [];
  const all = [...result,...orderedFinal];
  let minutes = all.map(r=>r.p.min);
  if (minutes.reduce((a,b)=>a+b,0)>available) throw new LessonSelectionError("Requested activities exceed the lesson duration.");
  let remaining = available-minutes.reduce((a,b)=>a+b,0);
  // Allocate short rounds for younger learners and more application time for adults.
  const cap = young ? 7 : adult ? 15 : 12;
  while (remaining > 0) {
    let changed=false;
    minutes=minutes.map((n,i)=> {
      const max=Math.min(all[i].p.max,Math.max(all[i].p.min,cap));
      if (remaining && n<max) { remaining--; changed=true; return n+1; }
      return n;
    });
    if (!changed) break;
  }
  if (remaining > 0) {
    for (let i=0;i<all.length && remaining;i++) {
      const extra=Math.min(remaining,all[i].p.max-minutes[i]);
      minutes[i]+=extra; remaining-=extra;
    }
  }
  if (remaining > 0) throw new LessonSelectionError("The selected vocabulary and tasks cannot sustain this duration. Shorten the lesson or provide a larger suitable set.");
  result.push(...orderedFinal);
  minutes.unshift(setup);
  // Setup is rendered separately below.
  minutes.shift();
  let cursor = setup;
  const stages: LessonPlanStage[] = result.map(({p,cards},i) => {
    const start=cursor; cursor+=minutes[i];
    const kind = p.id[0] === "G" ? "game" : p.id[0] === "W" ? "worksheet" : p.id[0] === "P" ? "offline" : "classroom";
    const label = nameOf(p.resource);
    const tool: LessonToolRecommendation = {
      kind, id: kind === "game" ? gameIds[label] : kind === "worksheet" ? worksheetIds[label] : kind === "offline" ? "printables" : p.id,
      label:kind === "classroom" ? p.resource : kind === "offline" ? "Printables" : label, reason:p.name, durationMinutes:minutes[i],
      settings:kind === "classroom" ? {displayMode: p.resource.includes("image+text") ? "image+text" : p.resource.includes("text") || !cards.some(c=>c.image || c.image_id || c.creator_image_id) ? "text" : "image"} : undefined,
    };
    const format = prefs.classFormat === "individual" ? "Teacher and learner take alternating roles." : prefs.classFormat === "small-group" ? "Rotate speaker and listener roles." : "Use simultaneous responses before sampling individuals.";
    const targetCompatible = grammar && ["C13","C15","C19","C21","G05","G06","G09","G10","W04","W05","W10"].includes(p.id);
    const substitutions = grammar && prefs.targetLanguage?.includes("...")
      ? cards.filter(c=>grammarWords.has(c.word.trim().toLowerCase())).slice(0,6).map(c=>prefs.targetLanguage!.replace("...", c.word)).join(" | ") : "";
    const target = targetCompatible && prefs.confirmedExample?.trim()
      ? " Model: " + prefs.confirmedExample + (substitutions ? " Confirmed prompts: " + substitutions : "") + "." : "";
    const repeated = result.slice(0,i).some(r=>r.p.id===p.id);
    const adaptation = young ? " Use two or three cards per round and allow a pointing response."
      : adult && prefs.classFormat === "individual" ? " The teacher takes the other role; use a relevant adult context and allow private rehearsal."
      : prefs.classFormat === "individual" ? " The teacher takes the other role."
      : prefs.classFormat === "small-group" ? " Rotate roles after each card." : " Have everyone respond before inviting a volunteer.";
    const roundInstruction = repeated ? " Revisit only words missed earlier, then check them in a new order without the model." : "";
    return {id:"activity-"+i,patternId:p.id,time:start+"–"+cursor+" min",title:p.name,purpose:p.purpose,
      teacherAction:(p.id==="C01" && !grammar && !phonics ? "Show each picture in turn, say its word naturally, and ask learners to point or signal when the spoken word matches. Switch to Image + Text to confirm." :
        phonics && p.id==="C06" ? "Say the confirmed sound "+prefs.phonicsSound+". Point to the confirmed spelling in each word. Say each phoneme separately, blend the sounds, then ask learners to segment and blend without the model." :
        phonics && p.id==="C18" ? "Dictate the confirmed words one at a time. Learners segment the sounds, write the corresponding letters and blend to check." :
        grammar && p.id==="C15" ? "Display the confirmed model: "+prefs.confirmedExample+". Point out the substitution slot. Model each confirmed word using the teacher-approved pattern." :
        grammar && p.id==="C13" ? "Use the confirmed question and answer pattern: "+prefs.confirmedExample+". Alternate questioner and respondent with the confirmed words." :
        p.id==="C19" && grammar ? "Ask each learner to use the confirmed pattern with a selected word without the model. Check meaning and the supplied form." :
        p.id==="C19" && phonics ? "Show a confirmed word without saying it. Ask learners to sound out and blend independently." : grammar && ["G05","G06","G09","G10","W04","W05","W10"].includes(p.id)
          ? p.steps + " Prepare the confirmed model for the task. Use the supplied question and answer to check the response where the tool permits; otherwise practise the model after the turn."
          : p.steps) + roundInstruction + " Use these cards: " + cards.slice(0,6).map(c=>c.word).join(", ") + "." + target,
      studentAction:p.participation + adaptation + " " + format + (prefs.studentCount && prefs.studentCount > 1 && prefs.classFormat !== "individual" ? " Organise " + prefs.studentCount + " learners so everyone responds." : ""),checkForUnderstanding:grammar && p.id==="C19" ? "Check that the learner asks or answers the confirmed question intelligibly without the model." : phonics && p.id==="C19" ? "Record independent sound blending and the letter causing difficulty." : p.assessment,support:p.support,challenge:p.challenge,tool};
  });
  stages.unshift({id:"setup",time:"0–"+setup+" min",title:"Prepare the lesson",purpose:"Prepare materials",teacherAction:"Open the selected tray and check display visibility. Distribute any prepared sheets or cards.",studentAction:"Prepare materials and listen to the task.",checkForUnderstanding:"Check everyone can access the materials."});
  if (reserve) {
    const mid = Math.floor(stages.length/2);
    const start = Number(stages[mid]?.time.split("–")[0] ?? 0);
    stages.splice(mid,0,{id:"break",time:start+"–"+(start+reserve)+" min",title:"Rest break",purpose:"Rest",teacherAction:"Pause for ten minutes.",studentAction:"Rest and prepare to resume.",checkForUnderstanding:"Resume when ready."});
    for (let i=mid+1;i<stages.length;i++) {
      const [a,b]=stages[i].time.split("–").map(x=>parseInt(x,10));
      stages[i]={...stages[i],time:(a+reserve)+"–"+(b+reserve)+" min"};
    }
  }
  return stages;
}
