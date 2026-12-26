"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Shuffle,
  Maximize,
  Home,
  Menu,
  X,
} from "lucide-react";
import ClassroomCanvas from "@/components/classroom/ClassroomCanvas";
import ClassroomToolbar from "@/components/classroom/ClassroomToolbar";
import { useAuth } from "@/components/AuthProvider";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import { getResponsiveImageUrl } from "@/lib/images/storage";
import { getEditingLessonSetId, getFlashcardEditIntent, getLessonSourceTopic, lessonCardsEqual, readLastSavedTray, readLessonTray } from "@/lib/lessons/tray";
import { recordActivationUse } from "@/lib/activation/client";
import { DemoNextStep, DemoTutorial } from "@/components/demo/DemoTutorial";
import { ANIMALS_DEMO_CARDS, isAnimalsDemoSearch } from "@/lib/demo/animals";
import ContextualLessonExitPrompt from "@/components/flashcards/ContextualLessonExitPrompt";
import type { LessonCard } from "@/lib/lessons/types";
import { markExitPromptDismissed, storePendingExitLesson, wasExitPromptDismissed } from "@/lib/lessons/exit-pending";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { findTopicForCards, getGameTopic } from "@/lib/games/topics";
import { trackAnalyticsEvent } from "@/lib/analytics/client";
import { hasAnalyticsConsent } from "@/lib/privacy/consent";


type Card = {
  id: string;   // ✅ must match Flashcards
  word: string;
  image: string;
  type: string;
};

const studentDisplayStyle = {
  fontFamily: "var(--font-comic-neue), 'Comic Sans MS', 'Comic Sans', cursive",
};


