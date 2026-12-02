import { test } from "node:test";
import { strict as assert } from "node:assert";
import { observedRetention } from "./observed-retention";
import type { Observation } from "./observation-summary";
const row=(day:string):Observation=>({id:day,user_id:"u",kind:"game",resource_id:"lesson",resource_key:"game",kst_day:day,occurred_at:`${day}T00:00:00Z`,access_at_event:"basic"});
test("return windows require maturity and distinct KST activity days",()=>{
 const rows=[row("2026-01-01"),row("2026-01-08"),row("2026-01-29")];
 const early=observedRetention(rows.slice(0,2),"2026-01-10T15:00:00Z").cohorts[0];
 assert.equal(early.eligible1,0); assert.equal(early.eligible4,0);
 const mature=observedRetention(rows,"2026-02-05T15:00:00Z");
 assert.equal(mature.returning,1); assert.equal(mature.cohorts[0].returned1,1); assert.equal(mature.cohorts[0].returned4,1);
});
