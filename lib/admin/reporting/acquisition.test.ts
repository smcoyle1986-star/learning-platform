import { test } from "node:test";
import { strict as assert } from "node:assert";
import { acquisitionChannel, acquisitionSummary, registrationBuckets, type AcquisitionRecord } from "./acquisition";
import { reportingPeriod } from "./periods";
import { excludedAccount } from "./population";
import type { User } from "@supabase/supabase-js";
const period=reportingPeriod({period:"yesterday"},new Date("2026-12-01T03:00:00Z"));
const record=(changes:Partial<AcquisitionRecord>={}):AcquisitionRecord=>({registeredAt:"2026-11-30T00:00:00Z",method:"Google",country:"Australia",verified:true,trialAt:"2026-11-30T01:00:00Z",source:null,medium:null,campaign:null,referrer:null,landing:null,...changes});
test("cohorts use KST half-open boundaries and exclude known test identities before aggregation",()=>{
 const internal={id:"internal",app_metadata:{},user_metadata:{}} as User;
 const teacher={id:"teacher",app_metadata:{},user_metadata:{}} as User;
 const rows=[{user:teacher,row:record({registeredAt:"2026-11-29T15:00:00Z"})},{user:internal,row:record()},{user:teacher,row:record({registeredAt:"2026-11-30T15:00:00Z",trialAt:null})}].filter(x=>!excludedAccount(x.user,new Set(["internal"]),new Set())).map(x=>x.row);
 const r=acquisitionSummary(rows,period,true,""); assert.equal(r.registrations.value,1); assert.equal(r.verified.value,1); assert.equal(r.verificationRate.value,100); assert.equal(r.trend[0].date,"2026-11-30");
});
test("unknown attribution is not treated as direct and rates require a real cohort",()=>{
 assert.equal(acquisitionChannel(record()),"Unknown"); assert.equal(acquisitionChannel(record({source:"direct"})),"Direct"); assert.equal(acquisitionChannel(record({source:"google",medium:"cpc"})),"Paid campaigns");
 assert.equal(acquisitionSummary([],period,true,"").verificationRate.state,"unavailable");
 assert.equal(acquisitionSummary([record()],period,false,"partial").verificationRate.state,"unavailable");
});
test("verification is a current cohort state and trial starts use their own event date",()=>{
 const r=acquisitionSummary([record({verified:false,trialAt:"2026-11-30T15:00:00Z"}),record({registeredAt:"2026-11-29T14:59:59Z",trialAt:"2026-11-30T00:00:00Z"})],period,true,"");
 assert.equal(r.registrations.value,1); assert.equal(r.verified.value,0); assert.equal(r.trialStarts.value,1); assert.equal(r.verificationRate.value,0);
});

test("registration intervals group by KST Monday and calendar month",()=>{
 const rows=[{date:"2026-11-30",count:2},{date:"2026-12-01",count:1}];
 assert.deepEqual(registrationBuckets(rows,"week"),[{date:"2026-11-30",count:3}]);
 assert.equal(registrationBuckets(rows,"month").length,2);
});

test("full KST periods include covered zero days and retain both edge buckets", async()=>{
 const {completeRegistrationBuckets}=await import("./acquisition");
 const range=reportingPeriod({period:"custom",from:"2026-11-28",to:"2026-11-30"},new Date("2026-12-01T03:00:00Z"));
 assert.deepEqual(completeRegistrationBuckets([{date:"2026-11-29",count:2}],"day",range,true),[{date:"2026-11-28",count:0},{date:"2026-11-29",count:2},{date:"2026-11-30",count:0}]);
 assert.deepEqual(completeRegistrationBuckets([{date:"2026-11-29",count:2}],"day",range,false).map(x=>x.count),[null,2,null]);
 assert.deepEqual(completeRegistrationBuckets([],"month",range,true),[{date:"2026-11-01",count:0}]);
});

test("all-time has no invented earlier coverage and empty all-time remains unavailable",async()=>{
 const {completeRegistrationBuckets,defaultRegistrationInterval}=await import("./acquisition");
 const all=reportingPeriod({period:"all"},new Date("2026-12-01T03:00:00Z"));
 assert.equal(defaultRegistrationInterval(all),"month");
 assert.deepEqual(completeRegistrationBuckets([],"month",all,true),[]);
 assert.deepEqual(completeRegistrationBuckets([{date:"2026-11-20",count:1}],"month",all,true).map(x=>x.date),["2026-11-01","2026-12-01"]);
});

test("breakdown comparisons include prior-only categories and suppress incomplete or partial comparisons",()=>{
 const current=record({registeredAt:"2026-11-30T00:00:00Z",method:"Google",country:"Australia"});
 const prior=record({registeredAt:"2026-11-29T00:00:00Z",method:"Email",country:"Canada"});
 const report=acquisitionSummary([current,prior],period,true,"");
 assert.deepEqual(report.methods,[{label:"Google",count:1,previous:0},{label:"Email",count:0,previous:1}]);
 assert.equal(acquisitionSummary([current,prior],period,false,"").methods[0].previous,null);
 const today=reportingPeriod({period:"today"},new Date("2026-12-01T03:00:00Z"));
 assert.equal(acquisitionSummary([record({registeredAt:"2026-12-01T01:00:00Z"})],today,true,"").methods[0].previous,null);
});
