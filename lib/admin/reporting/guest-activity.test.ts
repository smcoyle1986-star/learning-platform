import { test } from "node:test";
import { strict as assert } from "node:assert";
import { guestActivity } from "./guest-activity";
test("guests require meaningful interactions and return on a distinct KST day",()=>{
 const row=(event_type:string,created_at:string,user_id:string|null=null)=>({event_type,created_at,user_id,anonymous_id:"a"});
 assert.deepEqual(guestActivity([row("game_started","2026-11-01T14:00:00Z"),row("meaningful_interaction","2026-11-01T14:59:00Z"),row("meaningful_interaction","2026-11-01T15:00:00Z"),row("meaningful_interaction","2026-11-03T00:00:00Z","signed-in")]),{active:1,returning:1});
 assert.deepEqual(guestActivity([row("classroom_interaction","2026-11-01T14:59:00Z"),row("classroom_interaction","2026-11-01T15:00:00Z")]),{active:1,returning:1});
});
