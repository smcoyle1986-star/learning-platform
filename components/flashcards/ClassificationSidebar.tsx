"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, BusFront, ChevronDown, ChevronRight, Footprints, House, Images, Languages, Layers, Leaf, Lock, Menu, PartyPopper, PawPrint, Signpost, Tag, Type, Users, Utensils, X, type LucideIcon } from "lucide-react";
import { classification, type ClassificationNode } from "@/lib/flashcards/classification";
import type { WordType } from "@/lib/flashcards/types";

type Props = { selected: ClassificationNode | null; onSelect: (node: ClassificationNode) => void; isMyCards: boolean; canUseCreator: boolean; onShowMyCards: () => void; searchWordType: WordType | null; onSetSearchWordType: (type: WordType | null) => void };
type Pending = ClassificationNode | "uploads" | `type:${string}` | null;
const icons: Record<string, LucideIcon> = { Animals: PawPrint, "Food & Drink": Utensils, "Everyday Life": House, "People & Places": Users, "School & Learning": BookOpen, "Play & Celebrations": PartyPopper, "Nature & Weather": Leaf, "Travel & Transport": BusFront, Actions: Footprints, "Describing Words": Tag, "Phonics & Reading": Languages, "Position & Direction": Signpost, Grammar: Layers };

export default function ClassificationSidebar({ selected, onSelect, isMyCards, canUseCreator, onShowMyCards, searchWordType, onSetSearchWordType }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [drawer, setDrawer] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => { setDrawer(false); requestAnimationFrame(() => button.current?.focus()); };
  useEffect(() => {
    if (!drawer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () => Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? []);
    controls()[0]?.focus();
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); return; }
      if (event.key !== "Tab") return;
      const items = controls(); if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handler);
    return () => { document.removeEventListener("keydown", handler); document.body.style.overflow = previousOverflow; };
  }, [drawer]);
  const choose = (node: ClassificationNode) => { if (drawer) setPending(node); else onSelect(node); };
  const active = drawer ? pending : isMyCards ? "uploads" : selected;
  const selectedClass = "bg-[#d4e9c6] font-bold text-[#174f29] shadow-[inset_4px_0_#2c793e]";
  const nodes = (list: ClassificationNode[], path = "") => list.map((node) => {
    const key = `${path}/${node.label}`;
    const expanded = Boolean(open[key]);
    const Icon = path ? null : icons[node.label];
    if (!node.children.length) return <button key={key} type="button" onClick={() => choose(node)} aria-current={active === node ? "true" : undefined} className={`block w-full rounded-md px-3 py-1.5 text-left text-sm ${active === node ? selectedClass : "hover:bg-[#e6f1df]"}`}>{node.label}</button>;
    return <div key={key} className={path ? "" : "border-b border-[#d4e3cd]"}>
      <button type="button" aria-expanded={expanded} onClick={() => setOpen((old) => ({ ...old, [key]: !expanded }))} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold hover:bg-[#e6f1df]">{Icon && <Icon size={19} className="shrink-0 text-[#4f8d50]" aria-hidden="true" />}<span className="min-w-0 flex-1">{node.label}</span>{expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>
      {expanded && <div className="ml-5 border-l border-[#d4e3cd] pl-2 pb-1"><button type="button" onClick={() => choose(node)} aria-current={active === node ? "true" : undefined} className={`block w-full rounded-md px-3 py-1.5 text-left text-sm ${active === node ? selectedClass : "hover:bg-[#e6f1df]"}`}>All {node.label}</button>{nodes(node.children, key)}</div>}
    </div>;
  });
  const typeOptions: { label: string; value: WordType | null }[] = [{ label: "All words", value: null }, { label: "Nouns", value: "noun" }, { label: "Verbs", value: "verb" }, { label: "Adjectives", value: "adjective" }, { label: "Phonics", value: "phonics" }, { label: "Prepositions", value: "preposition" }];
  const content = <nav aria-label="Vocabulary topics"><p className="-mx-3 -mt-3 mb-1 rounded-t-xl border-b border-[#d4e3cd] bg-[#e2eedb] px-4 py-3 text-base font-bold text-[#174f29]">Browse topics</p>{nodes(classification)}<div className="border-b border-[#d4e3cd]"><button type="button" aria-expanded={Boolean(open["word-types"])} onClick={() => setOpen((old) => ({ ...old, "word-types": !old["word-types"] }))} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold hover:bg-[#e6f1df]"><Type size={19} className="text-[#4f8d50]" aria-hidden="true" /><span className="flex-1">Search by word type</span>{open["word-types"] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>{open["word-types"] && <div className="ml-5 border-l border-[#d4e3cd] pb-1 pl-2">{typeOptions.map(({ label, value }) => { const key: `type:${string}` = `type:${value ?? "all"}`; const chosen = drawer ? pending === key : !isMyCards && !selected && searchWordType === value; return <button key={key} type="button" aria-current={chosen ? "true" : undefined} onClick={() => { if (drawer) setPending(key); else onSetSearchWordType(value); }} className={`block w-full rounded-md px-3 py-1.5 text-left text-sm ${chosen ? selectedClass : "hover:bg-[#e6f1df]"}`}>{label}</button>; })}</div>}</div><button type="button" disabled={!canUseCreator} onClick={() => { if (drawer) setPending("uploads"); else onShowMyCards(); }} aria-current={active === "uploads" ? "true" : undefined} title={canUseCreator ? "Show your uploaded cards" : "My Uploads is a premium feature"} className={`mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-55 ${active === "uploads" ? selectedClass : "hover:bg-[#e6f1df]"}`}>{canUseCreator ? <Images size={19} aria-hidden="true" /> : <Lock size={19} aria-hidden="true" />} My Uploads</button></nav>;
  return <>
    <div className="lg:hidden"><button ref={button} type="button" onClick={() => { setPending(isMyCards ? "uploads" : selected); setDrawer(true); }} className="btn btn-secondary mb-3 flex items-center gap-2"><Menu size={18} /> Browse topics</button></div>
    <aside className="hidden w-64 shrink-0 rounded-xl border border-[#cfdfc8] bg-[#f2f7ed] p-3 lg:block">{content}</aside>
    {drawer && createPortal(<div className="fixed inset-0 z-[300] bg-black/40 lg:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><div ref={panel} role="dialog" aria-modal="true" aria-label="Browse topics" className="h-full w-[min(88vw,360px)] overflow-y-auto bg-[#f2f7ed] p-4 shadow-xl"><div className="mb-3 flex justify-end"><button type="button" aria-label="Close topics" onClick={close} className="rounded-full p-2 hover:bg-green-100"><X size={22} /></button></div><div className="rounded-xl border border-[#cfdfc8] p-3">{content}</div><div className="sticky bottom-0 mt-4 border-t border-green-100 bg-[#f2f7ed] py-3"><button type="button" disabled={!pending} onClick={() => { if (pending === "uploads") onShowMyCards(); else if (typeof pending === "string" && pending.startsWith("type:")) { const value = pending.slice(5); onSetSearchWordType(value === "all" ? null : value as WordType); } else if (pending && typeof pending !== "string") onSelect(pending); close(); }} className="btn btn-primary w-full disabled:opacity-50">{typeof pending === "string" && pending.startsWith("type:") ? "Apply search filter" : "Show cards"}</button></div></div></div>, document.body)}
  </>;
}
