import { getEditingLessonSetId, lessonCardsEqual, readLastSavedTray, readLessonTray } from "@/lib/lessons/tray";
import { planActivationRequest } from "@/lib/activation/reporting-policy";
import { hasAnalyticsConsent } from "@/lib/privacy/consent";
import { supabase } from "@/lib/supabase/client";

const reported = new Set<string>();
const analyticsReported = new Set<string>();
function kstToday() { return new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()); }
function reportConsent() { return typeof window !== "undefined" && navigator.doNotTrack !== "1" && hasAnalyticsConsent(); }
/** Report actual interaction with the current, unchanged saved tray; server checks ownership and eligibility. */
export async function recordActivationUse(kind: "classroom" | "game", gameId?: string) {
  const lessonId = getEditingLessonSetId();
  const tray = readLessonTray();
  if (!lessonId || !tray.length || !lessonCardsEqual(tray, readLastSavedTray())) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return;
  const key = `${session.user.id}:${lessonId}:${kind}:${new Date().toISOString().slice(0, 10)}`;
  const analyticsKey = [session.user.id,lessonId,kind,gameId ?? "",kstToday()].join(":");
  const plan = planActivationRequest({rewardReported:reported.has(key),analyticsReported:analyticsReported.has(analyticsKey),consent:reportConsent(),doNotTrack:false});
  const needsAnalytics = plan.analyticsConsent;
  const analyticsOnly = plan.analyticsOnly;
  if (!plan.send) return;
  if (needsAnalytics) analyticsReported.add(analyticsKey);
  reported.add(key);
  try {
    const response = await fetch("/api/activation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ lessonId, kind, gameId, analyticsConsent:needsAnalytics, analyticsOnly }), keepalive: true });
    if (!response.ok) throw new Error("Activation progress could not be recorded.");
    if (typeof window !== "undefined" && !analyticsOnly) window.dispatchEvent(new Event("classendo-activation-updated"));
  } catch (error) { if (!analyticsOnly) reported.delete(key); if (needsAnalytics) analyticsReported.delete(analyticsKey); throw error; }
}

export async function recordWorksheetCreation(worksheetType: string, cards: import("@/lib/lessons/types").LessonCard[]) {
  if (!cards.length) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return;
  const response = await fetch("/api/activation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ kind: "worksheet", worksheetType, cards, analyticsConsent: reportConsent() }) });
  if (!response.ok) throw new Error("Worksheet progress could not be recorded.");
  if (typeof window !== "undefined") window.dispatchEvent(new Event("classendo-activation-updated"));
}
