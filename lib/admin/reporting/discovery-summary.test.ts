import { test } from "node:test";
import { strict as assert } from "node:assert";
import { discoverySummary } from "./discovery-summary";
import { reportingPeriod } from "./periods";
test("discovery compares equivalent KST periods and counts identities separately",()=>{
 const p=reportingPeriod({period:"yesterday"},new Date("2026-12-02T03:00:00Z"));
 const row=(created_at:string,user_id:string|null,anonymous_id:string|null)=>({item_key:"  Cat ",item_label:null,event_type:"vocabulary_search",category:null,created_at,user_id,anonymous_id});
 const result=discoverySummary([row("2026-11-30T14:59:00Z","u",null),row("2026-11-30T15:00:00Z","u",null),row("2026-12-01T00:00:00Z","u",null),row("2026-12-01T00:00:00Z",null,"guest")],p)[0];
 assert.equal(result.previous,1); assert.equal(result.starts,3); assert.equal(result.interactions,2); assert.equal(result.label,"cat");
});
