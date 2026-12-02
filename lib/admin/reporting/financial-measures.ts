import { inPeriod, type ReportPeriod } from "./periods";

export type FinancialCharge={id:string;customer:string|null;currency:string;amount:number;created:string;paid:boolean;livemode:boolean;status?:string};
export type FinancialRefund={charge:string|null;currency:string;amount:number;created:string;status:string|null;livemode:boolean};
export type FinancialInvoice={subscription:string|null;customer:string|null;paidAt:string|null;amount:number;currency:string;reason:string|null;livemode:boolean};
export type FinancialSubscription={id:string;customer:string;status:string;currency:string;cancelAtPeriodEnd:boolean;endedAt:string|null;livemode:boolean; items:{unitAmount:number|null;quantity:number;interval:string|null;intervalCount:number;discounted:boolean;priceId?:string|null;periodEnd?:string|null}[]; discounted:boolean};
export type FinancialData={charges:FinancialCharge[];refunds:FinancialRefund[];invoices:FinancialInvoice[];subscriptions:FinancialSubscription[]};

/** Monetary values are Stripe minor units. Never combine currencies. */
export function financialMeasures(data:FinancialData,period:ReportPeriod,excludedCustomers:Set<string>) {
 const eligible=(customer:string|null)=>Boolean(customer && !excludedCustomers.has(customer));
 const paid=data.invoices.filter(i=>i.livemode && eligible(i.customer) && i.subscription && i.amount>0 && i.paidAt);
 const first=new Map<string,string>(); for(const i of paid) if(i.subscription && i.paidAt && (!first.has(i.subscription) || i.paidAt<first.get(i.subscription)!)) first.set(i.subscription,i.paidAt);
 const current=data.subscriptions.filter(s=>s.livemode && eligible(s.customer) && ["active","past_due"].includes(s.status) && first.has(s.id));
 const money=new Map<string,{currency:string;gross:number;refunds:number;mrr:number;complete:boolean;subscribers:number;monthly:number;annual:number}>();
 const subscribersByCurrency=new Map<string,Set<string>>();
 const monthlyByCurrency=new Map<string,Set<string>>(), annualByCurrency=new Map<string,Set<string>>();
 const row=(currency:string)=>{const key=currency.toUpperCase();const r=money.get(key) ?? {currency:key,gross:0,refunds:0,mrr:0,complete:true,subscribers:0,monthly:0,annual:0};money.set(key,r);return r;};
 for(const sub of current) {
  const target=row(sub.currency);const ids=subscribersByCurrency.get(target.currency) ?? new Set<string>();ids.add(sub.customer);subscribersByCurrency.set(target.currency,ids);target.subscribers=ids.size;
  if(sub.discounted || !sub.items.length) target.complete=false;
  for(const item of sub.items) {
   if(!["month","year"].includes(item.interval ?? "")) {target.complete=false;continue;}
   const group=item.interval === "month" ? monthlyByCurrency : annualByCurrency;
   const members=group.get(target.currency) ?? new Set<string>();members.add(sub.customer);group.set(target.currency,members);
   if(item.interval === "month") target.monthly=members.size; else target.annual=members.size;
   if(sub.discounted || item.discounted || item.unitAmount===null || item.intervalCount<=0) {target.complete=false;continue;}
   const divisor=item.intervalCount*(item.interval === "year" ? 12 : 1);
   target.mrr+=item.unitAmount*item.quantity/divisor;
  }
 }
 const charges=new Map(data.charges.map(c=>[c.id,c]));
 const unattributedCharges=data.charges.filter(c=>c.livemode && !c.customer && inPeriod(c.created,period)).length;
 for(const c of data.charges) if(c.livemode && c.paid && eligible(c.customer) && inPeriod(c.created,period)) row(c.currency).gross+=c.amount;
 let unmatchedRefunds=0;
 for(const refund of data.refunds) if(refund.livemode && refund.status === "succeeded" && inPeriod(refund.created,period)) {
  const charge=refund.charge ? charges.get(refund.charge) : null;
  if(!charge || !charge.customer) {unmatchedRefunds++;continue;}
  if(eligible(charge.customer)) row(refund.currency).refunds+=refund.amount;
 }
 const firstCustomer=new Map<string,string>(); for(const i of paid) if(i.customer && i.paidAt && (!firstCustomer.has(i.customer) || i.paidAt<firstCustomer.get(i.customer)!)) firstCustomer.set(i.customer,i.paidAt);
 const newPaid=[...firstCustomer.values()].filter(at=>inPeriod(at,period)).length;
 const renewals=paid.filter(i=>i.reason === "subscription_cycle" && inPeriod(i.paidAt,period)).length;
 const losses=data.subscriptions.filter(s=>s.livemode && eligible(s.customer) && s.endedAt && inPeriod(s.endedAt,period) && first.has(s.id)).length;
 const failed=data.charges.filter(c=>c.livemode && c.status === "failed" && eligible(c.customer) && inPeriod(c.created,period)).length;
 return {currencies:[...money.values()].sort((a,b)=>a.currency.localeCompare(b.currency)),paying:new Set(current.map(s=>s.customer)).size,newPaid,renewals,losses,failed,scheduled:current.filter(s=>s.cancelAtPeriodEnd).length,unmatchedRefunds,unattributedCharges,firstPayments:firstCustomer};
}
