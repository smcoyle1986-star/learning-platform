import { inPeriod, kstDay, type ReportPeriod } from "./periods";
import { measured, unavailable, type Measurement } from "./values";

export type AcquisitionRecord = { userId?: string; stripeCustomerId?:string|null; registeredAt: string | null; method: string; country: string | null; role?:string|null; verified: boolean; trialAt: string | null; trialEndsAt?:string|null; source: string | null; medium: string | null; campaign: string | null; referrer: string | null; landing: string | null };
export type Breakdown = { label: string; count: number; previous: number | null };
function value(input: string | null) { return input?.trim() || null; }
export function acquisitionChannel(record: Pick<AcquisitionRecord, "source" | "medium" | "referrer">) {
  const source = value(record.source)?.toLowerCase() ?? "";
  const medium = value(record.medium)?.toLowerCase() ?? "";
  const referrer = value(record.referrer)?.toLowerCase() ?? "";
  if (["cpc", "ppc", "paid", "paid_search", "paid_social"].includes(medium)) return "Paid campaigns";
  if (source === "(direct)" || source === "direct") return "Direct";
  if (/(chatgpt|openai|perplexity|claude|gemini)/.test(`${source} ${referrer}`)) return "AI referrals";
  if (/(facebook|instagram|tiktok|pinterest|linkedin|reddit|youtube)/.test(`${source} ${referrer}`)) return "Social";
  if (medium === "organic" || /(google\.|bing\.|yahoo\.|duckduckgo\.|yandex\.)/.test(`${source} ${referrer}`)) return "Organic search";
  if (source || referrer) return "Other";
  return "Unknown";
}
function rank(values: Array<string | null>, previous: Array<string | null> | null, comparable: boolean): Breakdown[] {
  const grouped = new Map<string, {count:number; previous:number}>();
  const add = (items: Array<string | null>, field: "count" | "previous") => {
    for (const input of items) { const key = value(input) ?? "Unknown"; const item = grouped.get(key) ?? {count:0,previous:0}; item[field]++; grouped.set(key,item); }
  };
  add(values,"count"); if (previous && comparable) add(previous,"previous");
  return [...grouped].map(([label, item]) => ({label,count:item.count,previous:comparable && previous ? item.previous : null})).sort((a,b) => b.count - a.count || (b.previous ?? 0) - (a.previous ?? 0) || a.label.localeCompare(b.label));
}
export function acquisitionSummary(records: AcquisitionRecord[], period: ReportPeriod, complete: boolean, coverageNote: string) {
  const cohort = records.filter(row => inPeriod(row.registeredAt, period));
  const previousPeriod = period.previous;
  const previous = previousPeriod ? records.filter(row => inPeriod(row.registeredAt, previousPeriod)) : null;
  const verified = cohort.filter(row => row.verified).length;
  const trialStarts = records.filter(row => inPeriod(row.trialAt, period)).length;
  const priorTrials = previousPeriod ? records.filter(row => inPeriod(row.trialAt, previousPeriod)).length : null;
  const day = new Map<string, number>();
  for (const row of cohort) { const key = kstDay(row.registeredAt!); day.set(key, (day.get(key) ?? 0) + 1); }
  const metric = (n:number): Measurement => measured(n, coverageNote, complete);
  return { cohort, registrations:metric(cohort.length), previousRegistrations:previous ? metric(previous.length) : unavailable("No equivalent complete period."),
    verified: metric(verified), verificationRate: !complete ? unavailable("Incomplete registration cohort.") : cohort.length ? measured(100 * verified / cohort.length, "Current verified state of this registration cohort.") : unavailable("No completed registrations in this cohort."),
    trialStarts:metric(trialStarts), previousTrialStarts: priorTrials === null ? unavailable("No equivalent complete period.") : metric(priorTrials),
    methods:rank(cohort.map(r=>r.method), previous?.map(r=>r.method) ?? null, complete), countries:rank(cohort.map(r=>r.country), previous?.map(r=>r.country) ?? null, complete), channels:rank(cohort.map(acquisitionChannel), previous?.map(acquisitionChannel) ?? null, complete),
    sources:rank(cohort.map(r=>value(r.source) ?? value(r.referrer)), previous?.map(r=>value(r.source) ?? value(r.referrer)) ?? null, complete), landings:rank(cohort.map(r=>r.landing), previous?.map(r=>r.landing) ?? null, complete), campaigns:rank(cohort.map(r=>r.campaign), previous?.map(r=>r.campaign) ?? null, complete),
    trend:[...day].sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,count})), complete, coverageNote };
}
export function registrationBuckets(rows: {date:string;count:number}[], interval: "day" | "week" | "month") {
  const buckets = new Map<string,number>();
  for (const row of rows) {
    let key = row.date;
    if (interval === "month") key = `${row.date.slice(0,7)}-01`;
    if (interval === "week") {
      const date = new Date(`${row.date}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
      key = date.toISOString().slice(0,10);
    }
    buckets.set(key, (buckets.get(key) ?? 0) + row.count);
  }
  return [...buckets].sort(([a],[b])=>a.localeCompare(b)).map(([date,count])=>({date,count}));
}

/** KST calendar buckets, bounded by the selected half-open interval. A null
 * start has no established historical coverage, so only observed dates bound
 * the display and earlier history must remain explicitly unknown. */
export function completeRegistrationBuckets(rows: {date:string;count:number}[], interval: "day" | "week" | "month", period: ReportPeriod, complete: boolean) {
  const aggregate = registrationBuckets(rows, interval);
  const byDate = new Map(aggregate.map(row=>[row.date,row.count]));
  const observedStart = rows.map(r=>r.date).sort()[0];
  const startDay = period.start ? kstDay(period.start) : observedStart;
  if (!startDay || Date.parse(period.end) <= (period.start ? Date.parse(period.start) : 0)) return [];
  const endDay = kstDay(Date.parse(period.end) - 1);
  const bucketStart = (date:string) => registrationBuckets([{date,count:0}],interval)[0].date;
  const current = new Date(`${bucketStart(startDay)}T00:00:00Z`);
  const last = bucketStart(endDay);
  const result: {date:string;count:number | null}[] = [];
  while (current.toISOString().slice(0,10) <= last) {
    const date = current.toISOString().slice(0,10);
    result.push({date,count:byDate.get(date) ?? (complete ? 0 : null)});
    if (interval === "month") current.setUTCMonth(current.getUTCMonth()+1);
    else current.setUTCDate(current.getUTCDate()+(interval === "week" ? 7 : 1));
  }
  return result;
}
export function defaultRegistrationInterval(period: ReportPeriod): "day" | "week" | "month" {
  if (!period.start) return "month";
  const days = (Date.parse(period.end)-Date.parse(period.start))/86400000;
  return days > 180 ? "month" : days > 45 ? "week" : "day";
}
