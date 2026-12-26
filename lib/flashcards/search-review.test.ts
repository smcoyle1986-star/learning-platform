import test from "node:test";
import assert from "node:assert/strict";
import { alternativeSpelling, buildSearchReview, isOneTypingEdit } from "./search-review";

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

test("reviews complete lists and gives catalogue phrases priority", async () => {
  const { parseSearchTerms } = await import("./search");
  const vocabulary = [...words, "plane", "school", "bus", "eat dinner", "teeth", "brush", "your"];
  const cases = [
    { input: "cat dog plane", expected: ["cat", "dog", "plane"] },
    { input: "cat, dog plane cat", expected: ["cat", "dog", "plane", "cat"] },
    { input: "cattt dog, plaane", expected: ["cat", "dog", "plane"] },
    { input: "cattt dog plaane", expected: ["cat", "dog", "plane"] },
    { input: "dog school bus cat", expected: ["dog", "school bus", "cat"] },
  ];
  for (const { input, expected } of cases) {
    const terms = parseSearchTerms(input), review = buildSearchReview(terms, vocabulary);
    assert.ok(review.suggestions.length > 0, input);
    assert.deepEqual(review.correctedTerms, expected, input);
    assert.deepEqual(terms, parseSearchTerms(input), "input is never changed");
  }
  for (const input of ["dog, school bus, cat", "brush your teeth, eat dinner", "unknown creature, cat"]) {
    const terms = parseSearchTerms(input), review = buildSearchReview(terms, vocabulary);
    assert.deepEqual(review.suggestions, [], input);
    assert.deepEqual(review.correctedTerms, terms, input);
  }
});

test("recognises British and American spellings without proposing corrections", async () => {
  const { applyLearnedReview } = await import("./search-review");
  const cases = [["colour", "color"], ["color", "colour"], ["favourite", "favorite"], ["gray", "grey"], ["theatre", "theater"], ["travelling", "traveling"]];
  for (const [input, libraryWord] of cases) {
    const result = buildSearchReview([input], [libraryWord]);
    assert.deepEqual(result.suggestions, [], input);
    assert.deepEqual(result.correctedTerms, [input]);
    const learned = [{original:input, suggested:libraryWord, verdict:'promote' as const}];
    assert.deepEqual(applyLearnedReview([input], [libraryWord], result, learned).suggestions, []);
  }
  assert.equal(alternativeSpelling("COLOUR"), "color");
  assert.equal(alternativeSpelling("color"), "colour");
  assert.equal(alternativeSpelling("unfamiliar"), null);
  assert.deepEqual(buildSearchReview(["colour"], ["collar"]).suggestions, []);
  assert.deepEqual(buildSearchReview(["unfamiliar", "blue whale"], ["dog", "cat"]).suggestions, []);
});

test("does not guess when competing recognised phrases tie", () => {
  const vocabulary = ["dog", "school", "bus", "cat", "school bus", "bus cat"];
  const input = ["dog school bus cat"];
  const review = buildSearchReview(input, vocabulary);
  assert.deepEqual(review.suggestions, []);
  assert.deepEqual(review.correctedTerms, input);
});

test("collects separate list issues in order without changing valid entries", () => {
  const vocabulary = [...words, "plane", "school", "bus"];
  const terms = ["cat dog plane", "school bus", "cattt", "dog school bus cat", "unfamiliar creature"];
  const review = buildSearchReview(terms, vocabulary);
  assert.deepEqual(review.suggestions.map(item => item.original), ["cat dog plane", "cattt", "dog school bus cat"]);
  assert.deepEqual(review.correctedTerms, ["cat", "dog", "plane", "school bus", "cat", "dog", "school bus", "cat", "unfamiliar creature"]);
  assert.deepEqual(terms, ["cat dog plane", "school bus", "cattt", "dog school bus cat", "unfamiliar creature"]);
});

test("combines independent spelling mistakes and missing commas across the list", () => {
  const vocabulary = ["cat", "dog", "apple", "plane", "school bus", "school", "bus"];
  for (const [input, expected] of [
    ["cta dgo aple", ["cat", "dog", "apple"]],
    ["cta dgo aple plaen", ["cat", "dog", "apple", "plane"]],
    ["cta dog aple", ["cat", "dog", "apple"]],
    ["dog cta aple", ["dog", "cat", "apple"]],
    ["dgo school bus cta", ["dog", "school bus", "cat"]],
  ] as const) {
    const review = buildSearchReview([input], vocabulary);
    assert.deepEqual(review.correctedTerms, expected, input);
    assert.equal(review.suggestions.length, 1, input);
  }
  assert.deepEqual(buildSearchReview(["school bus"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["cta nebula aple"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["cta dgo aple"], [...vocabulary, "tca"]).suggestions, []);
});

test("suggests commas around an unfamiliar word in a clearly separated list", () => {
  // The staging catalogue currently contains dog and ball, but not horse.
  const vocabulary = ["cat", "dog", "ball", "run", "play", "jump", "school bus", "school", "bus"];
  for (const [input, expected] of [
    ["cat, dog ball horse, run, play, jump", ["cat", "dog", "ball", "horse", "run", "play", "jump"]],
    ["cat, horse dog ball", ["cat", "horse", "dog", "ball"]],
    ["cat, dog horse ball", ["cat", "dog", "horse", "ball"]],
    ["cat, school bus dog horse", ["cat", "school bus", "dog", "horse"]],
  ] as const) {
    const terms = input.split(", "), review = buildSearchReview(terms, vocabulary);
    assert.deepEqual(review.correctedTerms, expected, input);
    assert.equal(review.suggestions.length, 1, input);
    assert.equal(review.suggestions[0].reason, "commas");
    assert.deepEqual(terms, input.split(", "), "the input remains unchanged until confirmed");
  }
  assert.deepEqual(buildSearchReview(["cat", "dog horse"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["cat", "dog horse unicorn"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["school bus horse"], vocabulary).suggestions, []);
  assert.deepEqual(buildSearchReview(["dog ball horse"], [...vocabulary, "dog ball horse"]).suggestions, []);
});
