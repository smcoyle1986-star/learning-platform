import { test } from "node:test";
import { strict as assert } from "node:assert";
import { trialConversion } from "./trial-conversion";
import { reportingPeriod } from "./periods";
import type { AcquisitionRecord } from "./acquisition";
test("trial conversion uses mature windows and effective extended expiry",()=>{
 const p=reportingPeriod({period:"custom",from:"2026-10-01",to:"2026-10-31"},new Date("2026-12-01T00:00:00Z"));
 const row:AcquisitionRecord={userId:"u",stripeCustomerId:"cus",registeredAt:"2026-10-01T00:00:00Z",method:"Google",country:null,verified:true,trialAt:"2026-10-01T00:00:00Z",trialEndsAt:"2026-10-22T00:00:00Z",source:null,medium:null,campaign:null,referrer:null,landing:null};
 const r=trialConversion([row],new Map([["cus","2026-10-25T00:00:00Z"]]),p,Date.parse("2026-12-01T00:00:00Z"));
 assert.deepEqual([r.t30,r.eligible30,r.tEnd,r.eligibleEnd,r.medianDays],[1,1,1,1,24]);
 const immature=trialConversion([row],new Map(),p,Date.parse("2026-10-23T00:00:00Z"));assert.equal(immature.eligible30,0);assert.equal(immature.eligibleEnd,0);
});
