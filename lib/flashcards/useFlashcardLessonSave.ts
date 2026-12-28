"use client";

import { useEffect, useState } from "react";
import { SupabaseClient, User } from "@supabase/supabase-js";

import {
  findExistingLessonIdByName,
  LessonNameConflictError,
  loadLessonMetadata,
  saveLessonFromClient,
} from "@/lib/lessons/repository";
import { lessonCardsEqual, setEditingLessonSetId as persistEditingLessonSetId, writeLastSavedTray } from "@/lib/lessons/tray";
import { LessonCard } from "@/lib/lessons/types";

export function useFlashcardLessonSave(params: {
  supabase: SupabaseClient;
  user: User | null;
  lessonTray: LessonCard[];
  editMode: boolean;
  onMissingLesson: () => void;
}) {
  const { supabase, user, lessonTray, editMode, onMissingLesson } = params;

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [lessonName, setLessonName] = useState("");
  const [nameError, setNameError] = useState("");
  const [showReplaceConfirm, setShowReplaceConfirm] = useState(false);
  const [existingLessonId, setExistingLessonId] = useState<string | null>(null);
  const [showSaveLimitModal, setShowSaveLimitModal] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingLessonSetId, setEditingLessonSetId] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [lastSavedTray, setLastSavedTray] = useState<LessonCard[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    if (showSaveModal && !editingLessonSetId) {
      setIsPublic(false);
    }
  }, [showSaveModal, editingLessonSetId]);

  useEffect(() => {
    const hasChanges = !editingLessonSetId || !lessonCardsEqual(lessonTray, lastSavedTray);

    setHasUnsavedChanges(hasChanges);
  }, [lessonTray, lastSavedTray, editingLessonSetId]);

  useEffect(() => {
    if (!editingLessonSetId) return;

    let active = true;
    (async () => {
      try {
        const data = await loadLessonMetadata(supabase, editingLessonSetId);
        if (!active) return;
        if (!data) { setEditingLessonSetId(null); setLastSavedTray([]); onMissingLesson(); return; }
        if (data.name) {
          setLessonName(data.name);
          setIsPublic(Boolean(data.is_public ?? false));
        }
      } catch (error) {
        console.error("Failed to load lesson_set name/is_public for editing:", error);
      }
    })();
    return () => { active = false; };
  }, [editingLessonSetId, supabase, onMissingLesson]);

  function markSaved(lessonId: string) {
    setEditingLessonSetId(lessonId);
    persistEditingLessonSetId(lessonId);
    setLastSavedTray([...lessonTray]);
    writeLastSavedTray(lessonTray);
    setShowSavedIndicator(true);
    setTimeout(() => setShowSavedIndicator(false), 2000);
  }

  function finishSave() {
    setNameError("");
    setExistingLessonId(null);
    setShowSaveModal(false);
  }

  function isDashboardSaveLimitError(error: unknown) {
    const message = String((error as { message?: string } | null)?.message ?? "").toLowerCase();
    return /free accounts can save up to \d+ (dashboard resources|saved resources(?: in my (?:lessons|page))?|lesson sets|worksheets)/.test(message);
  }

  function getErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Save failed. Please try again.";
  }

  async function handleSaveLesson(saveAsCopy = false, folderId?: string | null) {
    if (isSaving) return;
    if (!lessonName.trim()) {
      setNameError("Lesson name is required");
      return;
    }

    setIsSaving(true);
    try {
      if (!user) {
        setNameError("You must be signed in to save lessons");
        return;
      }

      const trimmedName = lessonName.trim();

      const updateId = editMode && !saveAsCopy ? editingLessonSetId : null;
      if (updateId && !(await loadLessonMetadata(supabase, updateId))) {
        setEditingLessonSetId(null);
        setLastSavedTray([]);
        onMissingLesson();
        setNameError("The original lesson was deleted. Save this selection as a new lesson.");
        return;
      }
      if (!updateId) {
        const existingId = await findExistingLessonIdByName(supabase, user.id, trimmedName);
        if (existingId) {
          if (saveAsCopy && existingId === editingLessonSetId) { setNameError("Choose a different name for your copy."); return; }
          setExistingLessonId(existingId);
          setShowReplaceConfirm(true);
          return;
        }
      }

      const saved = await saveLessonFromClient(supabase, {
        folderId,
        lessonId: updateId,
        userId: user.id,
        name: trimmedName,
        isPublic,
        cards: lessonTray,
      });

      markSaved(saved.id);
      finishSave();
      setShowSaveSuccessModal(true);
    } catch (error: unknown) {
      if (error instanceof LessonNameConflictError) {
        if (error.existingLessonId) {
          setExistingLessonId(error.existingLessonId);
          setShowReplaceConfirm(true);
        } else {
          setNameError("A lesson with this name already exists. Choose a different name.");
        }
        return;
      }
      if (isDashboardSaveLimitError(error)) {
        setShowSaveModal(false);
        setNameError("");
        setShowSaveLimitModal(true);
        return;
      }
      console.error("Save failed:", error);
      setNameError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function replaceLesson(folderId?: string | null) {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (!existingLessonId) {
        setShowReplaceConfirm(false);
        return;
      }

      if (!user) {
        setNameError("You must be signed in to replace lessons");
        return;
      }

      const saved = await saveLessonFromClient(supabase, {
        folderId,
        lessonId: existingLessonId,
        userId: user.id,
        name: lessonName.trim(),
        isPublic,
        cards: lessonTray,
      });

      setShowReplaceConfirm(false);
      setExistingLessonId(null);
      markSaved(saved.id);
      finishSave();
      setShowSaveSuccessModal(true);
    } catch (error: unknown) {
      if (isDashboardSaveLimitError(error)) {
        setShowReplaceConfirm(false);
        setNameError("");
        setShowSaveLimitModal(true);
        return;
      }
      console.error("Replace failed:", error);
      setNameError(error instanceof Error ? error.message : "Replace failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return {
    showSaveModal,
    setShowSaveModal,
    lessonName,
    setLessonName,
    nameError,
    showReplaceConfirm,
    setShowReplaceConfirm,
    showSaveLimitModal,
    setShowSaveLimitModal,
    showSaveSuccessModal,
    setShowSaveSuccessModal,
    showSavedIndicator,
    isSaving,
    editingLessonSetId,
    setEditingLessonSetId,
    isPublic,
    setIsPublic,
    lastSavedTray,
    setLastSavedTray,
    hasUnsavedChanges,
    handleSaveLesson,
    replaceLesson,
  };
}
