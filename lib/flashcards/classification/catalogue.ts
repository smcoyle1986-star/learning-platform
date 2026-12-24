import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchSearchResults, loadImageVariants } from "@/lib/flashcards/catalog";
import type { Card, FlashcardImageVariant, WordType } from "@/lib/flashcards/types";
import { orderClassificationItems, type ClassificationNode } from "./index";
import { canonicalClassificationId, isApprovedStagingFixture, stagingClassificationId } from "./staging-fixture";

const tables: Record<WordType, string> = { noun: "nouns", verb: "verbs", adjective: "adjectives", phonics: "phonics", preposition: "prepositions" };
const fields: Record<WordType, string> = { noun: "id,lemma,image_id,countability,themes", verb: "id,lemma,image_id,themes", adjective: "id,lemma,image_id,comparative,superlative,themes", phonics: "id,lemma,image_id,theme", preposition: "id,lemma,image_id,themes" };

export async function loadClassification(supabase: SupabaseClient, node: ClassificationNode, cardCounts: Record<string, number>) {
  const items = orderClassificationItems(node.label, node.items);
  const cardsByKey = new Map<string, Card>();
  const variants: Record<string, FlashcardImageVariant[]> = {};
  // The isolated mock catalogue has synthetic IDs and no link to real records.
  // Only a loopback-configured client may match its synthetic records by label.
  const stagingFixture = isApprovedStagingFixture(process.env.NEXT_PUBLIC_CLASSENDO_ENV, process.env.NEXT_PUBLIC_SUPABASE_URL);
  let fixture = false;
  try { fixture = ["127.0.0.1", "localhost", "::1"].includes(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname); } catch { /* fail closed */ }
  for (const type of Object.keys(tables) as WordType[]) {
    const wanted = items.filter((item) => item.type === type);
    if (!wanted.length) continue;
    let cards: Card[] = [];
    const grammar = type === "adjective" ? ({ Comparatives: "comparative", Superlatives: "superlative", Adverbs: "adverb" } as Record<string, string>)[node.label] : undefined;
    const fixtureKeys = new Map<string, string>();
    if (grammar) {
      if (fixture) {
        const { data, error } = await supabase.from(tables[type]).select("id,lemma").in("lemma", wanted.map((item) => item.word));
        if (error) throw error;
        for (const row of data ?? []) {
          const match = wanted.find((item) => item.word.toLowerCase() === String(row.lemma).toLowerCase());
          if (match) fixtureKeys.set(String(row.id), match.id);
        }
      }
      cards = await fetchSearchResults({ supabase, activeWordType: type, activeTheme: grammar, query: "", cardCounts });
      const ids = new Set(wanted.map((item) => item.id));
      if (!fixture) cards = cards.filter((card) => ids.has(card.id));
    } else {
      for (let offset = 0; offset < wanted.length; offset += 100) {
        const batch = wanted.slice(offset, offset + 100);
        const { data, error } = await supabase.from(tables[type]).select(fields[type]).in(fixture ? "lemma" : "id", fixture ? batch.map((item) => item.word) : batch.map((item) => stagingClassificationId(type, item.id, stagingFixture)));
        if (error) throw error;
        for (const raw of data ?? []) {
          const row = raw as unknown as { id: string; lemma: string; image_id?: string | null; countability?: Card["countability"]; themes?: string[] | null; theme?: string | null };
          cards.push({ id: row.id, word: row.lemma, image: row.image_id ?? "/placeholder.png", type, countability: row.countability ?? undefined, themes: row.themes ?? (row.theme ? [row.theme] : []) });
        }
      }
    }
    const loadedVariants = await loadImageVariants({ supabase, cards, category: type });
    Object.assign(variants, loadedVariants);
    for (const card of cards) {
      if (fixture) {
        const id = fixtureKeys.get(card.id) ?? wanted.find((item) => item.word.toLowerCase() === card.word.toLowerCase())?.id;
        if (id) cardsByKey.set(`${type}:${id}`, card);
      } else cardsByKey.set(`${type}:${canonicalClassificationId(type, card.id, stagingFixture)}`, card);
    }
  }
  return { cards: items.map((item) => cardsByKey.get(`${item.type}:${item.id}`)).filter((card): card is Card => Boolean(card)), variants };
}
