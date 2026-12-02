export type Measurement = { value: number | null; state: "ready" | "incomplete" | "unavailable" | "failed"; note: string; coverageStart: string | null };
export function measured(value: number, note = "", complete = true): Measurement {
  if (!Number.isFinite(value) || value < 0) return unavailable("Invalid measurement returned.", "failed");
  return { value, state: complete ? "ready" : "incomplete", note, coverageStart: null };
}
export function unavailable(note: string, state: "unavailable" | "failed" = "unavailable"): Measurement {
  return { value: null, state, note, coverageStart: null };
}
export function formatMeasurement(metric: Measurement) {
  if (metric.value === null) return metric.state === "failed" ? "Could not load" : "Unavailable";
  return `${metric.value.toLocaleString()}${metric.state === "incomplete" ? " (partial)" : ""}`;
}
export function cohortRate(numerator: number, denominator: number, mature: boolean): Measurement {
  if (!mature) return unavailable("The observation window is not complete.");
  if (!denominator) return unavailable("No eligible cohort members.");
  if (numerator > denominator) return unavailable("Numerator is not a subset of the denominator.", "failed");
  return measured(100 * numerator / denominator);
}
