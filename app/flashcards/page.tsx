"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Presentation } from "lucide-react";
import GameVocabularyReturn from "@/components/games/GameVocabularyReturn";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import PageHeader from "@/components/navigation/PageHeader";
import ActivationChecklist from "@/components/dashboard/ActivationChecklist";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import { supabase } from "@/lib/supabase/client";
import { loadLessonById } from "@/lib/lessons/repository";
// removed duplicate createClient import to avoid creating a second client that triggers refresh token errors
import { useAuth } from "@/components/AuthProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FlashcardSearchControls from "@/components/flashcards/FlashcardSearchControls";
import FlashcardResultsGrid from "@/components/flashcards/FlashcardResultsGrid";
import LessonTrayBar from "@/components/flashcards/LessonTrayBar";
import SaveLessonDialogs from "@/components/flashcards/SaveLessonDialogs";
import GuestFlashcardPrompt from "@/components/flashcards/GuestFlashcardPrompt";
import NewUserOnboarding from "@/components/flashcards/NewUserOnboarding";
import StarterLessonTopics from "@/components/flashcards/StarterLessonTopics";
import {
  GUEST_LESSON_TRAY_LIMIT,
  getEditingLessonSetId,
  hasUnclaimedLegacyTray,
  isCurrentAccountTrayStorageKey,
  recoverUnclaimedLegacyTray,
  readLastSavedTray,
  readLessonTray,
  setEditingLessonSetId as persistEditingLessonSetId,
  getFlashcardEditIntent,
  setFlashcardEditIntent,
  writeLastSavedTray,
  writeLessonTray,
} from "@/lib/lessons/tray";
import { LessonCard } from "@/lib/lessons/types";
import { clearPendingExitLesson, readPendingExitLesson } from "@/lib/lessons/exit-pending";
import {
  fetchSearchResults,
  getDisplayWord as getDisplayWordHelper,
  lemmaKey,
  loadImageVariants,
} from "@/lib/flashcards/catalog";
import { Card, TrayItem, WordType } from "@/lib/flashcards/types";
import { useFlashcardCarousel } from "@/lib/flashcards/useFlashcardCarousel";
import { useFlashcardLessonSave } from "@/lib/flashcards/useFlashcardLessonSave";
import { useLessonTrayInteractions } from "@/lib/flashcards/useLessonTrayInteractions";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import {
  creatorCardToFlashcard,
  hydrateCreatorLessonCards,
  listCreatorCards,
} from "@/lib/creator/client";

