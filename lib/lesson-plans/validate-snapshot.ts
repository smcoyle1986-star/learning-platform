import type { PlanSnapshot } from "./saved";
import { activityRegistry } from "./activity-registry";

const record=(x:unknown):x is Record<string,unknown>=>Boolean(x && typeof x==="object" && !Array.isArray(x));
const str=(x:unknown,max=100000):x is string=>typeof x==="string" && x.length<=max;
export function validateSnapshot(value:unknown):value is PlanSnapshot {
 if(!record(value) || value.version!==1 || !record(value.lesson) || !record(value.draft)) return false;
 const {lesson,draft}=value;
 if(!str(lesson.id,200)||!str(lesson.name,200)||!Array.isArray(lesson.cards)||!lesson.cards.length||lesson.cards.length>100) return false;
 if(!lesson.cards.every(c=>record(c)&&str(c.id,200)&&str(c.word,500)&&
    ["image","back","image_id","creator_image_id"].every(k=>c[k]==null||str(c[k],2048))&&
    (c.type===undefined||str(c.type,40)))) return false;
 if(!["title","focus","objective","materials","schedule","warmUp","guidedPractice","independentPractice","wrapUp","assessment","notes"].every(k=>str(draft[k]))) return false;
 if(draft.selectedLessonId!==lesson.id || !["beginner","middle","high"].includes(String(draft.level)) ||
    !Number.isSafeInteger(draft.variant) || !record(draft.preferences)) return false;
 const p=draft.preferences;
 if(![30,40,50,60,90,120].includes(Number(p.durationMinutes)) ||
   !["teach","practice","review"].includes(String(p.purpose)) ||
   !["individual","small-group","whole-class"].includes(String(p.classFormat)) ||
   !["early-years","primary","lower-primary","upper-primary","secondary","adult"].includes(String(p.ageGroup)) ||
   !["balanced","speaking","listening","reading","writing","phonics"].includes(String(p.skillFocus)) ||
   !["high","standard","challenge"].includes(String(p.supportLevel)) ||
   ![0,1,2].includes(Number(p.gameCount)) || ![0,1,2].includes(Number(p.worksheetCount))) return false;
 if(!Array.isArray(draft.stages)||!draft.stages.length||draft.stages.length>30 ||
    !draft.stages.every(s=>record(s)&&["id","time","title","purpose","teacherAction","studentAction","checkForUnderstanding"].every(k=>str(s[k])) &&
     (s.patternId==null || (str(s.patternId,40)&&activityRegistry.has(s.patternId))) &&
     ["support","challenge"].every(k=>s[k]==null||str(s[k])))) return false;
 if(new Set(draft.stages.map(s=>s.id)).size!==draft.stages.length) return false;
 if(!Array.isArray(draft.recommendedTools)||draft.recommendedTools.length>60 ||
   !draft.recommendedTools.every(t=>record(t)&&["classroom","game","worksheet","offline"].includes(String(t.kind))&&
    ["id","label","reason"].every(k=>str(t[k],10000)))) return false;
 if(!str(draft.recommendedGames)||!str(draft.recommendedWorksheets)) return false;
 if(draft.provenance!==undefined && (!record(draft.provenance)||!str(draft.provenance.generator,80))) return false;
 return JSON.stringify(value).length<=2097152;
}
