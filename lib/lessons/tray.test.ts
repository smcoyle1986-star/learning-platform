import assert from "node:assert/strict";
import test from "node:test";
import { lessonCardsEqual, readLessonTray, switchLessonTrayOwner, writeLessonTray, writeLastSavedTray, setEditingLessonSetId, getEditingLessonSetId, hasUnclaimedLegacyTray, recoverUnclaimedLegacyTray } from "./tray";

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
}
test("meaningful saved content includes order, text, image and type but not database row ids", () => {
  const cards = [{ id: "a", word: "cat", image: "/cat.png", type: "noun" }, { id: "b", word: "dog", image: "/dog.png", type: "noun" }];
  assert.equal(lessonCardsEqual(cards, cards.map((c) => ({ ...c, id: `db-${c.id}` }))), true);
  assert.equal(lessonCardsEqual(cards, [...cards].reverse()), false);
  assert.equal(lessonCardsEqual(cards, [{ ...cards[0], word: "kitten" }, cards[1]]), false);
  assert.equal(lessonCardsEqual(cards, [{ ...cards[0], image: "/other.png" }, cards[1]]), false);
  assert.equal(lessonCardsEqual(cards, [{ ...cards[0], type: "verb" }, cards[1]]), false);
  assert.equal(lessonCardsEqual([{ id: "a", word: "cat", image_id: "one" }], [{ id: "b", word: "cat", image_id: "two" }]), false);
  assert.equal(lessonCardsEqual([{ id: "a", word: "x", creator_image_id: "c", image: "signed-1" }], [{ id: "b", word: "x", creator_image_id: "c", image: "signed-2" }]), true);
});
test("tray and saved lesson identity stay isolated across accounts and sign-out", () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    switchLessonTrayOwner("account-a"); writeLessonTray([{ id: "a", word: "A" }]); writeLastSavedTray([{ id: "a", word: "A" }]); setEditingLessonSetId("lesson-a");
    switchLessonTrayOwner("account-b"); assert.deepEqual(readLessonTray(), []); assert.equal(getEditingLessonSetId(), null);
    writeLessonTray([{ id: "b", word: "B" }]); setEditingLessonSetId("lesson-b");
    switchLessonTrayOwner(null); assert.deepEqual(readLessonTray(), []);
    switchLessonTrayOwner("account-a"); assert.equal(readLessonTray()[0].word, "A"); assert.equal(getEditingLessonSetId(), "lesson-a");
    switchLessonTrayOwner("account-b"); assert.equal(readLessonTray()[0].word, "B"); assert.equal(getEditingLessonSetId(), "lesson-b");
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});


test("legacy recovery is explicit, preserves existing cards and never restores an unverified lesson identity", () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    localStorage.setItem("classendo-lesson-tray", JSON.stringify([{ id: "old", word: "legacy" }]));
    localStorage.setItem("editingLessonSetId", "unknown-owner-lesson");
    sessionStorage.setItem("classendo-guest-lesson-tray", JSON.stringify([{ id: "guest", word: "guest" }]));
    switchLessonTrayOwner("account-a");
    assert.equal(hasUnclaimedLegacyTray(), true); assert.deepEqual(readLessonTray(), []);
    assert.equal(readLessonTray("guest")[0].word, "guest");
    writeLessonTray([{ id: "current", word: "current" }]); setEditingLessonSetId("current-lesson");
    assert.throws(() => recoverUnclaimedLegacyTray("account-b"), /account changed/i);
    assert.equal(hasUnclaimedLegacyTray(), true);
    assert.deepEqual(recoverUnclaimedLegacyTray("account-a").map((card) => card.word), ["current", "legacy"]);
    assert.equal(getEditingLessonSetId(), null); assert.equal(hasUnclaimedLegacyTray(), false);
    switchLessonTrayOwner("account-b"); assert.deepEqual(readLessonTray(), []);
    switchLessonTrayOwner("account-a"); assert.deepEqual(readLessonTray().map((card) => card.word), ["current", "legacy"]);
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});

test("a storage failure keeps the legacy backup", () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    localStorage.setItem("classendo-lesson-tray", JSON.stringify([{ id: "old", word: "legacy" }]));
    switchLessonTrayOwner("account-a");
    const setItem = localStorage.setItem;
    localStorage.setItem = (key, value) => { if (key === "classendo-account-v2:account-a:classendo-lesson-tray") throw new Error("storage full"); setItem(key, value); };
    assert.throws(() => recoverUnclaimedLegacyTray("account-a"), /storage full/);
    assert.equal(hasUnclaimedLegacyTray(), true);
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});


test("a storage failure during account switching does not delete the previous tray", () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    switchLessonTrayOwner("account-a"); writeLessonTray([{ id: "a", word: "owned" }]); setEditingLessonSetId("lesson-a");
    const original = localStorage.getItem("classendo-account-v2:account-a:classendo-lesson-tray");
    const setItem = localStorage.setItem;
    localStorage.setItem = (key, value) => { if (key === "classendo-account-v2:account-b:initialized") throw new Error("storage full"); setItem(key, value); };
    assert.throws(() => switchLessonTrayOwner("account-b"), /safely switch/i);
    assert.equal(localStorage.getItem("classendo-account-v2:account-a:classendo-lesson-tray"), original);
    assert.equal(localStorage.getItem("classendo-account-v2:account-a:editingLessonSetId"), "lesson-a");
    assert.equal(getEditingLessonSetId(), null); // the failed tab cannot read the previous owner's context
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});


