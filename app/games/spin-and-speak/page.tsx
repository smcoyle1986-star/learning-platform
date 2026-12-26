"use client";

import { readGameTrayRaw } from "@/lib/games/session";
import { assemblePhrase, hintPositions, normalizePhrase, phraseLetters, phraseWords } from "@/lib/games/spin-phrase";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import GameHeader from "@/components/games/GameHeader";
import { MobileScorePanel } from "@/components/games/MobileScorePanel";
import { GameSettingsDropdown } from "@/components/games/GameSettingsSurface";
import GameAudioSettings from "@/components/games/GameAudioSettings";
import { GameWinnerModal } from "@/components/games/GameWinnerModal";
import PhaserGameHost from "@/components/games/phaser/PhaserGameHost";
import { trackGameStart } from "@/lib/games/track-game-start";
import { gameAudio } from "@/lib/games/audio/game-audio";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import {
  createSpinWheelGame,
  type SpinSegment,
  type SpinWheelApi,
  type SpinWheelEvent,
} from "@/lib/games/phaser/spin-wheel";

type GameCard = {
  id: string;
  word: string;
  image?: string | null;
};

type Team = {
  id: string;
  name: string;
  score: number;
};


type ScrambleTile = {
  id: string;
  letter: string;
};

/* Keep Act and Read, replacing the other actions with spelling and scrambling. */
const SEGMENTS: SpinSegment[] = [
  { id: "act", label: "Act" },
  { id: "read", label: "Read" },
  { id: "spell", label: "Spell" },
  { id: "scramble", label: "Scramble" },
];

