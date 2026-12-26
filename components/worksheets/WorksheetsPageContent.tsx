"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/components/navigation/PageHeader";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import { ResourcePreviewToolbar, ResourceOutputButtons, resourceEditorStyles as editor } from "@/components/resources/ResourceEditor";
import WorksheetOptionsPanel from "@/components/worksheets/WorksheetOptionsPanel";
import WorksheetPreview from "@/components/worksheets/WorksheetPreview";
import LockedWorksheetPreview from "@/components/worksheets/LockedWorksheetPreview";
import SaveWorksheetDialogs from "@/components/worksheets/SaveWorksheetDialogs";
import WorksheetHelpModal from "@/components/worksheets/WorksheetHelpModal";
import { useAuth } from "@/components/AuthProvider";
import PremiumPreviewOverlay from "@/components/billing/PremiumPreviewOverlay";
import { supabase } from "@/lib/supabase/client";
import { LessonCard } from "@/lib/lessons/types";
import { readLessonTray, subscribeToLessonTray, writeLessonTray } from "@/lib/lessons/tray";
import { buildWorksheetPrintHtml, openWorksheetPrintWindow } from "@/lib/worksheets/export";
import { generateCrosswordLayout } from "@/lib/worksheets/crossword";
import { generateWordsearchLayout } from "@/lib/worksheets/wordsearch";
import { loadWorksheetById, saveWorksheetFromClient } from "@/lib/worksheets/repository";
import { scrambleSentenceLine } from "@/lib/worksheets/scramble";
import {
  buildWorksheetDraft,
  DEFAULT_WORKSHEET_DRAFT,
  formatWorksheetWord,
  WORKSHEET_TYPES,
  WorksheetDraft,
  WorksheetType,
} from "@/lib/worksheets/types";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { recordWorksheetCreation } from "@/lib/activation/client";
import { getFeaturedWeeklyWorksheetType } from "@/lib/billing/featured";
import { hydrateCreatorLessonCards } from "@/lib/creator/client";
import { DemoTutorial } from "@/components/demo/DemoTutorial";
import { ANIMALS_DEMO_CARDS } from "@/lib/demo/animals";
import { hasAnalyticsConsent } from "@/lib/privacy/consent";

function buildReadingLinesFromCards(nextCards: LessonCard[]) {
  if (nextCards.length === 0) {
    return Array.from({ length: 8 }, () => "");
  }

  return nextCards.map((card) => formatWorksheetWord(card.word));
}

function buildWritingLinesFromCards(nextCards: LessonCard[]) {
  if (nextCards.length === 0) {
    return Array.from({ length: 8 }, () => "");
  }

  return nextCards.map((card) => formatWorksheetWord(card.word));
}

type WorksheetsPageContentProps = {
  forceDemo?: boolean;
  showDemoCompletion?: boolean;
};

