"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, Gamepad2, HelpCircle, Play, Sparkles, X } from "lucide-react";
import { GameHowToModal, type GameGuideId } from "@/components/games/GameHowToModal";
import PageHeader from "@/components/navigation/PageHeader";
import ActivationChecklist from "@/components/dashboard/ActivationChecklist";
import { GAME_NAMES, getGameTopic, findTopicForCards, topicsUrl, gameUrl } from "@/lib/games/topics";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import { useTopicLaunch } from "@/components/games/useTopicLaunch";
import LessonTrayScroller from "@/components/shared/LessonTrayScroller";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import {
  clearLessonTray,
  subscribeToLessonTray,
  writeLessonTray,
} from "@/lib/lessons/tray";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { getFeaturedWeeklyGameId } from "@/lib/billing/featured";
import { useAuth } from "@/components/AuthProvider";
import { freeGamesSignupUrl, trackFreeGameEvent, trackUseOwnVocabularyClick } from "@/lib/games/free-analytics";
import { COOKIE_CONSENT_EVENT, type CookieConsent } from "@/lib/privacy/consent";

/**
 * Games Landing Page
 *
 * - A more intentional landing experience for the games area
 * - Keeps the lesson tray visible and gives the cards a more animated, inviting feel
 * - Leaves the actual game routes alone for now
 */

/* -------------------------
   Shared game engine types
   ------------------------- */
interface GameCard {
  id: string;
  word: string;
  image?: string;
}

interface GameEngineProps {
  cards: GameCard[];
  onExit: () => void;
  onStart?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
}

/* -------------------------
   Minimal reusable components
   ------------------------- */
function GameLayout({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="max-w-7xl mx-auto px-6 pb-12">
      <div className="bg-white rounded-2xl p-6 shadow-sm border mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{title}</h2>
            {subtitle && <p className="text-sm text-[var(--color-text-muted)] mt-1">{subtitle}</p>}
          </div>
        </div>
      </div>

      <div>{children}</div>
    </div>
  );
}

