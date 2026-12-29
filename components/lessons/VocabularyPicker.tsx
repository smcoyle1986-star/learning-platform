"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { GameFlowDialog } from "@/components/games/GameFlowDialog";
import { GAME_TOPICS } from "@/lib/games/topics";
import { STARTER_TOPICS, loadStarterLessons } from "@/lib/flashcards/starter-lessons";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import type { LessonCard, LessonRecord } from "@/lib/lessons/types";

type Props = {
  guest: boolean; saved: LessonRecord[]; loadingSaved: boolean; tray: LessonCard[];
  onClose: () => void; onSelect: (lesson: LessonRecord, alreadyInTray?: boolean) => void;
};
export default function VocabularyPicker({guest,saved,loadingSaved,tray,onClose,onSelect}:Props) {
  const [tab,setTab]=useState<"ready"|"build"|"saved"|"tray">(tray.length?"tray":"ready");
  const [starters,setStarters]=useState<Record<string,LessonCard[]>|null>(null);
  const [error,setError]=useState(false);
  const [search,setSearch]=useState("");
  useEffect(()=>{
    if(!guest || tab!=="ready" || starters || error) return;
    let active=true;
    void loadStarterLessons().then(v=>{if(active)setStarters(v);}).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[guest,tab,starters,error]);
  const ready:LessonRecord[]=guest
    ? STARTER_TOPICS.map(t=>({id:"starter:"+t.id,name:t.title,cards:starters?.[t.id]??[]}))
    : GAME_TOPICS.map(t=>({id:"topic:"+t.id,name:t.title,cards:t.cards}));
  const items=(tab==="saved"?saved:ready).filter(l=>l.name.toLowerCase().includes(search.trim().toLowerCase()));
  const tabs=[...(tray.length?[["tray","Current tray"] as const]:[]),["ready","Ready-made"] as const,["build","Build your own"] as const,["saved","Saved lessons"] as const];
  return <GameFlowDialog title="Choose vocabulary" onClose={onClose}>
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Vocabulary sources">
      {tabs.map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} className={`btn ${tab===id?"btn-primary":"btn-secondary"} px-3 py-2 text-sm`} onClick={()=>{setTab(id);setSearch("");}}>{label}</button>)}
    </div>
    {tab==="tray" && <div><p className="mb-3 text-sm">{tray.length} cards in your shared Lesson Tray.</p><div className="flex flex-wrap gap-2">{tray.slice(0,8).map(c=><ResponsiveStorageImage key={c.id} src={resolveLessonImageUrl(c.image??c.back??c.image_id) || "/placeholder.png"} alt={c.word} sizes="72px" widths={[160]} className="h-16 w-16 rounded-lg border object-contain"/>)}</div>
      <button className="btn btn-primary mt-4" onClick={()=>onSelect({id:"tray:"+tray.map(c=>c.id).join("|"),name:"Current Lesson Tray",cards:tray},true)}>Use current tray</button></div>}
    {tab==="build" && <div><p className="text-sm text-[#52634b]">Choose individual cards in Flashcards, then return here to plan your lesson.</p><Link className="btn btn-primary mt-4" href="/flashcards?from=lesson-plans">Open Flashcards</Link></div>}
    {tab==="saved" && guest && <div><p className="text-sm">A free account lets you save and access your vocabulary lessons.</p><Link className="btn btn-secondary mt-4" href="/signup">Create a free account</Link></div>}
    {(tab==="ready" || tab==="saved"&&!guest) && <>
      <input aria-label="Search vocabulary lessons" placeholder="Search lessons" value={search} onChange={e=>setSearch(e.target.value)} className="mb-4 w-full rounded-xl border border-[#d4dfce] px-3 py-2"/>
      {tab==="ready" && guest && !starters && <p role="status">{error?"Could not load cards. Please try again.":"Loading cards…"}</p>}
      {tab==="saved" && loadingSaved && <p role="status">Loading saved lessons…</p>}
      {!loadingSaved && !items.length && <p className="text-sm">{search?"No matching lessons.":"No saved vocabulary lessons yet."}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{items.map(l=><article key={l.id} className="rounded-2xl border border-[#dce5d8] bg-[#f7faf4] p-3">
        <div className="grid grid-cols-6 gap-1">{l.cards.slice(0,6).map(c=><div key={c.id} className="aspect-square overflow-hidden rounded-lg bg-white">
          <ResponsiveStorageImage src={resolveLessonImageUrl(c.image??c.back??c.image_id) || "/placeholder.png"} alt={c.word} sizes="60px" widths={[160]} className="h-full w-full object-contain"/>
        </div>)}</div>
        <h3 className="mt-2 font-bold">{l.name}</h3><p className="text-xs text-[#65705f]">{l.cards.length} cards</p>
        <button disabled={!l.cards.length || guest&&tab==="ready"&&l.cards.length!==6} className="btn btn-secondary mt-2 w-full py-2 text-sm" onClick={()=>onSelect(l)}>Use vocabulary</button>
      </article>)}</div>
    </>}
  </GameFlowDialog>;
}
