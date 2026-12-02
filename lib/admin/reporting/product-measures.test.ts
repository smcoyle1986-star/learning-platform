import { test } from "node:test";
import { strict as assert } from "node:assert";
import { matureActivationRate, observedMedianHours, productOutcomes, weeklyActivationCohorts, type ProductObservation } from "./product-measures";
const user=[{userId:"teacher",registeredAt:"2026-11-01T00:00:00Z"}];
const event=(id:string,kind:ProductObservation["kind"],at:string,lessonId?:string):ProductObservation=>({id,userId:"teacher",kind,at,lessonId});
test("core activation requires an ordered save and use of the same lesson",()=>{
 const rows=[event("1","lesson_used","2026-11-01T01:00:00Z","a"),event("2","lesson_created","2026-11-01T02:00:00Z","a"),event("3","lesson_used","2026-11-01T03:00:00Z","b")];
 assert.equal(productOutcomes(user,rows)[0].coreAt,null);
 assert.equal(productOutcomes(user,[...rows,event("4","lesson_used","2026-11-01T04:00:00Z","a")])[0].coreAt,"2026-11-01T04:00:00Z");
});
test("unsaved classroom interaction is product activation, not core activation",()=>{
 const result=productOutcomes(user,[event("c","classroom_used","2026-11-01T01:00:00Z")])[0];
 assert.equal(result.productAt,"2026-11-01T01:00:00Z"); assert.equal(result.coreAt,null);
});
test("reuse requires a different KST day and duplicate events do not count",()=>{
 const rows=[event("s","lesson_created","2026-11-01T00:00:00Z","a"),event("u","lesson_used","2026-11-01T14:00:00Z","a"),event("u","lesson_used","2026-11-01T15:00:00Z","a")];
 assert.equal(productOutcomes(user,rows)[0].reuseAt,null);
 assert.equal(productOutcomes(user,[...rows,event("v","lesson_used","2026-11-01T15:00:00Z","a")])[0].reuseAt,"2026-11-01T15:00:00Z");
});
test("rates require known coverage, mature cohort and a seven-day observation window",()=>{
 const outcomes=productOutcomes(user,[event("a","worksheet_created","2026-11-02T00:00:00Z")]);
 assert.equal(matureActivationRate(outcomes,"productAt","2026-11-10T00:00:00Z",null).state,"unavailable");
 assert.equal(matureActivationRate(outcomes,"productAt","2026-11-03T00:00:00Z","2026-11-01T00:00:00Z").state,"unavailable");
 assert.deepEqual(matureActivationRate(outcomes,"productAt","2026-11-10T00:00:00Z","2026-11-01T00:00:00Z"),{state:"ready",numerator:1,denominator:1});
});
test("median uses recorded outcomes only, never missing values as zero",()=>{
 const outcomes=productOutcomes([...user,{userId:"missing",registeredAt:"2026-11-01T00:00:00Z"}],[event("a","worksheet_created","2026-11-02T00:00:00Z")]);
 assert.equal(observedMedianHours(outcomes,"productAt"),24);
 assert.equal(observedMedianHours(outcomes,"coreAt"),null);
});
test("weekly activation cohorts retain maturation and coverage gates",()=>{
 const outcomes=productOutcomes(user,[event("a","worksheet_created","2026-11-02T00:00:00Z")]);
 const early=weeklyActivationCohorts(outcomes,"2026-11-03T00:00:00Z","2026-11-01T00:00:00Z");
 assert.equal(early[0].product.state,"unavailable");
 const mature=weeklyActivationCohorts(outcomes,"2026-11-10T00:00:00Z","2026-11-01T00:00:00Z");
 assert.equal(mature[0].product.numerator,1);
});
