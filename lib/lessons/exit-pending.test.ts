import assert from "node:assert/strict";
import test from "node:test";
import { buildConfirmationRedirect } from "@/lib/auth/pending-confirmation";
import { clearPendingExitLesson, markExitPromptDismissed, readPendingExitLesson, storePendingExitLesson, wasExitPromptDismissed, EXIT_PROMPT_COOLDOWN_MS } from "./exit-pending";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

function withStorage(run: () => void) {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: memoryStorage(), sessionStorage: memoryStorage() },
  });
  try { run(); } finally { Reflect.deleteProperty(globalThis, "window"); }
}

test("registered exit cooldown is per teacher and meaningful lesson content; guests are never suppressed", () => {
  withStorage(() => {
    const cards = [{ id: "card-1", word: "cat", image: "/cat.png", type: "noun" }];
    markExitPromptDismissed(cards, "teacher-a");
    assert.equal(wasExitPromptDismissed(cards, "teacher-a"), true);
    assert.equal(wasExitPromptDismissed([{ ...cards[0], id: "new-row-id" }], "teacher-a"), true);
    assert.equal(wasExitPromptDismissed([{ ...cards[0], word: "dog" }], "teacher-a"), false);
    assert.equal(wasExitPromptDismissed(cards, "teacher-b"), false);
    markExitPromptDismissed(cards, null);
    assert.equal(wasExitPromptDismissed(cards, null), false);
  });
});

test("registered exit cooldown expires at exactly 180 seconds", () => {
  withStorage(() => {
    const originalNow = Date.now;
    let now = 10_000;
    Date.now = () => now;
    try {
      const cards = [{ id: "card-1", word: "cat" }];
      markExitPromptDismissed(cards, "teacher-a");
      now += EXIT_PROMPT_COOLDOWN_MS - 1;
      assert.equal(wasExitPromptDismissed(cards, "teacher-a"), true);
      now += 1;
      assert.equal(wasExitPromptDismissed(cards, "teacher-a"), false);
    } finally { Date.now = originalNow; }
  });
});

test("full guest lesson and save destination survive auth handoff without changing the tray", () => {
  withStorage(() => {
    const cards = Array.from({ length: 10 }, (_, index) => ({
      id: `topic-${index}`,
      word: `word ${index}`,
      image: `/image-${index}.png`,
      type: "noun",
    }));
    const nextPath = "/flashcards?save_exit=1&save_exit_name=Transportation%20lesson";
    window.localStorage.setItem("account-lesson-tray:preserve", "existing unrelated lesson");

    assert.equal(storePendingExitLesson(cards), true);
    assert.deepEqual(readPendingExitLesson(), cards);
    assert.equal(
      buildConfirmationRedirect("https://classendo.com", nextPath),
      `https://classendo.com/auth/callback?next=${encodeURIComponent(nextPath)}`,
    );
    assert.equal(window.localStorage.getItem("account-lesson-tray:preserve"), "existing unrelated lesson");

    clearPendingExitLesson();
    assert.equal(readPendingExitLesson(), null);
  });
});
