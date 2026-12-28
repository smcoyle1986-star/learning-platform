"use client";
import { useEffect, useState } from "react";
import { changeFolder, FOLDERS_CHANGED, getFolders, type LessonFolder } from "@/lib/lessons/folders-client";

export default function FolderSelector({ value, onChange, disabled = false, active = true }: {
  value: string | null; onChange: (id: string | null) => void; disabled?: boolean; active?: boolean;
}) {
  const [folders, setFolders] = useState<LessonFolder[]>([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!active) return;
    let live = true;
    const refresh = () => { void getFolders().then(s => { if (live) setFolders(s.folders); }).catch(e => { if (live) setError(e.message); }); };
    refresh(); window.addEventListener(FOLDERS_CHANGED, refresh);
    return () => { live = false; window.removeEventListener(FOLDERS_CHANGED, refresh); };
  }, [active]);
  async function create() {
    if (!name.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const folder = await changeFolder("POST", { name });
      setFolders(old => [...old.filter(f => f.id !== folder.id), folder]);
      onChange(folder.id); setCreating(false); setName("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create folder."); }
    finally { setBusy(false); }
  }
  return <div className="mt-4">
    <label className="block text-sm font-semibold text-[#384638]">Save to folder
      <select className="mt-2 w-full rounded-xl border border-[#cfdccb] bg-white px-3 py-2.5 text-sm" value={value ?? ""} disabled={disabled || busy}
        onChange={e => { if (e.target.value === "create") setCreating(true); else { onChange(e.target.value || null); setCreating(false); } }}>
        <option value="">My Lessons (no folder)</option>
        {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        <option value="create">＋ Create new folder</option>
      </select>
    </label>
    {creating && <div className="mt-2 flex flex-wrap gap-2">
      <input aria-label="New folder name" maxLength={80} value={name} onChange={e => setName(e.target.value)} className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm" placeholder="Folder name" />
      <button type="button" disabled={busy || !name.trim()} onClick={() => void create()} className="btn btn-secondary text-sm">Create</button>
      <button type="button" onClick={() => setCreating(false)} className="btn btn-ghost text-sm">Cancel</button>
    </div>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
}
