"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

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
type Stage = { heading: string; steps?: number[]; detail?: string };

const sequences: Record<GameGuideId, Stage[]> = {
  "image-reveal": [
    { heading: "Prepare the board", detail: "Use Settings to choose the difficulty. Press Remove tile to begin." },
    { heading: "Guess the picture", steps: [0, 1] },
    { heading: "Decide and score", steps: [2] },
  ],
  kaboom: [
    { heading: "Prepare and choose", steps: [0] },
    { heading: "Answer and score", steps: [1, 2] },
    { heading: "Watch for KaBoom!", detail: "A bomb takes away points. Continue until the board is finished." },
  ],
  "spin-and-speak": [
    { heading: "Get ready to spin", steps: [0] },
    { heading: "Complete the task", steps: [1, 2] },
  ],
  "yes-or-no": [
    { heading: "Choose a mode and prepare", steps: [0], detail: "Mark each sentence Yes if true or No if false. Vocabulary mode automatically uses the selected vocabulary and needs no sentences. Mix uses both modes, so prepare sentences for the sentence rounds." },
    { heading: "Start the round", steps: [1] },
    { heading: "Answer and score", steps: [2] },
  ],
  "choose-your-side": [
    { heading: "Choose a mode and prepare", steps: [0], detail: "Mark each sentence Yes if true or No if false. Vocabulary mode automatically uses the selected vocabulary and needs no sentences. Mix uses both modes, so prepare sentences for the sentence rounds." },
    { heading: "Set the sides and start", steps: [1] },
    { heading: "Choose a side", steps: [2] },
  ],
  "four-corners": [
    { heading: "Set up the corners", steps: [0] },
    { heading: "Choose a corner", steps: [1] },
    { heading: "Complete the action", steps: [2] },
    { heading: "If a bomb appears", detail: "Follow the teacher’s bomb rule, then press Next." },
  ],
  "memory-flip": [
    { heading: "Prepare and choose cards", steps: [0] },
    { heading: "Find a match", steps: [2] },
    { heading: "Continue playing", steps: [1] },
  ],
  "connect-four": [
    { heading: "Choose a column", steps: [0] },
    { heading: "Drop a token", steps: [1] },
    { heading: "Connect four", steps: [2] },
  ],
  conquer: [
    { heading: "Set up and claim territory", steps: [0, 1] },
    { heading: "Resolve a battle", detail: "A battle starts when one team surrounds an opponent’s square on three sides." },
    { heading: "Build your territory", steps: [2] },
    { heading: "Watch for bombs", detail: "A bomb leaves a crater and clears surrounding territory." },
  ],
  "whack-a-word": [
    { heading: "Get ready", steps: [0] },
    { heading: "Find and tap", steps: [1, 2] },
  ],
};

export function GameHowToModal({ open, game, onClose }: { open: boolean; game: GameInfo | null; onClose: () => void }) {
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
        <ol className="mt-6 grid gap-x-8 gap-y-8 md:grid-cols-2">
          {sequences[game.id].map((stage, index) => {
            const image = `/games/how-to/${game.id}-${index + 1}.webp`;
            return (
              <li key={image} className="relative min-w-0">
                <div className="mb-3 flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e8f2e4] font-bold text-[#496d3d]">{index + 1}</span>
                  <h3 className="text-lg font-bold">{stage.heading}</h3>
                </div>
                <a href={image} target="_blank" rel="noopener noreferrer" aria-label={`Enlarge step ${index + 1}: ${stage.heading} (opens in a new tab)`} className="block overflow-hidden rounded-xl border border-[#dce8d8] bg-[#f1f6ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#527c46]">
                  {/* Screenshots are loaded only when this guide opens. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={`Game screen for ${stage.heading.toLowerCase()}`} loading="lazy" className="block h-auto w-full" />
                </a>
                <p className="mt-2 text-xs text-[#687667]">Select image to enlarge</p>
                <div className="mt-3 space-y-2 leading-7">{stage.steps?.map((step) => <p key={step}>{guide.steps[step]}</p>)}{stage.detail && <p>{stage.detail}</p>}</div>
                {index < sequences[game.id].length - 1 && <><span aria-hidden="true" className="mt-4 block text-center text-xl text-[#78966e] md:hidden">↓</span><span aria-hidden="true" className={`absolute -right-7 top-1/3 hidden text-xl text-[#78966e] md:block ${index % 2 ? "invisible" : ""}`}>→</span>{index % 2 === 1 && <span aria-hidden="true" className="mt-4 hidden text-center text-xl text-[#78966e] md:block">↓</span>}</>}
              </li>
            );
          })}
        </ol>
        {guide.rules && <section className="mt-8 border-t border-[#e8eee6] pt-5"><h3 className="font-bold">Rules and scoring</h3><p className="mt-2 leading-7 text-[#526052]">{guide.rules}</p></section>}
        {guide.tip && <section className="mt-7 border-t border-[#e8eee6] pt-5"><h3 className="font-bold">Teaching tip <span className="font-normal text-[#687667]">· optional</span></h3><p className="mt-2 leading-7 text-[#526052]">{guide.tip}</p></section>}
      </div>
    </dialog>
  );
}
