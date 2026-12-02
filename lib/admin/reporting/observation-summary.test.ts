import { strict as assert } from "node:assert";
import { test } from "node:test";
import { summarizeObservations, type Observation } from "./observation-summary";
const row=(kind:Observation["kind"],day:string,resource="lesson"):Observation=>({id:`${kind}-${day}`,user_id:"teacher",kind,resource_id:kind === "worksheet" ? null : resource,resource_key:null,kst_day:day,occurred_at:`${day}T00:00:00Z`,access_at_event:"basic"});
test("same-lesson reuse requires two KST dates and deduplicates multiple tools",()=>{
 const report=summarizeObservations([row("classroom","2026-11-30"),row("game","2026-11-30"),row("classroom","2026-12-01"),row("worksheet","2026-12-01")]);
 assert.equal(report.recordedUsers,1); assert.equal(report.reusedLessons,1); assert.equal(report.recordedObservations,4); assert.deepEqual(report.trend.map(x=>x.users),[1,1]);
 assert.equal(summarizeObservations([row("game","2026-11-30","a"),row("classroom","2026-12-01","b")]).reusedLessons,0);
});
