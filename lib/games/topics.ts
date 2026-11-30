import data from "./topics.json";
import { lessonCardContentKey } from "@/lib/lessons/tray";
import type { LessonCard, LessonContentType } from "@/lib/lessons/types";

export type GameTopic = { id: string; title: string; category: LessonContentType; cards: (LessonCard & { partOfSpeech: string })[] };
// Curated from Classendo's public catalog. Stable IDs keep phonics and noun homonyms distinct.
const stagingImages: Record<string, string> = Object.fromEntries(
  ["car", "bus", "truck", "scooter"].map((word) => [word, `https://abtlfkrxdxbhgkjgqxiu.supabase.co/storage/v1/object/public/vocab-images/fixtures/transport/${word}.png`])
);
export const GAME_TOPICS = process.env.NEXT_PUBLIC_CLASSENDO_ENV === "staging"
  ? (data as GameTopic[]).map((topic) => ({ ...topic, cards: topic.cards.map((card) => ({ ...card, image: stagingImages[card.word.toLowerCase()] ?? "/placeholder.png" })) }))
  : data as GameTopic[];
export const TOPICS_PAGE_SIZE = 8;
export const TOPIC_FILTERS = [
  { id: "all", label: "All topics" }, { id: "noun", label: "Nouns" },
  { id: "verb", label: "Verbs" }, { id: "adjective", label: "Adjectives" },
  { id: "phonics", label: "Phonics" }, { id: "preposition", label: "Prepositions" },
] as const;
export function getGameTopic(id?: string | null) { return GAME_TOPICS.find((topic) => topic.id === id); }
export const GAME_NAMES: Record<string, string> = {
  "image-reveal": "Image Reveal", kaboom: "KaBoom!", "spin-and-speak": "Spin and Speak",
  "yes-or-no": "Yes or No?", "choose-your-side": "Choose Your Side", "four-corners": "Four Corners",
  "memory-flip": "Memory Flip", "connect-four": "Connect Four", conquer: "Conquer", "whack-a-word": "Whack-a-Word",
};
export function gameUrl(game: string, topic?: string | null) {
  return `/games/${game}${topic ? `?topic=${encodeURIComponent(topic)}` : ""}`;
}
export function topicsUrl(game: string, topic?: string | null) {
  return `/games/topics?game=${encodeURIComponent(game)}${topic ? `&topic=${encodeURIComponent(topic)}` : ""}`;
}
export function customGameUrl(game: string, topic?: string | null) {
  return `/games/custom?game=${encodeURIComponent(game)}${topic ? `&topic=${encodeURIComponent(topic)}` : ""}`;
}

export function findTopicForCards(cards: LessonCard[]) {
  // A multiset preserves duplicate counts while allowing harmless game ordering changes.
  const key = (items: LessonCard[]) => items.map(lessonCardContentKey).sort();
  const actual = key(cards);
  return GAME_TOPICS.find((topic) => {
    if (topic.cards.length !== cards.length) return false;
    return key(topic.cards).every((value, index) => value === actual[index]);
  });
}
