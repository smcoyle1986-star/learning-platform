"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal } from "lucide-react";

export type MenuAction = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
};

export default function ActionMenu({ label, actions, trigger, onOpen }: {
  label: string;
  actions: MenuAction[];
  trigger?: ReactNode;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!button.current || !panel.current) return;
      const rect = button.current.getBoundingClientRect();
      const width = panel.current.offsetWidth;
      const height = panel.current.scrollHeight;
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const useAbove = below < height && above > below;
      const maxHeight = Math.max(80, useAbove ? above : below);
      setPosition({ left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
        top: useAbove ? Math.max(8, rect.top - Math.min(height, maxHeight) - 4) : rect.bottom + 4, maxHeight });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);

  const positioned = position !== null;
  useEffect(() => {
    if (!open || !positioned) return;
    const items = panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
    if (items?.length) items[focusLast.current ? items.length - 1 : 0].focus();
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) {
        setOpen(false); setPosition(null);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, positioned]);

  function close(restore = true) {
    setOpen(false); setPosition(null);
    if (restore) button.current?.focus();
  }
  function show(last = false) {
    setHost(button.current?.closest<HTMLElement>("dialog[open]") ?? document.body);
    focusLast.current = last; onOpen?.(); setOpen(true);
  }
  return <>
    <button ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open}
      className="rounded-lg border border-[#d7e2d2] p-1.5 text-[#405342] hover:bg-[#e8f1e3] focus-visible:outline-2 focus-visible:outline-[#628658]"
      onClick={() => { if (open) close(); else show(); }}
      onKeyDown={e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(e.key === "ArrowUp"); } }}>
      {trigger ?? <MoreHorizontal size={17}/>}
    </button>
    {open && host && createPortal(<div ref={panel} role="menu" aria-label={label}
      className="fixed z-[150] w-56 overflow-y-auto rounded-2xl border border-[#d5e2d0] bg-[#fbfdf9] p-2 shadow-[0_12px_32px_rgba(47,70,40,0.16)]"
      style={position ? { ...position } : { top: 0, left: 0, visibility: "hidden" }}
      onKeyDown={e => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
        else if (e.key === "Tab") { close(); }
        else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
          const index = items.indexOf(document.activeElement as HTMLButtonElement);
          items[e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        }
      }}>
      {actions.map(({ label: text, icon: Icon, onSelect, disabled, destructive }) => <button key={text} type="button" role="menuitem" disabled={disabled}
        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#628658] disabled:opacity-40 ${destructive ? "text-[#a44336] hover:bg-[#fff0ec]" : "text-[#344c30] hover:bg-[#e8f1e3]"}`}
        onClick={() => { close(); onSelect(); }}>
        <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full border ${destructive ? "border-[#efd2ca] bg-[#fff0ec] text-[#a44336]" : "border-[#d7e4d2] bg-[#edf5e9] text-[#42633a]"}`}><Icon size={17} strokeWidth={1.9}/></span>{text}
      </button>)}
    </div>, host)}
  </>;
}
