import test from "node:test";
import assert from "node:assert/strict";
import { shouldOfferSavedLessonReload } from "./lesson-reload";
const saved = [{ id: "a", word: "apple", image: "/apple.png", type: "noun" as const }];
test("same-lesson link offers a restore when the current tray was cleared or edited", () => {
  assert.equal(shouldOfferSavedLessonReload("lesson", "lesson", [], saved), true);
  assert.equal(shouldOfferSavedLessonReload("lesson", "lesson", [{ ...saved[0], word: "changed" }], saved), true);
});
test("normal prepared handoffs and unassociated links do not offer a restore", () => {
  assert.equal(shouldOfferSavedLessonReload("lesson", "lesson", saved, saved), false);
  assert.equal(shouldOfferSavedLessonReload(null, "lesson", [], saved), false);
  assert.equal(shouldOfferSavedLessonReload("other", "lesson", [], saved), false);
});
