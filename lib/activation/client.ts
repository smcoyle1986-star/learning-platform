import { getEditingLessonSetId, lessonCardsEqual, readLastSavedTray, readLessonTray } from "@/lib/lessons/tray";
import { supabase } from "@/lib/supabase/client";

const reported = new Set<string>();

/** Report actual interaction with the current, unchanged saved tray; server checks ownership and eligibility. */
export async function recordActivationUse(kind: "classroom" | "game", gameId?: string) {
  const lessonId = getEditingLessonSetId();
  const tray = readLessonTray();
  if (!lessonId || !tray.length || !lessonCardsEqual(tray, readLastSavedTray())) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return;
  const key = `${session.user.id}:${lessonId}:${kind}:${new Date().toISOString().slice(0, 10)}`;
  if (reported.has(key)) return;
  reported.add(key);
  try {
    const response = await fetch("/api/activation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ lessonId, kind, gameId }), keepalive: true });
    if (!response.ok) throw new Error("Activation progress could not be recorded.");
    if (typeof window !== "undefined") window.dispatchEvent(new Event("classendo-activation-updated"));
  } catch (error) { reported.delete(key); throw error; }
}

export async function recordWorksheetCreation(worksheetType: string, cards: import("@/lib/lessons/types").LessonCard[]) {
  if (!cards.length) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return;
  const response = await fetch("/api/activation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ kind: "worksheet", worksheetType, cards }) });
  if (!response.ok) throw new Error("Worksheet progress could not be recorded.");
  if (typeof window !== "undefined") window.dispatchEvent(new Event("classendo-activation-updated"));
}
