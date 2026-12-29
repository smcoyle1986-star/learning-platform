import { supabase } from "@/lib/supabase/client";
import type { LessonCard } from "@/lib/lessons/types";

type StarterCardDefinition = {
  word: string;
  type: "noun" | "verb" | "adjective";
};

export type StarterTopic = {
  id: string;
  title: string;
  description: string;
  cards: StarterCardDefinition[];
};

type VocabularyRow = {
  id: string;
  lemma: string;
  image_id: string | null;
};

export const STARTER_TOPICS: StarterTopic[] = [
  {
    id: "food",
    title: "Food",
    description: "Familiar food words for quick naming, likes, and dislikes practice.",
    cards: ["apple", "banana", "bread", "rice", "milk", "egg"].map((word) => ({ word, type: "noun" })),
  },
  {
    id: "classroom-objects",
    title: "Classroom Objects",
    description: "Useful objects learners can point to and use in real classroom instructions.",
    cards: ["pen", "pencil", "eraser", "ruler", "desk", "chair"].map((word) => ({ word, type: "noun" })),
  },
  {
    id: "daily-routine",
    title: "Daily Routine",
    description: "A simple sequence for present-simple speaking, actions, and telling the time.",
    cards: ["wake up", "eat breakfast", "go to school", "study", "play", "sleep"].map((word) => ({ word, type: "verb" })),
  },
  {
    id: "opposites",
    title: "Opposites",
    description: "Three clear adjective pairs for describing and comparing familiar things.",
    cards: ["big", "small", "hot", "cold", "happy", "sad"].map((word) => ({ word, type: "adjective" })),
  },
];

function tableFor(type: StarterCardDefinition["type"]) {
  if (type === "noun") return "nouns";
  if (type === "verb") return "verbs";
  return "adjectives";
}

export async function loadStarterLessons(): Promise<Record<string, LessonCard[]>> {
      const definitionsByType = (["noun", "verb", "adjective"] as const).map((type) => ({
        type,
        words: STARTER_TOPICS.flatMap((topic) => topic.cards.filter((card) => card.type === type).map((card) => card.word)),
      }));

        const responses = await Promise.all(
          definitionsByType.map(async ({ type, words }) => {
            const response = await supabase.from(tableFor(type)).select("id, lemma, image_id").in("lemma", words);
            if (response.error) throw response.error;
            return [type, response.data as VocabularyRow[]] as const;
          })
        );

        const rowsByType = new Map(responses.map(([type, rows]) => [type, new Map(rows.map((row) => [row.lemma.toLowerCase(), row]))]));
        const next: Record<string, LessonCard[]> = {};

        for (const topic of STARTER_TOPICS) {
          const cards = topic.cards.flatMap((definition, position) => {
            const row = rowsByType.get(definition.type)?.get(definition.word.toLowerCase());
            if (!row?.image_id) return [];
            return [{
              id: `starter:${topic.id}:${definition.type}:${row.id}`,
              word: definition.word,
              image: row.image_id,
              back: row.image_id,
              image_id: row.image_id,
              position,
              type: definition.type,
            } satisfies LessonCard];
          });
          next[topic.id] = cards;
        }

        return next;
 }
