"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { resolveLessonImageUrl } from "@/lib/lessons/image";

type Guide = { goal: string; steps: string[]; rules?: string; tip?: string };

export const gameGuides = {
  "image-reveal": {
    goal: "Guess the picture before it is fully revealed.",
    steps: ["Teacher: Press Remove tile to uncover part of the picture.", "Students: Guess the word. Keep removing tiles if you need more clues.", "Teacher: Press O for a correct answer, or X to pass the turn. After O, choose Get points or Lose points."],
    tip: "Ask students to use the word in a sentence.",
  },
  kaboom: {
    goal: "Answer questions and collect the most points while avoiding bombs.",
    steps: ["Divide the class into teams. In Random mode, press Random Select. In Manual mode, choose a square.", "Students: Make a sentence about the picture.", "Teacher: Press O for a correct answer to reveal points or a bomb. Press X to pass the turn."],
    rules: "A correct answer gives 1–5 points or a KaBoom! bomb, which takes away 5 points. Scores cannot go below zero. Finish the board and any bonus tiles. The team with the most points wins.",
    tip: "Let teammates discuss their answer first.",
  },
  "spin-and-speak": {
    goal: "Complete the wheel’s task using the lesson word.",
    steps: ["Teacher: Press Spin. The wheel selects Act, Read, Spell or Scramble.", "Students: Complete the task using the word or picture before time runs out.", "Teacher: Press Correct, then Get points!, or press Pass."],
    tip: "Adjust the task to your students’ level.",
  },
  "yes-or-no": {
    goal: "Decide whether the sentence or word matches the picture.",
    steps: ["Choose Sentence, Vocabulary or Mix in Settings. For Sentence, enter a sentence for each card and mark its answer.", "Teacher: Press Start. Students decide whether the answer is Yes or No.", "Teacher: Press Yes or No before time runs out. For a correct answer, choose Get points. Play until the cards are finished."],
    rules: "Vocabulary uses picture and word matches. Mix uses both sentence and vocabulary rounds. The team with the most points wins.",
    tip: "Ask students to correct a false sentence.",
  },
  "choose-your-side": {
    goal: "Choose the side that matches the correct answer.",
    steps: ["Choose Sentence, Vocabulary or Mix in Settings. For Sentence, enter a sentence for each card and mark its answer.", "Teacher: Assign Yes to the left and No to the right. Press Start.", "Students: Move or point to a side before time runs out. The game reveals the correct answer and moves to the next round."],
    rules: "Vocabulary uses picture and word matches. Mix uses both sentence and vocabulary rounds.",
    tip: "Students can point, vote or answer aloud if moving is difficult.",
  },
  "four-corners": {
    goal: "Choose a corner and complete its action if it is selected.",
    steps: ["Teacher: Assign each numbered action to a corner of the room. Press Start.", "Students: Choose a corner before the countdown ends. Three corners go dark.", "Students in the remaining corner: Use the centre card to complete that corner’s action. If a bomb appears, follow the teacher’s bomb rule. Teacher: Press Next."],
    rules: "The dark corners are safe. The teacher can decide whether a bomb costs a life or puts students out.",
    tip: "Students can call out a number or write it on a mini whiteboard.",
  },
  "memory-flip": {
    goal: "Find matching pairs and earn the most points.",
    steps: ["Students: Choose two cards.", "If the cards do not match, they turn back automatically and the next team plays.", "If they match, they stay face up. Teacher: Press Get Points! to reveal the reward, or Go Back to return to the board."],
    rules: "Settings offers picture–picture, word–word and picture–word pairs. Play until all pairs are found. The team with the highest score wins.",
    tip: "Ask students to say each word as they turn over a card.",
  },
  "connect-four": {
    goal: "Connect four of your team’s tokens in a row.",
    steps: ["Students: Choose a column and answer the vocabulary challenge.", "Teacher: Mark the answer correct to drop a token, or incorrect to pass the turn.", "Teams take turns. The first team to connect four tokens across, down or diagonally wins."],
    tip: "Choose another team or the computer in Settings.",
  },
  conquer: {
    goal: "Claim more territory than the other teams.",
    steps: ["Create 2–4 teams. Teams take turns choosing an empty square.", "Students: Answer the vocabulary challenge. Teacher: Mark the answer. A correct answer claims the square unless it reveals a bomb.", "Keep playing until the board is full. The team with the most territory wins."],
    rules: "A battle starts when one team owns at least three sides of an opponent’s square. Diagonal squares do not count. Battles can change ownership. A bomb leaves a crater and clears surrounding territory, including diagonals.",
    tip: "Use the game to review a lesson with teams.",
  },
  "whack-a-word": {
    goal: "Find the matching word or picture and score the most points.",
    steps: ["Look at the target under FIND.", "Students: Tap the matching item. Each correct hit scores 1 point and changes the target. A wrong hit counts as a miss.", "When time ends, press Next team ready. The team with the highest score wins."],
    tip: "Use Reduce motion in Settings when helpful.",
  },
} satisfies Record<string, Guide>;

