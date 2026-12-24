"use client";

import { Search, X } from "lucide-react";
import type { WordType } from "@/lib/flashcards/types";

type Props = {
  query: string;
  searchInputRef: React.RefObject<HTMLTextAreaElement | null>;
  isMyCards: boolean;
  searchWordType: WordType | null;
  onSetQuery: (value: string) => void;
  onSearch: () => Promise<void> | void;
  onClearGrid: () => void;
};

export default function FlashcardSearchControls({ query, searchInputRef, isMyCards, searchWordType, onSetQuery, onSearch, onClearGrid }: Props) {
  return <section aria-label="Search vocabulary" data-quick-start="search">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-3">
      <div className="relative min-w-0 flex-1">
        <Search size={21} className="pointer-events-none absolute left-4 top-3.5 text-[#28643a]" aria-hidden="true" />
        <textarea ref={searchInputRef} rows={2} aria-label="Search flashcards" value={query}
          onChange={(event) => onSetQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void onSearch(); } }}
          placeholder={isMyCards ? "Search My Uploads" : "Search words, or paste a list"}
          className="block min-h-20 w-full resize-y rounded-xl border border-black/15 bg-white py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]" />
      </div>
      <div className="flex flex-col gap-2 sm:w-44">
        <button type="button" onClick={onSearch} className="btn btn-primary flex-1 px-5 py-2 whitespace-nowrap">Search</button>
        <button type="button" onClick={onClearGrid} className="btn btn-secondary flex flex-1 items-center gap-2 px-4 py-2 whitespace-nowrap"><X size={16} aria-hidden="true" /> Clear Grid</button>
      </div>
    </div>
    <p className="mt-2 text-xs text-[var(--color-text-muted)]">Separate words with commas or paste a list. Use Shift+Enter for a new line.{!isMyCards && searchWordType ? ` Searching ${searchWordType} cards.` : null}</p>
  </section>;
}
