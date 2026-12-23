"use client";
import { createPortal } from "react-dom";
import type { User } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearPendingEmailConfirmation } from "@/lib/auth/pending-confirmation";
import { trackAnalyticsEvent } from "@/lib/analytics/client";

type Step = "search" | "select" | "build" | "save" | "classroom";
type Props = { user: User | null; authLoading: boolean; daysRemaining: number; resultCount: number; trayCount: number; selectionCount: number; trayReady: boolean; saved: boolean; saveDialogOpen: boolean; successDialogOpen: boolean; trayOpen: boolean };
const tips: Record<Step, { selector: string; title: string; text: string }> = {
  search: { selector: '[data-quick-start="search"]', title: "1/5: Find flashcards", text: "Choose a word type or search for a topic to find cards for your lesson." },
  select: { selector: '[data-quick-start="results"]', title: "2/5: Select a flashcard", text: "Choose a card to add it to your lesson tray." },
  build: { selector: '[data-quick-start="tray-launcher"]', title: "3/5: Build your lesson", text: "Add the cards you want. They stay together in your lesson tray." },
  save: { selector: '[data-quick-start="save"]', title: "4/5: Save your lesson", text: "Save your selection to My Page so you can use it again." },
  classroom: { selector: '[data-quick-start="classroom"]', title: "5/5: Teach your lesson", text: "Open Classroom Mode to teach. Your dashboard checklist can help you earn seven extra Premium days at your own pace." },
};
export default function NewUserOnboarding({ user, authLoading, resultCount, trayCount, selectionCount, trayReady, saved, saveDialogOpen, successDialogOpen, trayOpen }: Props) {
  const [step, setStep] = useState<Step | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const initialSelections = useRef(0);
  const highlights = useRef<Animation[]>([]);
  const [saveSlot, setSaveSlot] = useState<HTMLElement | null>(null);
  const [traySlot, setTraySlot] = useState<HTMLElement | null>(null);
  const getTarget = useCallback(() => document.querySelector<HTMLElement>(step === "save" && saveDialogOpen ? '[data-quick-start="save-confirm"]' : step === "classroom" && successDialogOpen ? '[data-quick-start="classroom-success"]' : step ? tips[step].selector : "[data-guide-no-target]"), [step, saveDialogOpen, successDialogOpen]);
  useEffect(() => {
    if (!saveDialogOpen) return;
    const timer = window.setTimeout(() => setSaveSlot(document.querySelector<HTMLElement>('[data-quick-start-slot="save"]')), 0);
    return () => window.clearTimeout(timer);
  }, [saveDialogOpen]);
  useEffect(() => {
    if (!trayOpen) return;
    const timer = window.setTimeout(() => setTraySlot(document.querySelector<HTMLElement>('[data-quick-start-slot="tray"]')), 0);
    return () => window.clearTimeout(timer);
  }, [trayOpen]);
  useEffect(() => () => { highlights.current.forEach((animation) => animation.cancel()); highlights.current = []; }, [step]);
  const showTarget = () => {
    const target = getTarget();
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    highlights.current.forEach((animation) => animation.cancel());
    const targets = step === "search"
      ? [target, ...Array.from(target.querySelectorAll<HTMLElement>('[data-dropdown-btn], input'))]
      : [target];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gold = "0 0 0 4px rgba(202, 151, 28, 0.98), 0 0 16px 4px rgba(218, 166, 37, 0.65)";
    const faint = "0 0 0 3px rgba(202, 151, 28, 0.35), 0 0 5px 1px rgba(218, 166, 37, 0.2)";
    highlights.current = targets.map((element) => element.animate(
      reducedMotion ? [{ boxShadow: gold }, { boxShadow: gold }] : [{ boxShadow: gold }, { boxShadow: faint }, { boxShadow: gold }],
      { duration: reducedMotion ? 3000 : 1000, iterations: reducedMotion ? 1 : 3 },
    ));
  };
  const trackTour = (eventType: "onboarding_started" | "onboarding_completed") => {
    void trackAnalyticsEvent({ eventType, itemKey: "flashcards-tour", itemLabel: "Flashcards onboarding", category: "onboarding" });
  };
  const start = () => { initialSelections.current = selectionCount; setStep("search"); trackTour("onboarding_started"); };
  useEffect(() => {
    if (authLoading || !user || !trayReady) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("onboarding") !== "1") return;
    clearPendingEmailConfirmation();
    url.searchParams.delete("onboarding"); url.searchParams.delete("email_verified"); url.searchParams.delete("email_confirmed");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    const timer = window.setTimeout(() => { initialSelections.current = selectionCount; setStep("search"); trackTour("onboarding_started"); }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, user, selectionCount, trayReady]);
  useEffect(() => {
    let next: Step | null = null;
    if (step === "search" && resultCount > 0) next = "select";
    if (step === "select" && selectionCount > initialSelections.current) next = "build";
    if (step === "save" && saved) next = "classroom";
    if (!next) return;
    const timer = window.setTimeout(() => setStep(next), 0);
    return () => window.clearTimeout(timer);
  }, [step, resultCount, selectionCount, saved]);
  useEffect(() => {
    if (!step) return;
    const target = getTarget();
    if (!target) return;
    target.classList.add("ring-2", "ring-[#85a775]", "ring-offset-2");
    const update = () => {
      const r = target.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - 24);
      const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
      // Prefer the space below the target, then above it, so the tooltip does
      // not cover the control the teacher needs to use on a small screen.
      const tipHeight = Math.min(180, window.innerHeight - 24);
      const below = r.bottom + 8;
      const top = below + tipHeight <= window.innerHeight - 12
        ? Math.max(12, below)
        : Math.max(12, Math.min(r.top - tipHeight - 8, window.innerHeight - tipHeight - 12));
      setPosition({ top, left });
    };
    const onClassroomLaunch = () => {
      if (step !== "classroom" || !user) return;
      try { sessionStorage.setItem("classendo-guide-classroom-complete", JSON.stringify({ userId: user.id, at: Date.now() })); } catch { /* Storage is optional. */ }
      trackTour("onboarding_completed");
    };
    if (step === "classroom") target.addEventListener("click", onClassroomLaunch);
    const frame = window.requestAnimationFrame(update);
    window.addEventListener("resize", update); window.addEventListener("scroll", update, true);
    return () => { target.removeEventListener("click", onClassroomLaunch); window.cancelAnimationFrame(frame); window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); target.classList.remove("ring-2", "ring-[#85a775]", "ring-offset-2"); };
  }, [step, trayCount, resultCount, user, getTarget, trayOpen]);
  if (!user) return null;
  const inSaveDialog = step === "save" && saveDialogOpen && saveSlot;
  const tip = step && (position || inSaveDialog) ? <aside role="status" aria-live="polite" className={`${inSaveDialog ? "mb-4" : "fixed z-[90] w-[min(320px,calc(100vw-24px))]"} rounded-2xl border border-[#cbdcc3] bg-[#fffef9] p-4 text-sm text-[#31472e] shadow-xl`} style={inSaveDialog ? undefined : position ?? undefined}>
    <p className="font-semibold">{tips[step].title}</p><p className="mt-1 leading-5">{tips[step].text}</p>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><button type="button" className="text-xs underline" onClick={() => setStep(null)}>Skip guide</button><div className="flex gap-3"><button type="button" className="text-xs underline" onClick={showTarget}>Show me</button>{step === "build" && <button type="button" className="text-xs font-semibold underline" onClick={() => setStep("save")}>Done adding cards</button>}</div></div>
  </aside> : null;
  return <>
    <div className="mx-auto max-w-7xl px-4 pt-2 text-right md:px-6"><button type="button" className="text-xs font-medium text-[#607b55] underline underline-offset-4" onClick={start}>Quick Start Guide</button></div>
    {inSaveDialog ? createPortal(tip, saveSlot) : !saveDialogOpen && trayOpen && traySlot && tip ? createPortal(tip, traySlot) : !saveDialogOpen && tip}
  </>;
}
