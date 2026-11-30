import type { LessonCard } from "@/lib/lessons/types";
import { lessonCardContentKey } from "@/lib/lessons/tray";

const KEY = "classendo-pending-exit-lesson";
const DISMISSAL_KEY = "classendo-exit-dismissed:";
export const EXIT_PROMPT_COOLDOWN_MS = 180_000;

function contentIdentity(cards: LessonCard[]) {
  return JSON.stringify(cards.map(lessonCardContentKey));
}

function readDismissals(userId: string) {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DISMISSAL_KEY + userId) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {} as Record<string, number>;
    const now = Date.now();
    return Object.fromEntries(Object.entries(parsed).filter(([, timestamp]) =>
      typeof timestamp === "number" && timestamp <= now && now - timestamp < EXIT_PROMPT_COOLDOWN_MS,
    )) as Record<string, number>;
  } catch { return {} as Record<string, number>; }
}

function writeDismissals(userId: string, dismissals: Record<string, number>) {
  try {
    const key = DISMISSAL_KEY + userId;
    if (Object.keys(dismissals).length) window.localStorage.setItem(key, JSON.stringify(dismissals));
    else window.localStorage.removeItem(key);
  } catch {}
}

export function wasExitPromptDismissed(cards: LessonCard[], userId: string | null) {
  if (!userId || !cards.length) return false;
  const dismissals = readDismissals(userId);
  const dismissed = Object.hasOwn(dismissals, contentIdentity(cards));
  writeDismissals(userId, dismissals);
  return dismissed;
}

export function markExitPromptDismissed(cards: LessonCard[], userId: string | null) {
  if (!userId || !cards.length) return;
  const dismissals = readDismissals(userId);
  dismissals[contentIdentity(cards)] = Date.now();
  writeDismissals(userId, dismissals);
}
export function storePendingExitLesson(cards: LessonCard[]) {
  if (typeof window === "undefined" || !cards.length) return false;
  try { window.sessionStorage.setItem(KEY, JSON.stringify(cards)); return true; } catch { return false; }
}
export function readPendingExitLesson() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const cards: unknown = JSON.parse(raw);
    return Array.isArray(cards) && cards.every((card) => card && typeof card.word === "string") ? cards as LessonCard[] : null;
  } catch { return null; }
}
export function clearPendingExitLesson() {
  try { window.sessionStorage.removeItem(KEY); } catch {}
}
