"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function GameFlowDialog({ title, onClose, children, compact = false, preventClose = false, placement = "center", headerActions }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  compact?: boolean;
  preventClose?: boolean;
  placement?: "center" | "bottom";
  headerActions?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  const position = placement === "bottom"
    ? "fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 max-h-[85dvh] w-full max-w-3xl rounded-t-3xl"
    : `fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] ${compact ? "max-w-xl" : "max-w-3xl"} rounded-3xl`;
  return <dialog ref={ref} aria-label={title} onCancel={(event) => { if (preventClose) event.preventDefault(); else onClose(); }} onClick={(event) => { if (!preventClose && event.target === event.currentTarget) onClose(); }}
    className={`${position} overflow-y-auto border border-[#dce5d8] bg-white p-0 text-[#2f3a2f] shadow-2xl backdrop:bg-black/45`}
    style={{ fontFamily: "var(--font-comic-neue), 'Comic Sans MS', 'Comic Sans', cursive" }}>
    <div className="p-5 sm:p-7"><div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-2xl font-bold">{title}</h2>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{headerActions}<button autoFocus disabled={preventClose} onClick={onClose} className="btn btn-secondary p-2" aria-label="Close dialog"><X size={20} /></button></div></div>{children}</div>
  </dialog>;
}