export default function FlashcardsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Card[]>([]);
  const [lessonTray, setLessonTray] = useState<TrayItem[]>([]);
  const [loadedTrayOwner, setLoadedTrayOwner] = useState<string | null>(null);
  const [lessonTrayReady, setLessonTrayReady] = useState(false);
  const [legacyTrayAvailable, setLegacyTrayAvailable] = useState(false);
  const [showLegacyRecovery, setShowLegacyRecovery] = useState(false);
  const [legacyRecoveryError, setLegacyRecoveryError] = useState("");
  const [isMyCards, setIsMyCards] = useState(false);
  const [creatorCards, setCreatorCards] = useState<Card[]>([]);
  const [guestPrompt, setGuestPrompt] = useState<"limit" | "save" | null>(null);
  const [shouldHighlightClassroom, setShouldHighlightClassroom] = useState(false);
  const [starterLessonName, setStarterLessonName] = useState<string | null>(null);
  const [pendingExitLesson, setPendingExitLesson] = useState(false);

  // NOTE: changed to preserve original case — only replace underscores with spaces.
  const formatWord = (word: string) => String(word ?? "").replace(/_/g, " ");

  const [activeWordType, setActiveWordType] = useState<WordType>("noun");

  const [activeTheme, setActiveTheme] = useState<string | null>(null);

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [imageVariants, setImageVariants] = useState<Record<string, import("@/lib/flashcards/types").FlashcardImageVariant[]>>({});
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [guideSelectionCount, setGuideSelectionCount] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const addToastTimeoutRef = useRef<number | null>(null);

  // useAuth from context (authentication requirement)
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const { access, canUsePremiumImageVariations } = useBillingAccess();
  const canUseCreator = Boolean(access?.isPremium);
  const isGuest = !authLoading && !user;

  const onMissingLesson = useCallback(() => {
    persistEditingLessonSetId(null);
    setFlashcardEditIntent(null);
    setEditMode(false);
  }, []);
  const {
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
    setLastSavedTray,
    hasUnsavedChanges,
    handleSaveLesson,
    replaceLesson,
  } = useFlashcardLessonSave({
    supabase,
    user,
    lessonTray: lessonTray as LessonCard[],
    editMode,
    onMissingLesson,
  });

  useEffect(() => {
    setLegacyTrayAvailable(Boolean(userId && !authLoading && hasUnclaimedLegacyTray()));
    setShowLegacyRecovery(false);
    setLegacyRecoveryError("");
  }, [authLoading, userId]);

  // A query may identify a saved lesson, but never attach an unrelated tray to it.
  useEffect(() => {
    if (authLoading || !user) { if (!authLoading) setEditingLessonSetId(null); return; }
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const queryId = params.get("lesson_set_id") || params.get("lessonSetId") || params.get("id");
    const storedId = getEditingLessonSetId();
    if (!queryId || queryId === storedId) {
      setEditingLessonSetId(storedId);
      setEditMode(Boolean(params.get("edit_lesson") === "1" && storedId && getFlashcardEditIntent() === storedId));
      return;
    }
    void (async () => {
      const { data, error } = await supabase.from("lesson_sets").select("id").eq("id", queryId).eq("user_id", user.id).maybeSingle();
      if (error || !data) return;
      const lesson = await loadLessonById(supabase, queryId);
      if (!active || !lesson) return;
      writeLessonTray(lesson.cards);
      writeLastSavedTray(lesson.cards);
      persistEditingLessonSetId(lesson.id);
      setLessonTray(lesson.cards as TrayItem[]);
      setLastSavedTray(lesson.cards);
      setEditingLessonSetId(lesson.id);
    })().catch((error) => console.error("Could not open saved lesson:", error));
    return () => { active = false; };
  }, [authLoading, setEditingLessonSetId, setLastSavedTray, user]);

  // --- popularity counts state (persisted in localStorage) ---
  const POP_KEY = "classendo-card-select-counts";
  const [cardCounts, setCardCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem(POP_KEY);
      if (raw) setCardCounts(JSON.parse(raw));
    } catch (e) {
      console.warn("Failed to load card counts:", e);
    }
  }, []);

  useEffect(() => {
    const storageKey = "classendo-classroom-cta-seen";

    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, "true");
      setShouldHighlightClassroom(true);
      const timeout = window.setTimeout(() => setShouldHighlightClassroom(false), 6800);
      return () => window.clearTimeout(timeout);
    } catch {
      setShouldHighlightClassroom(true);
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(POP_KEY, JSON.stringify(cardCounts));
    } catch (e) {
      /* ignore */
    }
  }, [cardCounts]);

  const {
    draggedIndex,
    dragOverIndex,
    trayItemRefs,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onTrayItemKeyDown,
  } = useLessonTrayInteractions({
    lessonTray,
    setLessonTray,
    removeFromLessonTray,
  });

  useEffect(() => {
    if (!isMyCards && activeWordType && activeTheme) {
      handleSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWordType, activeTheme, isMyCards]);

  useEffect(() => {
    if (authLoading) return;
    let mounted = true;
    const scope = user ? "account" : "guest";
    const storedTray = readLessonTray(scope) as TrayItem[];
    setLessonTray(storedTray);
    setLessonTrayReady(true);
    setLoadedTrayOwner(user?.id ?? "guest");
    void hydrateCreatorLessonCards(storedTray as LessonCard[]).then((hydrated) => {
      if (!mounted) return;
      const hydratedById = new Map(
        (hydrated as TrayItem[]).map((card) => [card.id, card])
      );
      setLessonTray((current) =>
        current.map((card) => hydratedById.get(card.id) ?? card)
      );
    });
    setLastSavedTray(user ? readLastSavedTray() as Card[] : []);
    return () => {
      mounted = false;
    };
  }, [authLoading, setLastSavedTray, user]);

  useEffect(() => {
    if (!user || !lessonTrayReady || new URLSearchParams(window.location.search).get("save_exit") !== "1") return;
    const cards = readPendingExitLesson();
    if (!cards?.length) return;
    const requestedName = new URLSearchParams(window.location.search).get("save_exit_name");
    if (requestedName) setLessonName(requestedName);
    const params = new URLSearchParams(window.location.search);
    const editId = getEditingLessonSetId();
    const explicitEdit = params.get("edit_lesson") === "1" && editId && getFlashcardEditIntent() === editId;
    if (!explicitEdit) setIsPublic(false);
    setPendingExitLesson(true);
    setLessonTray(cards as TrayItem[]);
    setShowSaveModal(true);
    params.delete("save_exit");
    params.delete("save_exit_name");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [user, lessonTrayReady, setIsPublic, setLessonName, setShowSaveModal]);

  useEffect(() => {
    if (!lessonTrayReady || authLoading || loadedTrayOwner !== (user?.id ?? "guest")) return;
    if (!pendingExitLesson) writeLessonTray(lessonTray as LessonCard[], user ? "account" : "guest");
  }, [authLoading, lessonTray, lessonTrayReady, loadedTrayOwner, pendingExitLesson, user]);

  useEffect(() => {
    if (showSaveSuccessModal && pendingExitLesson) {
      clearPendingExitLesson();
      setPendingExitLesson(false);
    }
  }, [showSaveSuccessModal, pendingExitLesson]);

  // Another tab may open a different saved lesson while this one remains mounted.
  useEffect(() => {
    if (!user || authLoading || loadedTrayOwner !== user.id) return;
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || !isCurrentAccountTrayStorageKey(event.key)) return;
      const next = readLessonTray() as TrayItem[];
      setLessonTray((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next);
      setLastSavedTray(readLastSavedTray());
      const nextId = getEditingLessonSetId();
      setEditingLessonSetId(nextId);
      setEditMode(Boolean(new URLSearchParams(window.location.search).get("edit_lesson") === "1" && nextId && getFlashcardEditIntent() === nextId));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [authLoading, loadedTrayOwner, setEditingLessonSetId, setLastSavedTray, user]);

  useEffect(() => {
    if (lessonTrayReady && lessonTray.length === 0) {
      setStarterLessonName(null);
    }
  }, [lessonTray.length, lessonTrayReady]);

  const {
    carouselState,
    getCarouselKey,
    getCardImages,
    getActiveImage,
    getActiveVariant,
    startCarouselSlide,
    finishCarouselSlide,
  } = useFlashcardCarousel({
    results,
    imageVariants,
  });

  async function handleSearch() {
    try {
      if (isMyCards) {
        const normalizedQuery = query.trim().toLocaleLowerCase();
        setResults(
          creatorCards.filter((card) =>
            normalizedQuery
              ? card.word.toLocaleLowerCase().includes(normalizedQuery)
              : true
          )
        );
        return;
      }
      const cards = await fetchSearchResults({
        supabase,
        activeWordType,
        activeTheme,
        query,
        cardCounts,
      });
      setResults(cards);
      const variants = await loadImageVariants({
        supabase,
        cards,
        category: activeWordType,
        activeTheme,
      });
      setImageVariants((prev) => ({ ...prev, ...variants }));
    } catch (err) {
      console.error("Search failed:", err);
    }
  }

  async function showMyCards() {
    if (!canUseCreator) return;
    setOpenDropdown(null);
    setActiveTheme(null);
    setIsMyCards(true);
    try {
      const cards = (await listCreatorCards()).map(creatorCardToFlashcard);
      setCreatorCards(cards);
      const normalizedQuery = query.trim().toLocaleLowerCase();
      setResults(
        cards.filter((card) =>
          normalizedQuery ? card.word.toLocaleLowerCase().includes(normalizedQuery) : true
        )
      );
      setImageVariants({});
    } catch (error) {
      console.error("Could not load creator cards:", error);
      setResults([]);
    }
  }

  function incrementCardCount(card: Card) {
    setCardCounts((prevCounts) => {
      const next = { ...(prevCounts || {}) };
      const key = lemmaKey(card);
      next[key] = (next[key] ?? 0) + 1;
      return next;
    });
  }

  function getSelectedImage(card: Card) {
    if (!isGuest) return getActiveImage(card);
    return getCardImages(card).find((variant) => !variant.isPremium)?.url ?? card.image;
  }

  function getDisplayWord(card: Card) {
    const imagePath = getSelectedImage(card);
    return getDisplayWordHelper(card, imagePath);
  }

  function addToLessonTray(card: Card) {
    const activeVariant = isGuest
      ? getCardImages(card).find((variant) => !variant.isPremium)
        ?? { url: card.image, isPremium: false }
      : getActiveVariant(card);
    if (activeVariant?.isPremium && !canUsePremiumImageVariations) return;
    const imagePath = activeVariant.url || getSelectedImage(card);
    if (!imagePath) return;
    const displayWord = getDisplayWord(card);
    const trayId = card.creatorCardId
      ? `creator:${card.creatorCardId}`
      : `${card.type}:${displayWord}:${imagePath}`;
    const exists = card.creatorCardId
      ? lessonTray.some((item) => item.id === trayId)
      : lessonTray.some((item) => item.image === imagePath);
    if (exists) return;
    if (isGuest && lessonTray.length >= GUEST_LESSON_TRAY_LIMIT) {
      setGuestPrompt("limit");
      return;
    }
    incrementCardCount(card);
    setGuideSelectionCount((count) => count + 1);
    const next = [...lessonTray, {
        id: trayId,
        word: displayWord,
        image: imagePath,
        type: card.type,
        creator_image_id: card.creatorImageId ?? null,
      }];
    setLessonTray(next);
    writeLessonTray(next as LessonCard[], isGuest ? "guest" : "account");
    setLastAddedId(`${card.type}:${displayWord}:${imagePath}`);
    if (addToastTimeoutRef.current) {
      window.clearTimeout(addToastTimeoutRef.current);
    }
    addToastTimeoutRef.current = window.setTimeout(() => {
      setLastAddedId(null);
    }, 900);
  }

  function removeFromLessonTray(id: string) {
    setLessonTray((prev) => {
      const next = prev.filter((c) => c.id !== id);
      writeLessonTray(next as LessonCard[], isGuest ? "guest" : "account");
      return next;
    });
  }

  function clearLessonTray() {
    setLessonTray([]);
    writeLessonTray([], isGuest ? "guest" : "account");
    setFlashcardEditIntent(null);
    setEditMode(false);
  }

  function useStarterLesson(topic: { title: string }, cards: LessonCard[]) {
    if (lessonTray.length > 0) return;
    const next = cards as TrayItem[];
    if (!isGuest) { setEditingLessonSetId(null); persistEditingLessonSetId(null); writeLastSavedTray([]); setLastSavedTray([]); }
    setLessonTray(next);
    writeLessonTray(next as LessonCard[], isGuest ? "guest" : "account");
    setStarterLessonName(topic.title);
    setShouldHighlightClassroom(true);
  }

  function persistLessonTray() {
    writeLessonTray(lessonTray as LessonCard[], isGuest ? "guest" : "account");
  }

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      if (!openDropdown) return;
      const target = e.target as HTMLElement | null;
      if (!target) {
        setOpenDropdown(null);
        return;
      }

      const inDropdown = target.closest(`[data-dropdown-type="${openDropdown}"]`);
      const inBtn = target.closest(`[data-dropdown-btn="${openDropdown}"]`);

      if (!inDropdown && !inBtn) {
        setOpenDropdown(null);
      }
    }

    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [openDropdown]);

  return (
    <div
      className="min-h-screen"
      style={
        {
          '--color-primary': '#1e40af',
          '--color-primary-soft': '#eef2ff',
          '--color-bg-main': '#f7f6f2',
          '--color-bg-card': '#eef0e7',
          '--color-bg-soft': '#f1f5f9',
          '--color-text-main': '#2f3a2f',
          '--color-text-muted': '#6b756b'
        } as React.CSSProperties & Record<`--${string}`, string>
      }
    >
      <GameVocabularyReturn />
      <PageHeader
        afterHeader={user && <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6"><ActivationChecklist key={user.id} userId={user.id} /></div>}
        title="Flashcards"
        description={<><span>{PAGE_CONTENT.flashcards.description}</span><span className="mt-1 block font-medium text-[#52684a]">Interactive Classroom lets you present cards full-screen, shuffle them, and draw as you teach.</span></>}
        sticky={false}
        primaryItems={[
          { label: "Open Interactive Classroom", icon: <Presentation size={18} aria-hidden="true" />, highlight: shouldHighlightClassroom, onClick: () => {
            persistLessonTray();
            router.push("/flashcards/classroom");
          }, tone: "classroom" },
        ]}
        secondaryItems={user ? [
          { label: "My Uploads", onClick: () => {
            persistLessonTray();
            router.push("/creator");
          } },
          { label: "My Lessons", onClick: () => {
            persistLessonTray();
            router.push("/dashboard");
          } },
          { label: "Community", onClick: () => {
            persistLessonTray();
            router.push("/teacher/community");
          } },
          { label: "Edit Cards", onClick: () => {
            persistLessonTray();
            persistEditingLessonSetId(editingLessonSetId);
            router.push("/teacher/editor");
          } },
          { label: "Print Cards", onClick: () => {
            persistLessonTray();
            router.push("/printables?from=flashcards");
          } },
          { label: "Worksheets", onClick: () => {
            persistLessonTray();
            router.push("/worksheets");
          } },
          { label: "Lesson Plans", onClick: () => {
            persistLessonTray();
            router.push("/lessons");
          } },
          { label: "Games", onClick: () => {
            persistLessonTray();
            router.push("/games");
          } },
        ] : [
          { label: "Lesson Plans", onClick: () => {
            persistLessonTray();
            router.push("/lessons");
          } },
          { label: "Print Cards", onClick: () => {
            persistLessonTray();
            router.push("/printables?from=flashcards");
          } },
        ]}
      />

      <NewUserOnboarding
        key={user?.id ?? "guest"}
        user={user}
        authLoading={authLoading}
        daysRemaining={access?.welcomeTrial.daysRemaining ?? 14}
        resultCount={results.length}
        trayCount={lessonTray.length}
        selectionCount={guideSelectionCount}
        trayReady={lessonTrayReady && loadedTrayOwner === user?.id}
        saved={Boolean(editingLessonSetId && !hasUnsavedChanges)}
        saveDialogOpen={showSaveModal && !showReplaceConfirm}
        successDialogOpen={showSaveSuccessModal}
      />

      {isGuest ? (
        <section className="border-b border-[#dce6d5] bg-[#f2f7ee]">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
            <div>
              <p className="text-sm font-semibold text-[#40533b]">Use Classendo without signing up</p>
              <p className="mt-1 text-xs leading-5 text-[#63705f]">
                Choose up to 6 standard illustrated flashcards, then use them in Classroom Mode, Printables, or Lesson Plans. Your temporary lesson lasts for this browser session.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" onClick={() => { persistLessonTray(); router.push("/flashcards/classroom"); }} className="btn btn-secondary px-3 py-2 text-sm sm:py-1.5 sm:text-xs">Classroom</button>
              <Link href="/demo/animals" className="btn btn-primary px-3 py-2 text-sm sm:py-1.5 sm:text-xs">Try the Animals Demo</Link>
              <button type="button" onClick={() => { persistLessonTray(); router.push("/printables?from=flashcards"); }} className="btn btn-secondary px-3 py-2 text-sm sm:py-1.5 sm:text-xs">Print Cards</button>
              <button type="button" onClick={() => { persistLessonTray(); router.push("/lessons"); }} className="btn btn-primary px-3 py-2 text-sm sm:py-1.5 sm:text-xs">Lesson Plans</button>
            </div>
          </div>
        </section>
      ) : null}

      {user && legacyTrayAvailable ? <section className="mx-auto max-w-7xl px-4 py-3 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce6d5] bg-[#f2f7ee] px-4 py-3">
          <p className="text-sm text-[#40533b]">An older lesson tray is available on this browser.</p>
          <button type="button" className="btn btn-secondary" onClick={() => { setLegacyRecoveryError(""); setShowLegacyRecovery(true); }}>Recover old tray</button>
        </div>
      </section> : null}
      {showLegacyRecovery && user ? <GameFlowDialog title="Recover an old tray?" onClose={() => setShowLegacyRecovery(false)}>
        <p className="leading-7 text-[#65705f]">This tray was stored on this browser before accounts were separated. We cannot verify who created it. Only recover it if it belongs to you, especially on a shared device.</p>
        <p className="mt-3 text-sm leading-6 text-[#65705f]">The old cards will be added to your current tray as an unsaved selection. No saved lesson will be changed.</p>
        {legacyRecoveryError ? <p role="alert" className="mt-3 text-sm text-red-700">{legacyRecoveryError}</p> : null}
        <div className="mt-6 flex justify-end gap-3"><button type="button" className="btn btn-secondary" onClick={() => setShowLegacyRecovery(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={() => {
          try {
            const cards = recoverUnclaimedLegacyTray(user.id);
            setLessonTray(cards as TrayItem[]); setLastSavedTray([]); setEditingLessonSetId(null);
            setLegacyTrayAvailable(false); setShowLegacyRecovery(false);
          } catch (error) { setLegacyRecoveryError(error instanceof Error ? error.message : "Could not recover the old tray."); }
        }}>Recover my tray</button></div>
      </GameFlowDialog> : null}

      <LessonTrayBar
        editingLessonSetId={editingLessonSetId}
        editMode={editMode}
        onStopEditing={() => { setFlashcardEditIntent(null); setEditMode(false); }}
        lessonName={lessonName}
        lessonTray={lessonTray}
        showSavedIndicator={showSavedIndicator && !hasUnsavedChanges}
        hasUnsavedChanges={hasUnsavedChanges}
        isGuest={isGuest}
        guestLimit={GUEST_LESSON_TRAY_LIMIT}
        formatWord={formatWord}
        trayItemRefs={trayItemRefs}
        draggedIndex={draggedIndex}
        dragOverIndex={dragOverIndex}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        onTrayItemKeyDown={onTrayItemKeyDown}
        onRemoveFromTray={removeFromLessonTray}
        onOpenSaveModal={() => setShowSaveModal(true)}
        onGuestSave={() => setGuestPrompt("save")}
        onEditCardText={() => {
          persistLessonTray();
          persistEditingLessonSetId(editingLessonSetId);
          router.push("/teacher/editor");
        }}
        onGoClassroom={() => {
          persistLessonTray();
          router.push("/flashcards/classroom?from=flashcards");
        }}
        onGoLessonPlans={() => {
          persistLessonTray();
          router.push("/lessons");
        }}
        onGoWorksheets={() => {
          setOpenDropdown(null);
          router.push("/worksheets");
        }}
        onPrint={() => {
          persistLessonTray();
          router.push("/printables?from=flashcards");
        }}
        onClearTray={clearLessonTray}
      />

      {isGuest && lessonTrayReady && lessonTray.length === 0 && !isMyCards && results.length === 0 ? (
        <StarterLessonTopics onUseStarter={useStarterLesson} />
      ) : null}

      {starterLessonName && lessonTray.length > 0 ? (
        <section className="border-b border-[#cfe0c5] bg-[#f2f8ed]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-6">
            <p className="font-medium text-[#45643c]"><span className="font-bold">{starterLessonName} is ready in Your lesson.</span> Open Classroom Mode whenever you are ready to teach.</p>
            <button type="button" onClick={() => { persistLessonTray(); router.push("/flashcards/classroom?from=starter"); }} className="btn btn-primary px-4 py-2 text-sm">Teach in Classroom Mode</button>
          </div>
        </section>
      ) : null}

      <div data-quick-start="search">
      <FlashcardSearchControls
        openDropdown={openDropdown}
        activeWordType={activeWordType}
        activeTheme={activeTheme}
        query={query}
        isMyCards={isMyCards}
        canUseCreator={canUseCreator}
        onSetOpenDropdown={setOpenDropdown}
        onSetActiveWordType={setActiveWordType}
        onSetActiveTheme={setActiveTheme}
        onSetQuery={setQuery}
        onSearch={handleSearch}
        onShowCatalog={() => setIsMyCards(false)}
        onShowMyCards={showMyCards}
        onClearGrid={() => {
          setResults([]);
          setQuery("");
        }}
        onGoDashboard={() => {
          setOpenDropdown(null);
          router.push("/dashboard");
        }}
        onGoGames={() => {
          setOpenDropdown(null);
          router.push("/games");
        }}
        onGoCommunity={() => {
          setOpenDropdown(null);
          router.push("/teacher/community");
        }}
      />

      </div>
      <main className="bg-[var(--color-bg-main)] border-b border-black/5">
        <FlashcardResultsGrid
          results={results}
          lastAddedId={lastAddedId}
          canUsePremiumImageVariations={canUsePremiumImageVariations}
          allowImageVariations
          getCarouselKey={getCarouselKey}
          getCardImages={getCardImages}
          getActiveImage={getSelectedImage}
          getActiveVariant={getActiveVariant}
          getDisplayWord={getDisplayWord}
          carouselState={carouselState}
          onAddToLessonTray={addToLessonTray}
          onStartCarouselSlide={startCarouselSlide}
          onFinishCarouselSlide={finishCarouselSlide}
          emptyMessage={
            isMyCards
              ? "No creator cards found. Make one on the Creator page."
              : "Select a tab to load flashcards"
          }
        />

        <SaveLessonDialogs
          showSaveModal={showSaveModal}
          lessonName={lessonName}
          lessonCardCount={lessonTray.length}
          lessonCards={lessonTray as LessonCard[]}
          isPublic={isPublic}
          isSaving={isSaving}
          nameError={nameError}
          onLessonNameChange={setLessonName}
          onTogglePublic={() => setIsPublic((value) => !value)}
          onCancelSave={() => {
            setLessonName("");
            setShowSaveModal(false);
          }}
          onSaveLesson={() => void handleSaveLesson()}
          onSaveCopy={editMode && editingLessonSetId ? () => void handleSaveLesson(true) : undefined}
          showReplaceConfirm={showReplaceConfirm}
          onCancelReplace={() => setShowReplaceConfirm(false)}
          onReplaceLesson={replaceLesson}
          showSaveLimitModal={showSaveLimitModal}
          onCloseSaveLimitModal={() => setShowSaveLimitModal(false)}
          onGoDashboardToDelete={() => {
            setShowSaveLimitModal(false);
            router.push("/dashboard");
          }}
          onUpgradeFromLimit={() => {
            setShowSaveLimitModal(false);
            router.push("/upgrade");
          }}
          onReturnToFlashcards={() => {
            setShowSaveLimitModal(false);
          }}
          showSaveSuccessModal={showSaveSuccessModal}
          onCloseSaveSuccessModal={() => setShowSaveSuccessModal(false)}
          onGoDashboardAfterSave={() => {
            setShowSaveSuccessModal(false);
            router.push("/dashboard");
          }}
          onGoClassroomAfterSave={() => {
            setShowSaveSuccessModal(false);
            persistLessonTray();
            router.push("/flashcards/classroom?from=flashcards");
          }}
          onReturnToFlashcardsAfterSave={() => {
            setShowSaveSuccessModal(false);
          }}
        />
        <GuestFlashcardPrompt
          open={guestPrompt !== null}
          onClose={() => setGuestPrompt(null)}
          cards={lessonTray as LessonCard[]}
          nextPath={guestPrompt === "save" ? "/flashcards?save=1" : "/flashcards"}
          title={guestPrompt === "save" ? "Create a free account to save this lesson" : undefined}
          description={guestPrompt === "save"
            ? "Guest lessons are temporary and cannot be saved. Create a free account to save this set, build larger lessons, and reuse it across Classendo."
            : undefined}
        />
      </main>
    </div>
  );
}