export default function ClassroomMode({ demo = false, tutorialStart = true }: { demo?: boolean; tutorialStart?: boolean }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [isDemo, setIsDemo] = useState(() =>
    demo || (typeof window !== "undefined" && isAnimalsDemoSearch(window.location.search))
  );
  const [cards, setCards] = useState<Card[]>(() => demo ? ANIMALS_DEMO_CARDS.map((card) => ({
    id: card.id,
    word: card.word,
    image: card.image ?? "",
    type: card.type ?? "noun",
  })) : []);
  const [trayReady, setTrayReady] = useState(demo);
  const [index, setIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [intervalMs, setIntervalMs] = useState(4000);
  const [fade, setFade] = useState(true);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchCurrentX, setTouchCurrentX] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideCompleted, setGuideCompleted] = useState(false);
  const [classroomExitPromptOpen, setClassroomExitPromptOpen] = useState(false);
  const classroomExitPendingRef = useRef(false);
  const recordedInteractionRef = useRef(false);
  const analyticsAuthRef = useRef({userId:user?.id ?? null, loading:authLoading});
  useEffect(() => { analyticsAuthRef.current = {userId:user?.id ?? null, loading:authLoading}; }, [user?.id,authLoading]);
  useEffect(() => { recordedInteractionRef.current = false; }, [user?.id]);

  const guideCompletionRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const mobileHeaderRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const drawingsRef = useRef<Map<string, string>>(new Map());
  const requestAnimationFrameIds = useRef<number[]>([]);

  // allow "none" to disable drawing so toolbar is always clickable
  const [tool, setTool] = useState<"pen" | "eraser" | "none">("none");
  const [color, setColor] = useState("#000000");
  const [size, setSize] = useState(8);

  const [cardAvailableHeight, setCardAvailableHeight] = useState<number | null>(null);
  const [demoPrompt, setDemoPrompt] = useState<"intro" | "game" | null>(demo && tutorialStart ? "intro" : null);
  const [demoNextStepVisible, setDemoNextStepVisible] = useState(false);
  const [demoGamePromptDismissed, setDemoGamePromptDismissed] = useState(false);
  const demoSeenCardIds = useRef(new Set<string>(demo ? [ANIMALS_DEMO_CARDS[0].id] : []));
  const demoInitializedRef = useRef(demo);

  useEffect(() => {
    if (!guideCompleted || !guideCompletionRef.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gold = "0 0 0 4px rgba(202, 151, 28, 0.98), 0 0 16px 4px rgba(218, 166, 37, 0.65)";
    const faint = "0 0 0 3px rgba(202, 151, 28, 0.35), 0 0 5px 1px rgba(218, 166, 37, 0.2)";
    const animation = guideCompletionRef.current.animate(
      reduced ? [{ boxShadow: gold }, { boxShadow: gold }] : [{ boxShadow: gold }, { boxShadow: faint }, { boxShadow: gold }],
      { duration: reduced ? 3000 : 1000, iterations: reduced ? 1 : 3 },
    );
    return () => animation.cancel();
  }, [guideCompleted]);

  const formatWord = (word: string) => word.replace(/_/g, " ");

  const flashcardTextSize = (word: string, layout: "text-only" | "image-and-text") => {
    const length = formatWord(word).trim().length;

    if (layout === "text-only") {
      if (length > 48) return "text-2xl sm:text-3xl md:text-4xl lg:text-5xl";
      if (length > 28) return "text-3xl sm:text-4xl md:text-5xl lg:text-6xl";
      if (length > 16) return "text-4xl sm:text-5xl md:text-6xl lg:text-7xl";
      return "text-5xl sm:text-6xl md:text-7xl lg:text-[8rem]";
    }

    // In the combined layout, reserve the card for the image first. A short
    // label such as “school bag” used to grow to 8xl and dominate the card.
    if (length > 48) return "text-lg sm:text-xl md:text-2xl lg:text-3xl";
    if (length > 28) return "text-xl sm:text-2xl md:text-3xl lg:text-4xl";
    if (length > 16) return "text-2xl sm:text-3xl md:text-4xl lg:text-[4.5rem]";
    return "text-3xl sm:text-4xl md:text-5xl lg:text-[5rem]";
  };
  const handleExit = () => {
    if (isDemo) {
      window.location.href = "/demo/animals";
      return;
    }
    // Classroom shuffle is presentation state; the source lesson remains unchanged.

    // ✅ Check where we came from
    const params = new URLSearchParams(window.location.search);
    const from = params.get("from");

    if (from === "dashboard") {
      window.location.href = "/dashboard";
    } else if (from === "community") {
      window.location.href = "/teacher/community";
    } else if (from === "lessons") {
      window.location.href = "/lessons";
    } else {
      // Default / existing behavior
      window.location.href = "/flashcards";
    }
  };
  const requestClassroomExit = () => {
    if (isDemo) { handleExit(); return; }
    if (classroomExitPendingRef.current) return;
    const sourceCards = readLessonTray(user ? "account" : "guest") as LessonCard[];
    const hasChanges = sourceCards.length > 0 && (!user || !lessonCardsEqual(sourceCards, readLastSavedTray()));
    if (hasChanges && (!user || !wasExitPromptDismissed(sourceCards, user.id))) {
      classroomExitPendingRef.current = true;
      setClassroomExitPromptOpen(true);
      return;
    }
    handleExit();
  };
  const declineClassroomExitPrompt = () => {
    if (user) markExitPromptDismissed(classroomExitCards, user.id);
    setClassroomExitPromptOpen(false);
    classroomExitPendingRef.current = false;
    handleExit();
  };
  const saveClassroomExitLesson = () => {
    setClassroomExitPromptOpen(false);
    storePendingExitLesson(classroomExitCards);
    const id = getEditingLessonSetId();
    const editing = Boolean(id && getFlashcardEditIntent() === id);
    const name = classroomExitTopic ? `&save_exit_name=${encodeURIComponent(`${classroomExitTopic.title} lesson`)}` : "";
    router.push("/flashcards?save_exit=1" + name + (editing ? "&edit_lesson=1" : ""));
  };
  const classroomExitCards = readLessonTray(user ? "account" : "guest") as LessonCard[];
  const classroomExitTopic = findTopicForCards(classroomExitCards) ?? getGameTopic(getLessonSourceTopic());

  useEffect(() => {
    if (authLoading || !trayReady || isDemo) return;
    try {
      const key = "classendo-guide-classroom-complete";
      const raw = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (!raw || !user || cards.length === 0 || new URLSearchParams(window.location.search).get("from") !== "flashcards") return;
      const pending = JSON.parse(raw) as { userId?: string; at?: number };
      if (pending.userId !== user.id || typeof pending.at !== "number" || Date.now() - pending.at > 60_000 || pending.at > Date.now()) return;
      window.setTimeout(() => setGuideCompleted(true), 0);
    } catch { /* Ignore unavailable or invalid session storage. */ }
  }, [authLoading, trayReady, isDemo, user, cards.length]);

  useEffect(() => {
    setIsDemo(demo || isAnimalsDemoSearch(window.location.search));
  }, [demo]);

  useEffect(() => {
    if (!isDemo) return;
    document.body.classList.add("classendo-demo-immersive");
    // Browsers that allow fullscreen from a page transition enter native
    // fullscreen immediately. Others require a gesture, so the visible demo
    // layout is already immersive and the Full screen control remains ready.
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
    return () => document.body.classList.remove("classendo-demo-immersive");
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) {
      if (!demoInitializedRef.current) {
        const demoCards = ANIMALS_DEMO_CARDS.map((card) => ({
          id: card.id,
          word: card.word,
          image: card.image ?? "",
          type: card.type ?? "noun",
        }));
        setCards(demoCards);
        setIndex(0);
        demoSeenCardIds.current = new Set(demoCards.slice(0, 1).map((card) => card.id));
        setDemoPrompt(tutorialStart ? "intro" : null);
        demoInitializedRef.current = true;
      }
      setTrayReady(true);
      return;
    }
    demoInitializedRef.current = false;
    if (authLoading) return;
    const stored = readLessonTray(user ? "account" : "guest").map((card) => ({
      id: card.id,
      word: card.word,
      image: card.image ?? card.back ?? "",
      type: card.type ?? "",
    }));
    setCards(stored);
    setTrayReady(true);
  }, [authLoading, isDemo, tutorialStart, user]);

  useEffect(() => {
    if (!isDemo) return;

    // The current card loads immediately. Warm the remaining small demo set
    // after first paint so advancing a card never waits on a cold CDN image.
    const preloadTimer = window.setTimeout(() => {
      ANIMALS_DEMO_CARDS.slice(1).forEach((demoCard) => {
        const source = getResponsiveImageUrl(demoCard.image ?? "", 1024, 82);
        if (!source) return;
        const image = new Image();
        image.src = source;
      });
    }, 250);
    return () => window.clearTimeout(preloadTimer);
  }, [isDemo]);

  useEffect(() => {
    if (!autoPlay || cards.length === 0) return;
    const timer = setInterval(() => {
      nextCard();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [autoPlay, intervalMs, cards.length]);

  useEffect(() => {
    if (isDemo && !demoGamePromptDismissed && cards.length > 0 && demoSeenCardIds.current.size === cards.length) {
      setDemoPrompt((current) => current ?? "game");
    }
  }, [cards, demoGamePromptDismissed, index, isDemo]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        nextCard();
      }
      if (e.key === "ArrowLeft") {
        prevCard();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cards.length]);

  const nextCard = () => {
    if (!analyticsAuthRef.current.loading && !isDemo && cards.length > 1 && !recordedInteractionRef.current && navigator.doNotTrack !== "1" && hasAnalyticsConsent()) {
      recordedInteractionRef.current = true;
      void trackAnalyticsEvent({eventType:"classroom_interaction",itemKey:"classroom",itemLabel:"Classroom interaction",category:"classroom",expectedUserId:analyticsAuthRef.current.userId});
    }
    if (user && !isDemo && cards.length > 1) void recordActivationUse("classroom").catch(() => {});
    setFade(false);
    setTimeout(() => {
      setDirection("next");
      setIndex((prev) => {
        const next = (prev + 1) % cards.length;
        if (isDemo && cards[next]) {
          demoSeenCardIds.current.add(cards[next].id);
        }
        return next;
      });
      setFade(true);
    }, 200);
  };

  const prevCard = () => {
    setFade(false);
    setTimeout(() => {
      setDirection("prev");
      setIndex((prev) => {
        const next = (prev - 1 + cards.length) % cards.length;
        if (isDemo && cards[next]) {
          demoSeenCardIds.current.add(cards[next].id);
        }
        return next;
      });
      setFade(true);
    }, 200);
  };

  const shuffleCards = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setIndex(0);
  };

  // fullscreen toggle unchanged (still uses document.documentElement)
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  // measure header + bottom controls and compute available height for the card
  function recomputeAvailableCardHeight() {
    const headerH = headerRef.current?.offsetHeight ?? 0;
    const mobileHeaderH = mobileHeaderRef.current?.offsetHeight ?? 0;
    const bottomH = bottomRef.current?.offsetHeight ?? 0;
    const topBottomGap = 48; // a little breathing room
    const available = Math.max(200, window.innerHeight - headerH - mobileHeaderH - bottomH - topBottomGap);
    setCardAvailableHeight(available);
  }

  useLayoutEffect(() => {
    // recompute when entering/exiting fullscreen or on resize
    // Run once immediately, then again on the next frames so the initial
    // non-fullscreen layout can settle before we size the card.
    recomputeAvailableCardHeight();
    const raf1 = window.requestAnimationFrame(() => {
      recomputeAvailableCardHeight();
      const raf2 = window.requestAnimationFrame(() => {
        recomputeAvailableCardHeight();
      });
      requestAnimationFrameIds.current.push(raf2);
    });
    requestAnimationFrameIds.current.push(raf1);

    function onResize() {
      recomputeAvailableCardHeight();
    }
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", recomputeAvailableCardHeight);
    return () => {
      requestAnimationFrameIds.current.forEach((id) => window.cancelAnimationFrame(id));
      requestAnimationFrameIds.current = [];
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", recomputeAvailableCardHeight);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo, mobileMenuOpen]);

  // touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchCurrentX(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchCurrentX === null) return;
    const diff = touchStartX - touchCurrentX;
    const threshold = 60; // swipe sensitivity
    if (diff > threshold) {
      // swipe left → next
      nextCard();
    } else if (diff < -threshold) {
      // swipe right → previous
      prevCard();
    }
    setTouchStartX(null);
    setTouchCurrentX(null);
  };

  // -------------------
  // New: settings for flashcard display modes + reveal toggle
  // -------------------
  type DisplayMode = "image+text" | "image" | "text";
  const [displayMode, setDisplayMode] = useState<DisplayMode>("image+text");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // reveal toggles used for image-only and text-only modes:
  // - when displayMode === "image": revealToggle determines whether text is shown below image
  // - when displayMode === "text": revealToggle determines whether image is shown below the text (text moves down)
  const [revealToggle, setRevealToggle] = useState(false);

  // reset reveal when index or mode changes
  useEffect(() => {
    setRevealToggle(false);
  }, [index, displayMode]);

  // Card click behavior updated:
  // - image+text: advance on click
  // - image: clicking toggles text under image (revealToggle)
  // - text: clicking toggles image shown below text; second click hides image and recenters text
  const handleCardClick = () => {
    if (displayMode === "image+text") {
      nextCard();
    } else {
      setRevealToggle((v) => !v);
    }
  };

  if (!trayReady || (authLoading && !isDemo)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg-main)] text-[var(--color-text-muted)]">
        Loading lesson…
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-main)] flex flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="text-xl text-[var(--color-text-muted)]">
          No lesson loaded
        </p>

        <p className="max-w-md leading-7 text-[var(--color-text-muted)]">Choose lesson cards to teach, or explore a ready-made Animals lesson.</p>
        <div className="flex flex-wrap justify-center gap-3"><Link href="/flashcards" className="btn btn-primary px-6 py-3">Choose lesson cards</Link><Link href="/demo/animals" className="btn btn-secondary px-6 py-3">Try the Animals Demo</Link></div>
        <button onClick={requestClassroomExit} className="font-semibold text-[#285e3c] underline underline-offset-4">Go back</button>
      </div>
    );
  }

  const card = cards[index];
  const cardKey = String(card?.id ?? index);
  const inFullscreen = typeof document !== "undefined" && !!document.fullscreenElement;
  const isCompactViewport = typeof window !== "undefined" && window.innerWidth < 640;

  // determine inline styles for the card container when fullscreen:
  const cardStyle: React.CSSProperties = {};
  if (inFullscreen && cardAvailableHeight) {
    // Use that available height and make the card take most of it.
    // Keep a small space for card margins/controls inside the card wrapper.
    cardStyle.height = `${cardAvailableHeight}px`;
    const horizontalSpace = isCompactViewport ? 24 : 88;
    const maxWidth = Math.min(cardAvailableHeight * 1.75, window.innerWidth - horizontalSpace);
    cardStyle.width = `${isCompactViewport ? maxWidth : Math.max(520, maxWidth)}px`;
    cardStyle.maxWidth = `calc(100vw - ${horizontalSpace}px)`;
    cardStyle.padding = isCompactViewport ? "12px" : "24px";
  } else if (cardAvailableHeight) {
    const fittedHeight = Math.max(220, Math.floor(cardAvailableHeight * 0.9));
    const horizontalSpace = isCompactViewport ? 24 : 48;
    const maxWidth = Math.min(fittedHeight * 1.62, window.innerWidth - horizontalSpace);
    cardStyle.height = `${fittedHeight}px`;
    cardStyle.width = `${isCompactViewport ? maxWidth : Math.max(320, maxWidth)}px`;
    cardStyle.maxWidth = `calc(100vw - ${horizontalSpace}px)`;
    cardStyle.padding = isCompactViewport ? "12px" : "20px";
  } else {
    cardStyle.height = undefined;
    cardStyle.width = undefined;
    cardStyle.maxWidth = undefined;
    cardStyle.padding = undefined;
  }

  return (
    <div data-demo-immersive={isDemo || undefined} className={`${isDemo ? "min-h-[100dvh] overflow-hidden" : "min-h-screen"} bg-[var(--color-bg-main)] flex flex-col justify-between`}>
      {guideCompleted && <div ref={guideCompletionRef} role="status" className="fixed left-1/2 top-1/2 z-[80] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#cbdcc3] bg-[#fffef9] p-6 text-center text-sm text-[#31472e] shadow-xl">
        <p className="font-semibold">Quick Start complete!</p>
        <p className="mt-1">Your lesson is ready to teach in Classroom Mode.</p>
        <button type="button" className="mt-2 underline" onClick={() => setGuideCompleted(false)}>Close</button>
      </div>}
      <div
        ref={mobileHeaderRef}
        data-classroom-header
        className="sticky top-0 z-50 border-b border-black/5 bg-[var(--color-bg-main)]/95 px-4 py-3 backdrop-blur md:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-lg font-bold text-[var(--color-text-main)]">Classroom</span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-black/10 bg-white shadow-sm"
            aria-label={mobileMenuOpen ? "Close classroom controls" : "Open classroom controls"}
            aria-expanded={mobileMenuOpen}
            aria-controls="classroom-mobile-controls"
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div id="classroom-mobile-controls" className="mt-3 space-y-3 rounded-2xl border border-black/10 bg-white p-3 shadow-lg">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Display</p>
              <div className="grid grid-cols-3 gap-2">
                {([
                  ["image+text", "Image + text"],
                  ["image", "Image only"],
                  ["text", "Text only"],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => { setDisplayMode(mode); setMobileMenuOpen(false); }}
                    className={`min-h-11 rounded-xl px-2 text-xs font-semibold ${displayMode === mode ? "bg-[var(--color-accent)] text-white" : "border border-black/10 bg-[var(--color-bg-main)] text-[var(--color-text-main)]"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoPlay((playing) => !playing)}
                className={`btn flex-1 px-3 py-2.5 text-sm ${autoPlay ? "btn-primary" : "btn-secondary"}`}
              >
                {autoPlay ? "Pause auto-play" : "Auto-play"}
              </button>
              <select
                value={intervalMs}
                onChange={(event) => setIntervalMs(Number(event.target.value))}
                aria-label="Auto-play speed"
                className="min-h-11 rounded-xl border border-black/10 bg-white px-3 text-sm"
              >
                <option value={2500}>Fast</option>
                <option value={4000}>Normal</option>
                <option value={6000}>Slow</option>
              </select>
              <button
                type="button"
                onClick={shuffleCards}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-black/10 bg-[var(--color-bg-main)]"
                aria-label="Shuffle cards"
              >
                <Shuffle size={18} />
              </button>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">Draw on the card</p>
              <ClassroomToolbar
                tool={tool}
                setTool={setTool}
                color={color}
                setColor={setColor}
                size={size}
                setSize={setSize}
                clearCanvas={() => {
                  const canvas = document.querySelector("canvas");
                  if (!canvas) return;
                  const ctx = canvas.getContext("2d")!;
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  drawingsRef.current.delete(cardKey);
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-black/5 pt-3">
              <button onClick={toggleFullscreen} className="btn btn-secondary px-3 py-2.5 text-sm">
                <Maximize size={17} /> Full screen
              </button>
              <button onClick={requestClassroomExit} className="btn btn-secondary px-3 py-2.5 text-sm">
                {isDemo ? <Home size={17} /> : <X size={17} />} {isDemo ? "Back to home" : "Exit"}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Header controls */}
      <div
        ref={headerRef}
        data-classroom-header
        className="sticky top-0 z-50 hidden w-full items-center justify-between bg-transparent px-6 py-3 md:flex"
      >
        <div className="flex gap-3 items-center">
          {/* Settings button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((s) => !s)}
              className="btn btn-secondary px-4 py-2 flex items-center gap-2"
            >
              Settings
            </button>

            {settingsOpen && (
              // updated dropdown: include display mode + autoplay and speed
              <div className="absolute left-0 mt-2 min-w-[220px] rounded-lg bg-white border shadow-lg p-3 z-50">
                <div className="flex flex-col gap-2">
                  <div className="text-xs text-[var(--color-text-muted)]">Display</div>
                  <button
                    className={`btn px-3 py-2 text-left ${
                      displayMode === "image+text" ? "btn-primary" : "btn-secondary"
                    }`}
                    onClick={() => { setDisplayMode("image+text"); setSettingsOpen(false); }}
                  >
                    Image + Text
                  </button>
                  <button
                    className={`btn px-3 py-2 text-left ${
                      displayMode === "image" ? "btn-primary" : "btn-secondary"
                    }`}
                    onClick={() => { setDisplayMode("image"); setSettingsOpen(false); }}
                  >
                    Image only
                  </button>
                  <button
                    className={`btn px-3 py-2 text-left ${
                      displayMode === "text" ? "btn-primary" : "btn-secondary"
                    }`}
                    onClick={() => { setDisplayMode("text"); setSettingsOpen(false); }}
                  >
                    Text only
                  </button>

                  <hr className="my-2 border-t border-black/5" />

                  <div className="text-xs text-[var(--color-text-muted)]">Playback</div>
                  <button
                    onClick={() => { setAutoPlay((p) => !p); }}
                    className={`btn px-3 py-2 text-left ${
                      autoPlay ? "btn-primary" : "btn-secondary"
                    }`}
                  >
                    {autoPlay ? "Pause Auto-Play" : "Enable Auto-Play"}
                  </button>

                  <div className="flex items-center gap-2 px-1">
                    <div className="text-xs text-[var(--color-text-muted)]">Speed</div>
                    <select
                      value={intervalMs}
                      onChange={(e) => setIntervalMs(Number(e.target.value))}
                      className="ml-auto bg-white border rounded px-2 py-1 text-sm"
                    >
                      <option value={2500}>Fast</option>
                      <option value={4000}>Normal</option>
                      <option value={6000}>Slow</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={shuffleCards}
            className="btn btn-secondary px-4 py-2 flex items-center gap-2"
          >
            <Shuffle size={18} />
            Shuffle
          </button>

          {/* Toolbar moved here (replaces the old Auto-Play + Speed buttons) */}
          <div className="ml-2">
            <ClassroomToolbar
              orientation="horizontal"
              tool={tool}
              setTool={setTool}
              color={color}
              setColor={setColor}
              size={size}
              setSize={setSize}
              clearCanvas={() => {
                const canvas = document.querySelector("canvas");
                if (!canvas) return;
                const ctx = canvas.getContext("2d")!;
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                drawingsRef.current.delete(cardKey);
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Full Screen moved next to Exit as requested */}
          <button
            onClick={toggleFullscreen}
            className="btn btn-secondary px-4 py-2 flex items-center gap-2"
          >
            <Maximize size={18} />
            Full Screen
          </button>

          <button
            onClick={requestClassroomExit}
            className="btn btn-secondary px-4 py-2 flex items-center gap-2"
          >
            {isDemo ? <Home size={18} /> : <X size={18} />}
            {isDemo ? "Back to home" : "Exit"}
          </button>
        </div>
      </div>

      {/* Flashcard */}
      <div
        id="demo-card"
        // card container: when fullscreen we use measured height; otherwise we use aspect ratio via classes
        ref={cardContainerRef}
        onClick={handleCardClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        key={index}
        className={`cursor-pointer mx-auto my-3 rounded-3xl border-[6px] border-gray-300 bg-white shadow-2xl md:my-6 md:border-[10px]
          ${inFullscreen ? "max-w-none" : "max-w-none"} transition-all duration-300 ease-out`}
        style={{ ...cardStyle }}
      >
        {/* Conditional rendering for text-only centered mode */}
        {displayMode === "text" && !revealToggle ? (
          // centered text (no image visible)
          <div className="flex h-full w-full items-center justify-center px-4">
            <h2 style={studentDisplayStyle} className={`max-w-[92%] break-words text-center font-bold leading-[1.05] text-balance ${flashcardTextSize(card.word, "text-only")}`}>
              {formatWord(card.word)}
            </h2>
          </div>
        ) : (
          // Normal layout: image area on top, text area below
          <div className="w-full h-full flex flex-col justify-center items-center">
            {/* Image area */}
            <div className={`w-full ${inFullscreen ? "flex-[1.45]" : "flex-[1.35]"} bg-gray-100 rounded-2xl mb-3 md:mb-4 flex items-center justify-center text-gray-400 text-xl overflow-hidden relative`}>
              <div className="w-full h-full flex items-center justify-center relative">
                {(displayMode === "image+text") ||
                 (displayMode === "image") ||
                 (displayMode === "text" && revealToggle) ? (
                  <ResponsiveStorageImage
                    src={resolveLessonImageUrl(card.image || "/placeholder.png")}
                    alt={card.word}
                    className="h-full w-full object-contain"
                    sizes={isDemo ? "(min-width: 1600px) 1440px, 100vw" : "100vw"}
                    widths={[1024]}
                    quality={82}
                    loading="eager"
                    fetchPriority="high"
                  />
                ) : (
                  <div className="text-2xl text-gray-400"> </div>
                )}

                {/* Classroom canvas overlay for drawings (covers image area) */}
                {/* keep a click-stopper wrapper so clicks inside canvas don't advance the card */}
                <div
                  className="absolute inset-0"
                  onClick={(e) => {
                    // prevent clicks inside the canvas from advancing the card
                    e.stopPropagation();
                  }}
                >
                  <ClassroomCanvas
                    cardKey={cardKey}
                    tool={tool}
                    color={color}
                    size={size}
                    drawingsRef={drawingsRef}
                  />
                </div>
              </div>
            </div>

            {/* Vocabulary word area */}
            <div className={`${displayMode === "text" && revealToggle ? "mt-2" : "mt-1"} flex items-center justify-center w-full flex-none`}>
              {(
                displayMode === "image+text"
                || (displayMode === "image" && revealToggle)
                || (displayMode === "text") // in text mode, when revealToggle true we still show text (moved down); when false handled above
              ) && (
                <h2 style={studentDisplayStyle} className={`max-w-[92%] break-words text-center font-bold leading-[1.1] text-balance ${flashcardTextSize(card.word, "image-and-text")} ${displayMode === "text" && revealToggle ? "mb-4" : ""}`}>
                  {formatWord(card.word)}
                </h2>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom navigation - ensure visible in fullscreen by measuring height above */}
      <div ref={bottomRef} className="flex w-full flex-col items-center gap-4 px-4 pb-4 md:gap-6 md:px-6 md:pb-6">
        <div className="flex items-center gap-4 md:gap-6">
          <button
            onClick={prevCard}
            className="btn btn-primary p-3.5 md:p-5"
          >
            <ArrowLeft size={28} />
          </button>

          <button
            onClick={nextCard}
            className="btn btn-primary p-3.5 md:p-5"
          >
            <ArrowRight size={28} />
          </button>
        </div>

        <div className="text-xl font-semibold text-gray-700 md:text-2xl">
          {index + 1} / {cards.length}
        </div>
      </div>

      {isDemo && demoPrompt === "intro" ? (
        <DemoTutorial
          title="Welcome to your Animals lesson"
          description="This is the classroom screen teachers use live with a projector, TV, or laptop. Use the arrows to show every animal card, then you’ll take the same lesson into a game."
          nextHref="/demo/animals/classroom/cards"
          nextLabel="Show the cards"
          onClose={() => { setDemoPrompt(null); setDemoNextStepVisible(true); }}
          onNext={() => { setDemoPrompt(null); setDemoNextStepVisible(true); }}
        />
      ) : null}

      {isDemo && demoPrompt === "game" ? (
        <DemoTutorial
          title="Nice teaching — now make it a game"
          description="You have shown all eight animals. The same cards are ready in Connect Four, so students can identify an image before dropping a counter."
          nextHref="/demo/animals/connect-four"
          nextLabel="Play Connect Four"
          onClose={() => { setDemoPrompt(null); setDemoGamePromptDismissed(true); setDemoNextStepVisible(true); }}
        />
      ) : null}

      {isDemo && demoNextStepVisible ? (
        <DemoNextStep href="/demo/animals/connect-four">Next: Play Connect Four →</DemoNextStep>
      ) : null}
      <ContextualLessonExitPrompt
        open={classroomExitPromptOpen}
        cards={classroomExitCards}
        registered={Boolean(user)}
        onClose={declineClassroomExitPrompt}
        onSave={saveClassroomExitLesson}
        onPrepareSignup={() => storePendingExitLesson(classroomExitCards)}
        title="Take this lesson with you"
        description={classroomExitTopic ? `Save this ${classroomExitTopic.title} lesson to use again in your next class.` : "Save these flashcards to use again in your next class."}
        saveName={classroomExitTopic ? `${classroomExitTopic.title} lesson` : undefined}
      />
    </div>
  );
}
