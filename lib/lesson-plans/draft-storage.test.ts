import test from "node:test";
import assert from "node:assert/strict";
import { lessonPlanStorageKey, parseLessonPlanDraft, carryEditedContent } from "./draft-storage";
import { EMPTY_LESSON_PLAN_DRAFT } from "./types";

test("account keys and guest session are distinct", () => {
  assert.notEqual(lessonPlanStorageKey("a"), lessonPlanStorageKey("b"));
  assert.notEqual(lessonPlanStorageKey("a"), lessonPlanStorageKey(null));
});
test("legacy narrative is preserved without assigning an unowned account key", () => {
  const draft = parseLessonPlanDraft(JSON.stringify({ warmUp: "Teacher's original", notes: "Notes" }));
  assert.equal(draft.legacyNarrative?.warmUp, "Teacher's original");
  assert.equal(draft.notes, "Notes");
  assert.equal(draft.manuallyEdited, true);
  assert.deepEqual(parseLessonPlanDraft("{").stages, []);
  assert.notEqual(lessonPlanStorageKey("a"), "classendo-lesson-plan-draft");
});
test("compatible stage edits survive settings changes and incompatible tools are flagged", () => {
  const stage = { id: "one", time: "0–5 min", title: "Start", purpose: "", teacherAction: "Original", studentAction: "", checkForUnderstanding: "" };
  const base = { ...EMPTY_LESSON_PLAN_DRAFT, stages: [stage] };
  const edited = { ...base, manuallyEdited: true, notes: "Keep", stages: [{ ...stage, teacherAction: "My instruction" }] };
  const next = { ...base, stages: [{ ...stage, time: "0–10 min" }] };
  const merged = carryEditedContent(edited, base, next);
  assert.equal(merged.draft.stages[0].teacherAction, "My instruction");
  assert.equal(merged.draft.notes, "Keep");
  assert.equal(merged.draft.stages[0].time, "0–10 min");
  assert.equal(carryEditedContent(edited, base, { ...next, stages: [] }).incompatible, true);
});

test("edited activity follows its identity when the sequence moves",()=>{
 const stage={id:"activity-0",patternId:"C02",time:"3–8 min",title:"Model",purpose:"model",teacherAction:"Original",studentAction:"",checkForUnderstanding:""};
 const base={...EMPTY_LESSON_PLAN_DRAFT,stages:[stage]};
 const current={...base,manuallyEdited:true,stages:[{...stage,teacherAction:"Edited"}]};
 const next={...base,stages:[{...stage,id:"activity-2",time:"10–16 min"}]};
 const result=carryEditedContent(current,base,next);
 assert.equal(result.incompatible,false);
 assert.equal(result.draft.stages[0].teacherAction,"Edited");
 assert.equal(result.draft.stages[0].time,"10–16 min");
});
