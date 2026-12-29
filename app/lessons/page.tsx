"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { customGameUrl } from "@/lib/games/topics";
import type { LessonToolRecommendation } from "@/lib/lesson-plans/types";
import PageHeader from "@/components/navigation/PageHeader";
import PlanSettings, { planSummary } from "@/components/lessons/PlanSettings";
import PlanWorkspace from "@/components/lessons/PlanWorkspace";
import { useAuth } from "@/components/AuthProvider";
import { loadLessonsWithAccessFromServer } from "@/lib/lessons/repository";
import { findTopicForCards } from "@/lib/games/topics";
import { LessonCard, LessonRecord } from "@/lib/lessons/types";
import { subscribeToLessonTray, writeLessonTray, writeLastSavedTray, setEditingLessonSetId, setLessonSourceTopic } from "@/lib/lessons/tray";
import {
  DEFAULT_LESSON_PLAN_PREFERENCES,
  EMPTY_LESSON_PLAN_DRAFT,
  LessonLevel,
  LessonPlanDraft,
  LessonPlanPreferences,
} from "@/lib/lesson-plans/types";
import { lessonPlanStorageKey, parseLessonPlanDraft, stageSchedule } from "@/lib/lesson-plans/draft-storage";
import { buildLessonPlanDraft } from "@/lib/lesson-plans/generate";
import { lessonMaterials } from "@/lib/lesson-plans/materials";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { LessonSelectionError, suggestActivityReplacement } from "@/lib/lesson-plans/engine";

