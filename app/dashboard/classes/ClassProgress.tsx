"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { resourceLibraryEnabled } from "@/lib/free-resources/resource-catalogue/library-feature";
import { classProgramme, classWeekPath, programmeNames, weeks, type Programme, type TeachingClass } from "@/lib/free-resources/resource-catalogue/classes";
import { mayShowMembershipPrompt, recordMembershipPrompt } from "@/app/free-resources/membership-prompt";
import DownloadModal from "@/app/free-resources/DownloadModal";
import modal from "@/app/free-resources/download-modal.module.css";

const endpoint = "/api/resource-classes";
const changed = "classendo-classes-changed";
export type CompletionPreference = "ask" | "automatic" | "manual";
const preferenceKey = (userId: string) => `classendo-class-completion:${userId}`;
export function getCompletionPreference(userId: string): CompletionPreference {
  try {
    const value = localStorage.getItem(preferenceKey(userId));
    return value === "automatic" || value === "manual" ? value : "ask";
  } catch { return "ask"; }
}
export function setCompletionPreference(userId: string, value: CompletionPreference) {
  localStorage.setItem(preferenceKey(userId), value);
}

export function useClassAccess() {
  const { user, loading: authLoading } = useAuth();
  const { access, loading, error } = useBillingAccess();
  return { premium: resourceLibraryEnabled() && Boolean(user && access?.isPremium), user, loading: authLoading || Boolean(user && loading), error };
}

