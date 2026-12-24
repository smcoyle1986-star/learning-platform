"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Presentation } from "lucide-react";
import GameVocabularyReturn from "@/components/games/GameVocabularyReturn";
import ActivityReturnBanner from "@/components/shared/ActivityReturnBanner";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import ActivationChecklist from "@/components/dashboard/ActivationChecklist";
import { PAGE_CONTENT } from "@/lib/seo/page-content";
import { supabase } from "@/lib/supabase/client";
import { loadLessonById } from "@/lib/lessons/repository";
// removed duplicate createClient import to avoid creating a second client that triggers refresh token errors
import { useAuth } from "@/components/AuthProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FlashcardSearchControls from "@/components/flashcards/FlashcardSearchControls";
import LessonToolsMenu from "@/components/flashcards/LessonToolsMenu";
import ClassificationSidebar from "@/components/flashcards/ClassificationSidebar";
import { loadClassification } from "@/lib/flashcards/classification/catalogue";
import type { ClassificationNode } from "@/lib/flashcards/classification";
import FlashcardResultsGrid from "@/components/flashcards/FlashcardResultsGrid";
import FlashcardSearchResults from "@/components/flashcards/FlashcardSearchResults";
import InlineCreatorDialog from "@/components/flashcards/InlineCreatorDialog";
import SearchReviewDialog from "@/components/flashcards/SearchReviewDialog";
import { alternativeSpelling, applyLearnedReview, buildSearchReview, loadSearchVocabulary, type SearchReview } from "@/lib/flashcards/search-review";
import { readLearnedSuggestions, recordSuggestionFeedback } from "@/lib/flashcards/search-learning-client";
import { shouldOfferSavedLessonReload } from "@/lib/flashcards/lesson-reload";
import { catalogQueryTerm, groupSearchResults, isCurrentBillingSnapshot, parseSearchTerms, possibleInflectionRoots, SEARCH_WORD_TYPES, type SearchGroup } from "@/lib/flashcards/search";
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
  lessonCardsEqual,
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
import { Card, FlashcardImageVariant, TrayItem, WordType } from "@/lib/flashcards/types";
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
  const [searchGroups, setSearchGroups] = useState<SearchGroup[] | null>(null);
  const [unavailableImages, setUnavailableImages] = useState<Set<string>>(() => new Set());
  const [searchAllTypes, setSearchAllTypes] = useState(true);
  const [searchError, setSearchError] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchReview, setSearchReview] = useState<{ original: string; review: SearchReview; unavailable?: boolean } | null>(null);
  const searchInputRef = useRef<HTMLTextAreaElement>(null);
  const vocabularyRef = useRef<Promise<string[]> | null>(null);
  const [traySlot, setTraySlot] = useState<HTMLElement | null>(null);
  const [creatingTerm, setCreatingTerm] = useState<{ term: string; index: number; owner: string | null } | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [pendingStarter, setPendingStarter] = useState<{ title: string; cards: LessonCard[]; owner: string | null; previous: TrayItem[] } | null>(null);
  const [pendingClear, setPendingClear] = useState<{ owner: string | null; previous: TrayItem[] } | null>(null);
  const [trayActionError, setTrayActionError] = useState("");
  const [reloadLessonId, setReloadLessonId] = useState<string | null>(null);
  const [reloadLessonError, setReloadLessonError] = useState("");
  const searchVersion = useRef(0);
  const restoreCreatorFocus = useRef<number | null>(null);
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
  const [selectedTopic, setSelectedTopic] = useState<ClassificationNode | null>(null);

  const [imageVariants, setImageVariants] = useState<Record<string, import("@/lib/flashcards/types").FlashcardImageVariant[]>>({});
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [guideSelectionCount, setGuideSelectionCount] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const addToastTimeoutRef = useRef<number | null>(null);

  // useAuth from context (authentication requirement)
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const previousOwner = useRef<string | null | undefined>(undefined);
  const currentOwner = useRef<string | null>(null);
  currentOwner.current = userId ?? null;
  const { access, canUsePremiumImageVariations, loading: billingLoading, error: billingError, refresh: refreshBilling } = useBillingAccess();
  const currentBilling = isCurrentBillingSnapshot(access, userId ?? null);
  const canSelectPremiumImages = currentBilling && !billingLoading && canUsePremiumImageVariations;
  const canUseCreator = Boolean(currentBilling && !billingLoading && userId && access?.isPremium);
  const isGuest = !authLoading && !user;

  useEffect(() => {
    setTraySlot(document.getElementById("flashcards-tray-slot"));
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const nextOwner = userId ?? null;
    if (previousOwner.current !== undefined && previousOwner.current !== nextOwner) {
      searchVersion.current += 1;
      setSearchGroups(null);
      setResults([]);
      setSelectedTopic(null);
      setCreatorCards([]);
      setIsMyCards(false);
      setCreatingTerm(null);
      setSearchLoading(false);
      setSearchReview(null);
      setReloadLessonId(null);
      setPendingStarter(null);
      setPendingClear(null);
      setTrayActionError("");
    }
    previousOwner.current = nextOwner;
  }, [authLoading, userId]);

  useEffect(() => {
    if (creatingTerm || restoreCreatorFocus.current === null) return;
    const index = restoreCreatorFocus.current;
    restoreCreatorFocus.current = null;
    const frame = window.requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>(`[data-search-create-index="${index}"]`)?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [creatingTerm]);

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

  // A saved-lesson link must never silently discard changes already in the tray.
  const loadRequestedLesson = useCallback(async (queryId: string) => {
    if (!user) return false;
    const owner = user.id;
    const previousTray = readLessonTray();
    const { data, error } = await supabase.from("lesson_sets").select("id").eq("id", queryId).eq("user_id", owner).maybeSingle();
    if (error) throw error;
    if (!data) return false;
    const lesson = await loadLessonById(supabase, queryId);
    if (!lesson || currentOwner.current !== owner || !lessonCardsEqual(readLessonTray(), previousTray)) return false;
    writeLessonTray(lesson.cards);
    writeLastSavedTray(lesson.cards);
    persistEditingLessonSetId(lesson.id);
    setLessonTray(lesson.cards as TrayItem[]);
    setLastSavedTray(lesson.cards);
    setEditingLessonSetId(lesson.id);
    return true;
  }, [setEditingLessonSetId, setLastSavedTray, user]);

  useEffect(() => {
    if (authLoading || !user) { if (!authLoading) setEditingLessonSetId(null); return; }
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const queryId = params.get("lesson_set_id") || params.get("lessonSetId") || params.get("id");
    const storedId = getEditingLessonSetId();
    if (!queryId || queryId === storedId) {
      setEditingLessonSetId(storedId);
      setEditMode(Boolean(params.get("edit_lesson") === "1" && storedId && getFlashcardEditIntent() === storedId));
      if (shouldOfferSavedLessonReload(queryId, storedId, readLessonTray(), readLastSavedTray())) setReloadLessonId(queryId);
      return;
    }
    void loadRequestedLesson(queryId).catch((error) => { if (active) console.error("Could not open saved lesson:", error); });
    return () => { active = false; };
  }, [authLoading, loadRequestedLesson, setEditingLessonSetId, user]);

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
    } catch {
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
    if (authLoading || !lessonTrayReady || loadedTrayOwner !== (user?.id ?? "guest")) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("save_tray") !== "1") return;
    params.delete("save_tray");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    if (user) setShowSaveModal(true); else setGuestPrompt("save");
  }, [authLoading, lessonTrayReady, loadedTrayOwner, user, setShowSaveModal]);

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

  async function handleSearch(inputOverride?: string, skipReview = false) {
    const input = inputOverride ?? query;
    const version = ++searchVersion.current;
    setSearchError("");
    try {
      if (isMyCards) {
        const normalizedQuery = input.trim().toLocaleLowerCase();
        setSearchGroups(null);
        setResults(creatorCards.filter((card) => normalizedQuery ? card.word.toLocaleLowerCase().includes(normalizedQuery) : true));
        return;
      }
      if (activeTheme) {
        setSearchLoading(true);
        const cards = await fetchSearchResults({ supabase, activeWordType, activeTheme, query, cardCounts });
        const variants = await loadImageVariants({ supabase, cards, category: activeWordType, activeTheme });
        if (version !== searchVersion.current) return;
        setResults(cards);
        setSearchGroups(null);
        setImageVariants(variants);
        return;
      }
      const terms = parseSearchTerms(input);
      if (!terms.length) { setSearchGroups(null); setResults([]); return; }
      if (terms.length > 40) { setSearchError("Search up to 40 terms at a time. Previous results remain below."); return; }
      setSearchLoading(true);
      const wordTypes = searchAllTypes ? SEARCH_WORD_TYPES : [activeWordType];
      let personal: Card[] = [];
      if (canUseCreator) {
        try { personal = (await listCreatorCards()).map(creatorCardToFlashcard); }
        catch { if (version === searchVersion.current) setSearchError("My Uploads could not be searched. Your library results are shown below."); }
      }
      if (!skipReview) {
        if (!vocabularyRef.current) {
          vocabularyRef.current = loadSearchVocabulary(supabase).catch((error) => { vocabularyRef.current = null; throw error; });
        }
        let vocabulary: string[];
        try { vocabulary = await vocabularyRef.current; }
        catch {
          if (version === searchVersion.current) setSearchReview({ original: input, review: { suggestions: [], correctedTerms: terms }, unavailable: true });
          return;
        }
        if (version !== searchVersion.current) return;
        const allWords = [...vocabulary, ...personal.map((card) => card.word)];
        const learned = await readLearnedSuggestions();
        if (version !== searchVersion.current) return;
        const review = applyLearnedReview(terms, allWords, buildSearchReview(terms, allWords), learned);
        if (review.suggestions.length > 0) {
          setSearchReview({ original: input, review });
          return;
        }
      }
      const nextGroups: SearchGroup[] = [];
      const nextVariants: Record<string, FlashcardImageVariant[]> = {};
      // Bound concurrency to one requested term at a time rather than flooding the catalogue for pasted lists.
      for (const term of terms) {
        const safeTerm = catalogQueryTerm(term);
        const batches = safeTerm ? await Promise.all(wordTypes.map(async (type) => {
          const cards = await fetchSearchResults({ supabase, activeWordType: type, activeTheme: null, query: safeTerm, cardCounts });
          const variants = await loadImageVariants({ supabase, cards, category: type, includeAllVariants: true });
          return { cards, variants };
        })) : [];
        if (version !== searchVersion.current) return;
        batches.forEach(({ variants }) => Object.assign(nextVariants, variants));
        const personalMatches = personal.filter((card) => card.word.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
        const cards = [...batches.flatMap((batch) => batch.cards), ...personalMatches];
        let group = groupSearchResults(term, cards);
        if (safeTerm && group.matches.length === 0 && group.suggestions.length === 0) {
          for (const root of new Set([...possibleInflectionRoots(safeTerm), alternativeSpelling(safeTerm)].filter((value): value is string => Boolean(value)))) {
            const alternatives = await Promise.all(wordTypes.map(async (type) => {
              const matches = await fetchSearchResults({ supabase, activeWordType: type, activeTheme: null, query: root, cardCounts });
              const exact = matches.filter((card) => card.word.toLocaleLowerCase() === root);
              return { cards: exact, variants: await loadImageVariants({ supabase, cards: exact, category: type, includeAllVariants: true }) };
            }));
            if (version !== searchVersion.current) return;
            alternatives.forEach(({ variants }) => Object.assign(nextVariants, variants));
            cards.push(...alternatives.flatMap((item) => item.cards));
          }
          group = groupSearchResults(term, cards);
        }
        nextGroups.push(group);
      }
      if (version !== searchVersion.current) return;
      setResults(nextGroups.flatMap((group) => [...group.matches, ...group.suggestions]));
      setImageVariants(nextVariants);
      setUnavailableImages(new Set());
      setSearchGroups(nextGroups);
    } catch {
      if (version === searchVersion.current) setSearchError("Search could not be completed. Please try again; previous results remain below.");
    } finally {
      if (version === searchVersion.current) setSearchLoading(false);
    }
  }

  async function showTopic(topic: ClassificationNode) {
    const version = ++searchVersion.current;
    setActiveTheme(null);
    setSearchAllTypes(true);
    setIsMyCards(false);
    setSearchLoading(true);
    setSearchError("");
    try {
      const { cards, variants } = await loadClassification(supabase, topic, cardCounts);
      if (version !== searchVersion.current) return;
      setSelectedTopic(topic);
      setResults(cards);
      setImageVariants(variants);
      setSearchGroups(null);
      setUnavailableImages(new Set());
    } catch {
      if (version === searchVersion.current) setSearchError("This topic could not be loaded. Please try again; previous results remain below.");
    } finally {
      if (version === searchVersion.current) setSearchLoading(false);
    }
  }

  async function showMyCards() {
    if (!canUseCreator) return;
    setSelectedTopic(null);
    setActiveTheme(null);
    setIsMyCards(true);
    setSearchGroups(null);
    searchVersion.current += 1;
    setSearchLoading(false);
    setSearchError("");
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

  function addToLessonTray(card: Card, selectedVariant?: FlashcardImageVariant) {
    const activeVariant = selectedVariant ?? (isGuest
      ? getCardImages(card).find((variant) => !variant.isPremium)
        ?? { url: card.image, isPremium: false }
      : getActiveVariant(card));
    if (activeVariant?.isPremium && !canSelectPremiumImages) return;
    const imagePath = activeVariant.url || getSelectedImage(card);
    if (!imagePath) return;
    const displayWord = getDisplayWordHelper(card, imagePath);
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

  function toggleSearchCard(card: Card, variant: FlashcardImageVariant) {
    const existing = card.creatorCardId
      ? lessonTray.find((item) => item.id === `creator:${card.creatorCardId}`)
      : lessonTray.find((item) => item.image === variant.url);
    if (existing) removeFromLessonTray(existing.id);
    else addToLessonTray(card, variant);
  }

  function addMatchedCards() {
    if (!searchGroups) return;
    const next = [...lessonTray];
    let reachedLimit = false;
    let added = 0;
    const increments: Record<string, number> = {};
    for (const group of searchGroups) for (const card of group.matches) for (const variant of getCardImages(card)) {
      if (!variant.url || variant.url === "/placeholder.png" || unavailableImages.has(variant.url) || (variant.isPremium && !canSelectPremiumImages)) continue;
      const displayWord = getDisplayWordHelper(card, variant.url);
      const id = card.creatorCardId ? `creator:${card.creatorCardId}` : `${card.type}:${displayWord}:${variant.url}`;
      if (next.some((item) => card.creatorCardId ? item.id === id : item.image === variant.url)) continue;
      if (isGuest && next.length >= GUEST_LESSON_TRAY_LIMIT) { reachedLimit = true; continue; }
      next.push({ id, word: displayWord, image: variant.url, type: card.type, creator_image_id: card.creatorImageId ?? null });
      added += 1;
      const key = lemmaKey(card);
      increments[key] = (increments[key] ?? 0) + 1;
    }
    if (added) setCardCounts((previous) => {
      const updated = { ...previous };
      for (const [key, count] of Object.entries(increments)) updated[key] = (updated[key] ?? 0) + count;
      return updated;
    });
    setLessonTray(next);
    writeLessonTray(next as LessonCard[], isGuest ? "guest" : "account");
    setGuideSelectionCount((count) => count + added);
    if (reachedLimit) setGuestPrompt("limit");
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

  function trayStillMatches(owner: string | null, previous: TrayItem[]) {
    if (authLoading || !lessonTrayReady || loadedTrayOwner !== (userId ?? "guest") || currentOwner.current !== owner) return false;
    const stored = readLessonTray(owner ? "account" : "guest");
    return lessonCardsEqual(previous as LessonCard[], lessonTray as LessonCard[]) && lessonCardsEqual(previous as LessonCard[], stored);
  }

  function applyStarterLesson(title: string, cards: LessonCard[]) {
    const next = cards as TrayItem[];
    if (!isGuest) { setEditingLessonSetId(null); persistEditingLessonSetId(null); writeLastSavedTray([]); setLastSavedTray([]); }
    setFlashcardEditIntent(null);
    setEditMode(false);
    setLessonTray(next);
    writeLessonTray(next as LessonCard[], isGuest ? "guest" : "account");
    setStarterLessonName(title);
    setShouldHighlightClassroom(true);
    setTrayOpen(true);
  }

  function useStarterLesson(topic: { title: string }, cards: LessonCard[]) {
    if (authLoading || !lessonTrayReady || loadedTrayOwner !== (userId ?? "guest")) return;
    const previous = [...lessonTray];
    const owner = currentOwner.current;
    setTrayActionError("");
    if (previous.length > 0 || !trayStillMatches(owner, previous)) {
      setPendingStarter({ title: topic.title, cards, owner, previous });
      return;
    }
    applyStarterLesson(topic.title, cards);
  }

  function persistLessonTray() {
    writeLessonTray(lessonTray as LessonCard[], isGuest ? "guest" : "account");
  }

  const lessonTools = [
    { label: "Games", onClick: () => { persistLessonTray(); router.push("/games"); } },
    { label: "Worksheets", onClick: () => { persistLessonTray(); router.push("/worksheets"); } },
    { label: "Print Cards", onClick: () => { persistLessonTray(); router.push("/printables?from=flashcards"); } },
    { label: "Lesson Plans", onClick: () => { persistLessonTray(); router.push("/lessons"); } },
  ];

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
      <ActivityReturnBanner />
      <header className="mx-auto max-w-[1500px] px-4 pb-1 pt-4 md:px-6">
        <h1 className="mb-3 text-3xl font-bold text-black sm:text-4xl">Flashcards</h1>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#cbdcbe] bg-[#eaf3e3] px-4 py-3" aria-label="Use your lesson">
          <span className="text-sm font-bold uppercase text-[#174f29]">Use your lesson</span>
          <button type="button" onClick={() => { persistLessonTray(); router.push("/flashcards/classroom"); }} className={`btn btn-primary gap-2 px-5 py-2.5 text-base font-bold ${shouldHighlightClassroom ? "animate-classroom-prompt" : ""}`}><Presentation size={20} aria-hidden="true" /> Open Interactive Classroom</button>
          <LessonToolsMenu actions={lessonTools} />
        </div>
      </header>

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
        trayOpen={trayOpen}
      />

      <main className="bg-[var(--color-bg-main)] border-b border-black/5">
        <div className="mx-auto max-w-[1500px] px-4 py-2 md:px-6 lg:flex lg:items-start lg:gap-6">
        <ClassificationSidebar selected={selectedTopic} onSelect={(topic) => void showTopic(topic)} isMyCards={isMyCards} canUseCreator={canUseCreator} onShowMyCards={() => void showMyCards()} searchWordType={searchAllTypes ? null : activeWordType} onSetSearchWordType={(type) => { searchVersion.current += 1; setSearchLoading(false); setSearchError(""); setResults([]); setSearchGroups(null); setImageVariants({}); setSelectedTopic(null); setActiveTheme(null); setIsMyCards(false); setSearchAllTypes(type === null); if (type) setActiveWordType(type); }} />
        <div className="min-w-0 flex-1">
        <FlashcardSearchControls
          query={query} searchInputRef={searchInputRef} isMyCards={isMyCards} searchWordType={searchAllTypes ? null : activeWordType}
          onSetQuery={(value) => { searchVersion.current += 1; setSearchLoading(false); setQuery(value); if (activeTheme) setActiveTheme(null); }}
          onSearch={() => { setSelectedTopic(null); return handleSearch(); }}
          onClearGrid={() => { setSelectedTopic(null); searchVersion.current += 1; setResults([]); setSearchGroups(null); setSearchError(""); setSearchLoading(false); setActiveTheme(null); setSearchAllTypes(true); setIsMyCards(false); setUnavailableImages(new Set()); setQuery(""); }}
        />
        {selectedTopic && !searchGroups ? <h2 className="mt-5 text-2xl font-bold text-black">{selectedTopic.label}</h2> : null}
        {searchError ? <p role="alert" className="mx-auto max-w-7xl px-4 pt-4 text-sm text-red-700">{searchError}</p> : null}
        {searchLoading ? <p role="status" className="mx-auto max-w-7xl px-4 pt-4 text-sm">Searching flashcards…</p> : null}
        {searchGroups ? <FlashcardSearchResults groups={searchGroups} tray={lessonTray} canUsePremium={canSelectPremiumImages} getCardImages={getCardImages} getDisplayWord={getDisplayWordHelper} unavailableImages={unavailableImages} onImageUnavailable={(url) => setUnavailableImages((previous) => previous.has(url) ? previous : new Set(previous).add(url))} onSelect={toggleSearchCard} onAddAll={addMatchedCards} onCreate={(term, index) => { restoreCreatorFocus.current = index; setCreatingTerm({ term, index, owner: userId ?? null }); }} /> : (results.length > 0 || isMyCards || selectedTopic) ? <FlashcardResultsGrid
          results={results}
          selectedImageUrls={new Set(lessonTray.map((item) => item.image))}
          lastAddedId={lastAddedId}
          canUsePremiumImageVariations={canSelectPremiumImages}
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
              : "Choose a topic or search for words to find flashcards."
          }
        /> : null}

        </div></div>
        {searchReview ? <SearchReviewDialog review={searchReview.review} unavailable={searchReview.unavailable} onEdit={() => {
          setSearchReview(null);
          window.requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }));
        }} onSearchOriginal={() => {
          const original = searchReview.original;
          void recordSuggestionFeedback(searchReview.review.suggestions, "reject", currentOwner.current);
          setSearchReview(null);
          void handleSearch(original, true);
        }} onUseSuggestions={() => {
          const corrected = searchReview.review.correctedTerms.join(", ");
          void recordSuggestionFeedback(searchReview.review.suggestions, "accept", currentOwner.current);
          setSearchReview(null);
          setQuery(corrected);
          void handleSearch(corrected, true);
        }} /> : null}

        {creatingTerm ? <InlineCreatorDialog key={`${creatingTerm.index}:${creatingTerm.term}`} term={creatingTerm.term} canCreate={canUseCreator} accessLoading={billingLoading || !currentBilling && !billingError} accessError={billingError} onRetryAccess={refreshBilling} onClose={() => setCreatingTerm(null)} onCreated={(created) => {
          if (currentOwner.current !== creatingTerm.owner) { setCreatingTerm(null); return; }
          const card = creatorCardToFlashcard(created);
          setCreatorCards((current) => [card, ...current]);
          setSearchGroups((current) => current?.map((group, index) => index === creatingTerm.index ? { ...group, matches: [...group.matches, card] } : group) ?? current);
          setResults((current) => [...current, card]);
          setCreatingTerm(null);
        }} /> : null}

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

      <section className="mx-auto max-w-7xl px-4 py-4 text-sm leading-6 text-[#63705f] md:px-6">
        <p>{PAGE_CONTENT.flashcards.description}</p>
        <p className="font-medium text-[#52684a]">Interactive Classroom lets you present cards full-screen, shuffle them, and draw as you teach.</p>
      </section>
      {user ? <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6"><ActivationChecklist key={user.id} userId={user.id} /></div> : null}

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
      {reloadLessonId ? <GameFlowDialog title="Restore the saved lesson?" onClose={() => setReloadLessonId(null)} compact>
        <p className="text-sm leading-6 text-[#65705f]">Your current tray differs from this saved lesson. Restoring replaces the current tray; keep it if you want to continue your changes.</p>
        {reloadLessonError ? <p role="alert" className="mt-3 text-sm text-red-700">{reloadLessonError}</p> : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary px-4 py-2" onClick={() => setReloadLessonId(null)}>Keep current tray</button><button type="button" className="btn btn-primary px-4 py-2" onClick={() => { setReloadLessonError(""); void loadRequestedLesson(reloadLessonId).then((loaded) => { if (loaded) setReloadLessonId(null); else setReloadLessonError("The lesson could not be restored, or your tray changed. Your current tray was kept."); }).catch(() => setReloadLessonError("The lesson could not be restored. Your current tray was kept.")); }}>Restore saved lesson</button></div>
      </GameFlowDialog> : null}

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

      {traySlot ? createPortal(<button type="button" data-quick-start="tray-launcher" onClick={() => setTrayOpen(true)} aria-label={`View Lesson Tray, ${lessonTray.length} ${lessonTray.length === 1 ? "card" : "cards"}`} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#285b39] px-4 py-1.5 text-sm font-bold text-white hover:bg-[#214b30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#356d42]">View Lesson Tray <span aria-hidden="true" className="rounded-full bg-white px-2 py-0.5 text-[#285b39]">{lessonTray.length}</span></button>, traySlot) : null}
      {trayOpen ? <GameFlowDialog title={`Your lesson tray · ${lessonTray.length} cards`} onClose={() => setTrayOpen(false)} headerActions={lessonTray.length ? <button type="button" onClick={() => { setTrayActionError(""); setPendingClear({ owner: currentOwner.current, previous: [...lessonTray] }); }} className="rounded-lg border border-[#c77b71] bg-[#fff4f1] px-3 py-2 text-sm font-semibold text-[#963e34] hover:bg-[#fbe7e2]">Remove all</button> : null}>
      <div data-quick-start-slot="tray" />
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
        onOpenSaveModal={() => { setTrayOpen(false); setShowSaveModal(true); }}
        onGuestSave={() => { setTrayOpen(false); setGuestPrompt("save"); }}
        onEditCardText={() => {
          persistLessonTray();
          persistEditingLessonSetId(editingLessonSetId);
          router.push("/teacher/editor");
        }}
        onGoClassroom={() => {
          persistLessonTray();
          router.push("/flashcards/classroom?from=flashcards");
        }}
        onGoLessonPlans={lessonTools[3].onClick}
        onGoWorksheets={lessonTools[1].onClick}
        onPrint={lessonTools[2].onClick}
        moreLessonTools={!authLoading && user ? <LessonToolsMenu actions={lessonTools} compact /> : undefined}
      />
      </GameFlowDialog> : null}

      {pendingClear ? <GameFlowDialog title="Remove all cards?" compact onClose={() => { setPendingClear(null); setTrayActionError(""); }}>
        <p className="text-sm leading-6 text-[#65705f]">Remove all cards from this tray? Saved lessons will not be changed.</p>
        {trayActionError ? <p role="alert" className="mt-3 text-sm text-red-700">{trayActionError}</p> : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary px-4 py-2" onClick={() => { setPendingClear(null); setTrayActionError(""); }}>Keep cards</button><button type="button" className="rounded-lg border border-[#a9554b] bg-[#a9554b] px-4 py-2 text-sm font-bold text-white hover:bg-[#8e4038]" onClick={() => { if (!trayStillMatches(pendingClear.owner, pendingClear.previous)) { setTrayActionError("The tray or account changed. Your cards were kept; close this message and review the tray."); return; } clearLessonTray(); setPendingClear(null); setTrayActionError(""); }}>Remove all cards</button></div>
      </GameFlowDialog> : null}

      {pendingStarter ? <GameFlowDialog title="Replace the current tray?" compact onClose={() => { setPendingStarter(null); setTrayActionError(""); }}>
        <p className="text-sm leading-6 text-[#65705f]">Loading {pendingStarter.title} replaces the cards currently in your tray. Unsaved tray changes will be lost; saved lessons will not be changed.</p>
        {trayActionError ? <p role="alert" className="mt-3 text-sm text-red-700">{trayActionError}</p> : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary px-4 py-2" onClick={() => { setPendingStarter(null); setTrayActionError(""); }}>Keep current tray</button><button type="button" className="btn btn-primary px-4 py-2" onClick={() => { if (!trayStillMatches(pendingStarter.owner, pendingStarter.previous)) { setTrayActionError("The tray or account changed. Your cards were kept; close this message and review the tray."); return; } const starter = pendingStarter; setPendingStarter(null); setTrayActionError(""); applyStarterLesson(starter.title, starter.cards); }}>Replace tray</button></div>
      </GameFlowDialog> : null}

      {lessonTrayReady && !isMyCards && !searchGroups && results.length === 0 ? (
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

    </div>
  );
}
