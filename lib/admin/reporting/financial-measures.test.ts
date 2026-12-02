import { test } from "node:test";
import { strict as assert } from "node:assert";
import { financialMeasures, type FinancialData } from "./financial-measures";
import { reportingPeriod } from "./periods";
test("financial snapshot excludes trials and internal accounts, normalizes annual prices and separates refunds and currencies",()=>{
 const period=reportingPeriod({period:"custom",from:"2026-11-01",to:"2026-11-30"},new Date("2026-12-01T12:00:00Z"));
 const sub=(id:string,customer:string,status:string,currency:string,interval:string)=>({id,customer,status,currency,cancelAtPeriodEnd:false,endedAt:null,livemode:true,discounted:false,items:[{unitAmount:1200,quantity:1,interval,intervalCount:1,discounted:false}]});
 const data:FinancialData={subscriptions:[sub("a","c1","active","usd","year"),sub("b","c2","trialing","usd","month"),sub("c","internal","active","eur","month")],invoices:[{subscription:"a",customer:"c1",paidAt:"2026-11-10T00:00:00Z",amount:1200,currency:"usd",reason:"subscription_create",livemode:true},{subscription:"c",customer:"internal",paidAt:"2026-11-10T00:00:00Z",amount:1200,currency:"eur",reason:"subscription_create",livemode:true}],charges:[{id:"ch",customer:"c1",currency:"usd",amount:1200,created:"2026-11-10T00:00:00Z",paid:true,livemode:true}],refunds:[{charge:"ch",currency:"usd",amount:200,created:"2026-11-11T00:00:00Z",status:"succeeded",livemode:true}]};
 const r=financialMeasures(data,period,new Set(["internal"])); assert.equal(r.paying,1);assert.equal(r.newPaid,1);assert.equal(r.currencies[0].mrr,100);assert.equal(r.currencies[0].gross-r.currencies[0].refunds,1000);assert.equal(r.currencies.length,1);
});
test("discounts remain partial and KST boundaries use payment dates",()=>{
 const period=reportingPeriod({period:"yesterday"},new Date("2026-12-02T03:00:00Z"));
 const data:FinancialData={subscriptions:[{id:"s",customer:"c",status:"active",currency:"krw",cancelAtPeriodEnd:true,endedAt:null,livemode:true,discounted:true,items:[{unitAmount:12000,quantity:1,interval:"month",intervalCount:1,discounted:false}]}],invoices:[{subscription:"s",customer:"c",paidAt:"2026-11-30T15:00:00Z",amount:12000,currency:"krw",reason:"subscription_create",livemode:true}],charges:[{id:"before",customer:"c",currency:"krw",amount:500,created:"2026-11-30T14:59:59Z",paid:true,livemode:true},{id:"after",customer:"c",currency:"krw",amount:12000,created:"2026-11-30T15:00:00Z",paid:true,livemode:true}],refunds:[]};
 data.charges.push({id:"failed",customer:"c",currency:"krw",amount:0,created:"2026-12-01T00:00:00Z",paid:false,livemode:true,status:"failed"});
 const r=financialMeasures(data,period,new Set());assert.equal(r.currencies[0].gross,12000);assert.equal(r.currencies[0].complete,false);assert.equal(r.scheduled,1);assert.equal(r.newPaid,1);assert.equal(r.failed,1);
});
test("a successfully loaded empty dataset is a genuine zero",()=>{
 const period=reportingPeriod({period:"7"},new Date("2026-12-01T00:00:00Z"));
 const r=financialMeasures({subscriptions:[],invoices:[],charges:[],refunds:[]},period,new Set());
 assert.equal(r.paying,0);assert.equal(r.newPaid,0);assert.deepEqual(r.currencies,[]);
});
