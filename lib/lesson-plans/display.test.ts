import test from "node:test";
import assert from "node:assert/strict";
import { activityRegistry } from "./activity-registry";
import { activityDisplayName } from "./display";
import type { LessonPlanStage } from "./types";

const stage:LessonPlanStage={id:"activity-0",time:"3–8 min",title:"",purpose:"",teacherAction:"",studentAction:"",checkForUnderstanding:""};
test("all activity names are readable and teacher edits remain intact",()=>{
 assert.equal(activityRegistry.size,63);
 for(const definition of activityRegistry.values()) {
  const original={...stage,patternId:definition.id,title:definition.catalogue.name};
  assert(activityDisplayName(original).trim());
  assert.equal(activityDisplayName({...original,title:"My own activity"}),"My own activity");
 }
 assert.equal(activityDisplayName({...stage,id:"setup",title:"Orient learners"}),"Warm-up and introduction");
});
