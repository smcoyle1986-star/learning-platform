"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { programmeNames, programmes, progressKey, weeks, type ClassLevels, type TeachingClass } from "@/lib/free-resources/resource-catalogue/classes";
import { changeClass, ClassProgrammeProgress, useClassAccess, useTeachingClasses, getCompletionPreference, setCompletionPreference, type CompletionPreference } from "./ClassProgress";

type ClassSummary = { id: string; name: string; levels: ClassLevels; archived: boolean; counts: Record<string, number> };

function SavedClasses({ userId }: { userId: string }) {
  const [items, setItems] = useState<ClassSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/resource-classes", { cache: "no-store", signal: controller.signal })
      .then(async response => { if (!response.ok) throw Error(); return response.json(); })
      .then(data => setItems(data.classes)).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [userId]);
  if (failed) return <p role="alert">Could not load your saved classes. Please try again.</p>;
  if (!items) return <p role="status">Loading your saved classes…</p>;
  return <section className="space-y-4 rounded-2xl border border-[#dae5d8] bg-white p-5">
    <h2 className="text-xl font-semibold">{items.length ? "Your saved classes" : "Organise your classes with Premium"}</h2>
    <p>{items.length ? "Your class progress is saved. Upgrade to view weekly details and continue tracking." : "Create a class for each group you teach, choose spelling and writing levels, and track their progress separately."}</p>
    {items.map(item => <article key={item.id} className="space-y-3 rounded-xl border border-[#dae5d8] p-4">
      <h3 className="font-semibold">{item.name}{item.archived && " · Archived"}</h3>
      {programmes.flatMap(programme => { const level = item.levels[programme]; if (!level) return [];
        const count = item.counts[programme] ?? 0;
        return [<div key={programme} className="space-y-1 text-sm"><p>{programmeNames[programme]} · Level {level}</p>
          <p>{count} of 42 weeks completed</p><div role="progressbar" aria-label={`${programmeNames[programme]} progress`} aria-valuenow={count} aria-valuemin={0} aria-valuemax={42} className="h-2 overflow-hidden rounded-full bg-[#dce8d8]"><div className="h-full bg-[#719861]" style={{ width: `${count / 42 * 100}%` }} /></div></div>];
      })}
    </article>)}
    <Link className="btn btn-primary inline-flex" href="/upgrade">Explore Premium</Link>
  </section>;
}

