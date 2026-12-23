import test from "node:test";
import assert from "node:assert/strict";
import { buildSearchReview, isOneTypingEdit } from "./search-review";

const words = ["cat", "dog", "bear", "drum", "chicken", "car", "play", "eat", "take", "school bus", "brush your teeth", "apple"];

test("finds one unambiguous missing-comma sequence and groups other corrections", () => {
  const review = buildSearchReview(["cat dog bear drum", "chiken", "school bus"], words);
  assert.deepEqual(review.correctedTerms, ["cat", "dog", "bear", "drum", "chicken", "school bus"]);
  assert.deepEqual(review.suggestions.map((item) => item.reason), ["commas", "spelling"]);
});

test("known phrases and absent terms stay intact rather than being substituted", () => {
  const review = buildSearchReview(["school bus", "brush your teeth", "nebula", "blue school bus", "chickens"], words);
  assert.deepEqual(review.correctedTerms, ["school bus", "brush your teeth", "nebula", "blue school bus", "chickens"]);
  assert.deepEqual(review.suggestions, []);
});

test("ambiguous segmentations and ambiguous spelling candidates are not guessed", () => {
  assert.deepEqual(buildSearchReview(["red car"], ["red", "car", "red car", "red car wash"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["shart"], ["shark", "shirt"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["apple pie"], ["apple", "pie"]).suggestions, []);
  const original = ["apple pie", "cat"];
  const review = buildSearchReview(original, ["apple", "pie", "cat"]);
  assert.deepEqual(original, ["apple pie", "cat"]);
  assert.deepEqual(review.correctedTerms, ["apple", "pie", "cat"]);
  assert.deepEqual(buildSearchReview(["chicken"], ["chickens"]).suggestions, []);
});

test("suggests missing commas when the only other term is a known phrase", () => {
  const original = ["cat dog", "school bus"];
  const review = buildSearchReview(original, words);
  assert.deepEqual(review.correctedTerms, ["cat", "dog", "school bus"]);
  assert.deepEqual(original, ["cat dog", "school bus"]);
  assert.equal(review.suggestions.length, 1);
});

test("suggests high-confidence short-word typos while leaving ambiguous short words intact", () => {
  assert.deepEqual(buildSearchReview(["caat"], [...words, "coat"]).correctedTerms, ["cat"]);
  assert.deepEqual(buildSearchReview(["cta"], words).correctedTerms, ["cat"]);
  assert.deepEqual(buildSearchReview(["cot"], ["cat", "cut"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["school bus"], words).suggestions, []);
});

test("recognizes one typo including a transposition but rejects larger edits", () => {
  assert.equal(isOneTypingEdit("chiken", "chicken"), true);
  assert.equal(isOneTypingEdit("drmu", "drum"), true);
  assert.equal(isOneTypingEdit("dog", "chicken"), false);
});

test("vocabulary review paginates the catalogue rather than dropping words past the API page size", async () => {
  const { loadSearchVocabulary } = await import("./search-review");
  const calls: Array<[string, number, number]> = [];
  const client = {
    from(table: string) {
      const query = {
        select() { return query; },
        order() { return query; },
        range(from: number, to: number) {
          calls.push([table, from, to]);
          const entries = table === "nouns" ? Array.from({ length: 1001 }, (_, index) => ({ lemma: `word${index}` })) : [];
          return Promise.resolve({ data: entries.slice(from, to + 1), error: null });
        },
      };
      return query;
    },
  } as unknown as import("@supabase/supabase-js").SupabaseClient;
  const vocabulary = await loadSearchVocabulary(client);
  assert.equal(vocabulary.length, 1001);
  assert.ok(vocabulary.includes("word1000"));
  assert.ok(calls.some(([table, from]) => table === "nouns" && from === 1000));
});

test("reviews missing commas and repeated typing together without changing other terms", async () => {
  const { applyLearnedReview } = await import("./search-review");
  const vocabulary = [...words, "jump", "big"];
  const original = ["dog", "walk", "eat", "hospital", "big", "bigger", "grow", "caaat play jump"];
  const review = buildSearchReview(original, vocabulary);
  assert.deepEqual(review.suggestions, [{ original: "caaat play jump", suggested: "cat, play, jump", reason: "commas-and-spelling" }]);
  assert.deepEqual(review.correctedTerms, ["dog", "walk", "eat", "hospital", "big", "bigger", "grow", "cat", "play", "jump"]);
  assert.deepEqual(applyLearnedReview(original, vocabulary, review, []).correctedTerms, review.correctedTerms);
  assert.equal(original.at(-1), "caaat play jump");
  assert.deepEqual(buildSearchReview(["caaat"], vocabulary).correctedTerms, ["cat"]);
});

test("preserves known phrases and leaves uncertain mixed searches unchanged", () => {
  assert.deepEqual(buildSearchReview(["school bus"], [...words, "school", "bus"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["caaat blue whale"], [...words, "blue"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["caaat play jump"], [...words, "jump", "caat"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["caaat play"], words).suggestions, []);
  assert.deepEqual(buildSearchReview(["caaat play jump"], [...words, "jump", "play jump"]).suggestions, []);
});


test("reviews a typo inside a two-word list item alongside another typo", async () => {
  const { applyLearnedReview } = await import("./search-review");
  const input = ["caat dog", "play", "palne", "go"];
  const vocabulary = [...words, "plane"];
  const review = buildSearchReview(input, vocabulary);
  assert.deepEqual(review.suggestions, [
    { original: "caat dog", suggested: "cat, dog", reason: "commas-and-spelling" },
    { original: "palne", suggested: "plane", reason: "spelling" },
  ]);
  assert.deepEqual(review.correctedTerms, ["cat", "dog", "play", "plane", "go"]);
  assert.deepEqual(applyLearnedReview(input, vocabulary, review, []).correctedTerms, review.correctedTerms);
  assert.deepEqual(input, ["caat dog", "play", "palne", "go"]);
  assert.deepEqual(buildSearchReview(["caat dog"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["caat dog", "play"], [...vocabulary, "caat dog"]).correctedTerms, ["caat dog", "play"]);
  assert.deepEqual(buildSearchReview(["caat dog", "nebula"], vocabulary).suggestions, []);
});

test("mixed list review works across word positions and different typo patterns", () => {
  const vocabulary = [...words, "jump", "plane", "red"];
  const examples: Array<{ input: string[]; expected: string[] }> = [
    { input: ["carr dog", "play"], expected: ["car", "dog", "play"] },
    { input: ["play", "chiken dog", "school bus"], expected: ["play", "chicken", "dog", "school bus"] },
    { input: ["play", "dog caat", "eat"], expected: ["play", "dog", "cat", "eat"] },
    { input: ["eat", "caat school bus", "play"], expected: ["eat", "cat", "school bus", "play"] },
    { input: ["drmu dog", "play", "palne"], expected: ["drum", "dog", "play", "plane"] },
  ];
  for (const { input, expected } of examples) assert.deepEqual(buildSearchReview(input, vocabulary).correctedTerms, expected, input.join(" | "));
  assert.deepEqual(buildSearchReview(["carr dog"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["caat unicorn", "play"], vocabulary).suggestions, []);
});