export default function SpinAndSpeakPage() {
  const router = useRouter();
  const sceneApiRef = useRef<SpinWheelApi | null>(null);

  // Fullscreen handling
  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    function onFullChange() {
      setIsFullscreen(!!document.fullscreenElement);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
    document.addEventListener("fullscreenchange", onFullChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFullChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  function enterFullscreen() {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  function exitFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) exitFullscreen();
    else enterFullscreen();
  }

  // Lesson tray (read-only)
  const [tray, setTray] = useState<GameCard[]>([]);
  useEffect(() => {
    try {
      const raw = readGameTrayRaw();
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const normalized = parsed.map((c: Record<string, unknown>) => ({
          id: String(c.id ?? c.word ?? Math.random().toString(36).slice(2)),
          word: String(c.word ?? c.text ?? ""),
          image: resolveLessonImageUrl(
            typeof c.image === "string" ? c.image : typeof c.image_id === "string" ? c.image_id : typeof c.img === "string" ? c.img : null,
            1024,
          ),
        })) as GameCard[];
        setTray(normalized);
      }
    } catch (e) {
      console.error("Failed to load lesson tray", e);
    }
  }, []);

  // Teams & scoreboard
  const [teams, setTeams] = useState<Team[]>([
    { id: "team-1", name: "Team 1", score: 0 },
    { id: "team-2", name: "Team 2", score: 0 },
  ]);
  const [activeTeamIndex, setActiveTeamIndex] = useState(0);
  const [mobileScoreOpen, setMobileScoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  function addTeam() {
    if (teams.length >= 6) return;
    const next = teams.length + 1;
    setTeams((s) => [...s, { id: `team-${next}`, name: `Team ${next}`, score: 0 }]);
  }
  function removeTeam() {
    setTeams((s) => {
      if (s.length <= 1) return s;
      const next = s.slice(0, -1);
      setActiveTeamIndex((i) => Math.min(i, next.length - 1));
      return next;
    });
  }
  function resetScores() {
    setTeams((s) => s.map((t) => ({ ...t, score: 0 })));
  }
  function adjustScore(id: string, delta: number) {
    setTeams((s) => s.map((t) => (t.id === id ? { ...t, score: Math.max(0, t.score + delta) } : t)));
  }

  // Local used card tracking (do not mutate lesson tray)
  const [usedIndices, setUsedIndices] = useState<number[]>([]);
  function pickRandomCardIndex(): number | null {
    if (tray.length === 0) return null;
    const all = tray.map((_, i) => i);
    const unused = all.filter((i) => !usedIndices.includes(i));
    if (unused.length === 0) return null;
    return unused[Math.floor(Math.random() * unused.length)];
  }
  const [currentCardIndex, setCurrentCardIndex] = useState<number | null>(null);
  useEffect(() => {
    if (tray.length > 0 && currentCardIndex === null && usedIndices.length === 0) {
      setCurrentCardIndex(Math.floor(Math.random() * tray.length));
    }
  }, [tray.length, currentCardIndex, usedIndices.length]);
  function drawNewCard() {
    const pick = pickRandomCardIndex();
    setCurrentCardIndex(pick);
  }

  const [spinning, setSpinning] = useState(false);
  const [landedSegment, setLandedSegment] = useState<SpinSegment | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [showSpellHint, setShowSpellHint] = useState(false);
  const spellHintShownRef = useRef(false);
  const [spellRevealed, setSpellRevealed] = useState<boolean[]>([]);
  const [scrambleBank, setScrambleBank] = useState<ScrambleTile[]>([]);
  const [scrambleSlots, setScrambleSlots] = useState<Array<ScrambleTile | null>>([]);
  const [scrambleAnswerRevealed, setScrambleAnswerRevealed] = useState(false);
  const [spellEntry, setSpellEntry] = useState<string[]>([]);
  const [locked, setLocked] = useState<number[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [failureAnswer, setFailureAnswer] = useState<string | null>(null);
  const resolvedRef = useRef(false);
  const nextTeamRef = useRef(false);
  const draggedTileRef = useRef<string | null>(null);
  const [showCardWord, setShowCardWord] = useState(true);
  const [showPointsPrompt, setShowPointsPrompt] = useState(false);
  const [showPointsSpinner, setShowPointsSpinner] = useState(false);
  const [spinningPoints, setSpinningPoints] = useState(1);
  const [awardedPoints, setAwardedPoints] = useState<number | null>(null);
  const pointsSpinIntervalRef = useRef<number | null>(null);
  const pointsSpinTimeoutRef = useRef<number | null>(null);
  const pointsAwardTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showSpellHint) return;
    const dismissHint = () => setShowSpellHint(false);
    window.addEventListener("pointerdown", dismissHint);
    return () => window.removeEventListener("pointerdown", dismissHint);
  }, [showSpellHint]);

  function setupAction(segment: SpinSegment, card: GameCard | null) {
    const letters = phraseLetters(card?.word ?? "");
    const separators = letters.map((c, i) => /[a-z]/i.test(c) ? -1 : i).filter(i => i >= 0);
    setSpellEntry(letters.map(c => /[a-z]/i.test(c) ? "" : c));
    setLocked(separators);
    setHintUsed(false);
    setFailureAnswer(null);
    resolvedRef.current = false;
    if (segment.id === "spell") {
      setSpellRevealed(letters.map(() => false));
      if (!spellHintShownRef.current) {
        spellHintShownRef.current = true;
        setShowSpellHint(true);
      }
    }
    if (segment.id === "scramble") {
      const shuffled = [...letters]
        .map((letter, index) => ({ id: `scramble-${index}`, letter }))
        .sort(() => Math.random() - 0.5);
      setScrambleBank(shuffled);
      setScrambleSlots(letters.map(() => null));
      setScrambleAnswerRevealed(false);
    }
  }

  function revealSpellLetter(index: number) {
    setSpellRevealed((current) => current.map((revealed, itemIndex) => itemIndex === index ? true : revealed));
    gameAudio.playEffect("ui-click");
  }

  function revealAllSpellLetters() {
    setSpellRevealed((current) => current.map(() => true));
    gameAudio.playEffect("reveal");
  }

  function placeScrambleTile(tileId: string, targetIndex: number) {
    const sourceIndex = scrambleSlots.findIndex((tile) => tile?.id === tileId);
    const bankIndex = scrambleBank.findIndex((tile) => tile.id === tileId);
    const movingTile = sourceIndex >= 0 ? scrambleSlots[sourceIndex] : scrambleBank[bankIndex];
    if (!movingTile || locked.includes(targetIndex) || (sourceIndex >= 0 && locked.includes(sourceIndex))) return;
    const replacedTile = scrambleSlots[targetIndex];
    setScrambleSlots((current) => {
      const next = [...current];
      if (sourceIndex >= 0) next[sourceIndex] = replacedTile;
      next[targetIndex] = movingTile;
      return next;
    });
    setScrambleBank((current) => {
      if (bankIndex >= 0) return current.filter((tile) => tile.id !== tileId);
      return replacedTile ? [...current, replacedTile] : current;
    });
    gameAudio.playEffect("ui-click");
  }

  function returnScrambleTileToBank(tileId: string) {
    const sourceIndex = scrambleSlots.findIndex((tile) => tile?.id === tileId);
    if (sourceIndex < 0 || locked.includes(sourceIndex)) return;
    const tile = scrambleSlots[sourceIndex];
    if (!tile) return;
    setScrambleSlots((current) => current.map((item, index) => index === sourceIndex ? null : item));
    setScrambleBank((current) => [...current, tile]);
  }

  function useHint() {
    if (hintUsed || !currentCard || resolvedRef.current) return;
    const letters = phraseLetters(currentCard.word).map(letter => letter.toUpperCase());
    const vowels = hintPositions(letters, true);
    const consonants = hintPositions(letters, false);
    const positions = vowels.length && consonants.length ? (Math.random() < 0.5 ? vowels : consonants) : vowels.length ? vowels : consonants;
    setHintUsed(true);
    setLocked(Array.from(new Set([...locked, ...positions])));
    if (landedSegment?.id === "spell") {
      setSpellEntry(previous => letters.map((c, i) => positions.includes(i) ? c : previous[i] ?? ""));
    } else if (landedSegment?.id === "scramble") {
      const all = [...scrambleBank, ...scrambleSlots.filter((t): t is ScrambleTile => t !== null)];
      const next = [...scrambleSlots];
      for (const i of positions) {
        const tile = all.find(t => t.id === `scramble-${i}`);
        if (!tile) continue;
        const old = next.findIndex(t => t?.id === tile.id);
        if (old >= 0) next[old] = null;
        next[i] = tile;
      }
      setScrambleSlots(next);
      setScrambleBank(all.filter(t => !next.some(slot => slot?.id === t.id)));
    }
    gameAudio.playEffect("reveal");
  }

  function enterLetter(letter: string) {
    if (resolvedRef.current || !/^[a-z]$/i.test(letter)) return;
    setSpellEntry(previous => {
      const index = previous.findIndex((c, i) => !c && !locked.includes(i));
      if (index < 0) return previous;
      return previous.map((c, i) => i === index ? letter.toUpperCase() : c);
    });
  }
  function backspaceLetter() {
    setSpellEntry(previous => {
      const index = previous.reduce((last, c, i) => c && !locked.includes(i) ? i : last, -1);
      return previous.map((c, i) => i === index ? "" : c);
    });
  }
  function clearLetters() {
    if (landedSegment?.id === "spell") setSpellEntry(previous => previous.map((c, i) => locked.includes(i) ? c : ""));
    else {
      const all = [...scrambleBank, ...scrambleSlots.filter((t): t is ScrambleTile => t !== null)];
      const next = scrambleSlots.map((t, i) => locked.includes(i) ? t : null);
      setScrambleSlots(next);
      setScrambleBank(all.filter(t => !next.some(slot => slot?.id === t.id)));
    }
  }
  function checkLetters() {
    if (!currentCard || resolvedRef.current) return;
    const slots = landedSegment?.id === "spell" ? spellEntry : scrambleSlots.map(tile => tile?.letter ?? null);
    const answer = assemblePhrase(currentCard.word, slots);
    if (normalizePhrase(answer) === normalizePhrase(currentCard.word)) onCorrect();
    else failRound();
  }
  // Timer
  const TIMER_OPTIONS = [10, 15, 20, 30] as const;
  const [turnLength, setTurnLength] = useState<number>(30);
  const [timerSeconds, setTimerSeconds] = useState<number | null>(null);
  const [timerActive, setTimerActive] = useState(false);
  const timerIdRef = useRef<number | null>(null);
  useEffect(() => {
    setShowCardWord(timerActive && !showPopup && !showPointsPrompt && !showPointsSpinner);
  }, [timerActive, showPopup, showPointsPrompt, showPointsSpinner]);
  useEffect(() => {
    if (!timerActive || timerSeconds === null) return;
    if (timerSeconds <= 0) {
      handleTimerEnd();
      return;
    }
    const id = window.setTimeout(() => setTimerSeconds((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [timerSeconds, timerActive]);
  function startTimer(seconds: number) {
    setTimerSeconds(seconds);
    setTimerActive(true);
  }
  function clearTimer() {
    setTimerActive(false);
    setTimerSeconds(null);
    if (timerIdRef.current) {
      window.clearTimeout(timerIdRef.current);
      timerIdRef.current = null;
    }
  }
  function handleTimerEnd() {
    failRound();
  }

  function failRound() {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    clearTimer();
    nextTeamRef.current = false;
    setFailureAnswer(currentCard?.word ?? "");
  }

  useEffect(() => {
    if (!timerActive || (landedSegment?.id !== "spell" && landedSegment?.id !== "scramble")) return;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName))) return;
      if (event.key === "Enter") { event.preventDefault(); checkLetters(); }
      else if (event.key === "Backspace") {
        event.preventDefault();
        if (landedSegment?.id === "spell") backspaceLetter();
        else {
          const tile = [...scrambleSlots].reverse().find(t => t && !locked.includes(scrambleSlots.indexOf(t)));
          if (tile) returnScrambleTileToBank(tile.id);
        }
      } else if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault();
        if (landedSegment?.id === "spell") enterLetter(event.key);
        else {
          const tile = scrambleBank.find(t => t.letter.toUpperCase() === event.key.toUpperCase());
          const index = scrambleSlots.findIndex(t => !t);
          if (tile && index >= 0) placeScrambleTile(tile.id, index);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function clearPointsSpinnerTimers() {
    gameAudio.stopLoop("points-spin");
    if (pointsSpinIntervalRef.current) {
      window.clearInterval(pointsSpinIntervalRef.current);
      pointsSpinIntervalRef.current = null;
    }
    if (pointsSpinTimeoutRef.current) {
      window.clearTimeout(pointsSpinTimeoutRef.current);
      pointsSpinTimeoutRef.current = null;
    }
    if (pointsAwardTimeoutRef.current) {
      window.clearTimeout(pointsAwardTimeoutRef.current);
      pointsAwardTimeoutRef.current = null;
    }
  }

  function handleSpinSceneEvent(event: SpinWheelEvent) {
    if (event.type === "spin-start") {
      setSpinning(true);
      gameAudio.playEffect("ui-click");
      gameAudio.playLoop("spinning");
      return;
    }

    if (event.type === "spin-landed") {
      setSpinning(false);
      gameAudio.stopLoop("spinning");
      setLandedSegment(event.segment);
      setupAction(event.segment, currentCard);
      gameAudio.playEffect("reveal");
      setShowPopup(true);
      window.setTimeout(() => {
        setShowPopup(false);
        startTimer(turnLength);
      }, 1500);
    }
  }

  function spinWheel() {
    if (spinning || timerActive || showPopup || showPointsPrompt || showPointsSpinner || tray.length === 0) return;
    trackGameStart("spin-and-speak");
    sceneApiRef.current?.spin();
  }

  // Turn resolution
  function onCorrect() {
    if (resolvedRef.current || showPointsPrompt || showPointsSpinner) return;
    resolvedRef.current = true;
    gameAudio.playEffect("correct");
    clearTimer();
    setTimerSeconds(null);
    setShowPointsPrompt(true);
    setShowPointsSpinner(false);
    setAwardedPoints(null);
    clearPointsSpinnerTimers();
  }
  function onPass() {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    resolveTurn();
  }
  function resolveTurn() {
    const nextUsed = currentCardIndex === null ? usedIndices : Array.from(new Set([...usedIndices, currentCardIndex]));
    setUsedIndices(nextUsed);
    clearTimer();
    setFailureAnswer(null);
    setActiveTeamIndex((i) => (i + 1) % teams.length);
    setLandedSegment(null);
    setLocked([]);
    setHintUsed(false);
    setSpellEntry([]);
    setScrambleSlots([]);
    setScrambleBank([]);
    const available = tray.map((_, i) => i).filter(i => !nextUsed.includes(i));
    setCurrentCardIndex(available.length ? available[Math.floor(Math.random() * available.length)] : null);
  }
  function teacherEndTimerEarly() {
    failRound();
  }

  function startPointsSpinner() {
    if (!showPointsPrompt || showPointsSpinner) return;
    const scoringTeamIndex = activeTeamIndex;
    setShowPointsPrompt(false);
    setShowPointsSpinner(true);
    setAwardedPoints(null);
    clearPointsSpinnerTimers();
    gameAudio.playLoop("points-spin");

    pointsSpinIntervalRef.current = window.setInterval(() => {
      setSpinningPoints(1 + Math.floor(Math.random() * 10));
    }, 90);

    pointsSpinTimeoutRef.current = window.setTimeout(() => {
      clearPointsSpinnerTimers();
      const finalPoints = 1 + Math.floor(Math.random() * 10);
      setSpinningPoints(finalPoints);
      setAwardedPoints(finalPoints);
      window.requestAnimationFrame(() => gameAudio.playEffect("winner"));
      pointsAwardTimeoutRef.current = window.setTimeout(() => {
        setTeams((prev) => prev.map((t, idx) => (idx === scoringTeamIndex ? { ...t, score: t.score + finalPoints } : t)));

        window.setTimeout(() => {
          setShowPointsSpinner(false);
          setAwardedPoints(null);
          resolveTurn();
        }, 650);
      }, 1500);
    }, 4000);
  }

  // Winner detection
  const allUsed = tray.length > 0 && usedIndices.length >= tray.length;
  const [winnerModalOpen, setWinnerModalOpen] = useState(false);
  const [winnerTeam, setWinnerTeam] = useState<Team | null>(null);
  useEffect(() => {
    if (allUsed) {
      const winner = teams.reduce((best, t) => (t.score > best.score ? t : best), teams[0]);
      setWinnerTeam(winner);
      setWinnerModalOpen(true);
      gameAudio.playEffect("winner");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allUsed]);

  useEffect(() => {
    return () => {
      clearPointsSpinnerTimers();
    };
  }, []);

  function resetGame(fullResetScores = false) {
    setUsedIndices([]);
    setLandedSegment(null);
    setShowPopup(false);
    setShowSpellHint(false);
    setSpellRevealed([]);
    setScrambleBank([]);
    setScrambleSlots([]);
    setScrambleAnswerRevealed(false);
    spellHintShownRef.current = false;
    setShowCardWord(false);
    setSpinning(false);
    setShowPointsPrompt(false);
    setShowPointsSpinner(false);
    setAwardedPoints(null);
    clearPointsSpinnerTimers();
    clearTimer();
    setWinnerModalOpen(false);
    setWinnerTeam(null);
    drawNewCard();
    if (fullResetScores) resetScores();
  }

  const remainingCount = Math.max(0, tray.length - usedIndices.length);

  // --- SAFE image handling: compute currentCard & imgSrc so we never pass empty string to <img src=...>
  const currentCard = currentCardIndex !== null && tray[currentCardIndex] ? tray[currentCardIndex] : null;
  const imgSrc =
    currentCard && typeof currentCard.image === "string" && currentCard.image.trim().length > 0
      ? currentCard.image.trim()
      : null;
  const shouldBlurCardImage = !showCardWord;

  return (
    <div className="min-h-screen bg-[hsl(140,40%,95%)] text-black antialiased"> {/* pastel green background */}
      <GameHeader
        title="Spin & Speak"
        onExit={() => router.push("/games")}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((s) => !s)}
        trackGameKey="spin-and-speak"
        audioMode={timerActive && timerSeconds !== null && timerSeconds <= 3 ? "countdown" : timerActive ? "playing" : "idle"}
        mobileScoreOpen={mobileScoreOpen}
        onToggleMobileScore={() => setMobileScoreOpen((open) => !open)}
      />

      {/* Main */}
      <main data-game-stage className="game-mobile-stage-shell game-spin-speak-stage pt-[72px] h-[calc(100vh-72px)] px-3 sm:px-4">
        <div className="spin-speak-layout max-w-7xl mx-auto">
          <MobileScorePanel open={mobileScoreOpen}>
          <section className="spin-speak-scorebar bg-white/90 rounded-2xl border border-black/5 shadow-sm px-3 py-2.5" aria-label="Scoreboard">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-[var(--color-text-main)]">Scoreboard</span>
                <span className="text-xs text-[var(--color-text-muted)]">{remainingCount} cards left</span>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {teams.map((team, idx) => {
                  const isActive = idx === activeTeamIndex;
                  return (
                    <div key={team.id} className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition ${isActive ? "border-indigo-400 bg-indigo-50 shadow-sm" : "border-black/10 bg-white"}`}>
                      <span className="max-w-24 truncate text-xs font-semibold">{team.name}</span>
                      <span className={`${isActive ? "text-xl font-extrabold active-score" : "text-lg font-bold"}`}>{team.score}</span>
                      <button onClick={() => adjustScore(team.id, -1)} aria-label={`Remove a point from ${team.name}`} className="btn btn-secondary px-2 py-0.5 text-sm">−</button>
                      <button onClick={() => adjustScore(team.id, +1)} aria-label={`Add a point to ${team.name}`} className="btn btn-secondary px-2 py-0.5 text-sm">+</button>
                    </div>
                  );
                })}
                <button onClick={() => resetGame(false)} className="btn btn-secondary px-3 py-1.5 text-xs font-semibold">Reset turn</button>
              </div>
            </div>
          </section>
          </MobileScorePanel>

          <div className="spin-speak-playfield">
            <section className="spin-speak-wheel flex flex-col items-center min-h-0">
              <div className="spin-speak-wheel-canvas rounded-2xl overflow-hidden border border-black/5 bg-[hsl(140,40%,95%)]">
                <PhaserGameHost
                  className="w-full h-full"
                  createGame={(context) => createSpinWheelGame({ ...context, segments: SEGMENTS })}
                  onEvent={handleSpinSceneEvent}
                  onApiReady={(api) => {
                    sceneApiRef.current = api as SpinWheelApi | null;
                  }}
                />
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={spinWheel}
                  disabled={spinning || timerActive || showPopup || showPointsPrompt || showPointsSpinner || tray.length === 0}
                  className={`btn btn-primary px-8 py-4 text-xl md:text-2xl font-extrabold shadow-2xl transition ${
                    spinning || timerActive || showPopup || showPointsPrompt || showPointsSpinner || tray.length === 0 ? "opacity-60 cursor-not-allowed" : "hover:scale-105"
                  } ${!spinning && !timerActive && !showPopup && !showPointsPrompt && !showPointsSpinner && tray.length > 0 ? "spin-pulse" : ""}`}
                >
                  SPIN
                </button>
                <span className="text-sm text-gray-700 whitespace-nowrap">{remainingCount} remaining</span>
              </div>
            </section>

            <section className={`spin-speak-card-panel bg-white rounded-3xl shadow-2xl min-h-0 overflow-hidden ${timerActive && (landedSegment?.id === "spell" || landedSegment?.id === "scramble") ? "spin-speak-letter-panel" : ""}`}>
              <div className="spin-speak-card-visual">
                {currentCard ? (
                  imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={currentCard.word ?? ""}
                      className={`object-contain w-full h-full p-3 md:p-5 transition-all duration-300 ${
                        shouldBlurCardImage ? "blur-xl scale-[1.03]" : "blur-0 scale-100"
                      }`}
                    />
                  ) : (
                    <div className="text-2xl text-gray-400">No image</div>
                  )
                ) : (
                  <div className="text-xl text-gray-500">No card</div>
                )}
              </div>

              {showPopup && landedSegment && !showPointsPrompt && !showPointsSpinner && (
                <div className="absolute inset-0 z-30 flex items-center justify-center px-4 pointer-events-none">
                  <div className="bg-white/95 border border-black/10 rounded-[2rem] shadow-[0_26px_80px_rgba(15,23,42,0.22)] px-8 py-7 text-center animate-zoom-in w-[min(90vw,32rem)]">
                    <div className="text-sm uppercase tracking-[0.3em] text-[var(--color-text-muted)] mb-2">Spin result</div>
                    <div className="text-3xl md:text-4xl font-extrabold">{landedSegment.label}</div>
                  </div>
                </div>
              )}

              <div className="spin-speak-turnbar">
                {!showPopup && (landedSegment?.id === "spell" || landedSegment?.id === "scramble") && currentCard ? (
                  <div className="grid w-full min-w-0 justify-items-center gap-3">
                    <div className="text-sm font-semibold text-[var(--color-text-muted)]">{landedSegment.id === "spell" ? "Spell the word" : "Arrange the letters"}</div>
                    <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-4 gap-y-3" aria-label="Answer positions">
                      {phraseWords(currentCard.word).map((word, wordIndex, words) => {
                        const start = words.slice(0, wordIndex).reduce((count, part) => count + Array.from(part).length, 0);
                        return (
                          <div key={wordIndex} role="group" aria-label={`Word ${wordIndex + 1}`} className="flex max-w-full flex-wrap justify-center gap-1.5">
                            {Array.from(word, (_, offset) => {
                              const index = start + offset;
                              const item = landedSegment.id === "spell" ? spellEntry[index] : scrambleSlots[index];
                              return <button key={index} type="button" disabled={locked.includes(index)}
                                onDragOver={e => e.preventDefault()}
                                onDrop={() => { if (draggedTileRef.current) placeScrambleTile(draggedTileRef.current, index); draggedTileRef.current = null; }}
                                onClick={() => { if (landedSegment.id === "scramble" && typeof item !== "string" && item) returnScrambleTileToBank(item.id); }}
                                className={`h-11 w-9 shrink-0 rounded-lg border-2 text-xl font-bold uppercase sm:h-14 sm:w-12 sm:rounded-xl sm:text-2xl ${locked.includes(index) ? "border-green-600 bg-green-100" : "border-slate-300 bg-white"}`}
                                aria-label={`Answer position ${index + 1}`}>
                                {typeof item === "string" ? item || "_" : item?.letter ?? "_"}
                              </button>;
                            })}
                          </div>
                        );
                      })}
                    </div>
                    {landedSegment.id === "spell" ? (
                      <div className="flex flex-wrap justify-center gap-2" aria-label="Letter keyboard">
                        {Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").map(letter => <button key={letter} type="button" onClick={() => enterLetter(letter)} className="h-11 w-10 rounded-lg border border-green-200 bg-white text-lg font-bold shadow-sm">{letter}</button>)}
                      </div>
                    ) : (
                      <div className="flex w-full min-w-0 flex-wrap justify-center gap-2" aria-label="Available letters"
                        onDragOver={e => e.preventDefault()} onDrop={() => { if (draggedTileRef.current) returnScrambleTileToBank(draggedTileRef.current); draggedTileRef.current = null; }}>
                        {scrambleBank.map(tile => <button key={tile.id} type="button" draggable
                          onDragStart={() => { draggedTileRef.current = tile.id; }} onDragEnd={() => { draggedTileRef.current = null; }}
                          onClick={() => { const index = scrambleSlots.findIndex(t => !t); if (index >= 0) placeScrambleTile(tile.id, index); }}
                          className="h-14 w-12 rounded-xl border-2 border-violet-300 bg-violet-100 text-2xl font-bold uppercase text-violet-900">{tile.letter}</button>)}
                      </div>
                    )}
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" disabled={hintUsed} onClick={useHint} className="btn btn-secondary">{hintUsed ? "Hint used" : "Hint"}</button>
                      {landedSegment.id === "spell" && <button type="button" onClick={backspaceLetter} className="btn btn-secondary">Backspace</button>}
                      <button type="button" onClick={clearLetters} className="btn btn-secondary">Clear</button>
                      <button type="button" onClick={checkLetters} className="btn btn-primary">Check</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontFamily: "var(--font-comic-neue), 'Comic Sans MS', cursive" }} className="spin-speak-prompt font-bold text-[var(--color-text-main)]">
                    {showCardWord && currentCard ? currentCard.word : "Ready to spin"}
                  </div>
                )}
                <div className="spin-speak-turn-controls flex flex-wrap items-center justify-center gap-2">
                  <div className={`px-4 py-2 rounded-2xl font-bold text-xl ${timerActive && timerSeconds !== null && timerSeconds <= 3 ? "bg-red-500 text-white animate-pulse-fast" : "bg-[#f3f7ee] text-[var(--color-text-main)]"}`}>
                    {timerActive && timerSeconds !== null ? `${timerSeconds}s` : "Ready"}
                  </div>
                  {timerActive && (
                    <>
                      {(landedSegment?.id === "read" || landedSegment?.id === "act") && <button onClick={onCorrect} className="btn btn-primary px-4 py-2 font-bold shadow">Correct</button>}
                      <button onClick={onPass} className="btn btn-secondary px-4 py-2 font-semibold shadow">Pass</button>
                      <button onClick={teacherEndTimerEarly} className="btn btn-secondary px-3 py-2 text-sm">End early</button>
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {winnerModalOpen && winnerTeam && (
        <GameWinnerModal
          scoreTeams={teams}
          title={`${winnerTeam.name} wins!`}
          message={`Congratulations — ${winnerTeam.name} finished with ${winnerTeam.score} points.`}
          onClose={() => setWinnerModalOpen(false)}
          onPlayAgain={() => resetGame(true)}
          onReturnToGames={() => router.push("/games")}
        />
      )}

      {false && showSpellHint && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center p-6 pt-28 pointer-events-none">
          <div
            className="pointer-events-auto flex max-w-sm items-start gap-4 rounded-2xl border border-indigo-200 bg-white px-5 py-4 text-left shadow-2xl"
            role="status"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div>
              <div className="font-extrabold text-indigo-900">Spell the word</div>
              <div className="mt-1 text-sm text-slate-600">Click a box to reveal that letter. Click anywhere to dismiss.</div>
            </div>
            <button type="button" onClick={() => setShowSpellHint(false)} className="rounded-lg px-2 py-1 text-lg font-black text-slate-500 hover:bg-slate-100" aria-label="Close spelling hint">×</button>
          </div>
        </div>
      )}

      {failureAnswer !== null && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/35 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="round-feedback-title" className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-2xl">
            <svg viewBox="0 0 64 64" className="mx-auto mb-3 h-16 w-16" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#f4e6cd" stroke="#9a7545" strokeWidth="2"/><circle cx="22" cy="25" r="3" fill="#745634"/><circle cx="42" cy="25" r="3" fill="#745634"/><path d="M20 44 Q32 32 44 44" fill="none" stroke="#745634" strokeWidth="3" strokeLinecap="round"/></svg>
            <h2 id="round-feedback-title" className="text-3xl font-bold text-[var(--color-text-main)]">Good try!</h2>
            <p className="mt-4 text-sm text-slate-600">Correct answer</p>
            <p className="mb-6 text-2xl font-bold">{failureAnswer}</p>
            <button autoFocus type="button" onClick={() => { if (failureAnswer !== null && !nextTeamRef.current) { nextTeamRef.current = true; setFailureAnswer(null); resolveTurn(); } }} className="btn btn-primary min-h-12 px-8">Next Team</button>
          </div>
        </div>
      )}

      {(showPointsPrompt || showPointsSpinner) && (
        <div className="fixed inset-0 z-60 flex items-center justify-center pointer-events-auto">
          {!showPointsSpinner ? (
            <button
              onClick={startPointsSpinner}
              className="w-52 h-52 rounded-full bg-[var(--color-accent)] text-white shadow-2xl border-[10px] border-white/85 flex items-center justify-center text-center px-6 hover:scale-105 hover:shadow-[0_18px_50px_rgba(37,99,235,0.35)] transition-transform"
              title="Get points"
            >
              <span className="text-3xl font-extrabold leading-tight">Get points!</span>
            </button>
          ) : (
            <div className="w-52 h-52 rounded-full bg-white/96 border-[10px] border-[var(--color-accent)] shadow-2xl flex flex-col items-center justify-center animate-zoom-in">
              <div className="text-[10px] uppercase tracking-[0.35em] text-[var(--color-text-muted)] mb-2">
                Points
              </div>
              <div className="text-8xl font-extrabold text-[var(--color-accent)] tabular-nums leading-none">
                {spinningPoints}
              </div>
              <div className="mt-2 text-xs font-semibold text-[var(--color-text-muted)]">
                {awardedPoints !== null ? "Awarded" : "Spinning..."}
              </div>
            </div>
          )}
        </div>
      )}

      {settingsOpen && (
        <div className="fixed top-[72px] right-4 z-[70]">
          <GameSettingsDropdown onClose={() => setSettingsOpen(false)} className="w-[340px]">
            <GameAudioSettings />
            <div className="mb-4">
              <div className="mb-2 font-semibold">Teams</div>
              <div className="flex flex-wrap gap-2">
                <button onClick={addTeam} disabled={teams.length >= 6} className="btn btn-secondary px-3 py-2 text-sm disabled:opacity-50">
                  Add team
                </button>
                <button onClick={removeTeam} disabled={teams.length <= 1} className="btn btn-secondary px-3 py-2 text-sm disabled:opacity-50">
                  Remove team
                </button>
                <button onClick={resetScores} className="btn btn-secondary px-3 py-2 text-sm">
                  Reset scores
                </button>
              </div>
            </div>

            <div className="mb-4">
              <div className="mb-2 font-semibold">Timer</div>
              <div className="flex gap-2 flex-wrap">
                {TIMER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTurnLength(t)}
                    className={`px-2 py-2 text-xs rounded-lg border transition-transform hover:-translate-y-0.5 ${
                      turnLength === t ? "bg-[var(--color-accent)] text-white border-transparent" : "bg-white text-black border-black/10"
                    }`}
                  >
                    {t}s
                  </button>
                ))}
              </div>
            </div>

            <div className="text-right">
              <button onClick={() => setSettingsOpen(false)} className="btn btn-secondary px-3 py-1 text-sm">
                Close
              </button>
            </div>
          </GameSettingsDropdown>
        </div>
      )}

      <style jsx>{`
        .spin-speak-layout {
          display: grid;
          grid-template-rows: auto minmax(0, 1fr);
          gap: clamp(0.6rem, 1.4vh, 1rem);
          height: 100%;
          min-height: 0;
        }
        .spin-speak-playfield {
          display: grid;
          grid-template-columns: minmax(16rem, 0.88fr) minmax(0, 1.5fr);
          gap: clamp(1rem, 2.5vw, 2.5rem);
          min-height: 0;
        }
        .spin-speak-wheel {
          justify-content: center;
        }
        .spin-speak-wheel-canvas {
          width: min(100%, 34rem);
          height: min(100%, 34rem);
          min-height: 0;
          aspect-ratio: 1;
        }
        .spin-speak-card-panel {
          position: relative;
          display: grid;
          grid-template-rows: minmax(0, 1fr) auto;
          min-height: 0;
        }
        .spin-speak-letter-panel {
          grid-template-rows: minmax(0, 1fr) fit-content(78%);
        }
        .spin-speak-letter-panel .spin-speak-turnbar {
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .spin-speak-card-visual {
          display: flex;
          min-height: 0;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .spin-speak-turnbar {
          display: grid;
          grid-template-rows: auto auto;
          gap: clamp(0.65rem, 1.3vh, 0.9rem);
          padding: clamp(0.8rem, 1.8vh, 1.25rem) clamp(1rem, 2.3vw, 1.75rem);
          border-top: 1px solid rgba(15, 23, 42, 0.08);
          background: linear-gradient(135deg, rgba(241, 248, 239, 0.92), rgba(255, 255, 255, 0.98));
        }
        .spin-speak-prompt {
          width: 100%;
          min-width: 0;
          text-align: center;
          font-size: clamp(2rem, 5vw, 4.5rem);
          line-height: 0.98;
          overflow-wrap: anywhere;
          text-wrap: balance;
        }
        @media (max-width: 900px) and (orientation: portrait) {
          .game-spin-speak-stage {
            height: auto !important;
            min-height: calc(100dvh - 4.5rem);
          }
          .spin-speak-playfield {
            grid-template-columns: 1fr;
            grid-template-rows: auto minmax(26rem, 1fr);
          }
          .spin-speak-wheel-canvas {
            height: auto;
            aspect-ratio: 1;
          }
        }
        @media (max-width: 640px) {
          .spin-speak-scorebar > div {
            align-items: flex-start;
            flex-direction: column;
          }
          .spin-speak-scorebar > div > div:last-child,
          .spin-speak-turn-controls {
            justify-content: flex-start;
          }
        }
        .animate-zoom-in {
          animation: zoom-in 420ms cubic-bezier(.2,.9,.3,1) both;
        }
        @keyframes zoom-in {
          0% { transform: scale(0.6); opacity: 0; }
          60% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-pulse-fast { animation: pulse 600ms ease-in-out infinite; }
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
        .animate-fall { animation: fall 1600ms linear infinite; }
        @keyframes fall { 0% { transform: translateY(-200%); opacity: 1; } 100% { transform: translateY(120vh); opacity: 0; } }
        .active-score { animation: active-pulse 1200ms ease-in-out infinite; }
        @keyframes active-pulse {
          0% { transform: scale(1); filter: drop-shadow(0 0 0 rgba(99,102,241,0)); }
          50% { transform: scale(1.08); filter: drop-shadow(0 8px 24px rgba(99,102,241,0.18)); }
          100% { transform: scale(1); filter: drop-shadow(0 0 0 rgba(99,102,241,0)); }
        }
        .spin-pulse {
          animation: spin-pulse 900ms ease-in-out infinite;
        }
        @keyframes spin-pulse {
          0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37,99,235,0.35); }
          70% { transform: scale(1.05); box-shadow: 0 0 0 18px rgba(37,99,235,0); }
          100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37,99,235,0); }
        }
      `}</style>
    </div>
  );
}
