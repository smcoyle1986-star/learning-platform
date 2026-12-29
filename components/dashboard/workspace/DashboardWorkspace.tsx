"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ComponentProps } from "react";
import { Clock, BookOpen, ClipboardList, Library, GraduationCap, FileText, Star, Folder, ChevronDown, Plus, Menu, X, Archive, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { assignFolder, changeFolder, FOLDERS_CHANGED, getFolders, type FolderSummary, type LessonFolder } from "@/lib/lessons/folders-client";
import ActionMenu from "./ActionMenu";
import FolderSelector from "./FolderSelector";

// Query-only collection changes are local UI state. Next integrates the native
// history API with useSearchParams, avoiding an unnecessary RSC navigation.
function CollectionLink({ href, onClick, ...props }: ComponentProps<typeof Link> & { href: string }) {
  return <Link {...props} href={href} prefetch={false} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.location.pathname === "/dashboard" && href.startsWith("/dashboard?")) {
      event.preventDefault();
      if (window.location.pathname + window.location.search !== href) window.history.pushState(null, "", href);
    }
  }}/>;
}

const nav = [
  { label: "Recently Used", href: "/dashboard?view=recent", icon: Clock },
  { label: "My Lessons", href: "/dashboard?view=lessons", icon: BookOpen },
  { label: "Lesson Plans", href: "/dashboard?view=lesson-plans", icon: ClipboardList },
  { label: "My Resources", href: "/dashboard/resources", icon: Library },
  { label: "My Classes", href: "/dashboard/classes", icon: GraduationCap },
  { label: "Worksheets", href: "/dashboard?view=worksheets", icon: FileText },
];
const FolderContext = createContext<FolderSummary>({ folders: [], favorites: 0, unfiled: 0 });
export const useDashboardFolders = () => useContext(FolderContext);

