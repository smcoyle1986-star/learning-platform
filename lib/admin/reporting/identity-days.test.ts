import { test } from "node:test";
import { strict as assert } from "node:assert";
import { recordIdentityDay } from "./identity-days";
test("game identities remain distinct and deduplicate KST days",()=>{
 const days=new Map<string,Set<string>>();
 recordIdentityDay(days,{user_id:"u",anonymous_id:null,created_at:"2026-11-30T14:59:00Z"});
 recordIdentityDay(days,{user_id:"u",anonymous_id:null,created_at:"2026-11-30T15:00:00Z"});
 recordIdentityDay(days,{user_id:null,anonymous_id:"u",created_at:"2026-11-30T15:00:00Z"});
 assert.equal(days.size,2);assert.equal(days.get("user:u")?.size,2);assert.equal(days.get("guest:u")?.size,1);
});
