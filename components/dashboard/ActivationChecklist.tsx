"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Progress = { milestones: { first_lesson_at: string | null; classroom_at: string | null; game_at: string | null; worksheet_at: string | null; second_lesson_at: string | null; return_at: string | null } | null; rewardedAt: string | null; trialEndsAt: string | null; paid: boolean; hasTrial: boolean };
const displayDate = (value: string) => new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
export default function ActivationChecklist({ userId, dashboard = false, compact = false }: { userId: string; dashboard?: boolean; compact?: boolean }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [hidden, setHidden] = useState(!dashboard);
  const key = `classendo-activation-hidden:${userId}`;
  useEffect(() => {
    let active = true;
    let version = 0;
    const refresh = async () => {
      const request = ++version;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token || session.user.id !== userId) return;
      const response = await fetch("/api/activation", { cache: "no-store", headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!response.ok) return;
      const payload = await response.json() as Progress;
      if (active && request === version) setProgress(payload);
    };
    const preference = () => {
      try { const value = window.localStorage.getItem(key); setHidden(value === null ? !dashboard : value === "1"); } catch { /* Optional preference. */ }
    };
    const onStorage = (event: StorageEvent) => { if (event.key === key) preference(); };
    const onUpdate = () => { void refresh().catch(() => {}); };
    preference();
    void refresh().catch(() => {});
    window.addEventListener("storage", onStorage);
    window.addEventListener("classendo-activation-updated", onUpdate);
    return () => { active = false; window.removeEventListener("storage", onStorage); window.removeEventListener("classendo-activation-updated", onUpdate); };
  }, [key, userId, dashboard]);
  if (!progress || (!progress.hasTrial && !progress.rewardedAt) || (progress.paid && !progress.rewardedAt)) return null;
  const m = progress.milestones;
  const items = [
    { done: Boolean(m?.first_lesson_at), label: "Create and save your first lesson", action: "Choose flashcards", href: "/flashcards" },
    { done: Boolean(m?.classroom_at), label: "Teach a saved lesson in Classroom Mode" },
    { done: Boolean(m?.game_at), label: "Play a game with a saved lesson", action: "Play this week’s free game", href: "/games?source=tray" },
    { done: Boolean(m?.worksheet_at), label: "Create a worksheet", action: "Try this week’s free worksheet", href: "/worksheets" },
    { done: Boolean(m?.second_lesson_at), label: "Create and save a second lesson", action: "Build another lesson", href: "/flashcards" },
    { done: Boolean(m?.return_at), label: "Return another day and reuse a lesson you taught" },
  ];
  const completed = items.filter((item) => item.done).length;
  if (!dashboard && (progress.paid || progress.rewardedAt || completed === 6)) return null;
  return <section aria-label="Getting started checklist" className={compact ? "rounded-xl border border-[#d6e4ce] bg-[#f5f9f2] px-3 py-2.5 sm:px-4" : "rounded-2xl border border-[#d6e4ce] bg-[#f5f9f2] p-4 sm:p-5"}>
    <div className={compact && hidden ? "flex items-center justify-between gap-3" : "flex items-start justify-between gap-3"}><div><h2 className={compact ? "text-sm font-semibold text-[#31472e]" : "font-semibold text-[#31472e]"}>Unlock 7 extra days of Premium <span className="text-sm font-normal">{completed}/6</span></h2>
      {!hidden && <><p className="mt-1 text-sm text-[#566c50]">Explore Classendo, complete your checklist and enjoy 7 extra days of Premium for free.</p>{dashboard && progress.rewardedAt && <p role="status" className="mt-1 text-sm font-medium text-[#3f6338]">Reward earned{progress.trialEndsAt ? ` — Premium access ends ${displayDate(progress.trialEndsAt)}` : ""}.</p>}</>}</div>
      <button type="button" className="shrink-0 rounded-full px-2 py-1 text-sm font-medium text-[#285b39] underline underline-offset-2 hover:bg-[#e2eedc]" aria-expanded={!hidden} onClick={() => { const next = !hidden; setHidden(next); try { window.localStorage.setItem(key, next ? "1" : "0"); } catch { /* Preference remains for this view. */ } }}>{hidden ? "Show" : "Hide"}</button></div>
    <div role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={6} aria-valuenow={completed} className={compact ? "mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#dfe9da]" : "mt-3 h-2 overflow-hidden rounded-full bg-[#dfe9da]"}><div className="h-full rounded-full bg-[#759b64]" style={{ width: `${completed / 6 * 100}%` }} /></div>
    {!hidden && <ol className="mt-4 space-y-3 text-sm text-[#31472e]">{items.map((item) => <li key={item.label} className="flex flex-wrap items-center justify-between gap-2"><span>{item.done ? "✓" : "○"} {item.label}</span>{!item.done && item.href && <Link className="font-medium underline underline-offset-2" href={item.href}>{item.action}</Link>}</li>)}</ol>}
  </section>;
}
