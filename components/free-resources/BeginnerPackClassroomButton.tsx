import { OpenPackInClassroomButton } from "@/components/free-resources/OpenPackInClassroomButton";

type Card = { id: string; word: string; filename?: string; type?: "noun" | "verb" | "adjective" | "preposition" };

export default function BeginnerPackClassroomButton({ cards, assetPath, cardType = "noun" }: { cards: Card[]; assetPath: string; cardType?: "noun" | "verb" | "adjective" | "preposition" }) {
  return (
    <OpenPackInClassroomButton
      cards={cards.map(({ filename, ...card }) => {
        const image = `${assetPath}/${filename ?? `${card.word.replaceAll(" ", "-")}.png`}`;
        return { ...card, image, back: image, type: card.type ?? cardType };
      })}
      description="Present all six cards full-screen, move through them at your pace, and annotate directly over the cards while you teach."
    />
  );
}
