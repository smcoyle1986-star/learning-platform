"use client";

import { Lock, Plus } from "lucide-react";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import type { SearchGroup } from "@/lib/flashcards/search";
import type { Card, FlashcardImageVariant, TrayItem } from "@/lib/flashcards/types";

type Props = {
  groups: SearchGroup[];
  tray: TrayItem[];
  canUsePremium: boolean;
  getCardImages: (card: Card) => FlashcardImageVariant[];
  getDisplayWord: (card: Card, image: string) => string;
  onSelect: (card: Card, image: FlashcardImageVariant) => void;
  onCreate: (term: string, index: number) => void;
  onAddAll: () => void;
  unavailableImages: Set<string>;
  onImageUnavailable: (url: string) => void;
};

export default function FlashcardSearchResults({ groups, tray, canUsePremium, getCardImages, getDisplayWord, onSelect, onCreate, onAddAll, unavailableImages, onImageUnavailable }: Props) {
  function renderCard(card: Card, variant: FlashcardImageVariant, suggestion: boolean, index: number, total: number) {
    const locked = variant.isPremium && !canUsePremium;
    const displayWord = getDisplayWord(card, variant.url);
    const selected = card.creatorCardId
      ? tray.some((item) => item.id === `creator:${card.creatorCardId}`)
      : tray.some((item) => item.image === variant.url);
    return <button
      key={`${card.type}:${card.id}:${variant.url}`}
      type="button"
      disabled={locked}
      aria-pressed={selected}
      aria-label={`${displayWord}${variant.isPremium ? locked ? ", Premium image locked" : ", Premium image" : ""}${suggestion ? ", possible match" : ""}${total > 1 ? `, image ${index + 1} of ${total}` : ""}`}
      onClick={() => onSelect(card, variant)}
      className={`relative w-full min-w-0 scroll-mt-28 scroll-mb-24 rounded-xl border bg-white p-1.5 text-left shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#356d42] ${selected ? "border-[#5b9656] ring-1 ring-[#5b9656]" : "border-[#dbe5d8]"} ${locked ? "cursor-not-allowed" : "hover:border-[#8eae89]"}`}
    >
      <span className="relative block aspect-square overflow-hidden rounded-lg bg-[#eef5eb]">
        <ResponsiveStorageImage src={variant.url} alt="" sizes="(max-width: 639px) 144px, (max-width: 1023px) 160px, (max-width: 1279px) 144px, 184px" widths={[160, 480]} className="h-full w-full object-contain" onError={(event) => { if (locked) event.currentTarget.style.visibility = "hidden"; else onImageUnavailable(variant.url); }} />
        {variant.isPremium ? <span className="absolute left-1 top-1 rounded-full bg-[#fff3d7] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#806125]">Premium</span> : null}
        {locked ? <span className="absolute inset-0 grid place-items-center bg-black/15"><Lock className="h-5 w-5 text-[#5f4825]" aria-hidden="true" /></span> : null}
      </span>
      <span className="mt-1 flex items-center justify-between gap-1 text-xs font-semibold"><span className="min-w-0 break-words leading-tight">{displayWord.replaceAll("_", " ")}</span>{selected ? <span aria-hidden="true">✓</span> : null}</span>
    </button>;
  }
  function illustrations(cards: Card[], suggestion = false) {
    return cards.flatMap((card) => {
      const variants = getCardImages(card).filter((variant) => variant.url && variant.url !== "/placeholder.png" && !unavailableImages.has(variant.url));
      return variants.map((variant, index) => renderCard(card, variant, suggestion, index, variants.length));
    });
  }
  return <section className="mx-auto max-w-7xl px-4 pb-12 pt-5 sm:px-6" aria-label="Search results" data-testid="flashcard-search-groups">
    <div className="mb-3 flex flex-wrap items-center justify-start gap-4"><h2 className="text-lg font-bold">Search results</h2><button type="button" className="btn btn-secondary scroll-mt-28 scroll-mb-24 px-3 py-2 text-xs" onClick={onAddAll}>Add matched cards</button></div>
    <div className="columns-1 gap-3 lg:columns-2">
      {groups.map((group, index) => {
        const exact = illustrations(group.matches);
        const suggestions = illustrations(group.suggestions, true);
        const missing = group.matches.length === 0 ? "No match" : exact.length === 0 ? "Artwork unavailable" : null;
        return <section key={`${index}:${group.term}`} className={`mb-3 min-w-0 break-inside-avoid rounded-2xl border border-[#dbe5d8] bg-white/70 p-3 ${exact.length >= 3 ? "lg:[column-span:all]" : ""}`}>
          <h3 className="mb-2 text-sm font-bold">{index + 1}. {group.term} {missing ? <span className="ml-1 text-xs font-normal text-[#687b6c]">{missing}</span> : null}</h3>
          <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(8rem,10rem))]" data-quick-start={index === 0 ? "results" : undefined}>
            {exact}
            <button type="button" data-search-create-index={index} onClick={() => onCreate(group.term, index)} aria-label={`${missing ? `${missing}. ` : ""}Create your own image for ${group.term}`} className="w-full min-w-0 scroll-mt-28 scroll-mb-24 rounded-xl border border-dashed border-[#a7c4a4] bg-[#f9fcf8] p-1.5 text-left hover:border-[#5e9563]">
              <span className="grid aspect-square place-items-center rounded-lg bg-[#eef6ec] text-[#5c9561]"><span className="text-center"><Plus className="mx-auto h-6 w-6" aria-hidden="true" />{missing ? <span className="block px-1 text-[10px] text-[#667a69]">{missing}</span> : null}</span></span>
              <span className="mt-1 block text-xs font-semibold">Create image</span>
            </button>
          </div>
          {suggestions.length > 0 ? <div className="mt-3"><p className="mb-2 text-xs text-[#7a6741]">Possible matches — check before selecting</p><div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(8rem,10rem))]">{suggestions}</div></div> : null}
        </section>;
      })}
    </div>
  </section>;
}
