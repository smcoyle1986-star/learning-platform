import assert from "node:assert/strict";
import test from "node:test";
import { dashboardLessonSearchScope } from "./dashboard-search";

test("search spans active collections and clearing restores the selected collection", () => {
  for (const view of ["folder:123", "lessons", "favorites", "recent"]) {
    assert.equal(dashboardLessonSearchScope(view, "apple"), "all");
  }
  assert.equal(dashboardLessonSearchScope("folder:123", "  "), "folder");
  assert.equal(dashboardLessonSearchScope("favorites", ""), "favorites");
  assert.equal(dashboardLessonSearchScope("lessons", ""), "unfiled");
  assert.equal(dashboardLessonSearchScope("recent", ""), "recent");
});

test("archive searches remain in the separate archive filter", () => {
  assert.equal(dashboardLessonSearchScope("archive", "apple"), "all");
});
