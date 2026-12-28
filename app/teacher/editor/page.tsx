'use client';

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import PageHeader from "@/components/navigation/PageHeader";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import SaveLessonDialogs from "@/components/flashcards/SaveLessonDialogs";
import EditorCardRow from "@/components/teacher/editor/EditorCardRow";
import { supabase } from "@/lib/supabase/client";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import {
  findExistingLessonIdByName,
  LessonNameConflictError,
  loadLessonById,
  loadLessonMetadata,
  saveLessonFromClient,
} from "@/lib/lessons/repository";
import {
  getEditingLessonSetId,
  lessonCardsEqual,
  normalizeLessonCard,
  readLastSavedTray,
  readLessonTray,
  setEditingLessonSetId as persistEditingLessonSetId,
  writeLastSavedTray,
  writeLessonTray,
} from "@/lib/lessons/tray";
import { LessonCard } from "@/lib/lessons/types";

/**
 * Teacher Lesson Tray Editor (updated)
 *
 * - Save modal wording + Public/Private toggle now match Flashcards page.
 * - New lessons default to public; toggle lets user make them private.
 * - When editing an existing lesson_set (detected via URL or localStorage keys),
 *   the modal preloads the lesson name and is_public flag so edits preserve visibility.
 *
 * No other UI or flows were changed beyond adding the toggle and wiring it to saves/updates.
 */

const areCardsEqual = lessonCardsEqual;

