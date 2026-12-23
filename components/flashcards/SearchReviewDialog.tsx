"use client";

import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import type { SearchReview } from "@/lib/flashcards/search-review";

export default function SearchReviewDialog({ review, unavailable = false, onUseSuggestions, onSearchOriginal, onEdit }: {
  review: SearchReview;
  unavailable?: boolean;
  onUseSuggestions: () => void;
  onSearchOriginal: () => void;
  onEdit: () => void;
}) {
  const hasCommaSuggestion = review.suggestions.some((item) => item.reason !== "spelling");
  return <GameFlowDialog title="Check your search" onClose={onEdit} compact>
    <p className="text-sm leading-6 text-[#5f6f60]">{unavailable ? "We couldn't check for possible corrections. You can search exactly what you entered or edit your search and try again." : "Did you mean one of these? Your search has not been submitted yet."}</p>
    {hasCommaSuggestion ? <p className="mt-3 text-sm leading-6 text-[#5f6f60]">Separate individual words or phrases with commas. Keep multiword phrases together.</p> : null}
    {review.suggestions.length > 0 ? <ul className="mt-4 space-y-2" aria-label="Suggested changes">
      {review.suggestions.map((item, index) => <li key={`${index}:${item.original}`} className="rounded-xl border border-[#dce6d5] bg-[#f7faf5] px-3 py-2 text-sm">
        <span className="font-semibold">{item.original}</span><span aria-hidden="true"> → </span><span className="sr-only"> suggested as </span><span className="font-semibold text-[#285e3c]">{item.suggested}</span><span className="ml-2 text-xs text-[#718267]">{item.reason === "commas" ? "possible missing commas" : item.reason === "commas-and-spelling" ? "possible spelling and missing commas" : "possible spelling"}</span>
      </li>)}
    </ul> : null}
    {!unavailable ? <p className="mt-4 text-xs leading-5 text-[#68766b]">A correctly spelled word or phrase may not be in the library. You can search exactly what you entered.</p> : null}
    <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary px-4 py-2" onClick={onEdit}>Edit search</button><button type="button" className="btn btn-secondary px-4 py-2" onClick={onSearchOriginal}>Search as entered</button>{review.suggestions.length ? <button type="button" className="btn btn-primary px-4 py-2" onClick={onUseSuggestions}>Use suggestions</button> : null}</div>
  </GameFlowDialog>;
}
