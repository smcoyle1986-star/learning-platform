import { findTopicForCards } from "@/lib/games/topics";
import { lessonCardsEqual } from "@/lib/lessons/tray";
import type { LessonCard, LessonRecord } from "@/lib/lessons/types";

export function selectionAlreadyOwned(candidates: LessonRecord[], cards: LessonCard[], topicId: string | null) {
  const canonicalTopicId = findTopicForCards(cards)?.id === topicId ? topicId : null;
  return candidates.some((lesson) => lessonCardsEqual(lesson.cards, cards)
    || (canonicalTopicId !== null && findTopicForCards(lesson.cards)?.id === canonicalTopicId));
}
