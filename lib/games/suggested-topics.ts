import { findTopicForCards, type GameTopic } from "@/lib/games/topics";
import type { LessonRecord } from "@/lib/lessons/types";

/** Only claim a stored mapping while the corresponding owned lesson still exists. */
export function unsavedSuggestedTopics(topics: GameTopic[], lessons: LessonRecord[], mapping: Record<string, string>) {
  const lessonIds = new Set(lessons.map((lesson) => lesson.id));
  const names = new Set(lessons.map((lesson) => lesson.name.trim().toLocaleLowerCase()));
  const canonicalIds = new Set(lessons.map((lesson) => findTopicForCards(lesson.cards)?.id).filter(Boolean));
  return topics.filter((topic) =>
    !lessonIds.has(mapping[topic.id]) &&
    !canonicalIds.has(topic.id) &&
    !names.has(`${topic.title} lesson`.toLocaleLowerCase())
  );
}

/** Keep saved suggestions available after the topics not yet saved. */
export function orderedSuggestedTopics(topics: GameTopic[], lessons: LessonRecord[], mapping: Record<string, string>) {
  const unsaved = unsavedSuggestedTopics(topics, lessons, mapping);
  const unsavedIds = new Set(unsaved.map((topic) => topic.id));
  return [...unsaved, ...topics.filter((topic) => !unsavedIds.has(topic.id))];
}

export function visibleSuggestedTopics(topics: GameTopic[], offset: number, count = 3) {
  if (!topics.length) return [];
  const start = ((offset % topics.length) + topics.length) % topics.length;
  return Array.from({ length: Math.min(count, topics.length) }, (_, index) => topics[(start + index) % topics.length]);
}
