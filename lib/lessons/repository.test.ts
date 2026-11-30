import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { saveLesson } from "./repository";

const input = { userId: "owner-a", name: "  Lesson  ", isPublic: false, cards: [{ id: "source", word: "cat", image: "/cat.png", type: "noun" }] };
test("new and updated lessons use one atomic save and retain its identity", async () => {
  const calls: Array<Record<string, unknown>> = [];
  const fake = {
    rpc: async (name: string, args: Record<string, unknown>) => { assert.equal(name, "save_lesson_atomic"); calls.push(args); return { data: "lesson-id", error: null }; },
    from: (table: string) => ({ select: () => ({ in: () => table === "lesson_sets" ? Promise.resolve({ data: [{ id: "lesson-id", name: "Lesson", is_public: false }], error: null }) : { order: async () => ({ data: [{ id: "db-id", lesson_set_id: "lesson-id", front: "cat", back: "/cat.png", content_type: "noun", position: 0 }], error: null }) } }) }),
  } as unknown as SupabaseClient;
  assert.equal((await saveLesson(fake, input)).id, "lesson-id");
  assert.equal((await saveLesson(fake, { ...input, lessonId: "lesson-id" })).id, "lesson-id");
  assert.equal(calls[0].p_lesson_id, null); assert.equal(calls[1].p_lesson_id, "lesson-id");
  assert.deepEqual(calls[0].p_cards, [{ front: "cat", back: "/cat.png", creator_image_id: null, content_type: "noun" }]);
});
test("a failed atomic save reports failure and leaves the caller's cards intact", async () => {
  const cards = structuredClone(input.cards);
  const fake = { rpc: async () => ({ data: null, error: new Error("save failed") }) } as unknown as SupabaseClient;
  await assert.rejects(saveLesson(fake, { ...input, cards }), /save failed/);
  assert.deepEqual(cards, input.cards);
});
