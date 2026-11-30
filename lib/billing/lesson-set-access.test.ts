import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingAccessSnapshot } from "@/lib/billing/types";
import { chunkImagePaths, loadLessonSetsWithAccess } from "./lesson-set-access";

test("long image-path filters are split below the encoded URL budget", () => {
  const paths = Array.from({ length: 135 }, (_, index) => `https://example.test/storage/v1/object/public/vocab/${index}/${"a".repeat(85)}.png`);
  const batches = chunkImagePaths(paths);
  assert.ok(batches.length > 1);
  assert.deepEqual(batches.flat(), paths);
  for (const batch of batches) assert.ok(batch.reduce((sum, value) => sum + encodeURIComponent(value).length + 6, 0) <= 1800);
});

test("a large lesson library and its card and vocabulary pages load completely", async () => {
  const sets = Array.from({ length: 1205 }, (_, i) => ({ id: `lesson-${i}`, name: `Lesson ${i}`, user_id: "synthetic", basic_active: true }));
  const cards = sets.flatMap((set, i) => [0, 1].map((n) => ({ id: `card-${i}-${n}`, lesson_set_id: set.id, front: `word-${n}`, back: i === 1204 && n === 1 ? "https://example.test/premium/last.png" : null, creator_image_id: null, content_type: "noun", position: n, basic_back_override: null })));
  const images = Array.from({ length: 1001 }, (_, i) => ({ image_path: `other/${i}.png`, is_premium: false, noun_id: null, category: "noun", lemma: "other" }));
  images.push({ image_path: "premium/last.png", is_premium: true, noun_id: null, category: "noun", lemma: "test" });
  let largestCardBatch = 0; let setPages = 0; let imagePages = 0;
  const db = {
    from(table: string) {
      let selectedIds: string[] | null = null;
      const query = {
        select() { return query; }, eq() { return query; }, order() { return query; },
        in(column: string, values: string[]) { if (table === "cards" && column === "lesson_set_id") { largestCardBatch = Math.max(largestCardBatch, values.length); selectedIds = values; } return query; },
        async range(from: number, to: number) {
          if (table === "lesson_sets") { setPages++; return { data: sets.slice(from, to + 1), error: null }; }
          if (table === "cards") { const selected = new Set(selectedIds); return { data: cards.filter((card) => selected.has(card.lesson_set_id)).slice(from, to + 1), error: null }; }
          if (table === "vocab_images") { imagePages++; return { data: images.slice(from, to + 1), error: null }; }
          throw new Error(`Unexpected table ${table}`);
        },
      };
      return query;
    },
  };
  const result = await loadLessonSetsWithAccess(db as unknown as SupabaseClient, "synthetic", { isPremium: true } as BillingAccessSnapshot);
  assert.equal(result.length, 1205);
  assert.equal(result.reduce((sum, lesson) => sum + lesson.cards.length, 0), 2410);
  assert.equal(result[1204].containsPremiumImages, true);
  assert.ok(setPages > 1); assert.ok(imagePages > 1); assert.ok(largestCardBatch <= 50);
});
