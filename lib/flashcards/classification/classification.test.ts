import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FLASHCARD_THEMES } from "@/lib/flashcards/types";
import test from "node:test";
import { classification, orderClassificationItems, type ClassificationNode } from "./index";

function find(label: string, nodes: ClassificationNode[] = classification): ClassificationNode | undefined {
  for (const node of nodes) { if (node.label === label) return node; const child = find(label, node.children); if (child) return child; }
}

test("reviewed classifications preserve identities and avoid duplicate membership", () => {
  function check(node: ClassificationNode) {
    const ids = node.items.map((item) => `${item.type}:${item.id}`);
    assert.equal(new Set(ids).size, ids.length, node.label);
    const parent = new Set(ids);
    for (const child of node.children) { assert.ok(child.items.every((item) => parent.has(`${item.type}:${item.id}`)), `${node.label} / ${child.label}`); check(child); }
  }
  classification.forEach(check);
  for (const label of ["Play & Celebrations", "Nature & Weather", "Travel & Transport"]) assert.ok(classification.some((node) => node.label === label));
  assert.equal(find("Other phonics"), undefined);
});

test("days, months, numbers and times follow teaching order", () => {
  for (const [label, expected] of [["Days of the week", ["Monday", "Tuesday", "Wednesday"]], ["Months of the year", ["January", "February", "March"]], ["Numbers", ["one", "two", "three"]], ["Numbers 1–10", ["one", "two", "three"]], ["Numbers 21–31", ["twenty one", "twenty two", "twenty three"]], ["Parts of the day", ["morning", "noon", "midday"]], ["Telling the time", ["one o'clock", "two o'clock", "two fifteen"]]] as const) {
    const node = find(label)!;
    assert.deepEqual(orderClassificationItems(label, node.items).slice(0, 3).map((item) => item.word), expected);
  }
});


test("overlapping groups reuse existing IDs and uncertain phonics remains discoverable", () => {
  const animals = find("Animals")!;
  const bugs = find("Insects & bugs")!;
  assert.ok(bugs.items.every((item) => animals.items.some((other) => other.id === item.id && other.type === item.type)));
  const violin = find("Multisyllable words")!.items.find((item) => item.word === "violin");
  assert.ok(violin && find("Phonics & Reading")!.items.some((item) => item.id === violin.id));
  assert.equal(find("Baby animals")!.items.find((item) => item.word === "kid")?.type, "noun");
  assert.ok(find("Music & Sound")!.items.some((item) => item.word === "speaker"));
});

test("Body and Health are separated without losing existing typed memberships", () => {
  const people = classification.find((node) => node.label === "People & Places")!;
  const everyday = classification.find((node) => node.label === "Everyday Life")!;
  const body = people.children.find((node) => node.label === "Body")!;
  const health = everyday.children.find((node) => node.label === "Health")!;
  assert.equal(body.items.length, 17);
  assert.equal(health.items.length, 18);
  const review = readFileSync(new URL("../../../docs/flashcards-classification/reviewed-assignments.csv", import.meta.url), "utf8").split(/\r?\n/);
  for (const [name, node] of [["Body", body], ["Health", health]] as const) {
    const reviewedIds = review.filter((line) => line.startsWith(`Body & Health,${name},`)).map((line) => line.split(",")[4]).sort();
    assert.deepEqual(node.items.map((item) => item.id).sort(), reviewedIds);
  }
  assert.ok(FLASHCARD_THEMES.noun.includes("body"));
  assert.ok(FLASHCARD_THEMES.noun.includes("health"));
  assert.equal(everyday.children.some((node) => node.label === "Body & Health"), false);
  for (const item of body.items) {
    assert.ok(people.items.some((parent) => parent.type === item.type && parent.id === item.id));
    assert.ok(everyday.items.some((parent) => parent.type === item.type && parent.id === item.id));
  }
  for (const item of health.items) assert.ok(everyday.items.some((parent) => parent.type === item.type && parent.id === item.id));
});
