"use client";

import { useEffect, useRef, useState } from "react";
import BrandButton from "@/components/BrandButton";
import { Maximize2, Minimize2, Settings2, LogOut, Home, Menu, X, RotateCw } from "lucide-react";

import { usePathname, useRouter } from "next/navigation";
import { useGameFlow } from "./GameFlowContext";
import { findTopicForCards, getGameTopic, topicsUrl, type GameTopic } from "@/lib/games/topics";
import Button from "@/components/ui/Button";
import { gameAudio, type GameAudioKey, type GameAudioMode } from "@/lib/games/audio/game-audio";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { trackFreeGameEvent } from "@/lib/games/free-analytics";
import { GameFlowDialog } from "./GameFlowDialog";
import GoogleOAuthButton from "@/components/auth/GoogleOAuthButton";
import LessonCardPreview from "@/components/flashcards/LessonCardPreview";
import { readGameTrayRaw } from "@/lib/games/session";
import { lessonCardsEqual, readLastSavedTray, getEditingLessonSetId, getFlashcardEditIntent, getLessonSourceTopic } from "@/lib/lessons/tray";
import { getCachedLessonOwnership, prefetchLessonOwnership } from "@/lib/lessons/ownership";
import { markExitPromptDismissed, storePendingExitLesson, wasExitPromptDismissed } from "@/lib/lessons/exit-pending";
import type { LessonCard } from "@/lib/lessons/types";

type GameHeaderProps = {
  title: string;
  onExit: () => void;
  onGuestExit?: (destination: string) => void;
  hidden?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  settingsOpen?: boolean;
  onToggleSettings?: () => void;
  extraActions?: React.ReactNode;
  trackGameKey?: GameAudioKey;
  audioMode?: GameAudioMode;
  exitLabel?: string;
  hideBrand?: boolean;
  mobileScoreOpen?: boolean;
  onToggleMobileScore?: () => void;
};

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>;
};

function readOriginalExitCards(): LessonCard[] {
  try { const cards = JSON.parse(readGameTrayRaw() ?? "[]") as LessonCard[]; return Array.isArray(cards) ? cards : []; }
  catch { return []; }
}

