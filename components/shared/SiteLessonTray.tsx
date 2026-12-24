"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import LessonTrayBar from "@/components/flashcards/LessonTrayBar";
import LessonToolsMenu from "@/components/flashcards/LessonToolsMenu";
import GuestFlashcardPrompt from "@/components/flashcards/GuestFlashcardPrompt";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import { useLessonTrayInteractions } from "@/lib/flashcards/useLessonTrayInteractions";
import type { TrayItem } from "@/lib/flashcards/types";
import { activityMayLoseWork, saveActivityReturn } from "@/lib/lessons/activity-return";
import { showsLessonTray } from "@/lib/lessons/tray-visibility";
import { getEditingLessonSetId, lessonCardsEqual, readLastSavedTray, readLessonTray, subscribeToLessonTray, writeLessonTray } from "@/lib/lessons/tray";

export default function SiteLessonTray() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const owner = user?.id ?? "guest";
  const scopeKey = `${owner}:${pathname}`;
  const ownerRef = useRef(owner);
  useLayoutEffect(() => { ownerRef.current = owner; }, [owner]);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [cards, setCards] = useState<TrayItem[]>([]);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [guestPrompt, setGuestPrompt] = useState(false);
  const [pendingClear, setPendingClear] = useState<{ owner: string; cards: TrayItem[] } | null>(null);
  const [error, setError] = useState("");
  const scope = user ? "account" : "guest";
  const gamePage = pathname.startsWith("/games/") && !["/games/topics", "/games/custom"].includes(pathname);

  useEffect(() => {
    const find = () => setSlot(document.getElementById("site-lesson-tray-slot"));
    find();
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => { setOpen(false); setPendingClear(null); setGuestPrompt(false); setError(""); });
    return () => cancelAnimationFrame(frame);
  }, [pathname, owner]);
  useEffect(() => {
    if (loading || pathname === "/flashcards") return;
    const expectedOwner = owner;
    const unsubscribe = subscribeToLessonTray((next) => {
      if (ownerRef.current !== expectedOwner) return;
      setCards((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next as TrayItem[]);
      setLoadedOwner(scopeKey);
    }, scope);
    return unsubscribe;
  }, [loading, owner, scope, pathname, scopeKey]);
  const persistCards: React.Dispatch<React.SetStateAction<TrayItem[]>> = (change) => {
    if (loading || ownerRef.current !== owner) return;
    const current = readLessonTray(scope) as TrayItem[];
    if (JSON.stringify(current) !== JSON.stringify(cards)) {
      setCards(current);
      setError("The tray changed. Review the updated cards before trying again.");
      return;
    }
    const next = typeof change === "function" ? change(current) : change;
    writeLessonTray(next, scope);
    setCards(next);
  };
  function remove(id: string) { persistCards((current) => current.filter((card) => card.id !== id)); }
  const interactions = useLessonTrayInteractions({ lessonTray: cards, setLessonTray: persistCards, removeFromLessonTray: remove });
  const editingId = user ? getEditingLessonSetId() : null;
  const hasChanges = user ? !editingId || !lessonCardsEqual(cards, readLastSavedTray()) : false;
  const contextualEdit = pathname.startsWith("/flashcards/classroom") || pathname.startsWith("/games") || pathname.startsWith("/worksheets") || pathname.startsWith("/lessons") || pathname.startsWith("/printables") || pathname.startsWith("/teacher/editor");
  const sourcePath = () => `${window.location.pathname}${window.location.search}`;
  function navigate(path: string, remember = false) {
    const from = sourcePath();
    if (activityMayLoseWork(from) && !window.confirm("Leaving this activity may reset its progress or unsaved changes. Return later to continue with the edited lesson?")) return;
    if (remember) {
      // Reloading a saved worksheet by ID would overwrite the newly edited tray.
      const previous = new URL(from, window.location.origin);
      if (user && gamePage) previous.searchParams.delete("topic");
      if (previous.pathname === "/worksheets") {
        if (user) {
          const detail = { saved: false };
          window.dispatchEvent(new CustomEvent("classendo:preserve-worksheet", { detail }));
          if (!detail.saved) { setError("Could not preserve this worksheet in your browser. Your work was kept here."); return; }
          previous.searchParams.set("resume_tray_edit", "1");
        }
        previous.searchParams.delete("worksheet_id");
        previous.searchParams.delete("community_worksheet_id");
      }
      if (previous.pathname === "/lessons" && !user) previous.searchParams.set("resume_tray_edit", "1");
      if (!saveActivityReturn(`${previous.pathname}${previous.search}`, owner)) { setError("Could not keep a return link in this browser. Your lesson is unchanged."); return; }
    }
    setOpen(false);
    router.push(path);
  }
  const edit = () => navigate("/flashcards", true);
  useEffect(() => {
    const showTray = () => setOpen(true);
    window.addEventListener("classendo:open-lesson-tray", showTray);
    return () => window.removeEventListener("classendo:open-lesson-tray", showTray);
  }, []);
  const allTools = [
    { label: "Games", onClick: () => navigate("/games") },
    { label: "Worksheets", onClick: () => navigate("/worksheets") },
    { label: "Print Cards", onClick: () => navigate("/printables?from=flashcards") },
    { label: "Lesson Plans", onClick: () => navigate("/lessons") },
  ];
  const actionContent = <>
    {cards.length > 0 && <>
      {contextualEdit
        ? <button type="button" className="btn btn-primary px-4 py-2.5 text-sm" onClick={edit}>Edit Lesson</button>
        : <button type="button" className="btn btn-primary px-4 py-2.5 text-sm" onClick={() => navigate("/flashcards/classroom?from=flashcards")}>Present {cards.length} card{cards.length === 1 ? "" : "s"} in Classroom</button>}
      {contextualEdit && !pathname.startsWith("/flashcards/classroom") && <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => navigate("/flashcards/classroom?from=flashcards")}>Classroom</button>}
      {!pathname.startsWith("/printables") && <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => navigate("/printables?from=flashcards")}>Print</button>}
      {contextualEdit ? null : <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={edit}>Edit Lesson</button>}
      <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => user ? navigate("/flashcards?save_tray=1", true) : (setOpen(false), setGuestPrompt(true))}>{user ? "Save to My Page" : "Sign up to save"}</button>
    </>}
    {cards.length === 0 && <button type="button" className="btn btn-primary px-4 py-2 text-sm" onClick={edit}>Choose cards</button>}
    {user && <LessonToolsMenu compact actions={allTools.filter((item) => !(pathname.startsWith("/games") && item.label === "Games") && !(pathname.startsWith("/worksheets") && item.label === "Worksheets") && !(pathname.startsWith("/printables") && item.label === "Print Cards") && !(pathname.startsWith("/lessons") && item.label === "Lesson Plans"))} />}
    {!user && cards.length > 0 && !pathname.startsWith("/lessons") && <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => navigate("/lessons")}>Lesson Plan</button>}
  </>;

  if (!showsLessonTray(pathname) || pathname === "/flashcards" || loading || loadedOwner !== scopeKey || !slot) return null;
  return <>
    {createPortal(<button type="button" onClick={() => setOpen(true)} aria-label={`View Lesson Tray, ${cards.length} ${cards.length === 1 ? "card" : "cards"}`} className={`inline-flex min-h-9 items-center gap-2 rounded-full bg-[#285b39] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#214b30] ${gamePage ? "max-sm:text-xs" : ""}`}><span className={gamePage ? "max-sm:hidden" : ""}>View Lesson Tray</span>{gamePage && <span className="sm:hidden">Tray</span>} <span aria-hidden="true" className="rounded-full bg-white px-2 py-0.5 text-[#285b39]">{cards.length}</span></button>, slot)}
    {open && <GameFlowDialog title={`Your lesson tray · ${cards.length} cards`} onClose={() => setOpen(false)} headerActions={cards.length ? <button type="button" onClick={() => { setError(""); setPendingClear({ owner, cards: [...cards] }); }} className="rounded-lg border border-[#c77b71] bg-[#fff4f1] px-3 py-2 text-sm font-semibold text-[#963e34]">Remove all</button> : null}>
      {gamePage && <p className="mb-3 text-sm text-[#65705f]">The current game uses the cards it started with; tray changes apply to a new game.</p>}
      {pathname === "/lessons" && user && <p className="mb-3 text-sm text-[#65705f]">This is your lesson tray. The saved lesson selected in Lesson Plans may be different.</p>}
      {activityMayLoseWork(pathname) && <p className="mb-3 text-sm text-[#65705f]">Changing pages may reset the current activity or unsaved work. You will be asked before leaving.</p>}
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      <LessonTrayBar editingLessonSetId={editingId} editMode={false} onStopEditing={() => {}} lessonName="" lessonTray={cards} showSavedIndicator={false} hasUnsavedChanges={Boolean(hasChanges)} isGuest={!user} formatWord={(word) => String(word ?? "").replace(/_/g, " ")} {...interactions} onRemoveFromTray={remove} onOpenSaveModal={() => {}} onEditCardText={() => navigate("/teacher/editor")} onGoClassroom={() => navigate("/flashcards/classroom?from=flashcards")} onGoWorksheets={() => navigate("/worksheets")} onPrint={() => navigate("/printables?from=flashcards")} actionContent={actionContent} />
    </GameFlowDialog>}
    {pendingClear && <GameFlowDialog title="Remove all cards?" compact onClose={() => { setPendingClear(null); setError(""); }}>
      <p className="text-sm leading-6 text-[#65705f]">Remove all cards from this tray? Saved lessons will not be changed.</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setPendingClear(null)}>Keep cards</button><button type="button" className="rounded-lg bg-[#a9554b] px-4 py-2 text-sm font-bold text-white" onClick={() => {
        if (pendingClear.owner !== ownerRef.current || JSON.stringify(readLessonTray(scope)) !== JSON.stringify(pendingClear.cards)) { setError("The tray or account changed. Your cards were kept; close this message and review the tray."); return; }
        setCards([]); writeLessonTray([], scope); setPendingClear(null); setError("");
      }}>Remove all cards</button></div>
    </GameFlowDialog>}
    <GuestFlashcardPrompt open={guestPrompt} onClose={() => setGuestPrompt(false)} title="Save your lesson" description="Create a free account to save and reuse this lesson." nextPath="/flashcards" cards={cards} />
  </>;
}
