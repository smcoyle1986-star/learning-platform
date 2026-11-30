"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { LessonCard } from "@/lib/lessons/types";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";

/** Scrollable, compact preview of every card in the source lesson. */
export default function LessonCardPreview({ cards }: { cards: LessonCard[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [canGoLeft, setCanGoLeft] = useState(false);
  const [canGoRight, setCanGoRight] = useState(false);
  const measure = useCallback(() => {
    const element = row.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setOverflowing(max > 2);
    setCanGoLeft(element.scrollLeft > 2);
    setCanGoRight(max - element.scrollLeft > 2);
  }, []);

  useEffect(() => {
    const element = row.current;
    if (!element) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [cards.length, measure]);

  if (!cards.length) return null;
  const scroll = (direction: -1 | 1) => row.current?.scrollBy({ left: direction * Math.max(210, row.current.clientWidth * 0.8), behavior: "smooth" });

  return <div className="mt-4 max-w-[420px]" aria-label={`${cards.length} lesson cards`}>
    <div className="relative">
      {overflowing && canGoLeft && <button type="button" onClick={() => scroll(-1)} aria-label="Scroll to previous lesson cards" className="absolute -left-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-[#dce5d8] bg-white/95 text-[#53664b] shadow-md hover:bg-[#f4f7f1] sm:grid"><ChevronLeft size={19} /></button>}
      <div ref={row} onScroll={measure} className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scroll-smooth pb-1 [scrollbar-width:thin] [scrollbar-color:#cbd6c3_transparent]">
        {cards.map((card, index) => {
          const image = card.image || card.back || "";
          const word = card.word.replace(/_/g, " ");
          return <div key={`${card.id}-${index}`} className="grid size-[76px] shrink-0 snap-start place-items-center overflow-hidden rounded-xl border border-[#e2e8dc] bg-[#f5f8f2] p-2 sm:size-[112px]">
            {image && image !== "/placeholder.png" ? <ResponsiveStorageImage src={image} alt={word} className="max-h-full max-w-full object-contain" sizes="(max-width: 639px) 76px, 112px" widths={[96, 128, 160]} quality={72} /> : <span className="line-clamp-3 text-center text-xs font-semibold text-[#536152]">{word}</span>}
          </div>;
        })}
      </div>
      {overflowing && canGoRight && <button type="button" onClick={() => scroll(1)} aria-label="Scroll to more lesson cards" className="absolute -right-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-[#dce5d8] bg-white/95 text-[#53664b] shadow-md hover:bg-[#f4f7f1] sm:grid"><ChevronRight size={19} /></button>}
    </div>
    <p className="mt-2 text-xs text-[#788174]">{cards.length} cards in this lesson</p>
  </div>;
}