function GameEngine({ cards, onExit }: GameEngineProps) {
  useEffect(() => {
    return () => {
      // cleanup placeholder for future game logic
    };
  }, []);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border">
      <div className="text-center text-sm text-[var(--color-text-muted)] mb-4">
        Game engine stub — no gameplay implemented yet.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {cards.map((c) => (
          <div key={c.id} className="rounded-lg border p-3 flex flex-col items-center gap-2">
            <div className="w-full aspect-video rounded-md overflow-hidden bg-gray-100 mb-1">
              <img src={resolveLessonImageUrl(c.image ?? "/placeholder.png", 480) ?? "/placeholder.png"} alt={c.word} className="w-full h-full object-cover" />
            </div>
            <div className="text-sm font-medium text-center">{c.word.replaceAll("_", " ")}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 text-right">
        <button onClick={onExit} className="btn btn-secondary px-3 py-1 text-sm">
          Exit Game
        </button>
      </div>
    </div>
  );
}

/* -------------------------
   Games list + mapping
   ------------------------- */
const GAMES: { title: string; id: GameGuideId; subtitle?: string; image?: string }[] = [
  { title: "Image Reveal", id: "image-reveal", subtitle: "Reveal parts of the picture", image: "/games/image-reveal-art.png" },
  { title: "KaBoom!", id: "kaboom", subtitle: "Avoid the bombs and score points", image: "/games/kaboom-art.png" },
  { title: "Spin and Speak", id: "spin-and-speak", subtitle: "Spin the wheel for quick class practice", image: "/games/spin-and-speak-art.png" },
  { title: "Yes or No?", id: "yes-or-no", subtitle: "Quick decision questions", image: "/games/yes-or-no-art.png" },
  { title: "Choose Your Side", id: "choose-your-side", subtitle: "Move to the side you choose", image: "/games/choose-your-side-art.png" },
  { title: "Four Corners", id: "four-corners", subtitle: "Move to different corners", image: "/games/four-corners-art.png" },
  { title: "Memory Flip", id: "memory-flip", subtitle: "Match pairs", image: "/games/memory-flip-art.png" },
  { title: "Connect Four", id: "connect-four", subtitle: "Connect four tokens in a line to win", image: "/games/connect-four-art.png" },
  { title: "Whack-a-Word", id: "whack-a-word", subtitle: "Spot the right word before it disappears", image: "/games/whack-a-word-art.png" },
  { title: "Conquer", id: "conquer", subtitle: "Claim territory on a giant board", image: "/games/conquer-art.png" },
];

type GameInfo = (typeof GAMES)[number];

type GamePopularityEntry = {
  gameKey: string;
  count: number;
};

type GamePopularityPayload = {
  weekly: GamePopularityEntry[];
  allTime: GamePopularityEntry[];
};

const rankingFrames = [
  { border: "#e7cf84", background: "#fffaf0", shadow: "rgba(190, 154, 51, 0.18)" },
  { border: "#ccd1d7", background: "#f8fafc", shadow: "rgba(100, 116, 139, 0.15)" },
  { border: "#d9ad84", background: "#fff7f1", shadow: "rgba(161, 98, 55, 0.16)" },
] as const;

export default function GamesLandingPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [reuseGame, setReuseGame] = useState<string | null>(null);
  const retainedTopic = getGameTopic(params.get("topic"));
  const topicLaunch = useTopicLaunch(reuseGame ?? "image-reveal");
  const [lessonTray, setLessonTray] = useState<GameCard[]>([]);
  const [lessonTrayReady, setLessonTrayReady] = useState(false);
  const [helpGame, setHelpGame] = useState<GameInfo | null>(null);
  const [popularity, setPopularity] = useState<GamePopularityPayload | null>(null);
  const gameGridRef = useRef<HTMLDivElement | null>(null);
  const { access, canAccessGame } = useBillingAccess();
  const { user, loading: authLoading } = useAuth();
  const requestedSource = params.get("source");
  // Signed-in teachers should arrive at the vocabulary they have already prepared.
  // An explicit toggle choice remains respected for the current URL; Topics is the
  // default only when there are no lesson-tray cards to use.
  const source = !user
    ? "topics"
    : requestedSource === "topics" || requestedSource === "tray"
      ? requestedSource
      : !lessonTrayReady || lessonTray.length === 0 ? "topics" : "tray";
  const topicsMode = source === "topics";

  useEffect(() => {
    if (authLoading || (user && !lessonTrayReady)) return;

    const trackHubView = () => {
      void trackFreeGameEvent({
        eventType: "hub_viewed",
        source: topicsMode ? "public_topic" : "lesson_tray",
      });
    };

    trackHubView();

    // A visitor may accept analytics after this page has already mounted. Retry
    // then so the first funnel step is retained; session de-duplication keeps it
    // to one hub view per source.
    const onConsentChange = (event: Event) => {
      if ((event as CustomEvent<CookieConsent>).detail?.analytics) trackHubView();
    };
    window.addEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
  }, [authLoading, lessonTrayReady, topicsMode, user]);
  const trayTopic = findTopicForCards(lessonTray);
  function changeSource(next: "topics" | "tray") {
    router.replace(`/games?source=${next}`, { scroll: false });
  }
  const featuredGameId = access?.featuredGameId ?? getFeaturedWeeklyGameId();
  const featuredGame = GAMES.find((game) => game.id === featuredGameId) ?? {
    id: featuredGameId,
    title: "Whack-a-Word",
    subtitle: "Spot the right vocabulary word before it disappears.",
    image: undefined,
  };

  useEffect(() => {
    return subscribeToLessonTray((cards) => {
      setLessonTray(cards as GameCard[]);
      setLessonTrayReady(true);
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/games/popularity")
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json() as Promise<GamePopularityPayload>;
      })
      .then((payload) => {
        if (mounted) setPopularity(payload);
      })
      .catch((error) => {
        console.error("Failed to load game popularity:", error);
        if (mounted) setPopularity(null);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const removeFromLessonTray = (id: string) => {
    setLessonTray((prev) => {
      const next = prev.filter((c) => String(c.id) !== String(id));
      if (next.length > 0) writeLessonTray(next);
      else clearLessonTray();
      return next;
    });
  };

  const enterGame = (gameId: string) => {
    if (topicsMode && retainedTopic) { setReuseGame(gameId); return; }
    if (!topicsMode && access && !canAccessGame(gameId)) {
      void trackUseOwnVocabularyClick({ gameKey: gameId, topicId: trayTopic?.id, topicLabel: trayTopic?.title, topicCategory: trayTopic?.category, source: "free_games", action: "use_own_vocabulary" });
    }
    router.push(topicsMode ? topicsUrl(gameId) : gameUrl(gameId, trayTopic?.id));
  };

  const scrollToGames = () => {
    gameGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const statsByGameId = useMemo(() => {
    const weekly = new Map((popularity?.weekly ?? []).map((entry) => [entry.gameKey, entry.count] as const));
    const allTime = new Map((popularity?.allTime ?? []).map((entry) => [entry.gameKey, entry.count] as const));

    return GAMES.map((game) => ({
      ...game,
      weeklyCount: weekly.get(game.id) ?? 0,
      allTimeCount: allTime.get(game.id) ?? 0,
    }));
  }, [popularity]);

  const weeklyPopular = useMemo(() => {
    const sorted = [...statsByGameId].sort((left, right) => right.weeklyCount - left.weeklyCount || GAMES.findIndex((g) => g.id === left.id) - GAMES.findIndex((g) => g.id === right.id));
    return sorted.find((entry) => entry.weeklyCount > 0) ?? null;
  }, [statsByGameId]);

  const topThreeAllTime = useMemo(() => {
    return [...statsByGameId]
      .sort((left, right) => right.allTimeCount - left.allTimeCount || GAMES.findIndex((g) => g.id === left.id) - GAMES.findIndex((g) => g.id === right.id))
      .filter((entry) => entry.allTimeCount > 0)
      .slice(0, 3);
  }, [statsByGameId]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
      <div
        aria-hidden="true"
        className="pointer-events-none sticky top-0 z-[45] h-px bg-black/20"
      />

      {/* Header */}
      <PageHeader
        afterHeader={user && <div className="mx-auto max-w-7xl px-4 pt-4 md:px-6"><ActivationChecklist key={user.id} userId={user.id} /></div>}
        title="Free ESL Classroom Games for Teachers"
        description="Teacher-led games to play together with your class. Put Classendo on your classroom screen, choose a game and ready-made topic, and play together. No student accounts. No signup required."
        primaryItems={user ? [{ label: "Classroom", href: "/flashcards/classroom", tone: "classroom" }] : []}
        secondaryItems={user ? [
          { label: "Flashcards", href: "/flashcards" },
          { label: "My Lessons", href: "/dashboard" },
          { label: "Community", href: "/teacher/community" },
        ] : []}
        className="bg-[var(--color-bg-main)]/96"
      />

      {/* Lesson Tray */}
      <section className="sticky top-[73px] z-40 border-b border-black/5 bg-[var(--color-bg-main)]/96 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-3">
          {user && <div className="mb-3 inline-flex rounded-full border border-[#dce5d8] bg-white p-1" role="group" aria-label="Game vocabulary source">
            <button aria-pressed={topicsMode} onClick={() => changeSource("topics")} className={`rounded-full px-5 py-2 text-sm font-semibold ${topicsMode ? "bg-[#73965e] text-white" : "text-[#617857]"}`}>Topics</button>
            <button aria-pressed={!topicsMode} onClick={() => changeSource("tray")} className={`rounded-full px-5 py-2 text-sm font-semibold ${!topicsMode ? "bg-[#73965e] text-white" : "text-[#617857]"}`}>My Lesson Tray</button>
          </div>}
          {topicsMode ? <div className="rounded-2xl border border-[#dce5d8] bg-white/80 px-4 py-4">
            <p className="text-sm font-semibold">{retainedTopic ? `Current topic: ${retainedTopic.title}` : "Choose a game, then pick a topic."}</p>
            <p className="mt-1 text-xs text-[#718267]">{retainedTopic ? "Keep this topic for your next game, or choose another." : user ? "Your selected topic will load into your lesson tray when you start." : "Nouns, verbs, adjectives, phonics and prepositions — all free to play."}</p>
          </div> : <>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-black/5 bg-white/80 px-4 py-3 shadow-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--color-text-muted)]">
                <Sparkles size={12} className="text-[var(--color-accent)]" />
                Lesson tray
              </div>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Keep your lesson cards ready to launch into the classroom games.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-2 rounded-full border border-black/5 bg-[var(--color-bg-main)] px-3 py-1.5 text-[var(--color-text-main)]">
                <Gamepad2 size={13} className="text-[var(--color-accent)]" />
                {lessonTray.length} cards ready
              </span>
              <button onClick={() => (window.location.href = "/flashcards")} className="btn btn-secondary px-3 py-2 text-xs">
                {user ? "Add cards" : "Go back to Flashcards"}
              </button>
            </div>
          </div>

          <LessonTrayScroller className="mt-3 py-2" contentClassName="gap-3">
            {lessonTray.length === 0 && (
              <div className="px-4 py-2 rounded-lg border border-dashed border-black/20 text-sm text-[var(--color-text-muted)] whitespace-nowrap bg-white/70">
                Click flashcards to add
              </div>
            )}

            {lessonTray.map((card) => (
              <div
                key={card.id}
                className="group relative flex items-center gap-3 px-3 py-2 rounded-xl border bg-white/80 text-sm whitespace-nowrap shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-[rgba(30,64,175,0.18)]"
                style={{ minWidth: 140 }}
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center ring-1 ring-black/5">
                  <img
                    src={resolveLessonImageUrl(card.image ?? "/placeholder.png", 160)}
                    alt={card.word}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <span className="text-xs font-semibold text-gray-800">{card.word.replaceAll("_", " ")}</span>

                <button
                  onClick={() => removeFromLessonTray(card.id)}
                  className="absolute -top-0 -right-2 rounded-full border bg-white p-0.5 shadow transition-transform hover:-translate-y-0.5 hover:bg-red-50"
                  aria-label={`Remove ${card.word}`}
                >
                  <X size={12} className="text-red-500" />
                </button>
              </div>
            ))}
          </LessonTrayScroller>
          </>}
        </div>
      </section>

      {/* Main content */}
      <main className="pb-32">
        <div className="max-w-7xl mx-auto px-6">
          <section className="relative overflow-hidden rounded-[2rem] border border-black/5 bg-white/80 p-8 shadow-sm backdrop-blur-sm animate-fade-up">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(127,163,106,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(30,64,175,0.08),transparent_28%)]" />
            <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
              <div className="space-y-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-black/5 bg-[var(--color-bg-main)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--color-text-muted)]">
                  <Sparkles size={13} className="text-[var(--color-accent)]" />
                  Classroom games
                </span>

                <div className="space-y-3">
                  <h2 className="max-w-2xl text-4xl font-black tracking-tight text-[var(--color-text-main)] md:text-5xl">
                    Interactive Classroom Games
                  </h2>
                  <p className="max-w-2xl text-base text-[var(--color-text-muted)]">
                    {topicsMode ? "Choose a game, then explore 24 ready-made vocabulary topics." : "Fun learning activities automatically created from the cards you select."}
                  </p>
                  <p className="max-w-2xl text-sm font-semibold leading-6 text-[#6d8160]">
                    Teacher controls the game <span aria-hidden="true">•</span> Students play together <span aria-hidden="true">•</span> Projector / TV / interactive whiteboard
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => topicsMode ? scrollToGames() : router.push("/flashcards")}
                    className="btn btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm shadow-sm"
                  >
                    <Play size={15} />
                    {topicsMode ? "Choose a Classroom Game" : "Add cards in Flashcards"}
                  </button>
                  {!topicsMode && <button
                    onClick={scrollToGames}
                    className="btn btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm"
                  >
                    Go to games
                    <ArrowDown size={15} />
                  </button>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-black/5 bg-white/90 p-4 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--color-text-muted)]">Games</div>
                  <div className="mt-2 text-3xl font-black text-[var(--color-text-main)]">{GAMES.length}</div>
                  <div className="mt-1 text-sm text-[var(--color-text-muted)]">Ready to play now</div>
                  <div className="mt-2 text-xs font-semibold text-[#6d8160]">
                    {topicsMode ? "All free with ready-made topics" : `Free this week: ${featuredGame.title}`}
                  </div>
                </div>
                <div className="rounded-2xl border border-black/5 bg-white/90 p-4 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--color-text-muted)]">Most popular this week</div>
                  {weeklyPopular ? (
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-12 w-12 overflow-hidden rounded-2xl border border-black/5 bg-[var(--color-bg-main)] shadow-sm">
                        <img
                          src={weeklyPopular.image ?? "/placeholder.png"}
                          alt={weeklyPopular.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-lg font-black text-[var(--color-text-main)]">{weeklyPopular.title}</div>
                        <div className="text-sm text-[var(--color-text-muted)]">
                          {weeklyPopular.weeklyCount} plays this week
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 text-sm text-[var(--color-text-muted)]">Waiting for the first play this week.</div>
                  )}
                </div>
                <div className="col-span-2 rounded-2xl border border-black/5 bg-[linear-gradient(135deg,rgba(127,163,106,0.12),rgba(255,255,255,0.86))] p-4 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--color-text-muted)]">Top three all time</div>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    {topThreeAllTime.length > 0 ? (
                      topThreeAllTime.map((game, index) => (
                        <button
                          key={game.id}
                          onClick={() => enterGame(game.id)}
                          className="group min-h-[112px] rounded-2xl border-2 p-4 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(127,163,106,0.28)]"
                          style={{
                            borderColor: rankingFrames[index].border,
                            backgroundColor: rankingFrames[index].background,
                            boxShadow: `0 12px 28px ${rankingFrames[index].shadow}`,
                          }}
                          aria-label={`Open ${game.title}`}
                        >
                          <div className="flex h-full min-h-[76px] items-center justify-center">
                            <div className="text-xl font-black tracking-tight text-[var(--color-text-main)] transition-transform duration-300 group-hover:scale-[1.03]">
                              {game.title}
                            </div>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="min-h-[104px] rounded-2xl border border-dashed border-black/10 bg-white/40 md:col-span-3" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {!topicsMode && <section className="mt-10 overflow-hidden rounded-[1.8rem] border border-[#d8e5ce] bg-[linear-gradient(135deg,#f4f9ef_0%,#ffffff_48%,#fff8e6_100%)] p-5 shadow-[0_16px_38px_rgba(88,133,72,0.12)] md:p-6">
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_220px] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#bdd4ac] bg-white px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#4d6e3d]">
                    Free with an account
                  </span>
                  <span className="text-sm font-semibold text-[#6d8160]">This week&apos;s featured game</span>
                </div>
                <h2 className="mt-3 text-2xl font-black tracking-tight text-[var(--color-text-main)] md:text-3xl">Play {featuredGame.title} free this week</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
                  Create a free account, add your own lesson cards, then use this complete classroom game at no cost. The featured game changes each week.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {!user ? (
                    <Link onClick={() => void trackUseOwnVocabularyClick({ gameKey: featuredGame.id, source: "free_games", action: "create_account" })} href={freeGamesSignupUrl("/flashcards", { gameKey: featuredGame.id })} className="btn btn-primary px-5 py-3 text-sm">
                      Create a free account
                    </Link>
                  ) : lessonTray.length === 0 ? (
                    <button onClick={() => (window.location.href = "/flashcards")} className="btn btn-primary px-5 py-3 text-sm">
                      Add cards to play
                    </button>
                  ) : (
                    <button onClick={() => enterGame(featuredGame.id)} className="btn btn-primary px-5 py-3 text-sm">
                      Play {featuredGame.title}
                    </button>
                  )}
                  <span className="text-xs font-medium text-[#667663]">1. Add cards · 2. Open the game · 3. Teach</span>
                </div>
              </div>
              <div className="mx-auto aspect-[4/3] w-full max-w-[220px] overflow-hidden rounded-2xl border border-white/80 bg-white shadow-sm">
                <img src={featuredGame.image ?? "/placeholder.png"} alt={`${featuredGame.title} game preview`} className="h-full w-full object-cover" />
              </div>
            </div>
          </section>

          }
          <div className="mt-10 mb-6 flex items-end justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold">Choose a game</h3>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">{topicsMode ? "Pick a game to browse the free topics." : "Each game uses your lesson tray cards and opens in its own play space."}</p>
            </div>
          </div>

          <div ref={gameGridRef} id="games-grid" className="scroll-mt-[180px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {GAMES.map((g, index) => (
              (() => {
                const isLocked = !topicsMode && !trayTopic && access ? !canAccessGame(g.id) : false;
                const isFeaturedFree = !topicsMode && featuredGameId === g.id;
                const highlightFeatured = Boolean(access && !access.isPremium && isFeaturedFree);
                return (
              <div
                key={g.id}
                className={`group scroll-mt-[180px] rounded-[1.6rem] p-4 shadow-sm border transition-all duration-300 animate-fade-up ${
                  highlightFeatured
                    ? "cursor-pointer border-[#d7c27f] bg-[linear-gradient(180deg,#fffdf6_0%,#fff6df_100%)] shadow-[0_20px_46px_rgba(190,160,74,0.22)] ring-2 ring-[#f2df99]/80 hover:-translate-y-2 hover:shadow-[0_28px_58px_rgba(190,160,74,0.28)]"
                    : isLocked
                    ? "cursor-not-allowed border-[#eadfc6] bg-[#fffaf4]"
                    : "cursor-pointer border-black/5 bg-white/90 hover:-translate-y-2 hover:shadow-xl hover:border-[rgba(30,64,175,0.18)]"
                }`}
                style={{ animationDelay: `${index * 90}ms` }}
                role="button"
                tabIndex={0}
                onClick={() => enterGame(g.id)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    enterGame(g.id);
                  }
                }}
                aria-label={`Enter ${g.title}`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className={`inline-flex max-w-full items-center rounded-2xl px-4 py-2 text-xl font-semibold shadow-sm ${
                      highlightFeatured
                        ? "border border-[#e0ca87] bg-white text-[#7a5513] shadow-[0_10px_24px_rgba(190,160,74,0.16)]"
                        : "border border-black/5 bg-white/95"
                    }`}>
                    <span className="truncate">{g.title}</span>
                    </div>
                    {isFeaturedFree ? (
                      <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] ${
                        highlightFeatured
                          ? "border border-[#dfc77b] bg-[#fff2c7] text-[#9a6b14] shadow-sm"
                          : "border border-[#dbe3d1] bg-[#f7faf4] text-[#6d8160]"
                      }`}>
                        Free with an account
                      </span>
                    ) : null}
                    {isLocked ? (
                      <span className="rounded-full border border-[#eadfc6] bg-[#fff6ea] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b6a3f]">
                        Premium
                      </span>
                    ) : null}
                  </div>

                  {g.subtitle && <p className="text-sm text-[var(--color-text-muted)]">{g.subtitle}</p>}
                  {topicsMode && ["yes-or-no", "choose-your-side"].includes(g.id) && <p className="text-xs text-[#8b6a3f]">Write your sentences before playing.</p>}

                  <div className={`aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center relative ${
                    highlightFeatured
                      ? "bg-[linear-gradient(135deg,#fff4ce_0%,#fffdf5_54%,#edf7de_100%)] ring-1 ring-[#ead9a3]"
                      : "bg-gradient-to-br from-blue-50 via-white to-emerald-50"
                  }`}>
                    <div className={`absolute inset-0 transition-opacity duration-300 ${
                      highlightFeatured
                        ? "bg-[radial-gradient(circle_at_top_right,rgba(231,190,74,0.24),transparent_32%),radial-gradient(circle_at_bottom_left,rgba(127,163,106,0.16),transparent_34%)] opacity-100"
                        : "bg-[radial-gradient(circle_at_top_right,rgba(30,64,175,0.10),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(127,163,106,0.10),transparent_30%)] opacity-0 group-hover:opacity-100"
                    }`} />
                    {highlightFeatured ? (
                      <div className="absolute left-3 top-3 z-20 rounded-full border border-[#e1c97b] bg-white/88 px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] text-[#9a6b14] shadow-sm">
                        Special this week
                      </div>
                    ) : null}
                    <img
                      src={g.image ?? "/placeholder.png"}
                      alt={g.title}
                      className="relative z-10 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        enterGame(g.id);
                      }}
                      className={`px-4 py-2.5 text-sm flex items-center gap-2 shadow-sm transition-transform ${
                        isLocked ? "btn btn-secondary" : "btn btn-primary group-hover:translate-x-0.5"
                      }`}
                    >
                      <Play size={14} />
                      {topicsMode ? "Choose topic" : isLocked ? "Use my vocabulary" : "Play"}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setHelpGame(g as GameInfo);
                      }}
                      className="btn btn-secondary px-4 py-2.5 text-sm flex items-center gap-2 shadow-sm transition-transform group-hover:translate-x-0.5"
                    >
                      <HelpCircle size={14} />
                      How to play
                    </button>
                  </div>
                </div>
              </div>
                );
              })()
            ))}
          </div>
        </div>
      </main>

      {reuseGame && retainedTopic && !topicLaunch.confirmation && <GameFlowDialog title={GAME_NAMES[reuseGame]} onClose={() => setReuseGame(null)}>
        <p className="text-[#65705f]">Keep playing with {retainedTopic.title}?</p>
        <div className="mt-6 flex flex-wrap gap-3"><button className="btn btn-primary" disabled={topicLaunch.loading} onClick={() => topicLaunch.launch(retainedTopic)}>Play with {retainedTopic.title}</button><Link href={topicsUrl(reuseGame, retainedTopic.id)} className="btn btn-secondary">Choose another topic</Link></div>
      </GameFlowDialog>}
      {topicLaunch.confirmation}
      <GameHowToModal
        open={!!helpGame}
        game={helpGame as GameInfo | null}
        lessonCards={topicsMode ? [] : lessonTray}
        onClose={() => setHelpGame(null)}
      />
    </div>
  );
}
