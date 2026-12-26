"use client";

import { ChevronDown, LayoutGrid } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type LessonToolAction = { label: string; onClick: () => void };

export default function LessonToolsMenu({ actions, compact = false, label = "More lesson tools", disabled = false, onOpen }: { actions: LessonToolAction[]; compact?: boolean; label?: string; disabled?: boolean; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); ref.current?.querySelector<HTMLButtonElement>("button")?.focus(); } };
    document.addEventListener("mousedown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <div ref={ref} className="relative max-w-full">
    <button type="button" disabled={disabled} aria-expanded={open} onClick={() => { if (!open) onOpen?.(); setOpen(!open); }} className={`btn btn-secondary gap-2 border-[#60915f] bg-[#eaf4e3] text-[#174f29] ${compact ? "px-3 py-2 text-sm" : "px-4 py-2.5 text-base font-bold"}`}><LayoutGrid size={19} aria-hidden="true" /> {label} <ChevronDown size={16} aria-hidden="true" /></button>
    {open && <div role="group" aria-label={label} className="mt-2 flex max-w-full flex-wrap gap-2 rounded-xl border border-[#cfdfc8] bg-[#f7fbf4] p-2 shadow-sm">{actions.map((action) => <button key={action.label} type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => { setOpen(false); action.onClick(); }}>{action.label}</button>)}</div>}
  </div>;
}
