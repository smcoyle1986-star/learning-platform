import { strict as assert } from "node:assert";
import { test } from "node:test";
import { planActivationRequest } from "./reporting-policy";
test("reward recording never depends on optional analytics consent",()=>{
 assert.deepEqual(planActivationRequest({rewardReported:false,analyticsReported:false,consent:false,doNotTrack:false}),{send:true,analyticsOnly:false,analyticsConsent:false});
 assert.equal(planActivationRequest({rewardReported:false,analyticsReported:false,consent:true,doNotTrack:true}).analyticsConsent,false);
});
test("KST boundary permits one analytics-only call without changing reward path",()=>{
 assert.deepEqual(planActivationRequest({rewardReported:true,analyticsReported:false,consent:true,doNotTrack:false}),{send:true,analyticsOnly:true,analyticsConsent:true});
 assert.equal(planActivationRequest({rewardReported:true,analyticsReported:true,consent:true,doNotTrack:false}).send,false);
});
