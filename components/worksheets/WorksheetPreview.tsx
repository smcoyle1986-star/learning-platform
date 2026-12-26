"use client";

import { useEffect, useRef, useState } from "react";

import { LessonCard } from "@/lib/lessons/types";
import { buildWorksheetPreviewHtml } from "@/lib/worksheets/export";
import { WorksheetDraft } from "@/lib/worksheets/types";
import QuestionBuilderPreview from "@/components/worksheets/QuestionBuilderPreview";

const PORTRAIT_PREVIEW_BASE_SIZE = { width: 860, height: 1218 };
const LANDSCAPE_PREVIEW_BASE_SIZE = { width: 1218, height: 860 };

type WorksheetPreviewProps = {
  cards: LessonCard[];
  draft: WorksheetDraft;
  onQuestionPromptsChange?: (nextPrompts: string[]) => void;
  onReadingLinesChange?: (nextLines: string[]) => void;
  onWritingLinesChange?: (nextLines: string[]) => void;
  onSentenceScrambleLinesChange?: (nextLines: string[]) => void;
  className?: string;
};

function FittedWorksheetIframe({
  previewHtml,
  width,
  height,
  scale,
}: {
  previewHtml: string;
  width: number;
  height: number;
  scale: number;
}) {
  const scaledWidth = width * scale;
  const scaledHeight = height * scale;

  return (
    <div
      className="flex min-h-full min-w-full items-center justify-center p-4"
      style={{ minWidth: `${scaledWidth + 32}px`, minHeight: `${scaledHeight + 32}px` }}
    >
      <div className="relative shrink-0" style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}>
        <iframe
          title="Worksheet preview"
          srcDoc={previewHtml}
          className="absolute left-0 top-0 border-0 bg-[#eef2f7]"
          style={{ width: `${width}px`, height: `${height}px`, transform: `scale(${scale})`, transformOrigin: "top left" }}
        />
      </div>
    </div>
  );
}

export default function WorksheetPreview({
  cards,
  draft,
  onQuestionPromptsChange,
  onReadingLinesChange,
  onWritingLinesChange,
  onSentenceScrambleLinesChange,
  className = "",
}: WorksheetPreviewProps) {
  const [previewHtml, setPreviewHtml] = useState("<!doctype html><html><body></body></html>");
  const [previewReady, setPreviewReady] = useState(false);
  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const [crosswordScale, setCrosswordScale] = useState(1);
  const isFitPreview =
    draft.type === "bullseye" ||
    draft.type === "crossword" ||
    draft.type === "matching" ||
    draft.type === "tic-tac-toe" ||
    draft.type === "battleship" ||
    draft.type === "wordsearch";
  const visualPreviewScale = crosswordScale;

  useEffect(() => {
    let mounted = true;
    // Let the editor paint before generating the first preview.
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        buildWorksheetPreviewHtml(cards, draft, {
          includeTeacherCopy: false,
          interactivePreview: true,
          previewMode: true,
        }).then((html) => {
          if (mounted) {
            setPreviewHtml(html);
            setPreviewReady(true);
          }
        }).catch((error) => {
          if (mounted) console.error("Could not generate worksheet preview:", error);
        });
      }, 0);
    });
    let timer: number | undefined;

    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [cards, draft]);

  useEffect(() => {
    if (!isFitPreview) return;

    const element = previewFrameRef.current;
    if (!element) return;

    const measure = () => {
      const bounds = element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;

      const baseSize =
        draft.type === "bullseye" || draft.type === "tic-tac-toe" || draft.type === "battleship"
          ? LANDSCAPE_PREVIEW_BASE_SIZE
          : PORTRAIT_PREVIEW_BASE_SIZE;
      // Preserve the previous readable scale when the viewport permits it.
      // Narrow screens fit the width and scroll vertically when necessary.
      const widthScale = Math.max((bounds.width - 34) / baseSize.width, 0.1);
      const heightScale = Math.max((bounds.height - 34) / baseSize.height, 0.62);
      const nextScale = Math.min(widthScale, heightScale, 1);
      setCrosswordScale(Math.max(nextScale, 0.1));
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [isFitPreview, draft.type]);

  return (
    <div className={`relative min-h-0 h-full flex flex-col ${className}`}>
      <div
        ref={previewFrameRef}
        className={`rounded-[30px] border border-slate-200 bg-[#eef2f7] flex-1 min-h-0 relative shadow-[0_24px_80px_rgba(15,23,42,0.08)] ${isFitPreview ? "overflow-auto" : "overflow-hidden"}`}
      >
        {!previewReady && !["questions", "reading", "writing", "sentence-scramble"].includes(draft.type ?? "") ? (
          <p role="status" className="pointer-events-none absolute inset-x-0 top-4 z-10 text-center text-sm text-slate-600">Preparing preview…</p>
        ) : null}
        {draft.type === "questions" ? (
          <div className="absolute inset-0 p-2">
            <QuestionBuilderPreview
              mode="questions"
              title={draft.title}
              instructions={draft.instructions}
              lines={draft.questionBuilderPrompts}
              cards={cards}
              seed={draft.shuffleSeed}
              onLinesChange={onQuestionPromptsChange ?? (() => undefined)}
            />
          </div>
        ) : draft.type === "reading" ? (
          <div className="absolute inset-0 p-2">
            <QuestionBuilderPreview
              mode="reading"
              title={draft.title}
              instructions={draft.instructions}
              lines={draft.readingLines}
              cards={cards}
              seed={draft.shuffleSeed}
              onLinesChange={onReadingLinesChange ?? (() => undefined)}
            />
          </div>
        ) : draft.type === "writing" ? (
          <div className="absolute inset-0 p-2">
            <QuestionBuilderPreview
              mode="writing"
              title={draft.title}
              instructions={draft.instructions}
              lines={draft.writingLines}
              cards={cards}
              seed={draft.shuffleSeed}
              onLinesChange={onWritingLinesChange ?? (() => undefined)}
              writingImageMode={draft.writingImageMode}
              writingTraceable={draft.writingTraceable}
              writingTraceRepeats={draft.writingTraceRepeats}
            />
          </div>
        ) : draft.type === "sentence-scramble" ? (
          <div className="absolute inset-0 p-2">
            <QuestionBuilderPreview
              mode="questions"
              title={draft.title}
              instructions={draft.instructions}
              lines={draft.sentenceScrambleLines}
              cards={cards}
              seed={draft.shuffleSeed}
              onLinesChange={onSentenceScrambleLinesChange ?? (() => undefined)}
            />
          </div>
        ) : draft.type === "bullseye" || draft.type === "tic-tac-toe" || draft.type === "battleship" ? (
          <FittedWorksheetIframe
            previewHtml={previewHtml}
            width={LANDSCAPE_PREVIEW_BASE_SIZE.width}
            height={LANDSCAPE_PREVIEW_BASE_SIZE.height}
            scale={visualPreviewScale}
          />
        ) : isFitPreview ? (
          <FittedWorksheetIframe
            previewHtml={previewHtml}
            width={PORTRAIT_PREVIEW_BASE_SIZE.width}
            height={PORTRAIT_PREVIEW_BASE_SIZE.height}
            scale={visualPreviewScale}
          />
        ) : (
          <iframe
            title="Worksheet preview"
            srcDoc={previewHtml}
            className="w-full h-full min-h-0 bg-[#eef2f7] border-0"
          />
        )}
      </div>
    </div>
  );
}