export default function TeacherLessonTrayEditor() {
  const { user, loading: authLoading } = useAuth();
  const [trayCards, setTrayCards] = useState<LessonCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedTrayOwner, setLoadedTrayOwner] = useState<string | null>(null);

  // Save modal & name state (mirrors Flashcards)
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [lessonName, setLessonName] = useState("");
  const [nameError, setNameError] = useState("");
  const [showReplaceConfirm, setShowReplaceConfirm] = useState(false);
  const [existingLessonId, setExistingLessonId] = useState<string | null>(null);
  const [showSaveLimitModal, setShowSaveLimitModal] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // NEW: Editing mode detection (lesson_set id passed when Dashboard -> Edit)
  const [editingLessonSetId, setEditingLessonSetId] = useState<string | null>(null);

  // NEW: public/private toggle state for Save modal (default true)
  const [isPublic, setIsPublic] = useState<boolean>(false);

  // Unsaved change tracking
  const [lastSavedTray, setLastSavedTray] = useState<LessonCard[]>([]);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    // If we detected an editingLessonSetId, load its name + is_public so the modal preloads correctly
    if (!editingLessonSetId) return;
    (async () => {
      try {
        const data = await loadLessonMetadata(supabase, editingLessonSetId);
        if (data?.name) {
          setLessonName(data.name);
          setIsPublic(Boolean(data.is_public ?? false));
        }
      } catch (e) {
        console.error("Failed to load lesson_set metadata for editing:", e);
      }
    })();
  }, [editingLessonSetId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setTrayCards([]); setLastSavedTray([]); setEditingLessonSetId(null); setLoadedTrayOwner(null); setLoading(false); return; }
    let active = true;

    const initializeEditor = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const idFromQuery =
          params.get("lesson_set_id") ||
          params.get("lessonSetId") ||
          params.get("id") ||
          getEditingLessonSetId();
        if (active) setEditingLessonSetId(idFromQuery);

        let nextTray = readLessonTray();
        if (idFromQuery && (getEditingLessonSetId() !== idFromQuery || nextTray.length === 0)) {
          const { data: owned, error } = await supabase.from("lesson_sets").select("id").eq("id", idFromQuery).eq("user_id", user.id).maybeSingle();
          if (error || !owned) throw new Error("Lesson not found or does not belong to this account.");
          const savedLesson = await loadLessonById(supabase, idFromQuery);
          if (!savedLesson) throw new Error("Could not load the saved lesson.");
          if (!active) return;
          nextTray = savedLesson.cards;
          writeLastSavedTray(nextTray);
          persistEditingLessonSetId(idFromQuery);
        }
        if (!active) return;

        // Only a confirmed saved snapshot is a saved-state baseline.
        const baseline = idFromQuery ? readLastSavedTray() : [];
        setTrayCards(nextTray);
        setLastSavedTray(baseline);
        setLoadedTrayOwner(user.id);
        if (nextTray.length > 0) {
          writeLessonTray(nextTray);
        }
      } catch (err) {
        console.error("Failed to load lesson tray:", err);
        if (active) {
          setTrayCards(readLessonTray());
          setLastSavedTray(readLastSavedTray());
          setEditingLessonSetId(getEditingLessonSetId());
          setLoadedTrayOwner(user.id);
          setNameError("Could not open that saved lesson. Your current tray was preserved.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void initializeEditor();
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  useEffect(() => {
    const syncTrayFromStorage = () => {
      try {
        const nextTray = readLessonTray();
        const nextSavedTray = readLastSavedTray();
        setEditingLessonSetId(getEditingLessonSetId());
        setTrayCards((current) => (areCardsEqual(current, nextTray) ? current : nextTray));
        setLastSavedTray((current) =>
          areCardsEqual(current, nextSavedTray) ? current : nextSavedTray
        );
      } catch (err) {
        console.error("Failed to refresh lesson tray:", err);
      }
    };

    window.addEventListener("focus", syncTrayFromStorage);
    window.addEventListener("storage", syncTrayFromStorage);
    window.addEventListener("lesson-tray-updated", syncTrayFromStorage);

    return () => {
      window.removeEventListener("focus", syncTrayFromStorage);
      window.removeEventListener("storage", syncTrayFromStorage);
      window.removeEventListener("lesson-tray-updated", syncTrayFromStorage);
    };
  }, []);

  // persist lesson tray to localStorage so other pages can pick it up
  useEffect(() => {
    if (loading || !user || loadedTrayOwner !== user.id) return;
    writeLessonTray(trayCards);
  }, [loading, trayCards, user, loadedTrayOwner]);

  // track unsaved changes similar to Flashcards (visual only; no blocking)
  useEffect(() => {
    setHasUnsavedChanges(!editingLessonSetId || !areCardsEqual(trayCards, lastSavedTray));
  }, [trayCards, lastSavedTray, editingLessonSetId]);

  // navigation without guard (no popup)
  function navigateDirect(href: string) {
    // Use same style as Flashcards for navigation (direct location change)
    window.location.href = href;
  }

  // Editor handlers
  function updateCardWord(id: string, value: string) {
    setTrayCards((prev) =>
      prev.map((card) => (card.id === id ? { ...card, word: value } : card))
    );
  }

  /* -------------------------------
     Save logic (copied/adapted from Flashcards)
     ------------------------------- */

  async function handleSaveLesson(saveAsCopy = false, folderId?: string | null) {
    if (isSaving) return;
    setNameError("");
    if (!lessonName.trim()) {
      setNameError("Lesson name is required");
      return;
    }

    setIsSaving(true);
    try {
      // Ensure user is authenticated
      const { data, error: userErr } = await supabase.auth.getUser();
      const user = data?.user ?? null;

      if (userErr || !user) {
        setNameError("You must be signed in to save lessons");
        return;
      }

      const trimmedName = lessonName.trim();
      if (!editingLessonSetId || saveAsCopy) {
        const existingId = await findExistingLessonIdByName(supabase, user.id, trimmedName);
        if (existingId) {
          if (saveAsCopy && existingId === editingLessonSetId) { setNameError("Choose a different name for your copy."); return; }
          setExistingLessonId(existingId);
          setShowReplaceConfirm(true);
          return;
        }
      }

      const savedLesson = await saveLessonFromClient(supabase, {
        folderId,
        lessonId: saveAsCopy ? null : editingLessonSetId,
        userId: user.id,
        name: trimmedName,
        isPublic,
        cards: trayCards,
      });

      applySavedLessonState(savedLesson);
      setShowSavedIndicator(true);
      setTimeout(() => setShowSavedIndicator(false), 2000);

      finishSave();
      setShowSaveSuccessModal(true);
    } catch (err: unknown) {
      if (err instanceof LessonNameConflictError) {
        if (err.existingLessonId) {
          setExistingLessonId(err.existingLessonId);
          setShowReplaceConfirm(true);
        } else {
          setNameError("A lesson with this name already exists. Choose a different name.");
        }
        return;
      }
      if (isDashboardSaveLimitError(err)) {
        setShowSaveModal(false);
        setNameError("");
        setShowSaveLimitModal(true);
        return;
      }
      console.error("Save failed:", err);
      setNameError(err instanceof Error ? err.message : "Save failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  // Replace existing lesson flow (same as Flashcards) but includes is_public update
  async function replaceLesson(folderId?: string | null) {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (!existingLessonId) {
        setShowReplaceConfirm(false);
        return;
      }

      const { data, error: userErr } = await supabase.auth.getUser();
      const user = data?.user ?? null;
      if (userErr || !user) {
        setNameError("You must be signed in to replace lessons");
        return;
      }

      const savedLesson = await saveLessonFromClient(supabase, {
        folderId,
        lessonId: existingLessonId,
        userId: user.id,
        name: lessonName.trim(),
        isPublic,
        cards: trayCards,
      });

      setShowReplaceConfirm(false);
      setExistingLessonId(null);

      applySavedLessonState(savedLesson);
      setShowSavedIndicator(true);
      setTimeout(() => setShowSavedIndicator(false), 2000);

      finishSave();
      setShowSaveSuccessModal(true);
    } catch (err: unknown) {
      if (isDashboardSaveLimitError(err)) {
        setShowReplaceConfirm(false);
        setNameError("");
        setShowSaveLimitModal(true);
        return;
      }
      console.error("Replace failed:", err);
      setNameError(err instanceof Error ? err.message : "Replace failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function isDashboardSaveLimitError(error: unknown) {
    const message = String((error as { message?: string } | null)?.message ?? "").toLowerCase();
    return /free accounts can save up to \d+ (dashboard resources|saved resources(?: in my (?:lessons|page))?|lesson sets|worksheets)/.test(message);
  }

  function applySavedLessonState(savedLesson: { id: string; name: string; cards: LessonCard[]; isPublic?: boolean }) {
    const persistedCards = savedLesson.cards.map((savedCard, index) => {
      const editedCard = trayCards[index];
      const preservedImage = savedCard.image
        ?? savedCard.back
        ?? editedCard?.image
        ?? editedCard?.back
        ?? null;

      return normalizeLessonCard({
        ...editedCard,
        ...savedCard,
        word: savedCard.word || editedCard?.word || "",
        image: preservedImage,
        back: savedCard.back ?? preservedImage,
        type: savedCard.type ?? editedCard?.type,
      });
    });

    setTrayCards(persistedCards);
    setLastSavedTray(persistedCards);
    writeLessonTray(persistedCards);
    writeLastSavedTray(persistedCards);
    setEditingLessonSetId(savedLesson.id);
    persistEditingLessonSetId(savedLesson.id);
    setLessonName(savedLesson.name);
    setIsPublic(Boolean(savedLesson.isPublic ?? false));
  }

  function finishSave() {
    setNameError("");
    setShowSaveModal(false);
    setShowReplaceConfirm(false);
  }

  // UI helper to format labels — preserve original case, only replace underscores with spaces

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
        <PageHeader
          title="Edit Cards"
          description={PAGE_CONTENT.editor.description}
          primaryItems={[
            { label: "Classroom", href: "/flashcards/classroom", tone: "classroom" },
          ]}
          secondaryItems={[
            { label: "My Page", href: "/dashboard" },
            { label: "Printables", href: "/printables" },
            { label: "Worksheets", href: "/worksheets" },
            { label: "Lesson Plans", href: "/lessons" },
            { label: "Games", href: "/games" },
          ]}
        />

        <main className="max-w-7xl mx-auto px-6 pt-12 pb-32">
          <p>Loading lesson tray…</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
      <PageHeader
        title="Edit Cards"
        description={PAGE_CONTENT.editor.description}
        primaryItems={[
          { label: "Classroom", onClick: () => navigateDirect("/flashcards/classroom"), tone: "classroom" },
        ]}
        secondaryItems={[
          { label: "My Page", onClick: () => navigateDirect("/dashboard") },
          { label: "Printables", onClick: () => navigateDirect("/printables") },
          { label: "Worksheets", onClick: () => navigateDirect("/worksheets") },
          { label: "Lesson Plans", onClick: () => navigateDirect("/lessons") },
          { label: "Games", onClick: () => navigateDirect("/games") },
        ]}
      />

      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 pt-4">
        {trayCards.length > 0 && <button onClick={() => setShowSaveModal(true)} className="btn btn-primary px-4 py-2">Save card edits</button>}
        {showSavedIndicator && <span className="text-sm text-green-600">Saved!</span>}
        <span className="text-sm text-gray-500">{!editingLessonSetId ? "Not saved yet" : hasUnsavedChanges ? "Unsaved changes" : "All changes saved"}</span>
      </div>

      {/* Main editable list */}
      <main className="max-w-7xl mx-auto px-6 pt-10 pb-32">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Edit Lesson Tray Cards</h1>
          <p className="text-sm text-gray-600 mt-1">Edit the front/back text for each card. Click Save to keep the set in My Page.</p>
          <p className="text-xs text-gray-500 mt-2">
            Use this lesson card editor to update vocabulary, phrases, and classroom flashcards for future lessons, printable activities, worksheet creation, and interactive teaching games.
          </p>
        </div>

        {trayCards.length === 0 ? (
          <div className="p-6 bg-white rounded shadow-sm">
            <p className="text-gray-700">No cards in the lesson tray. Add cards from Flashcards to edit them here.</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => navigateDirect("/dashboard")} className="btn btn-primary px-3 py-2">
                Go to My Page
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            {trayCards.map((card, idx) => (
              <EditorCardRow
                key={card.id}
                card={card}
                index={idx}
                    imageUrl={resolveLessonImageUrl(card.image ?? card.image_id ?? card.back)}
                onWordChange={updateCardWord}
                onReset={(id) => {
                  const saved = lastSavedTray.find((entry) => entry.id === id);
                  if (!saved) return;

                  setTrayCards((prev) =>
                    prev.map((entry) => (entry.id === id ? saved : entry))
                  );
                }}
              />
            ))}
          </div>
        )}
      </main>

      <SaveLessonDialogs
        showSaveModal={showSaveModal}
        lessonName={lessonName}
        lessonCardCount={trayCards.length}
        lessonCards={trayCards}
        isPublic={isPublic}
        isSaving={isSaving}
        nameError={nameError}
        onLessonNameChange={setLessonName}
        onTogglePublic={() => setIsPublic((value) => !value)}
        onCancelSave={() => {
          setNameError("");
          setShowSaveModal(false);
        }}
        editingLessonId={editingLessonSetId}
        onSaveLesson={folderId => void handleSaveLesson(false, folderId)}
        onSaveCopy={editingLessonSetId ? folderId => void handleSaveLesson(true, folderId) : undefined}
        showReplaceConfirm={showReplaceConfirm}
        onCancelReplace={() => setShowReplaceConfirm(false)}
        onReplaceLesson={replaceLesson}
        showSaveLimitModal={showSaveLimitModal}
        onCloseSaveLimitModal={() => setShowSaveLimitModal(false)}
        onGoDashboardToDelete={() => {
          setShowSaveLimitModal(false);
          navigateDirect("/dashboard");
        }}
        onUpgradeFromLimit={() => {
          setShowSaveLimitModal(false);
          navigateDirect("/upgrade");
        }}
        onReturnToFlashcards={() => setShowSaveLimitModal(false)}
        showSaveSuccessModal={showSaveSuccessModal}
        onCloseSaveSuccessModal={() => setShowSaveSuccessModal(false)}
        onGoDashboardAfterSave={() => {
          setShowSaveSuccessModal(false);
          navigateDirect("/dashboard");
        }}
        onGoClassroomAfterSave={() => {
          setShowSaveSuccessModal(false);
          writeLessonTray(trayCards);
          navigateDirect("/flashcards/classroom?from=editor");
        }}
        onReturnToFlashcardsAfterSave={() => setShowSaveSuccessModal(false)}
      />
    </div>
  );
}
