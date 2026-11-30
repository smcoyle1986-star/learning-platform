import { LESSON_CONTENT_TYPES, LessonCard, type LessonContentType } from "@/lib/lessons/types";

export const LESSON_TRAY_KEY = "classendo-lesson-tray";
export const GUEST_LESSON_TRAY_KEY = "classendo-guest-lesson-tray";
export const GUEST_LESSON_TRAY_LIMIT = 6;
export const LAST_SAVED_TRAY_KEY = "classendo-last-saved-tray";
export const EDITING_LESSON_SET_ID_KEY = "editingLessonSetId";
const TRAY_OWNER_KEY = "classendo-lesson-tray-owner";
const ACCOUNT_TRAY_PREFIX = "classendo-account-tray:";
const LEGACY_TRAY_BACKUP_KEY = "classendo-unclaimed-legacy-tray";
const SOURCE_TOPIC_KEY = "classendo-lesson-source-topic";
const ownedKeys = [LESSON_TRAY_KEY, LAST_SAVED_TRAY_KEY, EDITING_LESSON_SET_ID_KEY, SOURCE_TOPIC_KEY];
const ACCOUNT_V2_PREFIX = "classendo-account-v2:";
const LEGACY_INSPECTED_KEY = "classendo-tray-legacy-inspected-v2";
let tabOwner: string | null = null;

function accountKey(userId: string, key: string) {
  return `${ACCOUNT_V2_PREFIX}${encodeURIComponent(userId)}:${key}`;
}
function currentAccountKey(key: string) {
  return tabOwner ? accountKey(tabOwner, key) : null;
}
export function isCurrentAccountTrayStorageKey(key: string | null) {
  return Boolean(key && tabOwner && ownedKeys.some((item) => key === accountKey(tabOwner!, item)));
}
function canAccessAccountTray() { return isBrowser() && Boolean(tabOwner); }

/** Preserve old shared values once; never attribute unowned legacy data to a user. */
function preserveLegacySharedTray(storage: Storage) {
  if (storage.getItem(LEGACY_INSPECTED_KEY)) return;
  const oldOwner = storage.getItem(TRAY_OWNER_KEY);
  const current = Object.fromEntries(ownedKeys.map((key) => [key, storage.getItem(key)]));
  if (oldOwner && !oldOwner.startsWith("classendo-switch:")) {
    const marker = accountKey(oldOwner, "initialized");
    if (!storage.getItem(marker)) {
      for (const key of ownedKeys) {
        const value = current[key];
        if (value !== null) storage.setItem(accountKey(oldOwner, key), value);
      }
      storage.setItem(marker, "1");
    }
  } else if (Object.values(current).some(Boolean) && !storage.getItem(LEGACY_TRAY_BACKUP_KEY)) {
    storage.setItem(LEGACY_TRAY_BACKUP_KEY, JSON.stringify(current));
  }
  // Keep old shared values and snapshots intact for recovery and rollback.
  storage.setItem(LEGACY_INSPECTED_KEY, "1");
}

/** Each tab addresses the authenticated account directly, never a shared active tray. */
export function switchLessonTrayOwner(userId: string | null) {
  if (!isBrowser()) return;
  if (!userId) { tabOwner = null; return; }
  const storage = window.localStorage;
  try {
    if (tabOwner === userId && storage.getItem(accountKey(userId, "initialized"))) return;
    tabOwner = null;
    preserveLegacySharedTray(storage);
    const marker = accountKey(userId, "initialized");
    if (!storage.getItem(marker)) {
      const old = storage.getItem(ACCOUNT_TRAY_PREFIX + userId);
      let snapshot: Record<string, unknown> = {};
      if (old) {
        const parsed: unknown = JSON.parse(old);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid saved tray snapshot.");
        snapshot = parsed as Record<string, unknown>;
      }
      for (const key of ownedKeys) {
        const value = snapshot[key];
        if (typeof value === "string") storage.setItem(accountKey(userId, key), value);
      }
      storage.setItem(marker, "1");
    }
    tabOwner = userId;
    try { window.sessionStorage.removeItem("classendo-game-working-tray"); } catch {}
    window.dispatchEvent(new Event("lesson-tray-updated"));
  } catch (error) {
    tabOwner = null;
    console.error("Could not switch lesson tray account safely:", error);
    throw new Error("Could not safely switch the lesson tray account.");
  }
}

/** A legacy tray has no trustworthy owner. Never import it automatically. */
export function hasUnclaimedLegacyTray() {
  if (!isBrowser()) return false;
  try {
    const backup = JSON.parse(window.localStorage.getItem(LEGACY_TRAY_BACKUP_KEY) ?? "null") as Record<string, unknown> | null;
    const raw = backup?.[LESSON_TRAY_KEY];
    return typeof raw === "string" && Array.isArray(JSON.parse(raw)) && JSON.parse(raw).length > 0;
  } catch { return false; }
}

