/** Stable business contract. Adding a feature supplies dimensions/outcomes, not a new reporting silo. */
export type MetricDefinition = {
  id: string; name: string; purpose: string; calculation: string; numerator: string | null; denominator: string | null;
  source: string; population: string; dimensions: readonly string[]; window: string; coverage: string; coverageStart: string | null;
};
const dimensions = ["reporting_period", "include_internal"] as const;
function metric(id: string, name: string, purpose: string, calculation: string, source: string, coverage: string,
  window = "Selected KST [start, end) period", numerator: string | null = null, denominator: string | null = null): MetricDefinition {
  return { id, name, purpose, calculation, source, coverage, window, numerator, denominator, coverageStart: null,
    population: "Production records excluding known internal/test identities by default; guest browser identities are separate from accounts", dimensions };
}
export const METRICS = {
  registrations: metric("registration.completed", "Completed registrations", "Measure acquisition", "Count completed registrations at their supported completion timestamp", "Auth email account creation; Google completion receipt and existing onboarding state", "Legacy unknown methods/completion timestamps are reported separately; deleted accounts cannot be reconstructed"),
  accounts: metric("account.completed.current", "Completed registered accounts", "Understand the current account base", "Count surviving completed registered accounts", "Auth and signup completion evidence", "Excludes incomplete Google signup; legacy unknowns remain separate", "Current snapshot"),
  active: metric("engagement.registered.active", "Meaningfully active accounts", "Measure meaningful product use", "Distinct eligible account IDs with a qualifying outcome", "Successful lesson saves/copies, qualifying classroom/game interactions, successful worksheet creation", "Coverage varies by outcome; login, launch, selection and preview do not qualify"),
  productActivation: metric("activation.product", "Product-activated accounts", "Measure first value", "First qualifying meaningful outcome after completed registration", "Authoritative successful outcomes and validated interaction signals", "Checklist progress is not an activity ledger; no unobserved historical activity inferred"),
  coreActivation: metric("activation.core", "Core workflow-activated accounts", "Measure personal lesson adoption", "Successful personal lesson save followed by meaningful use of the same lesson ID", "Lesson save and use evidence with stable resource IDs", "Save must precede use; no inferred order from unrelated aggregate counts"),
  activation7d: metric("activation.product.7d", "Seven-day product activation rate", "Compare registration cohorts", "Product activation within seven days / completed registrations observed for seven days", "Completed registrations and qualifying outcomes", "Only mature, consistently observed cohorts; not a reward deadline", "Registration cohort + seven days", "Activated cohort accounts", "Eligible mature completed-registration cohort"),
  coreActivation7d: metric("activation.core.7d", "Seven-day core activation rate", "Compare core adoption", "Core activation within seven days / completed registrations observed for seven days", "Ordered save and same-lesson use", "Only mature, consistently observed cohorts", "Registration cohort + seven days", "Core-activated cohort accounts", "Eligible mature completed-registration cohort"),
  reuse: metric("resource.reused", "Distinct reused resources", "Measure repeat value", "Distinct resource IDs meaningfully used by the same account on different KST dates", "Stable resource/use records", "Existing first-use/checklist state cannot reconstruct a complete repeat-use ledger"),
  trial: metric("access.trial.current", "Active welcome trials", "Distinguish free access from paid access", "Used trial with start and effective end > now", "user_subscriptions premium_trial_*; activation reward state", "Reward extensions are included in effective expiry; not Stripe trialing", "Current snapshot"),
  complimentary: metric("access.complimentary.current", "Complimentary access", "Separate owner grants from revenue", "Unrevoked grant with no expiry or expiry > now", "admin_user_entitlements", "Not a payment", "Current snapshot"),
  paying: metric("billing.paying.current", "Current paying subscribers", "Measure commercial adoption", "Live subscription backed by successful payment evidence and current entitlement", "Stripe live subscriptions and successful payments", "Unavailable until reconciled; status active/trialing alone is not payment evidence", "Current snapshot"),
  flashcardSelections: metric("discovery.flashcard.selected", "Flashcard selections", "Measure interest", "Count recorded flashcard_view selections", "analytics_events.flashcard_view", "Consented selection events; not views or meaningful use"),
  worksheetSelections: metric("discovery.worksheet.selected", "Worksheet preview selections", "Measure interest", "Count recorded worksheet_generated button selections", "analytics_events.worksheet_generated", "Historical event name does not prove successful generation"),
  pdfClicks: metric("discovery.pdf.clicked", "PDF download clicks", "Measure download intent", "Count lesson_pack_downloaded link clicks", "analytics_events.lesson_pack_downloaded", "Not confirmed transfer, export or physical printing"),
  gameStarts: metric("discovery.game.started", "Recorded game starts", "Measure launches", "Count recorded game_play_events", "game_play_events", "Not unique people or qualifying play; legacy deduplication varies"),
} satisfies Record<string, MetricDefinition>;
export const MEANINGFUL_PLATFORM_EVENTS = new Set(["lesson_set_created", "worksheet_saved"]);
export const MEANINGFUL_GAME_EVENTS = new Set(["meaningful_interaction"]);
export function qualifiesMeaningfulActivity(source: "platform" | "game", event: string) {
  return (source === "platform" ? MEANINGFUL_PLATFORM_EVENTS : MEANINGFUL_GAME_EVENTS).has(event);
}
export function reusedOnAnotherDay(days: readonly string[]) { return new Set(days).size > 1; }