export type GameGuideId = keyof typeof gameGuides;
type GameInfo = { id: GameGuideId; title: string };
type LessonCard = { id: string; word: string; image?: string };

const exampleCards: LessonCard[] = [
  { id: "example-cat", word: "cat", image: "/resources/animals-vocabulary-beginner-esl/cat.png" },
  { id: "example-fish", word: "fish", image: "/resources/animals-vocabulary-beginner-esl/fish.png" },
];

function ExampleCard({ card, covered = false }: { card: LessonCard; covered?: boolean }) {
  const source = card.image ? resolveLessonImageUrl(card.image, 480) : "";
  const [failedSource, setFailedSource] = useState("");
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-[#dce8d8]">
      <div className="relative flex h-28 items-center justify-center overflow-hidden bg-white sm:h-32">
        {source && source !== failedSource ? (
          // Lesson images can come from the teacher's tray or the local library.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={source} alt="" onError={() => setFailedSource(source)} className="h-full w-full object-contain" />
        ) : <span className="px-3 text-center text-lg font-bold text-[#415940]">{card.word}</span>}
        {covered && <div aria-hidden="true" className="absolute inset-0 grid grid-cols-3 grid-rows-2 gap-1 p-1">{[0, 1, 2, 3, 4, 5].map((tile) => <span key={tile} className={tile === 1 || tile === 4 ? "" : "rounded bg-[#86aa79]"} />)}</div>}
      </div>
      <div className="border-t border-[#edf2eb] px-3 py-2 text-center font-semibold text-[#344b35]">{card.word}</div>
    </div>
  );
}

