import { acquisitionChannel } from "@/lib/admin/reporting/acquisition";
import { getProductObservations } from "@/lib/admin/reporting/product-observations";
import { recordedActivation } from "@/lib/admin/reporting/recorded-activation";
import { requireAdmin } from "@/lib/admin/auth";
import { getAccountReport } from "@/lib/admin/reporting/account-snapshot";
import { defaultRegistrationInterval } from "@/lib/admin/reporting/acquisition";
import { reportingPeriod } from "@/lib/admin/reporting/periods";
import { unavailable, type Measurement } from "@/lib/admin/reporting/values";
import { MetricCard, PageHeader, ReportPanel, ReportingDates } from "@/components/admin/ReportingUI";
import { BreakdownPanel, RegistrationTrend } from "@/components/admin/AcquisitionPanels";
import { getFinancialReport } from "@/lib/admin/reporting/stripe-financials";

export default async function Acquisition({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  await requireAdmin();
  const params=await searchParams; const includeInternal=params.includeInternal === "1";
  let period; let error=""; try { period=reportingPeriod(params); } catch {period=reportingPeriod();error="Invalid date range. Showing the last 30 complete days.";}
  const interval = params.interval === "day" || params.interval === "week" || params.interval === "month" ? params.interval : defaultRegistrationInterval(period);
  const [account,financial]=await Promise.all([getAccountReport(period,includeInternal).catch(()=>null),getFinancialReport(period,includeInternal).catch(()=>null)]); const a=account?.acquisition;
  const followup={...period,end:new Date().toISOString()};
  const observed=account?.exclusionComplete ? await getProductObservations(followup,includeInternal,account.excludedUserIds).catch(()=>null) : null;
  const activation=a && observed ? await recordedActivation(a.cohort,observed.observations,followup).catch(()=>null) : null;
  const channelUse = new Map<string,{product:number;core:number}>();
  if (a && activation) { const byUser=new Map(activation.outcomes.map(row=>[row.userId,row])); for(const member of a.cohort) {const result=member.userId ? byUser.get(member.userId) : null;if(!result) continue;const channel=acquisitionChannel(member);const count=channelUse.get(channel) ?? {product:0,core:0}; if(result.productAt) count.product++;if(result.coreAt) count.core++; channelUse.set(channel,count);} }
  const missing=(note:string)=>unavailable(note); const failed=unavailable("Registration reporting could not be loaded.","failed");
  const comparison=(current:Measurement | undefined, prior:Measurement | undefined)=> current?.state === "ready" && prior?.state === "ready" && current.value !== null && prior.value !== null ? `${current.value-prior.value >= 0 ? "+" : ""}${current.value-prior.value} vs previous equivalent period` : undefined;
  const rate=a?.verificationRate; const rateMetric:Measurement=rate?.value !== null && rate?.value !== undefined ? {...rate,note:`${rate.value.toFixed(1)}% of completed registrations are currently verified. ${rate.note}`} : rate ?? failed;
  const cards=[
    {title:"Unique recorded visitors",metric:missing("Vercel Web Analytics reporting is unavailable.")},
    {title:"Pageviews",metric:missing("Vercel Web Analytics reporting is unavailable.")},
    {title:"Views per visitor",metric:missing("Visitor and pageview data is unavailable.")},
    {title:"Completed registrations",metric:a?.registrations ?? failed,comparison:comparison(a?.registrations,a?.previousRegistrations)},
    {title:"Visitor-to-registration conversion",metric:missing("A reliably linked visitor cohort is unavailable.")},
    {title:"Verified registration cohort members",metric:a?.verified ?? failed},
    {title:"Cohort verification rate",metric:rateMetric, suffix:"%"},
    {title:"Initial trial activations",metric:a?.trialStarts ?? failed,comparison:comparison(a?.trialStarts,a?.previousTrialStarts)},
  ];
  return <section className="px-5 py-8 sm:px-7 lg:px-10"><PageHeader eyebrow="Business analytics" title="Acquisition">Understand how teachers discover Classendo and register. Registration outcomes are cohort measures; visitor data is reported separately.</PageHeader>
    <ReportingDates period={period} params={params} includeInternal={includeInternal} action="/admin/acquisition" />
    {error && <p role="alert" className="mt-2 text-xs text-[#a06d55]">{error}</p>}
    <p className="mt-3 text-xs text-[#778075]">{period.label} · KST · {includeInternal ? "Known internal/test accounts included" : "Known internal/test accounts excluded"}. {a?.coverageNote ?? "Account data could not be loaded."} Verification reflects each cohort member’s current email status and may occur after the selected period. Deleted accounts and missing attribution cannot be reconstructed.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(c=><MetricCard key={c.title} {...c} />)}</div>
    <form action="/admin/acquisition" className="mt-6 flex flex-wrap items-end gap-2"><input type="hidden" name="period" value={period.key} />{period.key === "custom" && <><input type="hidden" name="from" value={typeof params.from === "string" ? params.from : ""} /><input type="hidden" name="to" value={typeof params.to === "string" ? params.to : ""} /></>}{includeInternal && <input type="hidden" name="includeInternal" value="1" />}<label className="text-xs font-semibold text-[#697267]">Registration trend interval <select name="interval" defaultValue={interval} className="rounded-lg border border-[#d9dfd5] bg-white p-2"><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></select></label><button className="btn btn-secondary px-3 py-2 text-xs">Apply interval</button></form>
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <ReportPanel title="Visitor and pageview trends">Unavailable: the verified Vercel Analytics query returned Web Analytics not found for the production project. Supabase events are not a substitute.</ReportPanel>
      {a ? <RegistrationTrend rows={a.trend} complete={a.complete} interval={interval} period={period} /> : <ReportPanel title="Completed registration trend">Could not load account reporting.</ReportPanel>}
      {a ? <BreakdownPanel title="Registration methods" rows={a.methods} complete={a.complete} note={a.coverageNote} /> : <ReportPanel title="Registration methods">Could not load account reporting.</ReportPanel>}
      {a ? <BreakdownPanel title="Acquisition channels · registered accounts" rows={a.channels} complete={a.complete} note={a.coverageNote} /> : <ReportPanel title="Acquisition channels">Could not load account reporting.</ReportPanel>}
      {a ? <BreakdownPanel title="Declared account countries" rows={a.countries} complete={a.complete} note={a.coverageNote} /> : <ReportPanel title="Declared account countries">Could not load account reporting.</ReportPanel>}
      {a ? <BreakdownPanel title="Recorded landing pages · registrations" rows={a.landings} complete={a.complete} note={a.coverageNote} /> : <ReportPanel title="Recorded landing pages">Could not load account reporting.</ReportPanel>}
      {a ? <BreakdownPanel title="UTM campaigns · registrations" rows={a.campaigns} complete={a.complete} note={a.coverageNote} /> : <ReportPanel title="UTM campaigns">Could not load account reporting.</ReportPanel>}
      <ReportPanel title="Registration journey">Initiation and linked ordered funnel are unavailable. The cohort above reports completions and current verification, not a sequential funnel.</ReportPanel>
      <ReportPanel title="Device and observed visitor geography">Unavailable until reliable visitor reporting is connected. Observed location will remain separate from declared country.</ReportPanel>
      <ReportPanel title="Recorded activation by registration channel · partial">{activation ? <>{channelUse.size ? <ul>{[...channelUse].map(([channel,count])=><li key={channel}>{channel}: {count.product} recorded product outcomes; {count.core} recorded same-lesson workflows</li>)}</ul> : "No completed registrations in this cohort."}<p className="mt-2 text-xs">Registration cohort from the selected period, followed through now using the same partial outcome calculation as Product Use. Consented observations, missing historical events and best-effort writes limit coverage; these counts are lower bounds, not conversion rates.</p></> : "Unavailable: recorded outcomes could not be loaded."} Payment-backed outcomes remain unavailable.</ReportPanel>
      <ReportPanel title="First recorded paying customers">{financial ? `${financial.newPaid} customers had their first recorded positive paid subscription invoice in this period. This is a payment-period count, not a registration-cohort conversion rate; channel attribution is unavailable.` : "Unavailable: live Stripe financial data could not be loaded."}</ReportPanel>
    </div><p className="mt-5 text-xs text-[#778075]">Attribution is available only when recorded; Unknown is not assumed to mean Direct. Channel categories are descriptive, not proof of causation. <a href="/admin/analytics" className="underline">Open legacy analytics</a>.</p>
  </section>;
}