type Dialog = { kind: "create" } | { kind: "rename" | "delete"; folder: LessonFolder } | { kind: "move"; lessonId: string; folderId: string | null };
export default function DashboardWorkspace({ children, resourcesEnabled }: { children: React.ReactNode; resourcesEnabled: boolean }) {
  const { user } = useAuth();
  const path = usePathname(), params = useSearchParams(), router = useRouter();
  const view = params.get("view") ?? "recent";
  const [summary, setSummary] = useState<FolderSummary>({ folders: [], favorites: 0, unfiled: 0 });
  const [expanded, setExpanded] = useState(true), [drawer, setDrawer] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null), [name, setName] = useState(""), [folderId, setFolderId] = useState<string | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = document.querySelector("[data-site-header]");
    if (!header) return;
    const measure = () => workspace.current?.style.setProperty("--workspace-header-height", header.getBoundingClientRect().height + "px");
    measure();
    const observer = new ResizeObserver(measure); observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const modal = useRef<HTMLDialogElement>(null);
  const drawerModal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!user?.id) { setSummary({ folders: [], favorites: 0, unfiled: 0 }); return; }
    let live = true, version = 0;
    const refresh = () => { const current = ++version; void getFolders().then(s => { if (live && current === version) setSummary(s); }).catch(e => console.error("Could not load folders", e)); };
    const move = (e: Event) => { const d = (e as CustomEvent<{lessonId: string; folderId: string | null}>).detail; setFolderId(d.folderId); setError(""); setDialog({ kind: "move", lessonId: d.lessonId, folderId: d.folderId }); };
    refresh(); window.addEventListener(FOLDERS_CHANGED, refresh); window.addEventListener("classendo-move-lesson", move);
    return () => { live = false; window.removeEventListener(FOLDERS_CHANGED, refresh); window.removeEventListener("classendo-move-lesson", move); };
  }, [user?.id]);
  useEffect(() => { setDrawer(false); }, [path, view]);
  useEffect(() => {
    const el = drawerModal.current;
    if (drawer && el && !el.open) el.showModal();
    else if (!drawer && el?.open) el.close();
  }, [drawer]);
  useEffect(() => { const el = modal.current; if (dialog && el && !el.open) el.showModal(); else if (!dialog && el?.open) el.close(); }, [dialog]);
  function open(d: Dialog) { setName(d.kind === "rename" ? d.folder.name : ""); setError(""); setDialog(d); }
  async function submit() {
    if (!dialog || busy) return;
    setBusy(true); setError("");
    try {
      if (dialog.kind === "move") await assignFolder(dialog.lessonId, folderId);
      else if (dialog.kind === "create") { await changeFolder("POST", { name }); setExpanded(true); }
      else if (dialog.kind === "rename") await changeFolder("PATCH", { id: dialog.folder.id, name });
      else { await changeFolder("DELETE", { id: dialog.folder.id }); if (path === "/dashboard" && view === "folder:" + dialog.folder.id) router.push("/dashboard?view=lessons"); }
      setDialog(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Operation failed."); }
    finally { setBusy(false); }
  }
  function active(href: string) { const [p, q] = href.split("?"); return path === p && (p !== "/dashboard" || view === (new URLSearchParams(q).get("view") ?? "recent")); }
  const linkClass = (selected: boolean) => "flex min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium " + (selected ? "bg-[#d6e8ce] text-[#285334]" : "text-[#405342] hover:bg-[#e3eedc]");
  const sidebar = <div className="flex h-full flex-col gap-1">
    <nav aria-label="My Page navigation" className="space-y-1">
      {nav.filter(item => resourcesEnabled || item.href !== "/dashboard/resources").map(({label,href,icon: Icon}) => <CollectionLink key={href} href={href} aria-current={active(href) ? "page" : undefined} className={linkClass(active(href))}><Icon size={18}/>{label}</CollectionLink>)}
      <CollectionLink href="/dashboard?view=favorites" aria-current={active("/dashboard?view=favorites") ? "page" : undefined} className={linkClass(active("/dashboard?view=favorites"))}><Star size={18}/>Favorites <span className="ml-auto text-xs">{summary.favorites}</span></CollectionLink>
    </nav>
    <div className="my-3 border-t border-[#d1dfc9]"/>
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-[#405342]"><ChevronDown size={16} className={expanded ? "" : "-rotate-90"}/>My Folders</button>
    {expanded && <div className="space-y-1">
      {summary.folders.map(f => <div key={f.id} className="flex items-center">
        <CollectionLink href={"/dashboard?view=folder:" + f.id} className={linkClass(active("/dashboard?view=folder:" + f.id)) + " flex-1"} aria-current={active("/dashboard?view=folder:" + f.id) ? "page" : undefined}><Folder size={17} className="shrink-0"/><span className="min-w-0 truncate">{f.name}</span><span className="ml-auto text-xs">{f.count}</span></CollectionLink>
        <ActionMenu label={"Manage " + f.name} actions={[
          { label: "Rename folder", icon: Pencil, onSelect: () => open({kind:"rename",folder:f}) },
          { label: "Delete folder", icon: Trash2, destructive: true, onSelect: () => open({kind:"delete",folder:f}) },
        ]}/>
      </div>)}
      <button type="button" className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-[#365f3c]" onClick={() => open({kind:"create"})}><Plus size={17}/>Add Folder</button>
    </div>}
    <div className="my-3 border-t border-[#d1dfc9]"/>
    <CollectionLink href="/dashboard?view=archive" aria-current={active("/dashboard?view=archive") ? "page" : undefined} className={linkClass(active("/dashboard?view=archive"))}><Archive size={18}/>Archive</CollectionLink>
  </div>;
  return <div ref={workspace} className="min-h-[70vh] bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
    <div className="mx-auto max-w-[1600px] px-4 pb-3 pt-5 md:px-6"><h1 className="text-2xl font-bold tracking-tight">My Page</h1></div>
    <div className="mx-auto flex max-w-[1600px] items-start gap-6 px-4 pb-16 md:px-6">
      <aside className="sticky top-[calc(var(--workspace-header-height,120px)+12px)] hidden max-h-[calc(100dvh-var(--workspace-header-height,120px)-24px)] w-56 shrink-0 overflow-y-auto rounded-xl border border-[#d4e1ce] bg-[#f0f6eb] p-3 lg:block">{sidebar}</aside>
      <div className="min-w-0 flex-1">
        <div className="mb-4 lg:hidden"><button type="button" onClick={() => setDrawer(true)} className="btn btn-secondary"><Menu size={18}/>My Page menu</button></div>
        <FolderContext.Provider value={summary}>{children}</FolderContext.Provider>
      </div>
    </div>
    <dialog ref={drawerModal} onCancel={() => setDrawer(false)} aria-label="My Page navigation" className="fixed inset-y-0 left-0 m-0 h-full max-h-none w-72 max-w-[90vw] overflow-y-auto bg-[#f0f6eb] p-4 backdrop:bg-black/40 lg:hidden">
      <button type="button" className="mb-3" aria-label="Close navigation" onClick={() => setDrawer(false)}><X/></button>
      {sidebar}
    </dialog>
    <dialog ref={modal} aria-labelledby="workspace-dialog-title" onCancel={() => { if (!busy) setDialog(null); }} className="m-auto w-[min(92vw,420px)] rounded-2xl border border-[#d4e1ce] bg-white p-6 text-[#344335] shadow-xl backdrop:bg-black/40">
      {dialog && <form onSubmit={e => { e.preventDefault(); void submit(); }}>
        <h2 id="workspace-dialog-title" className="text-xl font-semibold">{dialog.kind === "create" ? "Add Folder" : dialog.kind === "rename" ? "Rename folder" : dialog.kind === "delete" ? "Delete folder" : "Move to folder"}</h2>
        {(dialog.kind === "create" || dialog.kind === "rename") && <label className="mt-4 block text-sm">Folder name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} className="mt-2 w-full rounded-lg border p-2"/></label>}
        {dialog.kind === "delete" && <p className="mt-4 text-sm">Lessons will return to My Lessons. They will not be deleted.</p>}
        {dialog.kind === "move" && <FolderSelector value={folderId} onChange={setFolderId}/>}
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDialog(null)} className="btn btn-secondary">Cancel</button><button disabled={busy || ((dialog.kind === "create" || dialog.kind === "rename") && !name.trim())} className="btn btn-primary">{dialog.kind === "delete" ? "Delete folder" : "Save"}</button></div>
      </form>}
    </dialog>
  </div>;
}
