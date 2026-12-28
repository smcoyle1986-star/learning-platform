"use client";

import { useRef } from "react";
import { BookOpen, FileSpreadsheet, Layers, ListFilter, Menu, Tag, Type, X, Zap, type LucideIcon } from "lucide-react";
import type { CommunityContentType, CommunityLibraryKind } from "@/lib/community/types";
import { WORKSHEET_TYPES, type WorksheetType } from "@/lib/worksheets/types";

const contentOptions: { value: CommunityContentType | "all"; label: string; icon: LucideIcon }[] = [
  { value: "all", label: "All content", icon: ListFilter },
  { value: "noun", label: "Nouns", icon: Tag },
  { value: "verb", label: "Verbs", icon: Zap },
  { value: "adjective", label: "Adjectives", icon: Type },
  { value: "preposition", label: "Prepositions", icon: Layers },
  { value: "phonics", label: "Phonics", icon: BookOpen },
];

type Props = {
  kind: CommunityLibraryKind;
  onKind: (kind: CommunityLibraryKind) => void;
  contentType: CommunityContentType | "all";
  onContentType: (value: CommunityContentType | "all") => void;
  worksheetType: WorksheetType | "all";
  onWorksheetType: (value: WorksheetType | "all") => void;
};

export default function CommunitySidebar({ kind, onKind, contentType, onContentType, worksheetType, onWorksheetType }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const row = (selected: boolean) => `flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-[#628658] ${selected ? "bg-[#d4e9c6] text-[#174f29] shadow-[inset_4px_0_#2c793e]" : "text-[#405342] hover:bg-[#e6f1df]"}`;
  const content = <nav aria-label="Community resource filters">
    <p className="-mx-3 -mt-3 mb-2 rounded-t-xl border-b border-[#d4e3cd] bg-[#e2eedb] px-4 py-3 text-base font-semibold text-[#174f29]">Browse resources</p>
    <p className="px-3 pb-1 pt-2 text-xs font-semibold text-[#5c6b5e]">Resource type</p>
    {([{ value: "lesson_sets", label: "Card Sets", icon: Layers }, { value: "worksheets", label: "Worksheets", icon: FileSpreadsheet }] as const).map(({ value, label, icon: Icon }) =>
      <button key={value} type="button" aria-pressed={kind === value} className={row(kind === value)} onClick={() => onKind(value)}><Icon size={18} className="text-[#4f8d50]" aria-hidden />{label}</button>)}
    <div className="my-2 border-t border-[#d4e3cd]" />
    <p className="px-3 pb-1 pt-1 text-xs font-semibold text-[#5c6b5e]">Content type</p>
    {contentOptions.map(({ value, label, icon: Icon }) =>
      <button key={value} type="button" aria-pressed={contentType === value} className={row(contentType === value)} onClick={() => onContentType(value)}><Icon size={18} className="text-[#4f8d50]" aria-hidden />{label}</button>)}
    {kind === "worksheets" && <>
      <div className="my-2 border-t border-[#d4e3cd]" />
      <p className="px-3 pb-1 pt-1 text-xs font-semibold text-[#5c6b5e]">Worksheet type</p>
      {[{ id: "all" as const, label: "All types" }, ...WORKSHEET_TYPES].map(({ id, label }) =>
        <button key={id} type="button" aria-pressed={worksheetType === id} className={row(worksheetType === id)} onClick={() => onWorksheetType(id)}>{label}</button>)}
    </>}
  </nav>;
  return <>
    <div className="lg:hidden"><button ref={trigger} type="button" className="btn btn-secondary mb-3 inline-flex items-center gap-2" onClick={() => dialog.current?.showModal()}><Menu size={17}/> Browse resources</button></div>
    <aside className="hidden w-60 shrink-0 self-start rounded-xl border border-[#cfdfc8] bg-[#f2f7ed] p-3 lg:block">{content}</aside>
    <dialog ref={dialog} aria-label="Browse resources" onClose={() => trigger.current?.focus()} className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(88vw,360px)] max-w-none overflow-y-auto border-0 bg-[#f2f7ed] p-4 shadow-xl backdrop:bg-black/40 lg:hidden">
      <div className="mb-3 flex justify-end"><button type="button" aria-label="Close filters" onClick={() => dialog.current?.close()} className="rounded-full p-2 hover:bg-[#e6f1df]"><X size={20}/></button></div>
      <div className="rounded-xl border border-[#cfdfc8] p-3">{content}</div>
      <button type="button" className="btn btn-primary sticky bottom-2 mt-4 w-full" onClick={() => dialog.current?.close()}>Show resources</button>
    </dialog>
  </>;
}
