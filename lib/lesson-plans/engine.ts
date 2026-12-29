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
    if (!prefs.confirmedExample?.trim()) return [];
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
  const eligible = eligiblePatterns(lesson,prefs,level,access);
  const seed = hash(lesson.id + JSON.stringify(prefs) + level + variant);
  const used = new Set<string>();
  const result: Array<{p:Pattern; cards:LessonCard[]}> = [];
  const rank = (p:Pattern, purpose:string) => (p.purpose === purpose ? 30 : 0) + (prefs.skillFocus !== "balanced" && p.skills.includes(prefs.skillFocus) ? 20 : 0);
  function choose(prefix:string, purpose:string) {
    const candidates = eligible.filter(e => e.pattern.id.startsWith(prefix) && !used.has(e.pattern.id))
      .sort((a,b) => rank(b.pattern,purpose)-rank(a.pattern,purpose) || hash(seed+ a.pattern.id)-hash(seed+b.pattern.id));
    const item = candidates[0];
    if (!item) return false;
    used.add(item.pattern.id); result.push({p:item.pattern,cards:item.cards}); return true;
  }
  const initial = prefs.purpose === "teach" ? ["C02","C01","C05","C17"] : ["C04","C19","C05","C17"];
  const first = initial.map(id => eligible.find(e => e.pattern.id === id)).find(Boolean);
  if (!first) throw new LessonSelectionError("No suitable Classroom display is available for these cards.");
  used.add(first.pattern.id); result.push({p:first.pattern,cards:first.cards});
  // Insert requested resources between modelling and independent use.
  for (const [prefix,count] of [["G",prefs.gameCount],["W",prefs.worksheetCount]] as const) {
    const chosenResources = new Set<string>();
    for (let i=0;i<count;i++) {
      const candidates = eligible.filter(e => e.pattern.id.startsWith(prefix) && !chosenResources.has(e.pattern.resource))
        .sort((a,b) => rank(b.pattern,"practice")-rank(a.pattern,"practice") || hash(seed+a.pattern.id)-hash(seed+b.pattern.id));
      const item = candidates[0];
      if (!item) throw new LessonSelectionError("The requested games or worksheets are unavailable for these cards and membership. Revise the counts or choose accessible resources.");
      used.add(item.pattern.id); chosenResources.add(item.pattern.resource);
      result.push({p:item.pattern,cards:item.cards});
    }
  }
  // Put supported practice before resources.
  const resourceStages = result.splice(1);
  if (access?.printable && variant % 3 === 2) {
    if (!choose("P", "practice")) choose("C", "practice");
  } else choose("C", "practice");
  result.push(...resourceStages);
  choose("C","review");
  const reserve = prefs.durationMinutes >= 90 ? 10 : 0;
  const available = prefs.durationMinutes - reserve;
  let minutes = result.map(r=>r.p.min);
  if (minutes.reduce((a,b)=>a+b,0)>available) throw new LessonSelectionError("Requested activities exceed the lesson duration. Reduce resource counts or increase duration.");
  let remaining = available-minutes.reduce((a,b)=>a+b,0);
  while (remaining > 0) {
    let changed = false;
    minutes = minutes.map((n,i) => { if (remaining && n < result[i].p.max) {remaining--;changed=true;return n+1;} return n; });
    if (!changed) {
      if (!choose("C","practice") && !choose("C","review")) throw new LessonSelectionError("The available activities cannot fill this duration. Choose a shorter lesson.");
      const p = result[result.length-1];
      const n = Math.min(remaining,p.p.max);
      if (n < p.p.min) { result.pop(); break; }
      else { minutes.push(n); remaining-=n; }
    }
  }
  // Any remainder too short for another pattern is an explicit transition.
  const transitionMinutes = remaining;
  let cursor = 0;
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
    const targetCompatible = ["C12","C13","C15","C20","C21","G05","G06","P09","P12","W04","W05","W10"].includes(p.id);
    const target = targetCompatible && prefs.confirmedExample?.trim() ? " Model the teacher-confirmed example where compatible: " + prefs.confirmedExample : targetCompatible && prefs.targetLanguage?.trim() ? " Teacher target for reference: " + prefs.targetLanguage : "";
    return {id:"activity-"+i,patternId:p.id,time:start+"–"+cursor+" min",title:p.name,purpose:p.purpose,
      teacherAction:p.steps + " Use these cards: " + cards.slice(0,6).map(c=>c.word).join(", ") + "." + target,
      studentAction:p.participation + " " + format + (prefs.studentCount && prefs.studentCount > 1 && prefs.classFormat !== "individual" ? " Organise " + prefs.studentCount + " learners so everyone responds." : ""),checkForUnderstanding:p.assessment,support:p.support,challenge:p.challenge,tool};
  });
  if (transitionMinutes) stages.push({id:"transition",time:cursor+"–"+(cursor+transitionMinutes)+" min",title:"Transition",purpose:"Prepare for the next task",teacherAction:"Distribute materials and check readiness.",studentAction:"Prepare materials.",checkForUnderstanding:"Check readiness."});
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
