"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Menu, Presentation, Sparkles, X } from "lucide-react";

import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import { STARTER_TOPICS, loadStarterLessons, type StarterTopic } from "@/lib/flashcards/starter-lessons";
import type { LessonCard } from "@/lib/lessons/types";

export default function StarterLessonTopics({
  onUseStarter,
}: {
  onUseStarter: (topic: StarterTopic, cards: LessonCard[]) => void;
}) {
  const [loadedCards, setLoadedCards] = useState<Record<string, LessonCard[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorTopic, setErrorTopic] = useState<string | null>(null);
  const [openPreviewTopic, setOpenPreviewTopic] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadStarters() {
      try {
        const next = await loadStarterLessons();
        if (mounted) setLoadedCards(next);
      } catch (error) {
        console.error("Could not load starter lessons:", error);
        if (mounted) setErrorTopic("all");
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    void loadStarters();
    return () => { mounted = false; };
  }, []);

  return (
    <section className="border-b border-[#dce6d5] bg-[linear-gradient(135deg,#f3f8ef_0%,#ffffff_58%,#fdf8e8_100%)]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
        <div className="max-w-3xl">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#5d7950]"><Sparkles size={14} aria-hidden="true" /> Start with a ready-made lesson</p>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-[#2f3a2f] sm:text-3xl">Choose a topic and start teaching.</h2>
          <p className="mt-3 text-sm leading-6 text-[#5c665c]">Each starter has six visual cards. It is ready for Classroom Mode, then stays available for games, worksheets, and printables.</p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STARTER_TOPICS.map((topic) => {
            const cards = loadedCards[topic.id] ?? [];
            const isReady = cards.length === topic.cards.length;
            const isPreviewOpen = openPreviewTopic === topic.id;
            return (
              <article key={topic.id} className="flex min-h-[212px] flex-col rounded-3xl border border-[#dce6d5] bg-white p-4 shadow-[0_10px_28px_rgba(54,64,46,0.08)] sm:min-h-[280px]">
                <button
                  type="button"
                  onClick={() => setOpenPreviewTopic(isPreviewOpen ? null : topic.id)}
                  aria-expanded={isPreviewOpen}
                  className="btn btn-secondary mb-3 flex w-full items-center justify-between px-3 py-2 text-xs sm:hidden"
                >
                  <span className="flex items-center gap-2"><Menu size={15} aria-hidden="true" /> Preview six cards</span>
                  {isPreviewOpen ? <X size={15} aria-hidden="true" /> : <span aria-hidden="true">⌄</span>}
                </button>
                <button
                  type="button"
                  aria-label={`Use ${topic.title} lesson`}
                  disabled={isLoading || !isReady}
                  onClick={() => { setErrorTopic(null); onUseStarter(topic, cards); }}
                  className="flex flex-1 flex-col text-left disabled:cursor-wait disabled:opacity-55"
                >
                  <div className={`${isPreviewOpen ? "grid" : "hidden"} w-full grid-cols-3 gap-2 rounded-2xl bg-[#f2f5ee] p-2 sm:grid`}>
                    {topic.cards.slice(0, 6).map((definition, index) => {
                      const card = cards[index];
                      return <div key={definition.word} className="aspect-square overflow-hidden rounded-xl border border-white/80 bg-white">
                        {card?.image ? <ResponsiveStorageImage src={card.image} alt={definition.word} className="h-full w-full object-contain" sizes="90px" widths={[160]} /> : <div className="h-full w-full animate-pulse bg-[#e4eadf]" />}
                      </div>;
                    })}
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-[#2f3a2f]">{topic.title}</h3>
                  <p className="mt-1 text-sm leading-5 text-[#667066]">{topic.description}</p>
                  <span className="btn btn-primary mt-auto w-full px-4 py-2.5 text-sm"><Presentation size={16} aria-hidden="true" />{isLoading ? "Loading cards…" : "Use this 6-card lesson"}</span>
                </button>
                {errorTopic === topic.id ? <p className="mt-2 text-xs font-medium text-[#a0473f]">This starter is not ready yet. Please try again.</p> : null}
              </article>
            );
          })}
        </div>

        <p className="mt-5 flex items-center gap-2 text-xs font-medium text-[#65755f]"><ArrowRight size={14} aria-hidden="true" /> You can change, remove, or add cards at any time.</p>
      </div>
    </section>
  );
}
