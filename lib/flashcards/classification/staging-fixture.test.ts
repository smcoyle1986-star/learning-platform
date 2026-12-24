import assert from "node:assert/strict";
import test from "node:test";
import type { WordType } from "@/lib/flashcards/types";
import { canonicalClassificationId, isApprovedStagingFixture, stagingClassificationId } from "./staging-fixture";

const target = "https://abtlfkrxdxbhgkjgqxiu.supabase.co";
const pairs = [
  ["52207826-34c9-4142-a6f9-aa25e8844a18", "a0000000-0000-4000-8000-000000000001"],
  ["51fe7d20-d72f-4c2d-8f56-68069106c92c", "a0000000-0000-4000-8000-000000000002"],
  ["6ed4d6ee-ddb0-448c-86d5-497191ce28dd", "a0000000-0000-4000-8000-000000000003"],
  ["1b97aaaf-bfcf-431f-a907-6881fe239d80", "a0000000-0000-4000-8000-000000000004"],
] as const;

test("only the approved staging project resolves the existing transport IDs", () => {
  assert.equal(isApprovedStagingFixture("staging", target), true);
  for (const [canonical, staging] of pairs) {
    assert.equal(stagingClassificationId("noun", canonical, true), staging);
    assert.equal(canonicalClassificationId("noun", staging, true), canonical);
    assert.equal(stagingClassificationId("verb", canonical, true), canonical);
    for (const [environment, url] of [["production", target], ["staging", "https://tsccyjrniiamnwgrtvpw.supabase.co"], ["staging", `${target}/other`], [undefined, target]] as const) {
      const enabled = isApprovedStagingFixture(environment, url);
      assert.equal(enabled, false);
      assert.equal(stagingClassificationId("noun", canonical, enabled), canonical);
      assert.equal(canonicalClassificationId("noun", staging, enabled), staging);
    }
  }
  assert.equal(stagingClassificationId("noun", "another-id", true), "another-id");
});

test("category loading returns the existing staging card and keeps its real ID and image", async () => {
  const { loadClassification } = await import("./catalogue");
  const oldEnvironment = process.env.NEXT_PUBLIC_CLASSENDO_ENV;
  const oldUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_CLASSENDO_ENV = "staging";
  process.env.NEXT_PUBLIC_SUPABASE_URL = target;
  const [canonical, staging] = pairs[0];
  let requested: string[] = [];
  const imageQuery = {
    in() { return this; }, eq() { return this; }, is() { return this; }, order() { return this; },
    then(resolve: (result: { data: never[]; error: null }) => unknown) { return Promise.resolve(resolve({ data: [], error: null })); },
  };
  const client = {
    from(table: string) {
      if (table === "vocab_images") return { select: () => imageQuery };
      assert.equal(table, "nouns");
      return { select: () => ({ in: async (_column: string, ids: string[]) => {
        requested = ids;
        return { data: [{ id: staging, lemma: "car", image_id: `${target}/storage/v1/object/public/vocab-images/fixtures/transport/car.png`, countability: "count", themes: ["transport"] }], error: null };
      } }) };
    },
  };
  try {
    const result = await loadClassification(client as unknown as import("@supabase/supabase-js").SupabaseClient, { label: "Transport", children: [], items: [{ id: canonical, type: "noun", word: "car" }] }, {});
    assert.deepEqual(requested, [staging]);
    assert.equal(result.cards[0]?.id, staging);
    assert.match(result.cards[0]?.image ?? "", /fixtures\/transport\/car\.png$/);
  } finally {
    if (oldEnvironment === undefined) delete process.env.NEXT_PUBLIC_CLASSENDO_ENV; else process.env.NEXT_PUBLIC_CLASSENDO_ENV = oldEnvironment;
    if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = oldUrl;
  }
});

test("the alias map agrees with the reviewed staging fixture plan", async () => {
  const { readFile } = await import("node:fs/promises");
  const plan = JSON.parse(await readFile(new URL("../../../docs/flashcards-staging-release/fixture-plan.json", import.meta.url), "utf8")) as { records: Array<{ type: WordType; id: string; existingStagingId?: string }> };
  const existing = plan.records.filter((item) => item.existingStagingId);
  assert.equal(existing.length, 4);
  for (const item of existing) assert.equal(stagingClassificationId(item.type, item.id, true), item.existingStagingId);
});
