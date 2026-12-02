import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mergeGameObservations } from "./game-observations";
import type { Observation } from "./observation-summary";
test("saved lesson and Free Games signals do not duplicate the same game/day",()=>{
 const saved:Observation={id:"saved",user_id:"u",kind:"game",resource_id:"lesson",resource_key:"memory-flip",kst_day:"2026-12-01",occurred_at:"2026-12-01T00:00:00Z",access_at_event:"basic"};
 const event={id:"free",user_id:"u",game_key:"memory-flip",account_tier:"basic",created_at:"2026-12-01T01:00:00Z"};
 assert.equal(mergeGameObservations([saved],[event,event]).length,1);
 assert.equal(mergeGameObservations([], [event,event]).length,1);
 assert.equal(mergeGameObservations([], [event])[0].resource_id,null);
});