function GameExample({ gameId, lessonCards }: { gameId: GameGuideId; lessonCards: LessonCard[] }) {
  const suitable = lessonCards.filter((card) => card.word?.trim());
  const primary = suitable[0] ?? exampleCards[gameId === "spin-and-speak" ? 1 : 0];
  const alternate = suitable.find((card) => card.word.trim().toLowerCase() !== primary.word.trim().toLowerCase())
    ?? exampleCards.find((card) => card.word !== primary.word.trim().toLowerCase())!;
  const word = primary.word.replaceAll("_", " ").trim();
  const card = { ...primary, word };
  const label = "rounded-lg bg-white px-3 py-2 text-center text-sm font-semibold text-[#496346]";

  return (
    <figure className="self-start rounded-2xl bg-[#f1f6ef] p-5 sm:p-6">
      <figcaption className="font-semibold text-[#597253]">Example</figcaption>
      <div className="mt-4 space-y-3">
        {gameId === "spin-and-speak" && <div className={label}>Wheel lands on SPELL</div>}
        {gameId === "four-corners" && <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#496346]"><div className={label}>1 Sentence</div><div className={label}>2 Question</div><div className={label}>3 Action</div><div className={label}>4 Negative</div></div>}
        {gameId === "whack-a-word" ? (
          <><div className={label}>FIND · {word}</div><div className="grid grid-cols-2 gap-3"><ExampleCard card={alternate} /><ExampleCard card={card} /></div><p className="text-center text-sm text-[#526052]">Choose {word} · +1 point</p></>
        ) : gameId === "memory-flip" ? (
          <><div className="grid grid-cols-2 items-center gap-3"><ExampleCard card={card} /><div className="flex h-36 items-center justify-center rounded-xl bg-white px-3 text-center text-lg font-bold text-[#415940] shadow-sm">{word}</div></div><p className="text-center text-sm text-[#526052]">Picture and word match</p></>
        ) : (
          <ExampleCard card={card} covered={gameId === "image-reveal"} />
        )}
        {gameId === "image-reveal" && <p className="text-center text-sm text-[#526052]">Guess the picture</p>}
        {gameId === "kaboom" && <div className={label}>Correct answer → points or KaBoom!</div>}
        {gameId === "spin-and-speak" && <div className={label}>{Array.from(word.toUpperCase()).join(" · ")}</div>}
        {gameId === "yes-or-no" && <div className={label}>Does the word match? YES</div>}
        {gameId === "choose-your-side" && <div className="grid grid-cols-2 gap-2"><div className={label}>← YES</div><div className={label}>NO →</div></div>}
        {gameId === "four-corners" && <div className={label}>Selected: 1 · Make a sentence</div>}
        {gameId === "connect-four" && <><div className={label}>Answer correctly to drop a token</div><div aria-label="Four tokens in a row" className="flex justify-center gap-2">{[0, 1, 2, 3].map((token) => <span key={token} className="h-8 w-8 rounded-full bg-[#538cce]" />)}</div></>}
        {gameId === "conquer" && <><div className={label}>Answer correctly to claim a square</div><div aria-label="Three sides trigger a battle" className="mx-auto grid w-24 grid-cols-3 gap-1">{[0, 1, 2, 3, 4, 5].map((square) => <span key={square} className={`h-7 rounded ${square === 4 ? "bg-[#df7d7d]" : [1, 3, 5].includes(square) ? "bg-[#78a866]" : "bg-transparent"}`} />)}</div><p className="text-center text-sm text-[#526052]">Three sides trigger a battle</p></>}
      </div>
    </figure>
  );
}

export function GameHowToModal({ open, game, lessonCards, onClose }: { open: boolean; game: GameInfo | null; lessonCards: LessonCard[]; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, [open]);

  if (!open || !game) return null;
  const guide: Guide = gameGuides[game.id];
  return (
    <dialog ref={dialogRef} aria-labelledby="game-guide-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-3xl border border-[#dce5d8] bg-white p-0 text-[#29392e] shadow-2xl backdrop:bg-black/45">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#e8eee6] bg-white px-5 py-4 sm:px-8">
        <div><p className="text-sm font-semibold text-[#67805f]">How to play</p><h2 id="game-guide-title" className="text-2xl font-bold">{game.title}</h2></div>
        <button ref={closeRef} type="button" onClick={onClose} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#cbd9c7] px-4 font-semibold hover:bg-[#f1f6ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#527c46]"><X size={18} aria-hidden="true" />Close</button>
      </header>
      <div className="px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-lg font-semibold leading-relaxed">{guide.goal}</p>
        <div className="mt-6 grid gap-8 md:grid-cols-[1.2fr_0.8fr]">
          <div>
            <ol className="space-y-5">{guide.steps.map((step, index) => <li key={step} className="flex gap-3 leading-7"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e8f2e4] font-bold text-[#496d3d]">{index + 1}</span><span>{step}</span></li>)}</ol>
            {guide.rules && <section className="mt-7"><h3 className="font-bold">Rules and scoring</h3><p className="mt-2 leading-7 text-[#526052]">{guide.rules}</p></section>}
            {guide.tip && <section className="mt-7 border-t border-[#e8eee6] pt-5"><h3 className="font-bold">Teaching tip <span className="font-normal text-[#687667]">· optional</span></h3><p className="mt-2 leading-7 text-[#526052]">{guide.tip}</p></section>}
          </div>
          <GameExample gameId={game.id} lessonCards={lessonCards} />
        </div>
      </div>
    </dialog>
  );
}
