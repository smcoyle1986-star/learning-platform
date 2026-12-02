import { test } from "node:test";
import { strict as assert } from "node:assert";
import { observedWindows } from "./observed-windows";
import { reportingPeriod } from "./periods";
import type { Observation } from "./observation-summary";
test("windows deduplicate accounts and do not invent earlier days",()=>{
 const period=reportingPeriod({period:"7"},new Date("2026-12-01T03:00:00Z"));
 const row:Observation={id:"1",user_id:"u",kind:"classroom",resource_id:"x",resource_key:null,kst_day:"2026-11-30",occurred_at:"2026-11-30T01:00:00Z",access_at_event:"basic"};
 assert.deepEqual(observedWindows([row,{...row,id:"2"}],period).map(x=>x.users),[1,1,null]);
});
