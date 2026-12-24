"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PageHeader from "@/components/navigation/PageHeader";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import LessonTrayScroller from "@/components/shared/LessonTrayScroller";
import WorksheetOptionsPanel from "@/components/worksheets/WorksheetOptionsPanel";
import WorksheetPreview from "@/components/worksheets/WorksheetPreview";
import LockedWorksheetPreview from "@/components/worksheets/LockedWorksheetPreview";
import SaveWorksheetDialogs from "@/components/worksheets/SaveWorksheetDialogs";
import WorksheetHelpModal from "@/components/worksheets/WorksheetHelpModal";
import { useAuth } from "@/components/AuthProvider";
import PremiumPreviewOverlay from "@/components/billing/PremiumPreviewOverlay";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import { supabase } from "@/lib/supabase/client";
import { LessonCard } from "@/lib/lessons/types";
import { clearLessonTray, readLessonTray, subscribeToLessonTray, writeLessonTray } from "@/lib/lessons/tray";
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
  const isSentenceScramble = draft.type === "sentence-scramble";
  const worksheetCards = cards;
  const trayDescription = isQuestionBuilder
    ? "Question Builder lets you type directly into the worksheet preview."
    : draft.type === "writing"
      ? "Writing uses the lesson cards as word cues and lets teachers build handwriting practice lines."
    : isSentenceScramble
      ? "Sentence Scramble uses the lesson cards and lets you scramble each sentence row from the preview."
    : "Every card in this tray is used for worksheet generation.";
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

  function removeCard(id: string) {
    const nextCards = cards.filter((card) => card.id !== id);
    setCards(nextCards);
    if (nextCards.length > 0) writeLessonTray(nextCards);
    else clearLessonTray();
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

      <main className="mx-auto w-full max-w-7xl space-y-3 px-6 py-4">
        {isDemo ? (
          <div className="rounded-2xl border border-[#d8e7d1] bg-[#f1f7ed] px-4 py-3 text-sm text-[#4f6944]">
            <span className="font-bold">Animals demo · Step 3 of 3.</span> This is a preview only. It uses its own cards and does not change your lesson tray.
          </div>
        ) : null}
        {!isDemo ? (
          <section className="overflow-hidden rounded-[1.8rem] border border-[#d8e5ce] bg-[linear-gradient(135deg,#f4f9ef_0%,#ffffff_52%,#fff8e7_100%)] p-5 shadow-[0_16px_38px_rgba(88,133,72,0.12)] md:p-6">
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_190px] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#bdd4ac] bg-white px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#4d6e3d]">
                    Free with an account
                  </span>
                  <span className="text-sm font-semibold text-[#6d8160]">This week&apos;s featured worksheet</span>
                </div>
                <h2 className="mt-3 text-2xl font-black tracking-tight text-[var(--color-text-main)] md:text-3xl">Make a {featuredWorksheetType.label} worksheet free this week</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
                  {featuredWorksheetType.description} Add your own lesson cards first, then create and print this worksheet at no cost. The featured worksheet changes each week.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {!user ? (
                    <Link href="/signup?next=%2Fflashcards" className="btn btn-primary px-5 py-3 text-sm">Create a free account</Link>
                  ) : cards.length === 0 ? (
                    <button onClick={() => (window.location.href = "/flashcards")} className="btn btn-primary px-5 py-3 text-sm">Add cards to begin</button>
                  ) : (
                    <button onClick={() => selectWorksheetType(featuredWorksheetType.id)} className="btn btn-primary px-5 py-3 text-sm">Use {featuredWorksheetType.label}</button>
                  )}
                  <span className="text-xs font-medium text-[#667663]">1. Add cards · 2. Choose the worksheet · 3. Print or play</span>
                </div>
              </div>
              <div aria-label={`${featuredWorksheetType.label} worksheet preview`} className="mx-auto w-full max-w-[190px] rounded-2xl border border-[#dce6d6] bg-white p-3 shadow-[0_12px_28px_rgba(54,64,46,0.12)]">
                <div className="rounded-lg border border-[#dce8d5] bg-[#fbfcfa] p-3">
                  <div className="text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#5d7550]">Classendo worksheet</div>
                  <div className="mt-2 text-center text-sm font-black text-[#314031]">{featuredWorksheetType.label}</div>
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    {Array.from({ length: 9 }, (_, index) => <span key={index} className={`aspect-square rounded-md border ${index === 4 ? "border-[#bcd8ab] bg-[#e9f5df]" : "border-[#e1e6dc] bg-white"}`} />)}
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-[#dce8d5]" />
                  <div className="mt-1.5 h-1.5 w-4/5 rounded-full bg-[#e8eee4]" />
                </div>
              </div>
            </div>
          </section>
        ) : null}
        <section className="shrink-0 rounded-2xl border bg-white px-4 py-2 shadow-sm">
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Lesson Tray</h2>
              <p className="text-xs text-[var(--color-text-muted)]">{trayDescription}</p>
            </div>
            {!isDemo ? <button
              onClick={() => window.dispatchEvent(new Event("classendo:open-lesson-tray"))}
              className="btn btn-secondary shrink-0 px-3 py-1.5 text-sm"
            >
              Manage cards
            </button> : null}
          </div>

          <LessonTrayScroller className="pb-1" contentClassName="gap-2">
            {cards.length === 0 ? (
              <div className="rounded-xl border border-dashed px-4 py-3 text-sm text-[var(--color-text-muted)] text-center min-w-full">
                No cards in the lesson tray yet.
              </div>
            ) : (
              cards.map((card) => (
                <div
                  key={card.id}
                  className="relative shrink-0 w-[116px] rounded-xl border bg-[var(--color-bg-soft)] p-1.5 pr-6"
                >
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg overflow-hidden border bg-white shrink-0">
                      {resolveLessonImageUrl(card.image) ? (
                        <img
                          src={resolveLessonImageUrl(card.image)}
                          alt={formatWorksheetWord(card.word)}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="text-[11px] font-medium leading-tight line-clamp-2">
                      {formatWorksheetWord(card.word)}
                    </div>
                  </div>

                  {!isDemo ? <button
                    onClick={() => removeCard(card.id)}
                    className="absolute top-1 right-1 h-4.5 w-4.5 rounded-full bg-white border border-red-200 text-red-600 flex items-center justify-center text-[10px] hover:bg-red-50"
                    aria-label={`Remove ${formatWorksheetWord(card.word)}`}
                  >
                    x
                  </button> : null}
                </div>
              ))
            )}
          </LessonTrayScroller>
        </section>

        {!isDemo ? <section className="shrink-0">
          <LessonTrayScroller className="pb-1" contentClassName="gap-2">
            {WORKSHEET_TYPES.map((item) => {
              const isSelected = selectedType?.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => item.available && selectWorksheetType(item.id)}
                  disabled={!item.available}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    !access?.isPremium && featuredWorksheetTypeId === item.id
                      ? isSelected
                        ? "border-[#cfb25a] bg-[linear-gradient(135deg,#ffe7a8,#ffd46b)] text-[#744f0f] shadow-[0_16px_34px_rgba(190,160,74,0.26)] ring-2 ring-[#f2df99]/80"
                        : "border-[#d8c27e] bg-[linear-gradient(135deg,#fff8e2,#fff0b8)] text-[#8a6117] shadow-[0_12px_28px_rgba(190,160,74,0.18)] hover:-translate-y-0.5 hover:shadow-[0_18px_38px_rgba(190,160,74,0.24)]"
                      : isSelected
                      ? "bg-[var(--color-primary,#1d4ed8)] text-white border-[var(--color-primary,#1d4ed8)] shadow-sm"
                      : item.available
                        ? "bg-white text-[var(--color-text-main)] border-black/10 hover:bg-[var(--color-bg-soft)]"
                        : "bg-white/70 text-[var(--color-text-muted)] border-black/10 opacity-70 cursor-not-allowed"
                  }`}
                  title={item.description}
                >
                  <span>{item.label}</span>
                  {!access?.isPremium && featuredWorksheetTypeId === item.id ? (
                    <span className="ml-2 rounded-full border border-[#e1c97b] bg-white/70 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#9a6b14]">
                      Free with an account
                    </span>
                  ) : null}
                  {access && !access.isPremium && access.featuredWorksheetType !== item.id ? (
                    <span className="ml-2 text-[10px] font-medium opacity-80">Premium</span>
                  ) : null}
                  {!item.available ? <span className="ml-2 text-[10px] font-medium opacity-80">Soon</span> : null}
                </button>
              );
            })}
          </LessonTrayScroller>
        </section> : null}

        <div className="grid items-start grid-cols-12 gap-4">
          <aside className={`${activeWorksheetLocked ? "hidden" : "col-span-12 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4 lg:self-start"}`}>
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

          <section className={`${activeWorksheetLocked ? "col-span-12" : "col-span-12 lg:col-span-8 xl:col-span-9"} min-w-0`}>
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
                <div className="mb-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:justify-end">
                  {!isDemo ? <button
                      onClick={() => setShowSaveModal(true)}
                      disabled={activeWorksheetLocked || !draft.type || (!isQuestionBuilder && cards.length === 0)}
                      className="btn btn-primary px-4 py-2 text-sm disabled:opacity-50"
                    >
                      Save Worksheet
                    </button> : null}
                  <button
                    onClick={handleExportPdf}
                    disabled={activeWorksheetLocked || !draft.type || (!isQuestionBuilder && cards.length === 0) || isExporting}
                    className="btn btn-secondary bg-white px-4 py-2 text-sm disabled:opacity-50"
                  >
                    {isExporting ? "Exporting…" : "Export PDF"}
                  </button>
                  <button
                    onClick={handlePrintNow}
                    disabled={activeWorksheetLocked || !draft.type || (!isQuestionBuilder && cards.length === 0) || isPrinting}
                    className="btn btn-secondary bg-white px-4 py-2 text-sm disabled:opacity-50"
                  >
                    {isPrinting ? "Printing…" : "Print Now"}
                  </button>
                </div>
                <WorksheetPreview
                  cards={cards}
                  draft={{ ...draft, title: worksheetName || draft.title }}
                  onQuestionPromptsChange={updateQuestionPrompts}
                  onReadingLinesChange={updateReadingLines}
                  onWritingLinesChange={updateWritingLines}
                  onSentenceScrambleLinesChange={updateSentenceScrambleLines}
                  className="h-[78vh] min-h-[38rem]"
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
