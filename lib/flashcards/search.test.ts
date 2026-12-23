import test from "node:test";
import assert from "node:assert/strict";
import { catalogQueryTerm, groupSearchResults, parseSearchTerms } from "./search";
import type { Card } from "./types";

test("ordered pasted terms preserve phrases and separate comma, newline and columns", () => {
  assert.deepEqual(parseSearchTerms(" school bus, apple\nbrush your teeth\tcat\r\n"), ["school bus", "apple", "brush your teeth", "cat"]);
});

test("query syntax is stripped without losing the teacher's original term", () => {
  assert.equal(catalogQueryTerm('apple),themes.cs.{animals}'), "apple themes cs animals");
  assert.deepEqual(parseSearchTerms("apple!"), ["apple!"]);
});

test("exact results are separated from suggestions without merging word types", () => {
  const cards: Card[] = [
    { id: "1", word: "apple", image: "x", type: "noun" },
    { id: "2", word: "pineapple", image: "y", type: "noun" },
    { id: "1", word: "apple", image: "z", type: "verb" },
    { id: "1", word: "apple", image: "x", type: "noun" },
  ];
  const group = groupSearchResults("Apple", cards);
  assert.deepEqual(group.matches.map((c) => c.type), ["noun", "verb"]);
  assert.deepEqual(group.suggestions.map((c) => c.word), ["pineapple"]);
});

test("inflected forms yield conservative suggestions without changing a phrase", async () => {
  const { possibleInflectionRoots } = await import("./search");
  assert.ok(possibleInflectionRoots("running").includes("run"));
  assert.ok(possibleInflectionRoots("babies").includes("baby"));
  assert.deepEqual(possibleInflectionRoots("school bus"), []);
});

test("stale membership snapshots do not apply to another account or a guest", async () => {
  const { isCurrentBillingSnapshot } = await import("./search");
  const account = { userId: "account-a", isAuthenticated: true };
  assert.equal(isCurrentBillingSnapshot(account, "account-a"), true);
  assert.equal(isCurrentBillingSnapshot(account, "account-b"), false);
  assert.equal(isCurrentBillingSnapshot(account, null), false);
  assert.equal(isCurrentBillingSnapshot({ userId: null, isAuthenticated: false }, null), true);
});
