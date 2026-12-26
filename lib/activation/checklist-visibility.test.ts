import { strict as assert } from "node:assert";
import { test } from "node:test";
import { showsCompactActivationChecklist } from "./checklist-visibility";

test("compact checklist accompanies the tray on lesson selection pages", () => {
  for (const path of ["/flashcards", "/games", "/games/topics", "/worksheets", "/printables", "/lessons", "/teacher/community", "/creator", "/dashboard/resources", "/dashboard/classes"]) {
    assert.equal(showsCompactActivationChecklist(path), true, path);
  }
});

test("dashboard keeps its own checklist and active or unrelated pages stay clear", () => {
  for (const path of ["/dashboard", "/", "/landing", "/login", "/upgrade", "/free-resources", "/flashcards/classroom", "/games/image-reveal"]) {
    assert.equal(showsCompactActivationChecklist(path), false, path);
  }
});
