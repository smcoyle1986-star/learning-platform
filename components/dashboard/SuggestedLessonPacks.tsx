"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PreviewTeachingPath } from "@/components/shared/PreviewTeachingActions";
import DashboardPreviewModal from "@/components/dashboard/DashboardPreviewModal";
import SaveLessonDialogs from "@/components/flashcards/SaveLessonDialogs";
import { trackAnalyticsEvent } from "@/lib/analytics/client";
import { findTopicForCards, GAME_TOPICS, getGameTopic, type GameTopic } from "@/lib/games/topics";
import { orderedSuggestedTopics, visibleSuggestedTopics } from "@/lib/games/suggested-topics";
import { LessonNameConflictError, loadLessonsWithAccessFromServer, saveLessonFromClient } from "@/lib/lessons/repository";
import { readLessonTray, setEditingLessonSetId, setLessonSourceTopic, writeLastSavedTray, writeLessonTray } from "@/lib/lessons/tray";
import type { LessonRecord } from "@/lib/lessons/types";
import { supabase } from "@/lib/supabase/client";

const FEATURED = ["animals", "transportation", "daily-routines"].map((id) => getGameTopic(id)).filter((topic): topic is GameTopic => Boolean(topic));
const TOPICS = [...FEATURED, ...GAME_TOPICS.filter((topic) => !FEATURED.some((featured) => featured.id === topic.id))];
const packName = (topic: GameTopic) => `${topic.title} lesson`;
const mappingKey = (userId: string) => `classendo-saved-topic-lessons:${userId}`;
function readMapping(userId: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(mappingKey(userId)) ?? "{}"); } catch { return {}; }
}
function remember(userId: string, topicId: string, lessonId: string) {
  try { localStorage.setItem(mappingKey(userId), JSON.stringify({ ...readMapping(userId), [topicId]: lessonId })); } catch { /* Saving the lesson has already succeeded. */ }
}
function selection(topic: GameTopic, category: string) {
  void trackAnalyticsEvent({ eventType: "lesson_pack_viewed", itemKey: topic.id, itemLabel: topic.title.replace(/[^\p{L}\p{N}\s'&_-]/gu, ""), category });
}

export default function SuggestedLessonPacks({ userId, empty, onSaved, onTeach }: {
  userId: string; empty: boolean; onSaved: (lesson: LessonRecord) => Promise<void>; onTeach: (lesson: LessonRecord) => Promise<void>;
}) {
  const router = useRouter();
  const [owned, setOwned] = useState<LessonRecord[] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<GameTopic | null>(null);
  const [saveTopic, setSaveTopic] = useState<GameTopic | null>(null);
  const [lessonName, setLessonName] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [suggestionOffset, setSuggestionOffset] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    loadLessonsWithAccessFromServer().then((lessons) => { if (active) { setOwned(lessons); setMapping(readMapping(userId)); } })
      .catch(() => { if (active) setError("We couldn't check your saved lessons. Please refresh and try again."); });
    return () => { active = false; };
  }, [userId]);
  function match(topic: GameTopic) {
    const byId = owned?.find((lesson) => lesson.id === mapping[topic.id]);
    const byContent = owned?.find((lesson) => findTopicForCards(lesson.cards)?.id === topic.id);
    const byName = owned?.find((lesson) => lesson.name.trim().toLocaleLowerCase() === packName(topic).toLocaleLowerCase());
    return byId ?? byContent ?? byName;
  }
  function openSave(topic: GameTopic) {
    setPreview(null);
    setLessonName(packName(topic));
    setIsPublic(false);
    setSaveError("");
    setSaveTopic(topic);
  }
  async function save(topic: GameTopic, options?: { name: string; isPublic: boolean; folderId?: string | null }) {
    if (!owned || saving.current) return;
    const name = options?.name.trim() ?? packName(topic);
    if (!name) { setSaveError("Lesson name is required."); return; }
    saving.current = true; setPending(topic.id); setError(""); setSaveError(""); selection(topic, "save_selected");
    try {
      const lesson = await saveLessonFromClient(supabase, { userId, name, folderId: options?.folderId, isPublic: options?.isPublic ?? false, cards: topic.cards });
      remember(userId, topic.id, lesson.id); setMapping((current) => ({ ...current, [topic.id]: lesson.id }));
      setOwned((current) => [...(current ?? []), lesson]);
      void trackAnalyticsEvent({ eventType: "lesson_pack_downloaded", itemKey: topic.id, itemLabel: topic.title.replace(/[^\p{L}\p{N}\s'&_-]/gu, ""), category: owned.length === 0 ? "first_direct_save" : "direct_save" });
      setSaveTopic(null);
      void onSaved(lesson).catch(() => setError("Saved successfully. Refresh the dashboard to see your lesson."));
    } catch (cause) {
      if (options) {
        setSaveError(cause instanceof LessonNameConflictError ? "A lesson with this name already exists. Choose a different name." : cause instanceof Error ? cause.message : "Could not save this lesson. Please try again.");
      } else if (cause instanceof LessonNameConflictError && cause.existingLessonId) {
        try {
          const lessons = await loadLessonsWithAccessFromServer(); setOwned(lessons);
          const existing = lessons.find((lesson) => lesson.id === cause.existingLessonId);
          if (existing) setError(`You already have a lesson named “${existing.name}”. Open it in My Page.`);
          else setError("A lesson with this name already exists. Find it in My Page.");
        } catch { setError("A lesson with this name already exists. Refresh to open it."); }
      } else setError(cause instanceof Error ? cause.message : "Could not save this lesson. Please try again.");
    } finally { saving.current = false; setPending(null); }
  }
  function customise(topic: GameTopic) {
    selection(topic, "customise_selected");
    const current = readLessonTray();
    if (current.length && findTopicForCards(current)?.id !== topic.id && !window.confirm(`Replace the ${current.length} cards in your tray with ${topic.title}? Your saved lessons will not change.`)) return;
    if (findTopicForCards(current)?.id !== topic.id) {
      writeLessonTray(topic.cards); writeLastSavedTray([]); setEditingLessonSetId(null);
    }
    setLessonSourceTopic(topic.id); router.push("/flashcards");
  }
  const availableTopics = owned ? orderedSuggestedTopics(TOPICS, owned, mapping) : [];
  const visibleTopics = visibleSuggestedTopics(availableTopics, suggestionOffset);

  return <section aria-labelledby="suggested-packs" className={empty ? "rounded-3xl bg-[#f5f3e9] p-5 sm:p-7" : "rounded-3xl border border-[#e5e7dc] bg-[#faf9f3] p-5 sm:p-6"}>
    <div className="mb-5"><h2 id="suggested-packs" className="text-xl font-semibold">{empty ? "Start with a ready-to-teach lesson" : "More lessons to try"}</h2>
      <p className="mt-1 text-sm text-[var(--color-text-muted)]">{empty ? "Save a lesson once, then return to teach it whenever you need it." : "Save a topic or make it your own."}</p></div>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!owned && !error ? <p className="text-sm text-[var(--color-text-muted)]">Loading suggestions…</p> : null}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visibleTopics.map((topic) => {
      const existing = match(topic);
      const savedDate = existing?.createdAt ? new Date(existing.createdAt) : null;
      const savedLabel = savedDate && !Number.isNaN(savedDate.getTime())
        ? `Saved on ${savedDate.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
        : "Saved date unavailable";
      return <article key={topic.id} className="flex flex-col rounded-2xl border border-[#e3e6da] bg-white p-4 shadow-sm">
        <div className="mb-3 flex gap-2" aria-hidden="true">{topic.cards.slice(0, 3).map((card) => <div key={card.id} className="h-16 w-16 overflow-hidden rounded-xl bg-[#f5f3e9]">{card.image && card.image !== "/placeholder.png" ? <img src={card.image} alt="" className="h-full w-full object-contain" /> : <span className="flex h-full items-center justify-center px-1 text-center text-xs text-[#65705f]">{card.word}</span>}</div>)}</div>
        <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-semibold"><button type="button" className="group inline-flex items-center gap-2 text-left cursor-pointer hover:text-blue-700" onClick={() => { selection(topic, "preview_selected"); setPreview(topic); }}><span className="group-hover:underline underline-offset-4">{topic.title}</span><span className="text-[10px] font-medium uppercase tracking-[0.14em] text-blue-600 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">Preview</span></button></h3>
        {existing ? <span tabIndex={0} aria-label={savedLabel} className="group/saved relative inline-flex shrink-0 cursor-help rounded-full bg-[#e8f2e2] px-2.5 py-1 text-xs font-semibold text-[#496b3e]">
          Saved
          <span role="tooltip" className="pointer-events-none absolute bottom-full right-0 z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-[#2f3a2f] px-3 py-2 text-xs font-normal text-white shadow-md group-hover/saved:block group-focus/saved:block">{savedLabel}</span>
        </span> : null}</div>
        <p className="mb-4 text-sm text-[var(--color-text-muted)]">{topic.cards.length} vocabulary cards</p>
        <div className="mt-auto flex flex-wrap gap-2">{existing ? <button type="button" className="btn btn-primary" onClick={() => void onTeach(existing)} disabled={existing.isLocked}>{existing.isLocked ? "Lesson locked" : "Open saved lesson"}</button> : <button type="button" className="btn btn-primary" disabled={!owned || Boolean(pending)} onClick={() => openSave(topic)}>{pending === topic.id ? "Saving…" : "Save to My Page"}</button>}
          <button type="button" className="btn btn-secondary" onClick={() => { selection(topic, "preview_selected"); setPreview(topic); }}>Preview</button>
          <button type="button" className="btn btn-secondary" onClick={() => customise(topic)}>Customise</button></div>
        {existing && <p className="mt-2 text-xs text-[var(--color-text-muted)]">Your lesson: {existing.name}</p>}
      </article>;
    })}</div>
    {availableTopics.length > 3 ? <div className="mt-4 flex justify-end gap-2" aria-label="Browse suggested lessons"><button type="button" className="btn btn-secondary" onClick={() => setSuggestionOffset((value) => value - 3)}>Previous</button><button type="button" className="btn btn-secondary" onClick={() => setSuggestionOffset((value) => value + 3)}>More lessons</button></div> : null}
    <DashboardPreviewModal
      lesson={preview ? { id: preview.id, name: preview.title, cards: preview.cards } : null}
      onClose={() => setPreview(null)}
      onPrepare={() => {
        if (!preview || match(preview)?.isLocked) return;
        writeLessonTray(preview.cards);
        writeLastSavedTray(match(preview)?.cards ?? []);
        setEditingLessonSetId(match(preview)?.id ?? null);
        setLessonSourceTopic(preview.id);
      }}
      onTeach={preview && !match(preview)?.isLocked ? (path: PreviewTeachingPath) => {
        writeLessonTray(preview.cards);
        writeLastSavedTray(match(preview)?.cards ?? []);
        setEditingLessonSetId(match(preview)?.id ?? null);
        setLessonSourceTopic(preview.id);
        router.push(path === "/flashcards/classroom?from=preview" ? "/flashcards/classroom?from=dashboard" : path);
      } : undefined}
      onSave={preview ? () => { const existing = match(preview); if (existing) { setPreview(null); void onTeach(existing); } else openSave(preview); } : undefined}
      saveLabel={preview && match(preview) ? "Open saved lesson" : "Save now"}
      saveDisabled={!owned || Boolean(pending) || Boolean(preview && match(preview)?.isLocked)}
    />
    <SaveLessonDialogs
      showSaveModal={Boolean(saveTopic)} lessonName={lessonName} lessonCardCount={saveTopic?.cards.length ?? 0} lessonCards={saveTopic?.cards ?? []}
      isPublic={isPublic} isSaving={Boolean(pending)} nameError={saveError}
      onLessonNameChange={(value) => { setLessonName(value); setSaveError(""); }} onTogglePublic={() => setIsPublic((value) => !value)}
      onCancelSave={() => { if (!pending) setSaveTopic(null); }}
      onSaveLesson={folderId => { if (saveTopic) void save(saveTopic, { name: lessonName, isPublic, folderId }); }}
      showReplaceConfirm={false} onCancelReplace={() => {}} onReplaceLesson={() => {}}
      showSaveLimitModal={false} onCloseSaveLimitModal={() => {}} onGoDashboardToDelete={() => {}}
      onUpgradeFromLimit={() => router.push("/upgrade")} onReturnToFlashcards={() => {}}
      showSaveSuccessModal={false} onCloseSaveSuccessModal={() => {}} onGoDashboardAfterSave={() => {}}
      onGoClassroomAfterSave={() => {}} onReturnToFlashcardsAfterSave={() => {}}
    />
    {empty && <p className="mt-5 text-sm">Prefer to start from scratch? <a href="/flashcards" className="font-semibold underline underline-offset-4">Build your own lesson</a></p>}
  </section>;
}
