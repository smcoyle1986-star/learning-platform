import { findTopicForCards } from "@/lib/games/topics";
import { lessonCardContentKey, lessonCardsEqual } from "@/lib/lessons/tray";
import { checkLessonOwnershipFromServer } from "@/lib/lessons/repository";
import { wasExitPromptDismissed } from "@/lib/lessons/exit-pending";
import type { LessonCard, LessonRecord } from "@/lib/lessons/types";

type OwnershipEntry = { status: "pending"; promise?: Promise<boolean | null> } | { status: "ready"; value: boolean };
const ownershipCache = new Map<string, OwnershipEntry>();
const activeSelectionByAccount = new Map<string, string>();
const MAX_CACHED_SELECTIONS = 100;

function cacheKey(accountId: string, cards: LessonCard[], topicId: string | null) {
  const canonicalTopicId = findTopicForCards(cards)?.id === topicId ? topicId : null;
  const selection = cards.map(lessonCardContentKey).sort();
  return `${accountId}:${canonicalTopicId ?? ""}:${JSON.stringify(selection)}`;
}

export function getCachedLessonOwnership(accountId: string, cards: LessonCard[], topicId: string | null): boolean | undefined {
  const entry = ownershipCache.get(cacheKey(accountId, cards, topicId));
  return entry?.status === "ready" ? entry.value : undefined;
}

export function invalidateLessonOwnershipCache() {
  ownershipCache.clear();
  activeSelectionByAccount.clear();
}

export function clearLessonOwnershipCacheForAccount(accountId: string | null) {
  if (!accountId) return;
  for (const key of ownershipCache.keys()) if (key.startsWith(`${accountId}:`)) ownershipCache.delete(key);
  activeSelectionByAccount.delete(accountId);
}

export function prefetchLessonOwnership(accountId: string, cards: LessonCard[], topicId: string | null): Promise<boolean | null> {
  if (!accountId || !cards.length) return Promise.resolve(null);
  const key = cacheKey(accountId, cards, topicId);
  const activeKey = activeSelectionByAccount.get(accountId);
  if (activeKey && activeKey !== key) ownershipCache.delete(activeKey);
  activeSelectionByAccount.set(accountId, key);
  if (wasExitPromptDismissed(cards, accountId)) return Promise.resolve(null);
  const existing = ownershipCache.get(key);
  if (existing) return existing.status === "pending" ? existing.promise ?? Promise.resolve(null) : Promise.resolve(existing.value);

  const entry: OwnershipEntry = { status: "pending" };
  ownershipCache.set(key, entry);
  const request = checkLessonOwnershipFromServer(cards, topicId);
  const pending = request.then((value) => {
    if (ownershipCache.get(key) === entry) ownershipCache.set(key, { status: "ready", value });
    return value;
  }).catch(() => {
    if (ownershipCache.get(key) === entry) ownershipCache.delete(key);
    return null;
  }).finally(() => {
    while (ownershipCache.size > MAX_CACHED_SELECTIONS) ownershipCache.delete(ownershipCache.keys().next().value!);
  });
  entry.promise = pending;
  return pending;
}

if (typeof window !== "undefined") {
  window.addEventListener("lesson-tray-updated", invalidateLessonOwnershipCache);
  window.addEventListener("classendo-lessons-changed", invalidateLessonOwnershipCache);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key.includes("classendo-account-v2:")) invalidateLessonOwnershipCache();
  });
}

export function selectionAlreadyOwned(candidates: LessonRecord[], cards: LessonCard[], topicId: string | null) {
  const canonicalTopicId = findTopicForCards(cards)?.id === topicId ? topicId : null;
  return candidates.some((lesson) => lessonCardsEqual(lesson.cards, cards)
    || (canonicalTopicId !== null && findTopicForCards(lesson.cards)?.id === canonicalTopicId));
}