/** Call only after the teacher confirms the unverified ownership warning. */
export function recoverUnclaimedLegacyTray(userId: string): LessonCard[] {
  if (!isBrowser() || !userId || tabOwner !== userId) throw new Error("Your account changed. Refresh and try again.");
  const storage = window.localStorage;
  const rawBackup = storage.getItem(LEGACY_TRAY_BACKUP_KEY);
  if (!rawBackup) throw new Error("The old tray is no longer available on this browser.");
  const backup = JSON.parse(rawBackup) as Record<string, unknown>;
  const raw = backup[LESSON_TRAY_KEY];
  const legacy = typeof raw === "string" ? JSON.parse(raw) : null;
  if (!Array.isArray(legacy) || legacy.length === 0) throw new Error("The old tray could not be recovered.");
  const current = readLessonTray();
  const existing = new Set(current.map((card) => JSON.stringify(normalizeLessonCard(card))));
  const restored = legacy.filter(Boolean).map(normalizeLessonCard).filter((card) => !existing.has(JSON.stringify(card)));
  const merged = [...current, ...restored];
  const encoded = JSON.stringify(merged);
  const key = accountKey(userId, LESSON_TRAY_KEY);
  storage.setItem(key, encoded);
  if (storage.getItem(key) !== encoded || tabOwner !== userId) throw new Error("Could not safely restore the old tray. Your backup was kept.");
  storage.removeItem(accountKey(userId, EDITING_LESSON_SET_ID_KEY));
  storage.removeItem(accountKey(userId, LAST_SAVED_TRAY_KEY));
  storage.removeItem(accountKey(userId, SOURCE_TOPIC_KEY));
  storage.removeItem(LEGACY_TRAY_BACKUP_KEY);
  window.dispatchEvent(new Event("lesson-tray-updated"));
  return merged;
}

/** Compare saved content, not database row identifiers or volatile creator-image URLs. */
export function lessonCardContentKey(card: LessonCard) {
  const creatorId = card.creator_image_id ?? (card as LessonCard & { creatorImageId?: string }).creatorImageId;
  const image = creatorId ? `creator:${creatorId}` : `image:${card.image ?? card.back ?? card.image_id ?? ""}`;
  return JSON.stringify([card.word ?? "", image, card.type ?? ""]);
}
export function lessonCardsEqual(left: LessonCard[], right: LessonCard[]) {
  return left.length === right.length && left.every((card, index) => lessonCardContentKey(card) === lessonCardContentKey(right[index]));
}
export function setLessonSourceTopic(topicId: string | null) {
  if (!canAccessAccountTray()) return;
  const key = currentAccountKey(SOURCE_TOPIC_KEY)!;
  if (topicId) window.localStorage.setItem(key, topicId); else window.localStorage.removeItem(key);
}
export function getLessonSourceTopic() { return canAccessAccountTray() ? window.localStorage.getItem(currentAccountKey(SOURCE_TOPIC_KEY)!) : null; }


export type LessonTrayScope = "account" | "guest";

function isBrowser() {
  return typeof window !== "undefined";
}

export function normalizeLessonCard(raw: unknown): LessonCard {
  const source = (raw ?? {}) as Record<string, unknown>;

  return {
    ...source,
    id: String(
      source.id ??
        source.card_id ??
        source.lesson_card_id ??
        source.word ??
        source.front ??
        Date.now()
    ),
    word: String(source.word ?? source.front ?? source.text ?? ""),
    image:
      typeof (source.image ?? source.back ?? source.image_url ?? source.img) === "string"
        ? String(source.image ?? source.back ?? source.image_url ?? source.img)
        : null,
    back:
      typeof (source.back ?? source.image ?? source.image_url ?? source.img) === "string"
        ? String(source.back ?? source.image ?? source.image_url ?? source.img)
        : null,
    image_id:
      typeof source.image_id === "string" ? source.image_id : null,
    creator_image_id:
      typeof (source.creator_image_id ?? source.creatorImageId) === "string"
        ? String(source.creator_image_id ?? source.creatorImageId)
        : null,
    position:
      typeof source.position === "number" ? source.position : 0,
    type:
      typeof source.type === "string" && LESSON_CONTENT_TYPES.includes(source.type as LessonContentType)
        ? (source.type as LessonContentType)
        : undefined,
  };
}

function trayStorage(scope: LessonTrayScope) {
  return scope === "guest" ? window.sessionStorage : window.localStorage;
}

function trayKey(scope: LessonTrayScope) {
  return scope === "guest" ? GUEST_LESSON_TRAY_KEY : currentAccountKey(LESSON_TRAY_KEY)!;
}

function readCardArray(key: string, storage?: Storage): LessonCard[] {
  if (!isBrowser()) return [];

  try {
    const raw = (storage ?? window.localStorage).getItem(key);
    if (!raw || raw === "undefined") return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(Boolean).map(normalizeLessonCard);
  } catch (error) {
    console.warn(`Failed to read ${key}:`, error);
    return [];
  }
}

