import test from "node:test";
import assert from "node:assert/strict";
import { assemblePhrase, hintPositions, normalizePhrase, phraseLetters, phraseWords } from "./spin-phrase";

for (const phrase of ["apple", "banana", "eat breakfast", "brush your teeth", "play football", "go to school"]) {
  test(`letter activities preserve word breaks for ${phrase}`, () => {
    const letters = phraseLetters(phrase);
    assert.ok(letters.every(letter => !/\s/.test(letter)));
    assert.equal(phraseWords(phrase).join(" "), phrase);
    assert.equal(assemblePhrase(phrase, letters), phrase);
    assert.equal(normalizePhrase(assemblePhrase(phrase, letters.map(c => c.toUpperCase()))), normalizePhrase(phrase));
    const wrong = [...letters];
    wrong[0] = wrong[0] === "x" ? "y" : "x";
    assert.notEqual(normalizePhrase(assemblePhrase(phrase, wrong)), normalizePhrase(phrase));
    assert.notEqual(normalizePhrase(assemblePhrase(phrase, letters.map((c, i) => i === 0 ? null : c))), normalizePhrase(phrase));
    for (const vowel of [true, false]) {
      const indices = hintPositions(letters, vowel);
      assert.ok(indices.every(i => /^[aeiou]$/i.test(letters[i]) === vowel));
    }
  });
}

test("normalizes whitespace and case while retaining word boundaries", () => {
  assert.equal(normalizePhrase("  EAT\t breakfast  "), "eat breakfast");
  assert.equal(assemblePhrase("eat   breakfast", phraseLetters("eat breakfast")), "eat breakfast");
  assert.notEqual(normalizePhrase("eatbreakfast"), normalizePhrase("eat breakfast"));
  assert.deepEqual(hintPositions(phraseLetters("go to school"), true), [1, 3, 7, 8]);
});
