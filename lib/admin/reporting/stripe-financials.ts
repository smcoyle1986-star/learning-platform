import "server-only";
import { unstable_cache } from "next/cache";
import { getStripeServer } from "@/lib/server/stripe";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { financialMeasures, type FinancialData, type FinancialSubscription } from "./financial-measures";
import { getReportingExclusions } from "./exclusions";
import type { ReportPeriod } from "./periods";
import { checkStagingWhenSelected } from "@/lib/staging/config";

const id=(value:unknown):string|null=>typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String(value.id) : null;
const instant=(value:number|null|undefined)=>value ? new Date(value*1000).toISOString() : null;

const subscriptionSnapshot=unstable_cache(async():Promise<FinancialSubscription[]>=>{
 const stripe=getStripeServer();
 const subscriptions:FinancialSubscription[]=[];
 for await(const s of stripe.subscriptions.list({status:"all",limit:100})) {
  if(subscriptions.length>=10000) throw new Error("Stripe subscription safety limit reached.");
  const customer=id(s.customer); if(!customer) continue;
  subscriptions.push({id:s.id,customer,status:s.status,currency:s.currency,cancelAtPeriodEnd:s.cancel_at_period_end,endedAt:instant(s.ended_at),livemode:s.livemode,discounted:s.discounts.length>0 || s.items.has_more,items:s.items.data.map(item=>({unitAmount:item.price.unit_amount,quantity:item.quantity ?? 1,interval:item.price.recurring?.interval ?? null,intervalCount:item.price.recurring?.interval_count ?? 1,discounted:item.discounts.length>0,priceId:item.price.id,periodEnd:instant(item.current_period_end)}))});
 }
 return subscriptions;
},["admin-stripe-subscriptions-v1"],{revalidate:300});

/** One bounded cached Stripe snapshot, independent of dashboard filters. */
const stripeSnapshot=unstable_cache(async():Promise<FinancialData>=>{
 const stripe=getStripeServer();
 const data:FinancialData={charges:[],refunds:[],invoices:[],subscriptions:await subscriptionSnapshot()};
 const limit=10000;
 for await(const i of stripe.invoices.list({limit:100})) {
  if(data.invoices.length>=limit) throw new Error("Stripe invoice safety limit reached.");
  data.invoices.push({subscription:id(i.parent?.subscription_details?.subscription),customer:id(i.customer),paidAt:i.status === "paid" ? instant(i.status_transitions.paid_at) : null,amount:Math.max(0,i.amount_paid-(i.amount_paid_off_stripe ?? 0)),currency:i.currency,reason:i.billing_reason,livemode:i.livemode});
 }
 for await(const c of stripe.charges.list({limit:100})) {
  if(data.charges.length>=limit) throw new Error("Stripe charge safety limit reached.");
  data.charges.push({id:c.id,customer:id(c.customer),currency:c.currency,amount:c.amount_captured,created:instant(c.created)!,paid:c.paid && c.status === "succeeded" && c.captured,livemode:c.livemode,status:c.status});
 }
 for await(const r of stripe.refunds.list({limit:100})) {
  if(data.refunds.length>=limit) throw new Error("Stripe refund safety limit reached.");
  data.refunds.push({charge:id(r.charge),currency:r.currency,amount:r.amount,created:instant(r.created)!,status:r.status ?? null,livemode:true});
 }
 return data;
},["admin-financial-snapshot-v1"],{revalidate:300});

function liveStripeAvailable() {
 if(checkStagingWhenSelected(process.env)) return false;
 const key=process.env.STRIPE_SECRET_KEY ?? process.env.STRIPE_SANDBOX_SECRET_KEY ?? "";
 return /^(sk|rk)_live_/.test(key);
}
export async function getCachedStripeSubscriptions() {
 if(!liveStripeAvailable()) return null;
 const data=await subscriptionSnapshot();return new Map(data.map(s=>[s.id,s]));
}
export async function getFinancialReport(period:ReportPeriod,includeInternal=false) {
 // Never use test-mode Stripe or a staging service for live financial metrics.
 if(!liveStripeAvailable()) return null;
 const [data,excluded]=await Promise.all([stripeSnapshot(),getReportingExclusions(includeInternal)]);
 const excludedCustomers=new Set<string>(); const mappedCustomers=new Set<string>(); const db=getSupabaseAdmin();
 for(let offset=0;offset<10000;offset+=500) {
  const result=await db.from("user_subscriptions").select("user_id,stripe_customer_id").not("stripe_customer_id","is",null).order("user_id").range(offset,offset+499);
  if(result.error) throw result.error;
  for(const item of result.data) if(item.stripe_customer_id) {mappedCustomers.add(String(item.stripe_customer_id));if(excluded.users.has(String(item.user_id))) excludedCustomers.add(String(item.stripe_customer_id));}
  if(result.data.length<500) break; if(offset===9500) throw new Error("Customer mapping safety limit reached.");
 }
 const result=financialMeasures(data,period,excludedCustomers);
 const previous=period.previous ? financialMeasures(data,{...period,start:period.previous.start,end:period.previous.end,previous:null},excludedCustomers) : null;
 const unmapped=new Set([...data.charges.map(c=>c.customer),...data.subscriptions.map(s=>s.customer)].filter((c):c is string=>Boolean(c && !mappedCustomers.has(c))));
 return {...result,previous,unmappedCustomers:unmapped.size,checkedAt:new Date().toISOString()};
}
