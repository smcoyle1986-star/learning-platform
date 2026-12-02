import Link from "next/link";
import { PageHeader, MetricCard, ReportPanel, ReportingDates } from "@/components/admin/ReportingUI";
import { BreakdownPanel, RegistrationTrend } from "@/components/admin/AcquisitionPanels";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminDashboardSnapshot } from "@/lib/admin/dashboard";
import { getProductObservations } from "@/lib/admin/reporting/product-observations";
import { measured } from "@/lib/admin/reporting/values";
import { getAccountReport } from "@/lib/admin/reporting/account-snapshot";
import { reportingPeriod } from "@/lib/admin/reporting/periods";
import { unavailable, type Measurement } from "@/lib/admin/reporting/values";
import { formatKst } from "@/lib/admin/time";
import { observedRetention } from "@/lib/admin/reporting/observed-retention";
import { recordedActivation } from "@/lib/admin/reporting/recorded-activation";
import { summarizeObservations } from "@/lib/admin/reporting/observation-summary";
import { inPeriod } from "@/lib/admin/reporting/periods";
import { getFinancialReport } from "@/lib/admin/reporting/stripe-financials";

export default async function AdminOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const includeInternal = params.includeInternal === "1";
  let period;
  let periodError = "";
  try { period = reportingPeriod(params); } catch { period = reportingPeriod(); periodError = "Invalid date range. Showing the last 30 complete days."; }
  const [account, operations, financial] = await Promise.all([
    getAccountReport(period, includeInternal).catch(() => null),
    getAdminDashboardSnapshot().catch(() => null),
    getFinancialReport(period,includeInternal).catch(()=>null),
  ]);
  const followup={...period,end:new Date().toISOString()};
  const cohortObserved=account?.exclusionComplete ? await getProductObservations(followup,includeInternal,account.excludedUserIds).catch(()=>null) : null;
  const selected=cohortObserved?.observations.filter(row=>inPeriod(row.occurred_at,period)) ?? [];
  const product=cohortObserved ? {...cohortObserved,...summarizeObservations(selected),observations:selected} : null;
  const returning=product ? observedRetention(product.observations,period.end).returning : null;
  const activation=cohortObserved && account ? await recordedActivation(account.acquisition.cohort,cohortObserved.observations,followup).catch(()=>null) : null;
  const productNote = product ? `Partial: ledger installed ${formatKst(product.coverageStart)}; collection begins when instrumentation is deployed. Lesson creation, guests, nonconsenting users, earlier history and missed writes are not included.` : "Recorded activity is unavailable.";
  const failed = unavailable("Account reporting could not be loaded.", "failed");
  const missing = (note: string) => unavailable(note);
  const previous = account?.previousCompleted;
  const current = account?.newCompleted;
  const comparison = current?.state === "ready" && previous?.state === "ready" && previous.value !== null && current.value !== null
    ? `${current.value - previous.value >= 0 ? "+" : ""}${current.value - previous.value} vs previous equivalent period` : undefined;
  const metrics: {title:string; metric:Measurement; snapshot?:boolean; comparison?:string}[] = [
    {title:"Unique recorded visitors",metric:missing("Traffic measurement will be available with Acquisition reporting.")},
    {title:"New completed registrations",metric:account?.newCompleted ?? failed,comparison},
    {title:"Completed registered accounts",metric:account?.completed ?? failed,snapshot:true},
    {title:"Recorded active registered users",metric:product ? measured(product.recordedUsers,productNote,false) : missing(productNote)},
    {title:"Recorded returning registered users",metric:returning === null ? missing("Recorded return activity is unavailable.") : measured(returning,"Partial: accounts with saved-lesson interactions on different KST days within the selected period.",false)},
    {title:"Active welcome trials",metric:account?.trial ?? failed,snapshot:true},
    {title:"Paying subscribers",metric:financial ? measured(financial.paying,"Payment-backed live Stripe customers; attribution and refund evidence can be incomplete.",false) : missing("Live Stripe financial data is unavailable."),snapshot:true},
    {title:"Monthly recurring revenue",metric:missing("See the currency-separated Revenue report; currencies are not combined."),snapshot:true},
    {title:"Visitor-to-registration conversion",metric:missing("A reliable linked visitor cohort is not yet available.")},
    {title:"New paying subscribers",metric:financial ? measured(financial.newPaid,"First recorded positive paid subscription invoice per customer; partial attribution.",false) : missing("Live Stripe financial data is unavailable.")},
  ];
  const queues = operations?.platform;
  return <section className="px-5 py-8 sm:px-7 lg:px-10 lg:py-10">
    <PageHeader eyebrow="Business analytics" title="Overview">A clear view of acquisition, meaningful use and Premium growth. Current snapshots are labelled separately from period results.</PageHeader>
    <ReportingDates period={period} params={params} includeInternal={includeInternal} />
    {periodError && <p className="mt-2 text-sm text-[#a06d55]" role="alert">{periodError}</p>}
    <p className="mt-3 text-xs text-[#778075]">{period.label} · Korea Standard Time{period.partial ? " · current day is partial" : ""} · {includeInternal ? "Known internal/test accounts included" : "Known internal/test accounts excluded"}. {account?.newCompleted.note ?? "Account data unavailable."}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{metrics.map(item => <MetricCard key={item.title} {...item} />)}</div>
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <ReportPanel title="Visitor trends" href="/admin/acquisition">Unavailable until reliable traffic reporting is connected.</ReportPanel>
      {account ? <RegistrationTrend rows={account.acquisition.trend} complete={account.acquisition.complete} period={period} /> : <ReportPanel title="Registration trend">Could not load account reporting.</ReportPanel>}
      <ReportPanel title="Recorded activity trends" href="/admin/product-use">{product ? product.trend.length ? <ul>{product.trend.map(row=><li key={row.day}>{row.day}: {row.users} recorded accounts</li>)}</ul> : "No recorded observations in this period; complete activity is unavailable." : "Unavailable: observations could not be loaded."}<p className="mt-2 text-xs">{productNote}</p></ReportPanel>
      <ReportPanel title="Registration cohort outcomes" href="/admin/product-use">{activation ? `${activation.product} accounts have recorded product outcomes; ${activation.core} have a recorded same-lesson save and use. Partial: incomplete coverage means these are lower bounds, not activation rates.` : "Unavailable: recorded cohort outcomes could not be loaded."} Payment outcomes remain unavailable.</ReportPanel>
      {account ? <BreakdownPanel title="Leading acquisition channels · registrations" rows={account.acquisition.channels} complete={account.acquisition.complete} note={account.acquisition.coverageNote} compact /> : <ReportPanel title="Leading acquisition channels">Could not load account reporting.</ReportPanel>}
      {account ? <BreakdownPanel title="Leading declared account countries" rows={account.acquisition.countries} complete={account.acquisition.complete} note={account.acquisition.coverageNote} compact /> : <ReportPanel title="Leading countries">Could not load account reporting.</ReportPanel>}
      <ReportPanel title="Needs attention" href="/admin/operations" link="Open operations">{queues ? <ul className="space-y-2">
        <li><Link href="/admin/feedback" className="underline">Feedback awaiting review: {queues.feedbackPending === null ? "Unavailable" : queues.feedbackPending.toLocaleString()}</Link></li>
        <li><Link href="/admin/community?view=reports" className="underline">Community reports awaiting review: {queues.reportsPending === null ? "Unavailable" : queues.reportsPending.toLocaleString()}</Link></li>
        <li><Link href="/admin/settings" className="underline">Confirmation email health: {queues.emailDelivery.status === "unavailable" ? "Unavailable" : queues.emailDelivery.status === "attention" ? "Needs attention" : "Healthy"}</Link></li>
      </ul> : "Operational information is temporarily unavailable."}</ReportPanel>
    </div>
    <p className="mt-5 text-xs text-[#7b8579]">{operations ? <>Operational data checked {formatKst(operations.generatedAt)}.</> : "Operational data could not be loaded."} Account counts use current available records; historical and unidentified test activity may be incomplete.</p>
  </section>;
}