function guestLessonId(cards: LessonCard[]) {
  const signature = cards.map((card) => `${card.id}:${card.word}:${card.image ?? ""}`).join("|");
  let hash = 2166136261;
  for (let index = 0; index < signature.length; index += 1) {
    hash ^= signature.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `guest-session-${(hash >>> 0).toString(36)}`;
}

function createGuestLesson(cards: LessonCard[]): LessonRecord {
  return {
    id: guestLessonId(cards),
    name: "My Guest Lesson",
    cards,
  };
}

export default function LessonsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [generationError, setGenerationError] = useState("");
  const [alternativeDurations, setAlternativeDurations] = useState<readonly number[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const billing = useBillingAccess();

  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<LessonPlanDraft>(EMPTY_LESSON_PLAN_DRAFT);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [undoDraft, setUndoDraft] = useState<LessonPlanDraft | null>(null);
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const isGuest = !authLoading && !user;
  const storageKey = lessonPlanStorageKey(user?.id ?? null);
  const draftHydrated = hydratedKey === storageKey && !authLoading;
  const settings = draft.pendingPreferences ?? draft.preferences;
  const settingsLevel = draft.pendingLevel ?? draft.level;
  const settingsLessonId = draft.pendingLessonId ?? draft.selectedLessonId ?? (isGuest ? lessons[0]?.id : null) ?? null;

  useEffect(() => {
    if (authLoading) return;
    const storage = user?.id ? window.localStorage : window.sessionStorage;
    let next = EMPTY_LESSON_PLAN_DRAFT;
    try { next = parseLessonPlanDraft(storage.getItem(storageKey)); } catch { /* storage unavailable */ }
    setDraft(next);
    setUndoDraft(null);
    setPdfError("");
    setHydratedKey(storageKey);
  }, [authLoading, storageKey, user?.id]);

  useEffect(() => {
    if (authLoading) return;

    if (!user?.id) {
      const syncGuestLesson = (cards: LessonCard[]) => {
        setLessons(cards.length > 0 ? [createGuestLesson(cards)] : []);
      };
      const unsubscribe = subscribeToLessonTray(syncGuestLesson, "guest");
      setLoading(false);
      return unsubscribe;
    }

    let mounted = true;
    setLoading(true);

    loadLessonsWithAccessFromServer()
      .then((nextLessons) => {
        if (mounted) setLessons(nextLessons.filter((lesson) => !lesson.isLocked));
      })
      .catch((error) => {
        console.error("Failed to load lessons for lesson planning:", error);
        if (mounted) setLessons([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [authLoading, user?.id]);

  // Returning from the shared tray keeps the teacher's edited draft.
  useEffect(() => {
    if (authLoading || !draftHydrated || loading || user || !lessons[0] || !draft.stages.length) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("resume_tray_edit") !== "1") return;
    setDraft(current => ({ ...current, selectedLessonId: lessons[0].id }));
    url.searchParams.delete("resume_tray_edit");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [authLoading, draftHydrated, loading, user, lessons, draft.stages.length]);

  useEffect(() => {
    if (!draftHydrated || authLoading) return;
    try {
      (user?.id ? window.localStorage : window.sessionStorage).setItem(storageKey, JSON.stringify(draft));
    } catch { /* storage may be disabled */ }
  }, [authLoading, draft, draftHydrated, storageKey, user?.id]);

  const selectedLesson = useMemo(
    () => lessons.find((lesson) => lesson.id === draft.selectedLessonId) ?? null,
    [lessons, draft.selectedLessonId]
  );

  function replaceDraft(next: LessonPlanDraft, confirmGeneration = false) {
    if ((draft.manuallyEdited || (confirmGeneration && draft.stages.length > 0)) &&
        !window.confirm("Replace the current lesson plan? You can undo this change.")) return;
    if (next === draft) return;
    setUndoDraft(draft.stages.length || draft.manuallyEdited ? draft : null);
    setGenerationError("");
    setDraft(next);
  }

  function generatePlan() {
    const lesson = lessons.find(l => l.id === settingsLessonId);
    if (!lesson) return;
    setGenerationError("");
    setAlternativeDurations([]);
    let next: LessonPlanDraft;
    try {
      next = buildLessonPlanDraft(lesson, settingsLevel, draft.variant + 1, settings, {
        game: id => Boolean(user && billing.canAccessGame(id)),
        worksheet: id => Boolean(user && billing.canAccessWorksheetType(id as Parameters<typeof billing.canAccessWorksheetType>[0])),
        printable: Boolean(billing.access),
      });
    } catch (error) {
      if (!(error instanceof LessonSelectionError)) throw error;
      setGenerationError(error.message);
      setAlternativeDurations(error.alternativeDurations);
      return;
    }
    replaceDraft({ ...next, manuallyEdited: false }, true);
  }

  function changeLesson(id: string) {
    setGenerationError("");
    setDraft(current => ({ ...current, pendingLessonId: id,
      pendingPreferences: { ...(current.pendingPreferences ?? current.preferences),
        selectedCardIds: undefined, confirmedWords: [], stressContrastConfirmed: false } }));
  }

  function changeLevel(level: LessonLevel) {
    setGenerationError("");
    setDraft(current => ({ ...current, pendingLevel: level }));
  }

  function updateDraft<K extends keyof LessonPlanDraft>(key: K, value: LessonPlanDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value, manuallyEdited: true }));
  }

  function updatePreference<K extends keyof LessonPlanPreferences>(
    key: K,
    value: LessonPlanPreferences[K],
  ) {
    setGenerationError("");
    setDraft(current => {
      const nextPreferences = { ...(current.pendingPreferences ?? current.preferences), [key]: value,
        ...(key === "selectedCardIds" || key === "preferredActivityId" ? { stressContrastConfirmed: false } : {}),
        ...(key === "targetLanguage" || key === "confirmedExample" || key === "phonicsSound" || key === "substitutionModel" ? { confirmedWords: [] } : {})
      };
      if (!current.stages.length && !current.pendingPreferences) return { ...current, preferences: nextPreferences };
      return { ...current, pendingPreferences: nextPreferences };
    });
  }

  function updateStage(id: string, key: "title" | "teacherAction" | "studentAction" | "checkForUnderstanding" | "support" | "challenge", value: string) {
    setDraft(current => {
      const next = { ...current, manuallyEdited: true, stages: current.stages.map(stage => stage.id === id ? { ...stage, [key]: value } : stage) };
      return { ...next, schedule: stageSchedule(next) };
    });
  }

  function replaceActivity(id: string) {
    if (!selectedLesson) return;
    const old = draft.stages.find(stage => stage.id === id);
    if (!old) return;
    const candidate = suggestActivityReplacement(selectedLesson, draft.level, draft.variant, draft.preferences, {
      game: id => Boolean(user && billing.canAccessGame(id)),
      worksheet: id => Boolean(user && billing.canAccessWorksheetType(id as Parameters<typeof billing.canAccessWorksheetType>[0])),
      printable: Boolean(billing.access),
    }, old);
    if (candidate) {
      if (!window.confirm(`Replace this activity with “${candidate.title}”? You can undo.`)) return;
      setUndoDraft(draft);
      const next = { ...draft, manuallyEdited: true, stages: draft.stages.map(stage => stage.id === id ? { ...candidate, id: stage.id, time: stage.time } : stage) };
      const oldRequired = new Set(lessonMaterials(selectedLesson, draft.preferences, draft.stages).split("\n"));
      const newRequired = lessonMaterials(selectedLesson, draft.preferences, next.stages).split("\n");
      const kept = draft.materials.split("\n").filter(line => line && !oldRequired.has(line));
      const required = [...new Set([...newRequired, ...kept])];
      const tools = next.stages.flatMap(stage => stage.tool ? [stage.tool] : []);
      setDraft({ ...next, materials: required.join("\n"),
        recommendedTools: tools,
        recommendedGames: tools.filter(tool => tool.kind === "game").map(tool => tool.label).join(" · "),
        recommendedWorksheets: tools.filter(tool => tool.kind === "worksheet").map(tool => tool.label).join(" · "),
        schedule: stageSchedule(next) });
      return;
    }
    window.alert("No alternative is available for this activity with the current settings.");
  }

  function clearDraft() {
    setUndoDraft(draft);
    setDraft({ ...EMPTY_LESSON_PLAN_DRAFT, preferences: DEFAULT_LESSON_PLAN_PREFERENCES });
    setGenerationError("");
  }

  function openLessonInPrintables() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push("/printables?from=lessons");
  }

  function openLessonInFlashcards() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push(isGuest ? "/flashcards" : `/flashcards?lesson_set_id=${selectedLesson.id}`);
  }

  function openLessonInClassroom() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push("/flashcards/classroom?from=lessons");
  }

  function openResource(tool: LessonToolRecommendation) {
    if (!selectedLesson) return;
    if (tool.kind === "game" && (!user || !billing.canAccessGame(tool.id)) ||
        tool.kind === "worksheet" && (!user || !billing.canAccessWorksheetType(tool.id as Parameters<typeof billing.canAccessWorksheetType>[0]))) {
      setGenerationError("This resource is not available with your current access. Review your account options or generate a plan with available resources.");
      setAlternativeDurations([]);
      return;
    }
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (user) {
      writeLastSavedTray(selectedLesson.cards);
      setEditingLessonSetId(selectedLesson.id);
      setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null);
    }
    if (tool.kind === "game") router.push(customGameUrl(tool.id));
    else if (tool.kind === "worksheet") router.push("/worksheets?from=lessons");
  }

  async function exportLessonPlanPdf() {
    if (!selectedLesson || !draft.selectedLessonId) return;

    setPdfError("");
    setIsPdfExporting(true);
    try {
      const response = await fetch("/api/lesson-plans/export-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lesson: selectedLesson,
          draft,
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download =
        `${(draft.title || `${selectedLesson.name} Lesson Plan`)
          .trim()
          .replace(/[^a-z0-9]+/gi, "-")
          .replace(/^-+|-+$/g, "") || "lesson-plan"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setPdfError("The PDF could not be downloaded. Your draft is preserved. Please try again.");
      console.error("Failed to export lesson plan PDF:", error);
    } finally {
      setIsPdfExporting(false);
    }
  }

  if (!draftHydrated) return <p role="status">Loading lesson draft…</p>;

  const pending = Boolean(draft.pendingPreferences || draft.pendingLevel || draft.pendingLessonId);
  function discardSettings() {
    setGenerationError("");
    setDraft(current => ({ ...current, pendingPreferences: undefined, pendingLevel: undefined, pendingLessonId: undefined }));
  }

  return <div className="min-h-screen bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
    <PageHeader title="Lesson Plans" description="Plan classroom activities from your vocabulary and teaching goals."
      primaryItems={[{ label:"Classroom", href:"/flashcards/classroom", tone:"classroom" }]}
      secondaryItems={user ? [{label:"Flashcards",href:"/flashcards"},{label:"My Page",href:"/dashboard"},{label:"Community",href:"/teacher/community"}]
        : [{label:"Flashcards",href:"/flashcards"},{label:"Printables",href:"/printables"}]} />
    <main className="mx-auto grid max-w-7xl items-start gap-5 px-4 pb-24 pt-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:px-6">
      <aside className="rounded-2xl border border-[#d4e3cc] bg-[#edf5e8] p-4 shadow-sm lg:sticky lg:top-36">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#40533b]">Lesson settings</h2>
          <button type="button" className="rounded-lg border border-[#c5d8bd] bg-white px-3 py-2 text-sm font-semibold lg:hidden" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(!settingsOpen)}>{settingsOpen?"Close":"Open settings"}</button>
        </div>
        <div className={settingsOpen?"block":"hidden lg:block"}>
        <PlanSettings lessons={lessons} lessonId={settingsLessonId} onLesson={changeLesson}
          settings={settings} level={settingsLevel} onLevel={changeLevel} update={updatePreference}
          generate={()=>{generatePlan();}} loading={loading} canGenerate={!!settingsLessonId && !loading} guest={isGuest}/>
        </div>
      </aside>
      <section className="min-w-0 space-y-3">
        {pending && draft.stages.length > 0 && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>Settings changed. Generate a plan to apply them.</span>
          <button className="font-semibold underline" onClick={discardSettings}>Discard changes</button>
        </div>}
        {generationError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <strong>Check your settings.</strong> Your current plan is unchanged.
          <details className="mt-1"><summary className="cursor-pointer font-semibold">See guidance</summary>
            <p className="mt-1">{generationError.replace(/The bounded search may not cover every possible sequence\./g, "Other activity sequences may work.").replace(/\bC\d{2}\b/g, "activity")}</p>
          </details>
          {alternativeDurations.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-2"><span>Try a verified length</span>
            {alternativeDurations.map(n=><button key={n} className="rounded-lg border border-amber-300 bg-white px-2 py-1 font-semibold" onClick={()=>{updatePreference("durationMinutes",n as LessonPlanPreferences["durationMinutes"]);setAlternativeDurations([]);}}>{n} min</button>)}
          </div>}
        </div>}
        <PlanWorkspace draft={draft} lesson={selectedLesson} guest={isGuest} update={updateDraft}
          updateStage={updateStage} replaceActivity={replaceActivity} summary={planSummary(draft.preferences,draft.level)}
          exportPdf={exportLessonPlanPdf} exporting={isPdfExporting} pdfError={pdfError}
          undo={undoDraft ? () => {setDraft(undoDraft);setUndoDraft(null);setGenerationError("");} : undefined}
          openFlashcards={openLessonInFlashcards} openClassroom={openLessonInClassroom} openPrintables={openLessonInPrintables} openResource={openResource}
          clear={clearDraft}/>
      </section>
    </main>
  </div>;
}