function ClassEditor({ item, onClose }: { item?: TeachingClass; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [levels, setLevels] = useState<ClassLevels>(item?.levels ?? {});
  const [progress, setProgress] = useState(item?.progress ?? {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await changeClass({ action: item ? "edit" : "create", id: item?.id, revision: item?.revision, name, levels, progress });
      onClose();
    } catch (error) { setError((error as Error).message); }
    finally { setSaving(false); }
  }
  return <dialog ref={node => { if (node && !node.open) node.showModal(); }}
    onCancel={onClose} aria-labelledby="class-editor-title"
    className="m-auto max-h-[90vh] w-[min(36rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-[#cfdfcb] p-5 backdrop:bg-black/40">
    <form onSubmit={save} className="space-y-4 text-[#315137]">
      <h2 id="class-editor-title" className="text-xl font-semibold">{item ? "Edit class" : "Create a class"}</h2>
      <label className="flex flex-col gap-1 text-sm font-semibold">Class name
        <input required value={name} maxLength={80} onChange={event => setName(event.target.value)}
          className="rounded-lg border border-[#c9dbc5] p-2" />
      </label>
      {programmes.map(programme => {
        const level = levels[programme];
        const key = level ? progressKey(programme, level) : "";
        const completed = progress[key] ?? [];
        return <fieldset key={programme} className="rounded-xl border border-[#d4e0d1] px-3 pb-3">
          <legend className="px-1 text-sm font-semibold">{programmeNames[programme]}</legend>
          <label className="flex items-center gap-2 text-sm">Level
            <select value={level ?? ""} onChange={event => setLevels({
              ...levels, [programme]: event.target.value ? Number(event.target.value) : undefined,
            })} className="rounded-lg border border-[#c9dbc5] p-2">
              <option value="">No level assigned</option>
              {[1, 2, 3, 4, 5, 6].map(value => <option key={value} value={value}>Level {value}</option>)}
            </select>
          </label>
          {level && <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-semibold">Completed weeks · {completed.length} of 42</summary>
            <label className="my-2 flex flex-wrap items-center gap-2">Mark weeks through
              <select value="" onChange={event => {
                const through = Number(event.target.value);
                if (through) setProgress({ ...progress, [key]: [...new Set([...completed, ...weeks.slice(0, through)])] });
              }} className="rounded border border-[#c9dbc5] p-1">
                <option value="">Choose week</option>
                {weeks.map(week => <option key={week} value={week}>{week}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
              {weeks.map(week => <label key={week} className="flex min-h-9 items-center gap-1 rounded border border-[#d4e0d1] px-1">
                <input type="checkbox" checked={completed.includes(week)} aria-label={`${programmeNames[programme]} Week ${week}`}
                  onChange={event => setProgress({ ...progress, [key]: event.target.checked ? [...completed, week] : completed.filter(n => n !== week) })} />
                {week}
              </label>)}
            </div>
          </details>}
        </fieldset>;
      })}
      {error && <p role="alert" className="text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={saving || !name.trim() || !programmes.some(p => levels[p])}>Save class</button>
      </div>
    </form>
  </dialog>;
}

export default function MyClassesPage() {
  const { premium, user, loading, error: accessError } = useClassAccess();
  const result = useTeachingClasses(premium, user?.id);
  const [expanded, setExpanded] = useState("");
  const [editor, setEditor] = useState<TeachingClass | "new" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preference, setPreference] = useState<CompletionPreference>("ask");
  useEffect(() => { if (user?.id) setPreference(getCompletionPreference(user.id)); }, [user?.id]);
  async function archive(item: TeachingClass) {
    setBusy(true);
    setError("");
    try { await changeClass({ action: "archive", id: item.id, archived: !item.archived }); setExpanded(""); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  const active = result?.items.filter(item => !item.archived) ?? [];
  const archived = result?.items.filter(item => item.archived) ?? [];
  return <main className="mx-auto max-w-5xl space-y-4 px-4 pb-16 pt-6 text-[#283529] sm:px-6">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#eef5ed] p-5">
      <div><h1 className="text-3xl font-bold">My Classes</h1>
        <p className="mt-2 text-sm">Track spelling and writing progress separately for each class.</p></div>
      {premium && result && !result.error && <button className="btn btn-primary" onClick={() => setEditor("new")}><Plus size={16} /> Create a class</button>}
    </header>
    {loading || (premium && !result) ? <p role="status">Loading My Classes…</p>
      : accessError || result?.error ? <p role="alert">Could not load My Classes. Please refresh and try again.</p>
      : !user ? <p><Link className="underline" href="/login?next=%2Fdashboard%2Fclasses">Sign in</Link> to open My Classes.</p>
      : !premium ? <SavedClasses userId={user.id} /> : <>
        <label className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dae5d8] bg-white p-4 text-sm font-semibold">After downloading a weekly pack
          <select value={preference} onChange={event => {
            const value = event.target.value as CompletionPreference;
            try { setCompletionPreference(user!.id, value); setPreference(value); setError(""); }
            catch { setError("Could not save your preference on this device."); }
          }} className="max-w-full rounded-lg border border-[#c9dbc5] bg-white p-2 font-normal">
            <option value="ask">Ask me</option>
            <option value="automatic">Automatically mark as complete</option>
            <option value="manual">Manual completion only</option>
          </select>
          <span className="font-normal">Saved on this device.</span>
        </label>
        {error && <p role="alert">{error}</p>}
        {!active.length && <p>Create a class to start tracking weekly progress.</p>}
        {active.filter(item => !expanded || item.id === expanded).map(item => {
          const open = expanded === item.id;
          return <article key={item.id} className="space-y-3 rounded-2xl border border-[#dae5d8] bg-white p-4">
            <h2><button className="flex w-full justify-between gap-3 text-left text-lg font-semibold" aria-expanded={open}
              onClick={() => setExpanded(open ? "" : item.id)}>
              {item.name}<span className="text-sm font-normal">{open ? "Collapse" : "View weeks"}</span>
            </button></h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {programmes.flatMap(programme => {
                const level = item.levels[programme];
                return level ? [<ClassProgrammeProgress key={programme} item={item} programme={programme} level={level} showWeeks={open} />] : [];
              })}
            </div>
            {open && <div className="flex flex-wrap gap-3">
              <button className="btn btn-secondary" onClick={() => setEditor(item)}>Edit class and completed weeks</button>
              <button className="btn btn-secondary" disabled={busy} onClick={() => void archive(item)}>Archive class</button>
            </div>}
          </article>;
        })}
        {!expanded && archived.length > 0 && <details className="rounded-xl border border-[#dae5d8] bg-white p-4">
          <summary className="cursor-pointer font-semibold">Archived classes ({archived.length})</summary>
          <ul className="mt-2 space-y-2">{archived.map(item => <li key={item.id} className="flex items-center justify-between gap-3">
            <span>{item.name}</span><button className="btn btn-secondary" disabled={busy} onClick={() => void archive(item)}>Restore</button>
          </li>)}</ul>
        </details>}
        {editor && <ClassEditor item={editor === "new" ? undefined : editor} onClose={() => setEditor(null)} />}
      </>}
  </main>;
}