export default function WorksheetsPageContent({
  forceDemo = false,
  showDemoCompletion: shouldShowDemoCompletion = true,
}: WorksheetsPageContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDemo = forceDemo || searchParams.get("demo") === "animals";
  const showDemoCompletion = forceDemo
    ? shouldShowDemoCompletion
    : searchParams.get("demo_complete") !== "1";
  const { user, loading: authLoading } = useAuth();
  const { access, canAccessWorksheetType } = useBillingAccess();
  const featuredWorksheetTypeId = access?.featuredWorksheetType ?? getFeaturedWeeklyWorksheetType();

  const [cards, setCards] = useState<LessonCard[]>(() => isDemo ? ANIMALS_DEMO_CARDS : []);
  const [draft, setDraft] = useState<WorksheetDraft>(() => isDemo ? {
    ...buildWorksheetDraft("bullseye"),
    title: "Animals Bullseye",
    instructions: "Say the animal, drop a token, and score points for your team.",
    bullseyeImageMode: "image",
    shuffleSeed: 20260906,
  } : DEFAULT_WORKSHEET_DRAFT);
  const [worksheetId, setWorksheetId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [worksheetName, setWorksheetName] = useState("");
  const [worksheetIsPublic, setWorksheetIsPublic] = useState(true);
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showSaveLimitModal, setShowSaveLimitModal] = useState(false);
  const [showSaveSuccessModal, setShowSaveSuccessModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [showDemoCompletionModal, setShowDemoCompletionModal] = useState(isDemo && showDemoCompletion);
  const [showDemoWorksheetHelp, setShowDemoWorksheetHelp] = useState(false);

  // Save the current worksheet before opening Flashcards. The return URL never
  // reloads a saved worksheet over the newly edited tray.
  useEffect(() => {
    if (!user?.id || isDemo) return;
    const key = `classendo-worksheet-return:${encodeURIComponent(user.id)}`;
    const preserve = (event: Event) => {
      const detail = (event as CustomEvent<{ saved: boolean }>).detail;
      try {
        const value = JSON.stringify({ draft, worksheetId, worksheetName, worksheetIsPublic });
        sessionStorage.setItem(key, value);
        detail.saved = sessionStorage.getItem(key) === value;
      } catch { detail.saved = false; }
    };
    window.addEventListener("classendo:preserve-worksheet", preserve);
    return () => window.removeEventListener("classendo:preserve-worksheet", preserve);
  }, [user?.id, isDemo, draft, worksheetId, worksheetName, worksheetIsPublic]);

  useEffect(() => {
    if (authLoading || !user?.id || isDemo || searchParams.get("resume_tray_edit") !== "1") return;
    const key = `classendo-worksheet-return:${encodeURIComponent(user.id)}`;
    const frame = requestAnimationFrame(() => {
      try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return;
        const saved = JSON.parse(raw) as { draft?: WorksheetDraft; worksheetId?: string | null; worksheetName?: string; worksheetIsPublic?: boolean };
        if (!saved.draft || typeof saved.draft !== "object") return;
        setDraft(saved.draft);
        setWorksheetId(typeof saved.worksheetId === "string" ? saved.worksheetId : null);
        setWorksheetName(typeof saved.worksheetName === "string" ? saved.worksheetName : "");
        setWorksheetIsPublic(Boolean(saved.worksheetIsPublic));
        sessionStorage.removeItem(key);
        const url = new URL(window.location.href);
        url.searchParams.delete("resume_tray_edit");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      } catch { /* Keep the saved snapshot for recovery. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [authLoading, user?.id, isDemo, searchParams]);

  useEffect(() => {
    if (isDemo) {
      setCards(ANIMALS_DEMO_CARDS);
      setDraft({
        ...buildWorksheetDraft("bullseye"),
        title: "Animals Bullseye",
        instructions: "Say the animal, drop a token, and score points for your team.",
        bullseyeImageMode: "image",
        shuffleSeed: 20260906,
      });
      return;
    }
    setCards(readLessonTray());
    return subscribeToLessonTray((nextCards) => {
      setCards(nextCards);
    });
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) return;
    const communityWorksheetId = searchParams.get("community_worksheet_id");
    const existingWorksheetId = searchParams.get("worksheet_id") ?? communityWorksheetId;
    if (!existingWorksheetId) return;

    let mounted = true;
    loadWorksheetById(supabase, existingWorksheetId)
      .then(async (worksheet) => {
        if (!mounted) return;
        const hydratedCards = await hydrateCreatorLessonCards(worksheet.cards);
        if (!mounted) return;
        const readingLines =
          worksheet.draft.type === "reading"
            ? worksheet.draft.readingLines?.length
              ? worksheet.draft.readingLines
              : buildReadingLinesFromCards(hydratedCards)
            : worksheet.draft.readingLines ?? [];
        const writingLines =
          worksheet.draft.type === "writing"
            ? worksheet.draft.writingLines?.length
              ? worksheet.draft.writingLines
              : buildWritingLinesFromCards(hydratedCards)
            : worksheet.draft.writingLines ?? [];
        // Community resources open as templates. Saving creates an owned copy
        // instead of attempting to update the public source worksheet.
        setWorksheetId(communityWorksheetId ? null : worksheet.id);
        setWorksheetName(worksheet.name);
        setWorksheetIsPublic(communityWorksheetId ? false : worksheet.isPublic);
        setDraft({
          ...DEFAULT_WORKSHEET_DRAFT,
          ...worksheet.draft,
          questionBuilderPrompts: worksheet.draft.questionBuilderPrompts ?? [],
          readingLines,
          writingLines,
          sentenceScrambleLines: worksheet.draft.sentenceScrambleLines ?? [],
        });
        setCards(hydratedCards);
        writeLessonTray(hydratedCards);
      })
      .catch((error) => {
        console.error("Failed to load worksheet:", error);
      });

    return () => {
      mounted = false;
    };
  }, [isDemo, searchParams]);

  const selectedType = useMemo(
    () => WORKSHEET_TYPES.find((item) => item.id === draft.type) ?? null,
    [draft.type]
  );
  const featuredWorksheetType = useMemo(
    () => WORKSHEET_TYPES.find((item) => item.id === featuredWorksheetTypeId) ?? WORKSHEET_TYPES[0],
    [featuredWorksheetTypeId]
  );
  const activeWorksheetLocked =
    !isDemo && Boolean(selectedType && access && !canAccessWorksheetType(selectedType.id));
  const isQuestionBuilder = draft.type === "questions";
  const worksheetCards = cards;
  const questionBuilderCanRemove = isQuestionBuilder && (draft.questionBuilderPrompts?.length ?? 0) > cards.length;
  const questionBuilderRemoveReason = isQuestionBuilder
    ? "You can only remove a question after the worksheet has more image rows than the lesson tray."
    : "";

  const crosswordFitSummary = useMemo(() => {
    if (draft.type !== "crossword") return null;
    const layout = generateCrosswordLayout(cards, draft.difficulty, draft.shuffleSeed);
    if (!layout) return null;
    if (layout.placedWordCount >= cards.length) return null;

    return {
      placed: layout.placedWordCount,
      total: cards.length,
      missing: cards.length - layout.placedWordCount,
    };
  }, [cards, draft.difficulty, draft.shuffleSeed, draft.type]);

  const wordsearchFitSummary = useMemo(() => {
    if (draft.type !== "wordsearch") return null;
    const layout = generateWordsearchLayout(cards, draft.difficulty, draft.shuffleSeed, {
      fillRandomLetters: draft.wordsearchAddRandomLetters,
    });
    if (layout.unusedCards.length === 0) return null;

    return {
      placed: layout.placements.length,
      total: cards.length,
      missing: layout.unusedCards.length,
    };
  }, [cards, draft.difficulty, draft.shuffleSeed, draft.type, draft.wordsearchAddRandomLetters]);

  function selectWorksheetType(type: WorksheetType) {
    const nextDraft = buildWorksheetDraft(type);
    if (type === "reading") {
      nextDraft.readingLines = buildReadingLinesFromCards(cards);
    }
    if (type === "writing") {
      nextDraft.writingLines = buildWritingLinesFromCards(cards);
    }
    setDraft(nextDraft);
    setWorksheetName(nextDraft.title);
    if (!isDemo && user && access && canAccessWorksheetType(type) && cards.length) {
      void recordWorksheetCreation(type, cards).catch(() => {});
    }
  }

  function updateDraft<K extends keyof WorksheetDraft>(key: K, value: WorksheetDraft[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "bullseyeVersion" && current.type === "bullseye") {
        next.instructions =
          value === "around-the-world"
            ? "Land on every segment and be the first team to reach the bullseye."
            : "Score points by landing on the wedges. The bullseye is worth 8 points.";
      }
      return next;
    });
  }

  function updateQuestionPrompts(nextPrompts: string[]) {
    setDraft((current) => ({
      ...current,
      questionBuilderPrompts: nextPrompts,
    }));
  }

  function updateReadingLines(nextLines: string[]) {
    setDraft((current) => ({
      ...current,
      readingLines: nextLines,
    }));
  }

  function updateWritingLines(nextLines: string[]) {
    setDraft((current) => ({
      ...current,
      writingLines: nextLines,
    }));
  }

  function updateSentenceScrambleLines(nextLines: string[]) {
    setDraft((current) => ({
      ...current,
      sentenceScrambleLines: nextLines,
    }));
  }

  function scrambleSentenceWorksheet() {
    setDraft((current) => ({
      ...current,
      sentenceScrambleLines: (current.sentenceScrambleLines.length ? current.sentenceScrambleLines : buildReadingLinesFromCards(cards)).map((line, index) =>
        scrambleSentenceLine(line, current.sentenceScrambleLevel, Date.now() + index * 97)
      ),
      shuffleSeed: Date.now(),
    }));
  }

  function addQuestionPrompt() {
    setDraft((current) => ({
      ...current,
      questionBuilderPrompts: [
        ...(current.questionBuilderPrompts?.length ? current.questionBuilderPrompts : []),
        "",
      ],
    }));
  }

  function removeQuestionPrompt() {
    setDraft((current) => {
      const nextPrompts = [...(current.questionBuilderPrompts ?? [])];
      if (nextPrompts.length === 0) return current;
      nextPrompts.pop();
      return {
        ...current,
        questionBuilderPrompts: nextPrompts,
      };
    });
  }

  async function handleSaveWorksheet() {
    if (!user?.id) {
      setSaveError("You must be signed in to save worksheets.");
      return;
    }
    if (!draft.type) {
      setSaveError("Choose a worksheet type first.");
      return;
    }
    if (!worksheetName.trim()) {
      setSaveError("Worksheet name is required.");
      return;
    }

    setIsSaving(true);
    setSaveError("");
    try {
      const saved = await saveWorksheetFromClient(supabase, {
        worksheetId,
        userId: user.id,
        name: worksheetName.trim(),
        worksheetType: draft.type,
        isPublic: worksheetIsPublic,
        cards: worksheetCards,
        draft: {
          ...draft,
          title: worksheetName.trim(),
        },
      });
      setWorksheetId(saved.id);
      setWorksheetName(saved.name);
      setWorksheetIsPublic(saved.isPublic);
      setDraft(saved.draft);
      setShowSaveModal(false);
      setShowSaveSuccessModal(true);
    } catch (error: unknown) {
      console.error("Failed to save worksheet:", error);
      const message = error instanceof Error ? error.message : "Failed to save worksheet.";
      if (/upgrade to premium|free accounts can save/i.test(message)) {
        setShowSaveModal(false);
        setSaveError("");
        setShowSaveLimitModal(true);
      } else {
        setSaveError(message);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleExportPdf() {
    setIsExporting(true);
    const activeDraft = {
      ...draft,
      title: worksheetName.trim() || draft.title || "Worksheet",
    };
    try {
      const response = await fetch("/api/worksheets/export-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cards: worksheetCards,
          draft: activeDraft,
          includeTeacherCopy: false,
          analyticsConsent: navigator.doNotTrack !== "1" && hasAnalyticsConsent(),
          analyticsEventId: globalThis.crypto?.randomUUID?.() ?? null,
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${(worksheetName.trim() || activeDraft.title || "worksheet")
        .trim()
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-+|-+$/g, "") || "worksheet"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("Failed to export worksheet PDF:", error);
    } finally {
      setIsExporting(false);
    }
  }

  async function handlePrintNow() {
    setIsPrinting(true);
    const html = await buildWorksheetPrintHtml(worksheetCards, {
      ...draft,
      title: worksheetName.trim() || draft.title || "Worksheet",
    }, {
      includeTeacherCopy: false,
      previewMode: false,
    });
    openWorksheetPrintWindow(
      html,
      "Popup blocked. Allow popups for this site to print the worksheet.",
      () => setIsPrinting(false)
    );
  }

  return (
    <div className="min-h-full bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
      <PageHeader
        title={isDemo ? "Animals Demo: Bullseye" : "Worksheets"}
        description={isDemo ? "The same eight lesson cards are now a ready-to-print speaking activity." : PAGE_CONTENT.worksheets.description}
        sticky={false}
        showMoreLessonTools={!isDemo}
        showPrimaryLabel={!isDemo}
        primaryItems={[
          isDemo
            ? { label: "Return to homepage", href: "/landing", tone: "classroom" }
            : { label: "Classroom", href: "/flashcards/classroom", tone: "classroom" },
        ]}
        secondaryItems={[
          { label: "Flashcards", href: "/flashcards" },
          { label: "My Page", href: "/dashboard" },
          { label: "Community", href: "/teacher/community" },
        ]}
      />

      <main className="mx-auto w-full max-w-7xl space-y-3 px-3 py-3 sm:px-6">
        {isDemo ? (
          <div className="rounded-2xl border border-[#d8e7d1] bg-[#f1f7ed] px-4 py-3 text-sm text-[#4f6944]">
            <span className="font-bold">Animals demo · Step 3 of 3.</span> This is a preview only. It uses its own cards and does not change your lesson tray.
          </div>
        ) : null}
        {!isDemo && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d7e5d0] bg-[#f1f7ed] px-4 py-3">
            <div>
              <div className="text-xs font-bold text-[#526d44]">Weekly free worksheet</div>
              <p className="text-sm text-[#35463a]">
                <strong>{featuredWorksheetType.label}</strong> · {featuredWorksheetType.description}
              </p>
            </div>
            {!user ? (
              <Link href="/signup?next=%2Fflashcards" className="btn btn-primary px-4 py-2 text-sm">Create a free account</Link>
            ) : cards.length === 0 ? (
              <button onClick={() => router.push("/flashcards")} className="btn btn-primary px-4 py-2 text-sm">Add cards to begin</button>
            ) : (
              <button onClick={() => selectWorksheetType(featuredWorksheetType.id)} className="btn btn-primary px-4 py-2 text-sm">Use {featuredWorksheetType.label}</button>
            )}
          </section>
        )}
        {isDemo && <p className="text-sm text-[var(--color-text-muted)]">The demo uses its own sample cards.</p>}
        {!isDemo && <section aria-label="Worksheet type" className={editor.types}>
          {WORKSHEET_TYPES.map((item) => {
            const selected = selectedType?.id === item.id;
            const weekly = !access?.isPremium && featuredWorksheetType.id === item.id;
            const premium = Boolean(access && !access.isPremium && !weekly);
            return <button key={item.id} type="button" disabled={!item.available}
              aria-pressed={selected} title={item.description}
              onClick={() => item.available && selectWorksheetType(item.id)}
              className={`${editor.pill} ${weekly ? editor.weekly : ""}`}>
              {item.label}
              {weekly && <span className={editor.badge}>Weekly free</span>}
              {premium && <span className={editor.premium}>Premium</span>}
              {!item.available && <span className={editor.premium}>Soon</span>}
            </button>;
          })}
        </section>}

        <div className={activeWorksheetLocked ? "min-w-0" : editor.workspace}>
          <aside className={activeWorksheetLocked ? "hidden" : editor.settings}>
            {selectedType && !activeWorksheetLocked && !isDemo && access && !access.isPremium ? (
              <div className="rounded-2xl border bg-white p-4 text-sm text-[var(--color-text-muted)] shadow-sm">
                Advanced worksheet controls are part of Premium. Free accounts can still use the featured weekly worksheet with its default layout.
              </div>
            ) : selectedType ? (
                <WorksheetOptionsPanel
                  key={selectedType.id}
                  worksheetType={selectedType}
                  draft={draft}
                  onUpdate={updateDraft}
                  onQuestionPromptsAdd={addQuestionPrompt}
                  onQuestionPromptsRemove={removeQuestionPrompt}
                onSentenceScramble={scrambleSentenceWorksheet}
                questionBuilderCanRemove={questionBuilderCanRemove}
                questionBuilderRemoveReason={questionBuilderRemoveReason}
                crosswordFitSummary={crosswordFitSummary}
                wordsearchFitSummary={wordsearchFitSummary}
              />
            ) : (
              <div className="rounded-2xl border bg-white p-4 text-sm text-[var(--color-text-muted)] shadow-sm">
                Select a worksheet type to see its editing options here.
              </div>
            )}
          </aside>

          <section className={editor.preview}>
            {activeWorksheetLocked && selectedType ? (
              <div className="grid min-h-[78vh] min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,370px)]">
                <LockedWorksheetPreview
                  cards={cards}
                  draft={{ ...draft, title: worksheetName || draft.title }}
                />
                <PremiumPreviewOverlay
                  variant="inline"
                  title="This worksheet is locked on the Free plan"
                  description={`You can preview ${selectedType.label} here. Click the worksheet thumbnail to enlarge it. Upgrade to Premium to unlock this worksheet type, every worksheet style, and the full builder controls.`}
                  secondaryHref="/flashcards"
                  secondaryLabel="Return to Flashcards"
                />
              </div>
            ) : (
              <div>
                <ResourcePreviewToolbar>
                  {!isDemo && <button
                    onClick={() => setShowSaveModal(true)}
                    disabled={activeWorksheetLocked || !draft.type || (!isQuestionBuilder && cards.length === 0)}
                    className="btn btn-secondary px-4 py-2 text-sm disabled:opacity-50"
                  >Save Worksheet</button>}
                  <ResourceOutputButtons onExport={handleExportPdf} onPrint={handlePrintNow}
                    exporting={isExporting} printing={isPrinting}
                    disabled={activeWorksheetLocked || !draft.type || (!isQuestionBuilder && cards.length === 0)} />
                </ResourcePreviewToolbar>
                <WorksheetPreview
                  cards={cards}
                  draft={{ ...draft, title: worksheetName || draft.title }}
                  onQuestionPromptsChange={updateQuestionPrompts}
                  onReadingLinesChange={updateReadingLines}
                  onWritingLinesChange={updateWritingLines}
                  onSentenceScrambleLinesChange={updateSentenceScrambleLines}
                  className={editor.worksheetViewport}
                />
              </div>
            )}
          </section>
        </div>
      </main>

      <SaveWorksheetDialogs
        showSaveModal={showSaveModal}
        worksheetName={worksheetName}
        worksheetTypeLabel={selectedType?.label ?? "worksheet"}
        isPublic={worksheetIsPublic}
        isSaving={isSaving}
        saveError={saveError}
        onNameChange={setWorksheetName}
        onTogglePublic={() => setWorksheetIsPublic((value) => !value)}
        onCancelSave={() => { setSaveError(""); setShowSaveModal(false); }}
        onSave={handleSaveWorksheet}
        showSaveLimitModal={showSaveLimitModal}
        onCloseSaveLimit={() => setShowSaveLimitModal(false)}
        onManageDashboard={() => { window.location.href = "/dashboard#saved-worksheets"; }}
        onUpgrade={() => { window.location.href = "/upgrade"; }}
        showSuccessModal={showSaveSuccessModal}
        onCloseSuccess={() => setShowSaveSuccessModal(false)}
        onOpenDashboard={() => { window.location.href = `/dashboard?worksheet_id=${encodeURIComponent(worksheetId ?? "")}`; }}
      />
      {selectedType && !activeWorksheetLocked && !isDemo ? <WorksheetHelpModal worksheetType={selectedType} /> : null}
      {selectedType && isDemo && showDemoWorksheetHelp ? <WorksheetHelpModal worksheetType={selectedType} forceOpen /> : null}
      {isDemo && showDemoCompletionModal ? (
        <DemoTutorial
          title="Your Animals lesson is now a Bullseye activity"
          description="Bullseye turns the same vocabulary into a speaking game: learners say the animal, drop a token, and score points. Classendo also includes matching, word searches, writing, crosswords, and more when you build your own lesson."
          nextHref="/landing"
          nextLabel="Return to homepage"
          onClose={() => { setShowDemoCompletionModal(false); setShowDemoWorksheetHelp(true); }}
        />
      ) : null}
    </div>
  );
}