test("stale browser tab cannot read or overwrite another account's tray or identity", async () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    const url = new URL("./tray.ts", import.meta.url).href;
    const a = await import(`${url}?synthetic-tab=a`);
    const b = await import(`${url}?synthetic-tab=b`);
    a.switchLessonTrayOwner("account-a"); a.writeLessonTray([{ id: "a", word: "A" }]); a.setEditingLessonSetId("lesson-a");
    b.switchLessonTrayOwner("account-b"); b.writeLessonTray([{ id: "b", word: "B" }]); b.setEditingLessonSetId("lesson-b");
    assert.equal(a.readLessonTray()[0].word, "A"); assert.equal(a.getEditingLessonSetId(), "lesson-a");
    a.writeLessonTray([{ id: "a", word: "A" }]); a.writeLastSavedTray([{ id: "a", word: "A" }]); a.setEditingLessonSetId("lesson-a");
    assert.equal(b.readLessonTray()[0].word, "B"); assert.equal(b.getEditingLessonSetId(), "lesson-b");
    b.switchLessonTrayOwner(null); a.switchLessonTrayOwner("account-a");
    assert.equal(a.readLessonTray()[0].word, "A"); assert.equal(a.getEditingLessonSetId(), "lesson-a");
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});


test("interleaved writes remain in their own account and never overwrite the other tab", async () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    const url = new URL("./tray.ts", import.meta.url).href;
    const a = await import(`${url}?interleave=a`); const b = await import(`${url}?interleave=b`);
    a.switchLessonTrayOwner("account-a"); a.writeLessonTray([{ id: "a", word: "A" }]);
    const set = localStorage.setItem; let inject = true;
    localStorage.setItem = (key, value) => {
      if (inject && key === "classendo-account-v2:account-b:initialized") { inject = false; a.writeLessonTray([{ id: "a2", word: "A later" }]); }
      set(key, value);
    };
    b.switchLessonTrayOwner("account-b"); assert.deepEqual(b.readLessonTray(), []);
    b.writeLessonTray([{ id: "b", word: "B" }]); a.writeLessonTray([{ id: "a3", word: "A newest" }]);
    assert.equal(b.readLessonTray()[0].word, "B"); assert.equal(a.readLessonTray()[0].word, "A newest");
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});

test("existing owned shared and per-account snapshot trays migrate to their owners", () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    localStorage.setItem("classendo-lesson-tray-owner", "account-a");
    localStorage.setItem("classendo-lesson-tray", JSON.stringify([{ id: "a", word: "owned A" }]));
    localStorage.setItem("editingLessonSetId", "lesson-a");
    localStorage.setItem("classendo-account-tray:account-b", JSON.stringify({"classendo-lesson-tray": JSON.stringify([{id:"b",word:"owned B"}]), "editingLessonSetId":"lesson-b"}));
    switchLessonTrayOwner("account-b"); assert.equal(readLessonTray()[0].word, "owned B"); assert.equal(getEditingLessonSetId(), "lesson-b");
    switchLessonTrayOwner("account-a"); assert.equal(readLessonTray()[0].word, "owned A"); assert.equal(getEditingLessonSetId(), "lesson-a");
    assert.ok(localStorage.getItem("classendo-lesson-tray")); // retained for rollback
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});


test("a switch between an old tab's storage check and write cannot affect the new account", async () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    const url = new URL("./tray.ts", import.meta.url).href;
    const a = await import(`${url}?race-check=a`); const b = await import(`${url}?race-check=b`);
    a.switchLessonTrayOwner("account-a"); a.writeLessonTray([{ id: "a", word: "A" }]);
    const set = localStorage.setItem; let inject = true;
    localStorage.setItem = (key, value) => {
      if (inject && key === "classendo-account-v2:account-a:classendo-lesson-tray") {
        inject = false; b.switchLessonTrayOwner("account-b"); b.writeLessonTray([{ id: "b", word: "B" }]);
      }
      set(key, value);
    };
    a.writeLessonTray([{ id: "a2", word: "A later" }]);
    assert.equal(b.readLessonTray()[0].word, "B"); assert.equal(a.readLessonTray()[0].word, "A later");
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});

test("flashcard edit intent is explicit, account scoped, and separate from saved identity", async () => {
  const localStorage = memoryStorage(); const sessionStorage = memoryStorage();
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage, sessionStorage, dispatchEvent: () => true } });
  try {
    const { setFlashcardEditIntent, getFlashcardEditIntent } = await import("./tray");
    switchLessonTrayOwner("edit-a"); setEditingLessonSetId("saved-a");
    assert.equal(getFlashcardEditIntent(), null);
    setFlashcardEditIntent("saved-a"); assert.equal(getFlashcardEditIntent(), "saved-a");
    switchLessonTrayOwner("edit-b"); assert.equal(getFlashcardEditIntent(), null);
    setEditingLessonSetId("saved-b"); setFlashcardEditIntent("saved-b");
    switchLessonTrayOwner("edit-a"); assert.equal(getFlashcardEditIntent(), "saved-a");
    setFlashcardEditIntent(null); assert.equal(getFlashcardEditIntent(), null);
    assert.equal(getEditingLessonSetId(), "saved-a");
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});
