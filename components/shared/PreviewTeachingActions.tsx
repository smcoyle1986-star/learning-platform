"use client";

import { ChevronDown, ClipboardList, Gamepad2, Layers, Play, Printer } from "lucide-react";
import ActionMenu from "@/components/dashboard/workspace/ActionMenu";

export type PreviewTeachingPath = "/flashcards/classroom?from=preview" | "/games" | "/worksheets" | "/printables?from=flashcards" | "/lessons";

export default function PreviewTeachingActions({ onNavigate, onPrepare, disabled = false }: {
  onNavigate: (path: PreviewTeachingPath) => void;
  onPrepare: () => void;
  disabled?: boolean;
}) {
  const tools = [
    { label: "Games", path: "/games", icon: Gamepad2 },
    { label: "Worksheets", path: "/worksheets", icon: ClipboardList },
    { label: "Print Cards", path: "/printables?from=flashcards", icon: Printer },
    { label: "Lesson Plans", path: "/lessons", icon: Layers },
  ] as const;
  return <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#dce5d8] pt-3">
    <button type="button" disabled={disabled} onClick={() => onNavigate("/flashcards/classroom?from=preview")}
      className="btn btn-primary disabled:opacity-50"><Play size={16}/> Open in Classroom</button>
    {disabled ? <button type="button" disabled className="btn btn-secondary opacity-50">More teaching tools</button> :
      <ActionMenu label="More teaching tools" onOpen={onPrepare}
        trigger={<span className="flex items-center gap-2 px-1">More teaching tools <ChevronDown size={16}/></span>}
        actions={tools.map(({ label, path, icon }) => ({ label, icon, onSelect: () => onNavigate(path) }))}/>}
  </div>;
}
