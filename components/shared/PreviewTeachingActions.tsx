"use client";

import { Play } from "lucide-react";
import LessonToolsMenu from "@/components/flashcards/LessonToolsMenu";

export type PreviewTeachingPath = "/flashcards/classroom?from=preview" | "/games" | "/worksheets" | "/printables?from=flashcards" | "/lessons";

export default function PreviewTeachingActions({ onNavigate, onPrepare, disabled = false }: {
  onNavigate: (path: PreviewTeachingPath) => void;
  disabled?: boolean;
  onPrepare: () => void;
}) {
  const tools: { label: string; path: PreviewTeachingPath }[] = [
    { label: "Games", path: "/games" },
    { label: "Worksheets", path: "/worksheets" },
    { label: "Print Cards", path: "/printables?from=flashcards" },
    { label: "Lesson Plans", path: "/lessons" },
  ];
  return <div className="flex shrink-0 flex-wrap items-start gap-2 border-t border-[#dce5d8] pt-3">
    <button type="button" disabled={disabled} onClick={() => onNavigate("/flashcards/classroom?from=preview")} className="btn btn-primary disabled:opacity-50"><Play size={16} /> Open in Classroom</button>
    <LessonToolsMenu label="More teaching tools" onOpen={onPrepare} disabled={disabled} compact actions={tools.map(({ label, path }) => ({ label, onClick: () => onNavigate(path) }))} />
  </div>;
}