function writeCardArray(
  key: string,
  cards: LessonCard[],
  storage?: Storage,
) {
  if (!isBrowser()) return;

  try {
    const normalized = Array.isArray(cards) ? cards.filter(Boolean).map(normalizeLessonCard) : [];
    (storage ?? window.localStorage).setItem(key, JSON.stringify(normalized));
  } catch (error) {
    console.error(`Failed to write ${key}:`, error);
  }
}

export function readLessonTray(scope: LessonTrayScope = "account") {
  if (!isBrowser() || (scope === "account" && !canAccessAccountTray())) return [];
  const cards = readCardArray(trayKey(scope), trayStorage(scope));
  return scope === "guest" ? cards.slice(0, GUEST_LESSON_TRAY_LIMIT) : cards;
}

export function writeLessonTray(
  cards: LessonCard[],
  scope: LessonTrayScope = "account",
) {
  if (!isBrowser() || (scope === "account" && !canAccessAccountTray())) return;
  const scopedCards = scope === "guest"
    ? cards.slice(0, GUEST_LESSON_TRAY_LIMIT)
    : cards;
  writeCardArray(trayKey(scope), scopedCards, trayStorage(scope));

  if (!isBrowser()) return;

  try {
    window.dispatchEvent(new Event("lesson-tray-updated"));
  } catch {}
}

export function clearLessonTray(scope: LessonTrayScope = "account") {
  if (!isBrowser() || (scope === "account" && !canAccessAccountTray())) return;

  trayStorage(scope).removeItem(trayKey(scope));

  try {
    window.dispatchEvent(new Event("lesson-tray-updated"));
  } catch {}
}

export function subscribeToLessonTray(
  onChange: (cards: LessonCard[]) => void,
  scope: LessonTrayScope = "account",
) {
  if (!isBrowser()) {
    onChange([]);
    return () => {};
  }

  const emit = () => {
    onChange(readLessonTray(scope));
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === trayKey(scope)) emit();
  };
  const onFocus = () => emit();
  const onVisibility = () => {
    if (!document.hidden) emit();
  };
  const onCustom = () => emit();

  emit();
  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", onFocus);
  window.addEventListener("lesson-tray-updated", onCustom as EventListener);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("lesson-tray-updated", onCustom as EventListener);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

export function adoptGuestLessonTray() {
  if (!canAccessAccountTray()) return [];
  const guestCards = readLessonTray("guest");
  if (guestCards.length === 0) return readLessonTray("account");

  const accountCards = readLessonTray("account");
  const seen = new Set<string>();
  const merged = [...guestCards, ...accountCards].filter((card) => {
    const identity = card.id || card.image || `${card.type}:${card.word}`;
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });

  try {
    const encoded = JSON.stringify(merged.map(normalizeLessonCard));
    const key = currentAccountKey(LESSON_TRAY_KEY)!;
    window.localStorage.setItem(key, encoded);
    if (window.localStorage.getItem(key) !== encoded || !canAccessAccountTray()) return accountCards;
    window.sessionStorage.removeItem(GUEST_LESSON_TRAY_KEY);
  } catch (error) {
    console.error("Could not adopt guest tray; the guest cards were kept:", error);
    return accountCards;
  }
  try {
    window.dispatchEvent(new Event("lesson-tray-updated"));
  } catch {}
  return merged;
}

export function readLastSavedTray() {
  return canAccessAccountTray() ? readCardArray(currentAccountKey(LAST_SAVED_TRAY_KEY)!) : [];
}

export function writeLastSavedTray(cards: LessonCard[]) {
  if (!canAccessAccountTray()) return;
  writeCardArray(currentAccountKey(LAST_SAVED_TRAY_KEY)!, cards);
}

export function getEditingLessonSetId() {
  if (!canAccessAccountTray()) return null;
  return window.localStorage.getItem(currentAccountKey(EDITING_LESSON_SET_ID_KEY)!);
}

export function setEditingLessonSetId(lessonId: string | null) {
  if (!canAccessAccountTray()) return;

  if (!lessonId) {
    window.localStorage.removeItem(currentAccountKey(EDITING_LESSON_SET_ID_KEY)!);
    return;
  }

  window.localStorage.setItem(currentAccountKey(EDITING_LESSON_SET_ID_KEY)!, lessonId);
}

// Editing is explicit and tab-local; the saved lesson identity remains separate.
export function setFlashcardEditIntent(lessonId: string | null) {
  if (!isBrowser() || !tabOwner) return;
  try {
    const key = `classendo-flashcard-edit:${encodeURIComponent(tabOwner)}`;
    if (lessonId) window.sessionStorage.setItem(key, lessonId);
    else window.sessionStorage.removeItem(key);
  } catch { /* Editing can still be opened again from My Lessons. */ }
}
export function getFlashcardEditIntent() {
  if (!isBrowser() || !tabOwner) return null;
  try { return window.sessionStorage.getItem(`classendo-flashcard-edit:${encodeURIComponent(tabOwner)}`); }
  catch { return null; }
}
