import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadImageVariants } from "./catalog";
import type { Card } from "./types";

test("explicit search keeps all variants while category browsing keeps its theme scope", async () => {
  const rows = [
    { noun_id: "apple", lemma: "apple", category: "noun", image_path: "nouns/apple_food/a.png", is_default: true, is_premium: false },
    { noun_id: "apple", lemma: "apple", category: "noun", image_path: "nouns/apple_other/b.png", is_default: false, is_premium: true },
    { noun_id: null, lemma: "apple", category: "noun", image_path: "nouns/apple_legacy/c.png", is_default: false, is_premium: false },
  ];
  const client = {
    from() {
      let legacy = false;
      const query = {
        select() { return query; }, in() { return query; }, eq() { return query; },
        is() { legacy = true; return query; },
        order() { return query; },
        then(resolve: (value: unknown) => unknown) { return Promise.resolve({ data: rows.filter((row) => legacy ? row.noun_id === null : row.noun_id !== null), error: null }).then(resolve); },
      };
      return query;
    },
    storage: { from() { return { getPublicUrl(path: string) { return { data: { publicUrl: `https://example.invalid/${path}` } }; } }; } },
  } as unknown as SupabaseClient;
  const card: Card = { id: "apple", word: "apple", type: "noun", image: "/apple.png", themes: ["food"] };
  const category = await loadImageVariants({ supabase: client, cards: [card], category: "noun" });
  const explicit = await loadImageVariants({ supabase: client, cards: [card], category: "noun", includeAllVariants: true });
  assert.equal(Object.values(category)[0].length, 1);
  assert.equal(Object.values(explicit)[0].length, 3);
  assert.equal(Object.values(explicit)[0].filter((variant) => variant.isPremium).length, 1);
});