export default function GameHeader({
  title,
  onExit,
  onGuestExit,
  hidden = false,
  isFullscreen = false,
  onToggleFullscreen,
  settingsOpen,
  onToggleSettings,
  extraActions,
  trackGameKey,
  audioMode = "playing",
  exitLabel = "Exit",
  hideBrand = false,
  mobileScoreOpen = false,
  onToggleMobileScore,
}: GameHeaderProps) {
  const flow = useGameFlow();
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exitInvitationId, setExitInvitationId] = useState<string | null>(null);
  const [registeredExitCards, setRegisteredExitCards] = useState<LessonCard[] | null>(null);
  const [registeredExitTopic, setRegisteredExitTopic] = useState<GameTopic | null>(null);
  const [guestExitTopic, setGuestExitTopic] = useState<GameTopic | null>(null);
  const exitInvitationOpen = useRef(false);
  const exitInvitationNavigating = useRef(false);
  const exitActionPending = useRef(false);
  const gameId = pathname.split("/")[2] ?? "";
  const flowTopicId = flow?.topic?.id ?? null;

  useEffect(() => {
    if (!user?.id || hidden) return;
    let idleId: number | null = null;
    let timeoutId: number | null = null;
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const schedule = () => {
      if (idleId !== null) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      const start = () => {
        const cards = readOriginalExitCards();
        if (!cards.length || lessonCardsEqual(cards, readLastSavedTray()) || wasExitPromptDismissed(cards, user.id)) return;
        const topicId = flowTopicId ?? getGameTopic(getLessonSourceTopic())?.id ?? findTopicForCards(cards)?.id ?? null;
        void prefetchLessonOwnership(user.id, cards, topicId);
      };
      if (idleWindow.requestIdleCallback) idleId = idleWindow.requestIdleCallback(start, { timeout: 800 });
      else timeoutId = window.setTimeout(start, 0);
    };
    schedule();
    window.addEventListener("lesson-tray-updated", schedule);
    window.addEventListener("classendo-lessons-changed", schedule);
    return () => {
      if (idleId !== null) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      window.removeEventListener("lesson-tray-updated", schedule);
      window.removeEventListener("classendo-lessons-changed", schedule);
    };
  }, [flowTopicId, hidden, pathname, user?.id]);

  useEffect(() => {
    if (!trackGameKey) return;
    gameAudio.setGame(trackGameKey);
    gameAudio.setMode("playing");
    const unlockAudio = () => gameAudio.unlock();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      gameAudio.dispose();
    };
  }, [trackGameKey]);

  useEffect(() => {
    if (trackGameKey) gameAudio.setMode(audioMode);
  }, [audioMode, trackGameKey]);


  useEffect(() => {
    document.body.classList.add("classendo-game-page");
    return () => document.body.classList.remove("classendo-game-page");
  }, []);

  useEffect(() => {
    document.body.classList.toggle("classendo-game-fullscreen", isFullscreen);
    return () => document.body.classList.remove("classendo-game-fullscreen");
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) {
      document.documentElement.style.removeProperty("--game-viewport-height");
      return;
    }

    const root = document.documentElement;
    const viewport = window.visualViewport;
    let firstFrame = 0;
    let settledFrame = 0;

    const setViewportHeight = () => {
      const height = viewport?.height ?? window.innerHeight;
      root.style.setProperty("--game-viewport-height", `${height}px`);
    };

    // Fullscreen changes can update Android Chrome's usable viewport one or two
    // frames after fullscreenchange. Read the live viewport on every lifecycle
    // event instead of preserving the pre-fullscreen height.
    const syncViewport = () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(settledFrame);
      firstFrame = requestAnimationFrame(() => {
        setViewportHeight();
        settledFrame = requestAnimationFrame(setViewportHeight);
      });
    };

    syncViewport();
    document.addEventListener("fullscreenchange", syncViewport);
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    viewport?.addEventListener("resize", syncViewport);

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(settledFrame);
      document.removeEventListener("fullscreenchange", syncViewport);
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
      viewport?.removeEventListener("resize", syncViewport);
      root.style.removeProperty("--game-viewport-height");
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const orientation = screen.orientation as LockableScreenOrientation;
    if (!orientation?.lock) return;
    void orientation.lock("landscape").catch(() => {
      // Safari and some managed devices do not allow orientation locking.
    });
    return () => {
      orientation.unlock?.();
    };
  }, [isFullscreen]);

  const toggleFullscreen = () => {
    setMobileMenuOpen(false);
    onToggleFullscreen?.();
  };

  const openSettings = () => {
    setMobileMenuOpen(false);
    onToggleSettings?.();
  };

  const exitGame = async () => {
    if (exitActionPending.current) return;
    exitActionPending.current = true;
    setMobileMenuOpen(false);
    const cards = readOriginalExitCards();
    if (user) {
      const topic = flow?.topic ?? getGameTopic(getLessonSourceTopic()) ?? findTopicForCards(cards) ?? null;
      if (cards.length && !lessonCardsEqual(cards, readLastSavedTray())) {
        const dismissed = wasExitPromptDismissed(cards, user.id);
        const alreadyOwned = dismissed ? undefined : getCachedLessonOwnership(user.id, cards, topic?.id ?? null);
        if (alreadyOwned === false && !dismissed) {
          setRegisteredExitCards(cards);
          setRegisteredExitTopic(topic);
          return;
        }
      }
    }
    if (!user && cards.length) {
      if (loading) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            exitActionPending.current = false;
            return;
          }
        } catch {
          // Keep the game open until authentication finishes; never guess that
          // a still-loading signed-in user is a guest.
          exitActionPending.current = false;
          return;
        }
      }
      if (exitInvitationOpen.current) return;
      exitInvitationOpen.current = true;
      exitInvitationNavigating.current = false;
      setGuestExitTopic(flow?.topic ?? findTopicForCards(cards) ?? null);
      const invitationId = crypto.randomUUID();
      setExitInvitationId(invitationId);
      void trackFreeGameEvent({ eventType: "guest_exit_signup_modal_viewed", gameKey: gameId, source: flow?.topic ? "public_topic" : "free_games", eventInstanceId: invitationId });
      return;
    }
    if (flow && !window.confirm("Leave this game? Your current scores and progress will reset.")) {
      exitActionPending.current = false;
      return;
    }
    if (flow && document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    if (flow?.topic) router.push(`/games?source=topics&topic=${flow.topic.id}`);
    else onExit();
  };
  const closeExitInvitation = () => {
    exitInvitationOpen.current = false;
    exitInvitationNavigating.current = false;
    exitActionPending.current = false;
    setExitInvitationId(null);
    setGuestExitTopic(null);
  };
  const closeRegisteredExitPrompt = () => {
    if (registeredExitCards) markExitPromptDismissed(registeredExitCards, user?.id ?? null);
    setRegisteredExitCards(null);
    setRegisteredExitTopic(null);
    exitActionPending.current = false;
  };
  const leaveRegisteredExitPrompt = () => {
    if (flow && !window.confirm("Leave this game? Your current scores and progress will reset.")) {
      exitActionPending.current = false;
      return;
    }
    if (registeredExitCards) markExitPromptDismissed(registeredExitCards, user?.id ?? null);
    setRegisteredExitCards(null);
    setRegisteredExitTopic(null);
    if (registeredExitTopic) router.push("/games?source=topics&topic=" + registeredExitTopic.id);
    else onExit();
  };
  const chooseExitDestination = async (destination: "/signup" | "/login" | "/games") => {
    if (!exitInvitationId || exitInvitationNavigating.current) return;
    exitInvitationNavigating.current = true;
    const tracked = trackFreeGameEvent({
      eventType: destination === "/games" ? "guest_exit_free_games_clicked" : "guest_exit_signup_clicked",
      gameKey: gameId,
      source: flow?.topic ? "public_topic" : "free_games",
      eventInstanceId: exitInvitationId,
    });
    if (destination !== "/games") await Promise.race([
      tracked,
      new Promise((resolve) => window.setTimeout(resolve, 2500)),
    ]);
    if (destination !== "/games") {
      const cards = readOriginalExitCards();
      if (cards.length) storePendingExitLesson(cards);
    }
    setExitInvitationId(null);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    const topic = flow?.topic ?? getGameTopic(getLessonSourceTopic()) ?? findTopicForCards(readOriginalExitCards());
    const saveName = topic ? "&save_exit_name=" + encodeURIComponent(topic.title + " lesson") : "";
    const nextPath = readOriginalExitCards().length ? "/flashcards?save_exit=1" + saveName : "/flashcards?onboarding=1";
    const path = destination === "/signup" ? "/signup?from=guest-exit&next=" + encodeURIComponent(nextPath)
      : destination === "/login" ? "/login?next=" + encodeURIComponent(nextPath) + "&from=guest-exit" : destination;
    if (onGuestExit) onGuestExit(path);
    else if (destination === "/games") onExit();
    else router.push(path);
  };
  const prepareGoogleExitSignup = async () => {
    if (!exitInvitationId) return false;
    const tracked = trackFreeGameEvent({ eventType: "guest_exit_signup_clicked", gameKey: gameId, source: flow?.topic ? "public_topic" : "free_games", eventInstanceId: exitInvitationId });
    await Promise.race([tracked, new Promise((resolve) => window.setTimeout(resolve, 2500))]);
    try {
      const cards = readOriginalExitCards();
      if (cards.length) storePendingExitLesson(cards);
    } catch {}
    return true;
  };
  const ExitIcon = exitLabel === "Back to home" ? Home : LogOut;

  if (hidden) return null;

  return <>
    <header data-game-header data-game-fullscreen={isFullscreen ? "true" : undefined} className="fixed top-0 left-0 right-0 z-50 border-b border-black/5 bg-[var(--color-bg-main)]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        {hideBrand ? <div className="hidden w-36 sm:block" aria-hidden="true" /> : <BrandButton className="hidden text-3xl font-extrabold text-blue-700 sm:block" />}

        <div className="sm:absolute sm:left-1/2 sm:-translate-x-1/2 pointer-events-none">
          <h1 className="text-lg font-bold text-[var(--color-text-main)] sm:text-2xl">{title}</h1>
          {flow?.topic && <button className="pointer-events-auto block text-xs font-semibold text-[#617857] sm:mx-auto" onClick={() => { if (window.confirm("Change topic? Your current scores and progress will reset.")) router.push(topicsUrl(flow.gameId, flow.topic?.id)); }}>{flow.topic.title} · {flow.topic.cards.length} cards · Change topic</button>}
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          {extraActions}

          {onToggleSettings ? (
            <Button
              variant={settingsOpen ? "primary" : "secondary"}
              onClick={openSettings}
              aria-label="Open settings"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm"
            >
              <Settings2 size={16} />
              Settings
            </Button>
          ) : null}

          {onToggleFullscreen ? (
            <Button
              variant="secondary"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm"
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              Fullscreen
            </Button>
          ) : null}

          <Button
            variant="secondary"
            onClick={exitGame}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm"
          >
            <ExitIcon size={16} />
            {exitLabel}
          </Button>
        </div>

        <div id="site-lesson-tray-slot" className="relative z-10" />

        {isFullscreen ? (
          <div className="flex items-center gap-1 sm:hidden">
            {onToggleMobileScore ? (
              <button
                type="button"
                onClick={onToggleMobileScore}
                className="rounded-full border border-black/10 bg-white/65 px-2.5 py-2 text-xs font-bold text-[var(--color-text-main)] shadow-sm"
                aria-label={mobileScoreOpen ? "Hide score" : "Show score"}
                aria-expanded={mobileScoreOpen}
                aria-controls="mobile-game-score-panel"
              >
                Score
              </button>
            ) : null}
            {onToggleSettings ? (
              <button
                type="button"
                onClick={openSettings}
                className="grid h-9 w-9 place-items-center rounded-full border border-black/10 bg-white/65 text-[var(--color-text-main)] shadow-sm"
                aria-label={settingsOpen ? "Close settings" : "Open settings"}
              >
                <Settings2 size={17} />
              </button>
            ) : null}
            {onToggleFullscreen ? (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="grid h-9 w-9 place-items-center rounded-full border border-black/10 bg-white/65 text-[var(--color-text-main)] shadow-sm"
                aria-label="Exit fullscreen"
              >
                <Minimize2 size={17} />
              </button>
            ) : null}
            <button
              type="button"
              onClick={exitGame}
              className="grid h-9 w-9 place-items-center rounded-full border border-black/10 bg-white/65 text-[var(--color-text-main)] shadow-sm"
              aria-label={exitLabel}
            >
              <ExitIcon size={17} />
            </button>
          </div>
        ) : (
        <div className="relative flex items-center gap-2 sm:hidden">
          {onToggleMobileScore ? (
            <button
              type="button"
              onClick={onToggleMobileScore}
              className="rounded-full border border-black/10 bg-white/70 px-3 py-2 text-xs font-bold text-[var(--color-text-main)] shadow-sm backdrop-blur transition hover:bg-white"
              aria-label={mobileScoreOpen ? "Hide score" : "Show score"}
              aria-expanded={mobileScoreOpen}
              aria-controls="mobile-game-score-panel"
            >
              Score
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-full border border-black/10 bg-white/55 text-[var(--color-text-main)] shadow-sm backdrop-blur transition hover:bg-white/85"
            aria-label={mobileMenuOpen ? "Close game controls" : "Open game controls"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-game-controls"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={20} />}
          </button>
          {mobileMenuOpen ? (
            <div id="mobile-game-controls" className="absolute right-0 top-12 z-[80] w-56 rounded-2xl border border-black/10 bg-white/95 p-2 shadow-[0_18px_48px_rgba(15,23,42,0.18)] backdrop-blur">
              {onToggleSettings ? <button type="button" onClick={openSettings} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-[#f2f6ee]"><Settings2 size={17} />Settings</button> : null}
              {onToggleFullscreen ? <button type="button" onClick={toggleFullscreen} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-[#f2f6ee]">{isFullscreen ? <Minimize2 size={17} /> : <RotateCw size={17} />}{isFullscreen ? "Exit fullscreen" : "Play landscape"}</button> : null}
              <button type="button" onClick={exitGame} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-[#fdf1ee]"><ExitIcon size={17} />{exitLabel}</button>
            </div>
          ) : null}
        </div>
        )}
      </div>
    </header>
    {registeredExitCards && <GameFlowDialog compact title="Take this lesson with you" onClose={closeRegisteredExitPrompt}>
      <p className="text-base leading-7 text-[#5c665c]">{registeredExitTopic ? `Save this ${registeredExitTopic.title} lesson to use again in your next class.` : "Save these flashcards to use again in your next class."}</p>
      <LessonCardPreview cards={registeredExitCards} />
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={leaveRegisteredExitPrompt} className="btn btn-secondary min-h-12 px-5 py-3">Leave without saving</button>
        <button type="button" onClick={async () => { const id = getEditingLessonSetId(); const editing = Boolean(id && getFlashcardEditIntent() === id); storePendingExitLesson(registeredExitCards); setRegisteredExitCards(null); setRegisteredExitTopic(null); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); const name = editing || !registeredExitTopic ? "" : "&save_exit_name=" + encodeURIComponent(registeredExitTopic.title + " lesson"); router.push("/flashcards?save_exit=1" + name + (editing ? "&edit_lesson=1" : "")); }} className="btn btn-primary min-h-12 px-5 py-3">Save this lesson</button>
      </div>
    </GameFlowDialog>}
    {exitInvitationId && <GameFlowDialog compact title="Take this lesson with you" onClose={closeExitInvitation}>
      <p className="text-base leading-7 text-[#5c665c]">{guestExitTopic ? `Save this ${guestExitTopic.title} lesson to use again in your next class.` : "Save these flashcards to use again in your next class."}</p>
      {readOriginalExitCards().length ? <LessonCardPreview cards={readOriginalExitCards()} /> : null}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <GoogleOAuthButton nextPath={readOriginalExitCards().length ? "/flashcards?save_exit=1" + (guestExitTopic ? "&save_exit_name=" + encodeURIComponent(guestExitTopic.title + " lesson") : "") : "/flashcards?onboarding=1"} guestExitContext onStart={prepareGoogleExitSignup} className="sm:flex-1" />
        <button type="button" onClick={() => void chooseExitDestination("/signup")} className="btn btn-primary min-h-12 w-full justify-center px-5 py-3 text-center sm:flex-1">Create Free Account</button>
        <button type="button" onClick={() => void chooseExitDestination("/login")} className="btn btn-secondary min-h-12 w-full justify-center px-5 py-3 text-center sm:flex-1">Log in</button>
        <button type="button" onClick={() => void chooseExitDestination("/games")} className="btn btn-secondary min-h-12 w-full justify-center px-5 py-3 text-center sm:flex-1">Back to Free Games</button>
      </div>
    </GameFlowDialog>}
  </>;
}