export function useTeachingClasses(premium: boolean, userId?: string, programme?: Programme, level?: number) {
  const [result, setResult] = useState<{ key: string; items: TeachingClass[]; error?: boolean }>();
  const key = `${userId ?? ""}/${programme ?? ""}/${level ?? ""}`;
  useEffect(() => {
    if (!premium || !userId) return;
    const query = programme && level ? "?" + new URLSearchParams({ programme, level: String(level) }) : "";
    let controller: AbortController | undefined;
    async function refresh() {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const response = await fetch(endpoint + query, { cache: "no-store", signal: current.signal });
        if (!response.ok) throw Error();
        const { classes } = await response.json();
        if (!current.signal.aborted) setResult({ key, items: classes });
      } catch {
        if (!current.signal.aborted) setResult({ key, items: [], error: true });
      }
    }
    void refresh();
    window.addEventListener(changed, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener(changed, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [key, level, premium, programme, userId]);
  return premium && result?.key === key ? result : undefined;
}

export async function changeClass(payload: object) {
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  if (response.status === 409) throw Error("This class changed in another session. Refresh and try again.");
  if (response.status === 403) throw Error("My Classes requires Premium.");
  if (!response.ok) throw Error("Could not save this change. Try again.");
  window.dispatchEvent(new Event(changed));
}

export function ClassProgrammeProgress({ item, programme, level, showWeeks = false, expandable = false }: {
  item: TeachingClass; programme: Programme; level: number; showWeeks?: boolean; expandable?: boolean;
}) {
  const { completed, next } = classProgramme(item, programme, level);
  const label = `${completed.size} of 42 weeks completed`;
  const grid = <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-2" aria-label="Weekly packs">
    {weeks.map(week => {
      const state = completed.has(week) ? "Completed" : week === next ? "Next incomplete week" : "Incomplete";
      return <li key={week}><Link href={classWeekPath(programme, level, week)} prefetch={false} title={`Week ${week} · ${state}`}
        aria-label={`Week ${week}, ${state}`}
        className={`flex min-h-10 items-center justify-center rounded-lg border font-semibold ${completed.has(week)
          ? "border-[#96b58c] bg-[#dcebd6]" : week === next ? "border-[#527a47] bg-white ring-1 ring-[#527a47]" : "border-[#d8e2d6] bg-white"}`}>
        {week}
      </Link></li>;
    })}
  </ul>;
  return <section className="space-y-2 text-sm" aria-label={`${programmeNames[programme]} Level ${level}`}>
    <h3 className="font-semibold">{programmeNames[programme]} · Level {level}</h3>
    <p>{label}</p>
    <div role="progressbar" aria-label={label} aria-valuenow={completed.size} aria-valuemin={0} aria-valuemax={42}
      className="h-2 overflow-hidden rounded-full bg-[#dce8d8]">
      <div className="h-full rounded-full bg-[#719861]" style={{ width: `${completed.size / 42 * 100}%` }} />
    </div>
    {(showWeeks || expandable) && next && <Link className="inline-block font-semibold underline"
      href={classWeekPath(programme, level, next)}>Next incomplete pack · Week {next}</Link>}
    {showWeeks && grid}
    {expandable && <details><summary className="cursor-pointer font-semibold">Show weekly packs</summary>{grid}</details>}
  </section>;
}

export function ClassWeekControl({ programme, level, week, resourceId }: { programme: Programme; level: number; week: number; resourceId: string }) {
  const { premium, user, loading } = useClassAccess();
  const result = useTeachingClasses(premium, user?.id);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState("");
  const [prompt, setPrompt] = useState<TeachingClass | null>(null);
  const [undo, setUndo] = useState<TeachingClass | null>(null);
  const [membershipNotice, setMembershipNotice] = useState(false);
  const [modalChoice, setModalChoice] = useState("");
  const [downloaded, setDownloaded] = useState(false);
  const matching = result?.items.filter(item => !item.archived && item.levels[programme] === level) ?? [];
  useEffect(() => {
    function onDownload(event: Event) {
      if ((event as CustomEvent<string>).detail === resourceId) setDownloaded(true);
    }
    window.addEventListener("classendo-weekly-download", onDownload);
    return () => window.removeEventListener("classendo-weekly-download", onDownload);
  }, [resourceId]);
  useEffect(() => {
      if (!downloaded || loading || (premium && !result)) return;
      setDownloaded(false);
      if (!user?.id || !premium || !result || result.error) return;
      const item = matching.find(entry => entry.id === selected);
      if (!item) {
        if (mayShowMembershipPrompt()) { recordMembershipPrompt(); setMembershipNotice(true); }
        return;
      }
      if (busy || undo?.id === item.id || classProgramme(item, programme, level).completed.has(week)) return;
      const preference = getCompletionPreference(user.id);
      if (preference === "ask") { setUndo(null); setPrompt(item); }
      if (preference === "automatic") { setPrompt(null); void toggle(item, true); }
  });
  if (!result || result.error || (!matching.length && !membershipNotice)) return null;
  async function toggle(item: TeachingClass, completed: boolean) {
    setBusy(item.id);
    setMessage("");
    try {
      await changeClass({ action: "week", id: item.id, programme, level, week, completed });
      setMessage(`${item.name} · ${completed ? "Week marked complete." : "Week marked incomplete."}`);
      setUndo(completed ? item : null);
      setPrompt(null);
    } catch (error) { setMessage((error as Error).message); }
    finally { setBusy(""); }
  }
  return <div className="mt-3 rounded-xl border border-[#d1e0cc] bg-[#f6faf5] p-3 text-sm text-[#36573b]">
    {matching.length > 0 && <label className="flex flex-wrap items-center gap-2 font-semibold">Download for class
      <select value={selected} onChange={event => { const value = event.target.value; setSelected(value); if (membershipNotice && value) setDownloaded(true); setMembershipNotice(false); setPrompt(null); setUndo(null); setMessage(""); }} className="max-w-full rounded-lg border border-[#c9dbc5] bg-white p-2 font-normal">
        <option value="">No class selected</option>
        {matching.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>}
    {membershipNotice && <DownloadModal title={matching.length ? "Choose a class" : "Track progress with My Classes"} onClose={() => setMembershipNotice(false)}>
      <p className={modal.body}>{matching.length ? "Choose a class to track this week’s progress, or create another class." : result.items.some(item => !item.archived) ? "Assign this level to a class, or create another class to track its progress." : "Create a class to track its spelling and writing progress."}</p>
      {matching.length > 0 && <label className={modal.body}>Class<select className={modal.select} value={modalChoice} onChange={event => setModalChoice(event.target.value)}><option value="">Choose a class</option>{matching.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      <div className={modal.actions}>
        {matching.length > 0 ? <><button type="button" className={modal.primary} disabled={!modalChoice} onClick={() => { setSelected(modalChoice); setMembershipNotice(false); setDownloaded(true); }}>Continue</button><Link className={modal.secondary} href="/dashboard/classes">Create another class</Link></> : <Link className={modal.primary} href="/dashboard/classes">Open My Classes</Link>}
        <button type="button" className={modal.secondary} onClick={() => setMembershipNotice(false)}>Maybe later</button>
        <button type="button" className={modal.quiet} onClick={() => { recordMembershipPrompt(true); setMembershipNotice(false); }}>Don’t show again</button>
      </div>
    </DownloadModal>}
    {prompt && <DownloadModal title="Mark this week as complete?" onClose={() => setPrompt(null)}>
      <p className={modal.body}>{prompt.name} · Week {week} is ready. You can change this later in My Classes.</p>
      <div className={modal.actions}><button type="button" className={modal.primary} disabled={Boolean(busy)} onClick={() => void toggle(prompt, true)}>Mark week as complete</button>
      <button type="button" className={modal.secondary} onClick={() => setPrompt(null)}>Not yet</button></div>
    </DownloadModal>}
    {message && <p role="status" className="mt-2">{message} {undo && <button type="button" className="font-semibold underline" disabled={Boolean(busy)} onClick={() => void toggle(undo, false)}>Undo</button>}</p>}
    {matching.length > 0 && <details className="mt-3">
    <summary className="cursor-pointer font-semibold">Class progress</summary>
    <fieldset className="mt-2 space-y-2" disabled={Boolean(busy)}>
      <legend>Mark Week {week} complete</legend>
      {matching.map(item => <label key={item.id} className="flex items-center gap-2">
        <input type="checkbox" checked={classProgramme(item, programme, level).completed.has(week)}
          onChange={event => void toggle(item, event.target.checked)} />
        {item.name}
      </label>)}
    </fieldset>
    </details>}
  </div>;
}

export function MyClassesShortcut() {
  const { premium } = useClassAccess();
  return premium ? <Link href="/dashboard/classes" className="mt-2 inline-block text-sm font-semibold underline">My Classes</Link> : null;
}
