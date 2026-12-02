/** Reporting only: never changes the UTC day used by existing reward rules. */
export const REPORTING_TIME_ZONE = "Asia/Seoul";
const DAY = 86_400_000;
const OFFSET = 9 * 60 * 60 * 1000;
export type ReportPeriod = {
  key: string; label: string; start: string | null; end: string; partial: boolean;
  previous: { start: string; end: string } | null;
};
export type ReportParams = Record<string, string | string[] | undefined>;
export const param = (value: ReportParams[string]) => Array.isArray(value) ? value[0] ?? "" : value ?? "";
export function kstDay(value: string | number | Date) {
  return new Date(new Date(value).getTime() + OFFSET).toISOString().slice(0, 10);
}
function midnight(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Use dates in YYYY-MM-DD format.");
  const value = Date.parse(`${day}T00:00:00+09:00`);
  if (!Number.isFinite(value) || kstDay(value) !== day) throw new Error("Invalid reporting date.");
  return value;
}
export function reportingPeriod(params: ReportParams = {}, now = new Date()): ReportPeriod {
  const today = midnight(kstDay(now));
  const key = param(params.period) || "30";
  let start: number | null; let end = today; let label: string;
  switch (key) {
    case "today": start = today; end = now.getTime(); label = "Today (partial)"; break;
    case "yesterday": start = today - DAY; label = "Yesterday"; break;
    case "all": start = null; end = now.getTime(); label = "All time (through now)"; break;
    case "custom": {
      start = midnight(param(params.from));
      const lastDay = midnight(param(params.to));
      if (start > lastDay || lastDay > today) throw new Error("Choose an ordered range ending no later than today.");
      end = Math.min(lastDay + DAY, now.getTime());
      label = `${param(params.from)} – ${param(params.to)}`;
      break;
    }
    default:
      if (!["7", "30", "90"].includes(key)) throw new Error("Unknown reporting period.");
      start = today - Number(key) * DAY; label = `Last ${key} complete days`;
  }
  const partial = end > today || key === "today" || (key === "custom" && param(params.to) === kstDay(now));
  return { key, label, start: start === null ? null : new Date(start).toISOString(), end: new Date(end).toISOString(), partial,
    // Do not compare an incomplete day with a complete preceding period.
    previous: start === null || partial ? null : { start: new Date(start - (end - start)).toISOString(), end: new Date(start).toISOString() } };
}
export function inPeriod(value: string | null | undefined, period: Pick<ReportPeriod, "start" | "end">) {
  if (!value) return false;
  const t = Date.parse(value);
  return Number.isFinite(t) && (period.start === null || t >= Date.parse(period.start)) && t < Date.parse(period.end);
}
