"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import ActionMenu from "@/components/dashboard/workspace/ActionMenu";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { planRequest } from "@/lib/lesson-plans/client";
import { ageNames, levelNames } from "@/components/lessons/PlanSettings";
import type { SavedPlan, SavedPlanSummary, SavedPlanCard } from "@/lib/lesson-plans/saved";

export async function downloadSavedPlan(plan:SavedPlan) {
 const response=await fetch("/api/lesson-plans/export-pdf",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lesson:plan.snapshot.lesson,draft:plan.snapshot.draft})});
 if(!response.ok) throw Error("Could not download this PDF.");
 const url=URL.createObjectURL(await response.blob()),a=document.createElement("a");
 a.href=url;a.download=plan.name.replace(/[^a-z0-9]+/gi,"-")+".pdf";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function PlanCollection() {
 const {access,loading:accessLoading}=useBillingAccess();
 const [items,setItems]=useState<SavedPlanCard[]>([]),[query,setQuery]=useState(""),[offset,setOffset]=useState(0);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[more,setMore]=useState(false);
 const [action,setAction]=useState<{kind:"rename"|"copy"|"delete";plan:SavedPlanSummary}|null>(null);
 const [name,setName]=useState(""),[busy,setBusy]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),copyId=useRef("");
 const premium=Boolean(access?.isPremium);
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try {
   const result=await planRequest<{items:SavedPlanCard[]}>(`saves?q=${encodeURIComponent(query)}&offset=${offset}`);
   setItems(result.items);setMore(result.items.length===24);
  } catch(e){setError(e instanceof Error?e.message:"Could not load plans.");setItems([]);}
  finally{setLoading(false);}
 },[query,offset]);
 useEffect(()=>{const timer=setTimeout(()=>void load(),250);return()=>clearTimeout(timer);},[load]);
 useEffect(()=>{if(action&&!dialog.current?.open)dialog.current?.showModal();else if(!action&&dialog.current?.open)dialog.current.close();},[action]);
 function begin(kind:"rename"|"copy"|"delete",plan:SavedPlanSummary){
  setName(kind==="copy"?plan.name+" — copy":plan.name);copyId.current=crypto.randomUUID();setError("");setAction({kind,plan});
 }
 async function submit(){
  if(!action||busy)return;
  setBusy(true);setError("");
  try{
   const {kind,plan}=action;
   if(kind==="copy"){
    const full=await planRequest<SavedPlan>(`saves/${plan.id}`);
    await planRequest("saves","POST",{id:copyId.current,name,snapshot:full.snapshot});
   } else if(kind==="rename") await planRequest(`saves/${plan.id}?rename=1`,"PATCH",{name,revision:plan.revision});
   else await planRequest(`saves/${plan.id}`,"DELETE",{revision:plan.revision});
   setAction(null);await load();
  }catch(e){setError(e instanceof Error?e.message:"Operation failed.");}
  finally{setBusy(false);}
 }
 async function pdf(id:string){setError("");try{await downloadSavedPlan(await planRequest<SavedPlan>(`saves/${id}`));}catch(e){setError(e instanceof Error?e.message:"PDF failed.");}}
 return <section className="space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Lesson Plans</h2><p className="text-sm text-[var(--color-text-muted)]">Your saved teaching plans, separate from flashcard lessons.</p></div><Link href="/lessons" className="btn btn-primary">Create lesson plan</Link></div>
  {!accessLoading&&!premium&&<div className="rounded-xl border border-[#d4e1ce] bg-[#f0f6eb] p-4 text-sm">
   <strong>{items.length?"Your saved plans are safe. View and download them anytime. Upgrade to save new plans or save changes to existing plans.":"Save lesson plans with Premium"}</strong>
   {!items.length&&<p className="mt-1">Generate and download lessons anytime. Permanent saving requires Premium.</p>}
   <Link href="/pricing" className="mt-2 inline-block font-semibold text-[#365f3c] underline">View Premium options</Link>
  </div>}
  <input aria-label="Search lesson plans" placeholder="Search lesson plans" className="w-full max-w-sm rounded-xl border border-[#d4e1ce] bg-white px-3 py-2" value={query} onChange={e=>{setQuery(e.target.value);setOffset(0);}}/>
  {error&&<p role="alert" className="text-sm text-red-700">{error} <button className="underline" onClick={()=>void load()}>Refresh</button></p>}
  {loading?<p role="status">Loading plans…</p>:!items.length?<p className="rounded-xl border bg-white p-5">{query?"No matching plans.":"No saved lesson plans yet."}</p>:
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map(p=><article key={p.id} className="rounded-2xl border border-[#d4e1ce] bg-white p-4 shadow-sm">
   <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{p.name}</h3><ActionMenu label={`Actions for ${p.name}`} actions={[
    ...(premium?[{label:"Rename",icon:Pencil,onSelect:()=>begin("rename",p)},{label:"Save a copy",icon:Copy,onSelect:()=>begin("copy",p)}]:[]),
    {label:"Delete plan",icon:Trash2,destructive:true,onSelect:()=>begin("delete",p)}
   ]}/></div>
   <p className="mt-2 text-sm text-[#52634b]">{p.skill_focus==="phonics"?"Phonics":p.target_language?"Grammar":"Vocabulary"} · {p.duration} min · {ageNames[p.age_group as keyof typeof ageNames]??p.age_group} · {levelNames[p.level]??p.level}</p>
   <p className="mt-2 text-xs text-[var(--color-text-muted)]">Updated {new Date(p.updated_at).toLocaleDateString()}</p>
   <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-primary" href={`/lessons?savedPlan=${p.id}`}>Open plan</Link><button className="btn btn-secondary" onClick={()=>void pdf(p.id)}>PDF</button></div>
  </article>)}</div>}
  <div className="flex gap-2">{offset>0&&<button className="btn btn-secondary" onClick={()=>setOffset(Math.max(0,offset-24))}>Previous</button>}{more&&<button className="btn btn-secondary" onClick={()=>setOffset(offset+24)}>Next</button>}</div>
  <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)setAction(null);}} className="m-auto w-[min(92vw,440px)] rounded-2xl border border-[#d4e1ce] bg-white p-6 text-[#304332] shadow-xl backdrop:bg-black/40">
   {action&&<><h3 className="text-xl font-bold">{action.kind==="delete"?"Delete this plan?":action.kind==="rename"?"Rename plan":"Save a copy"}</h3>
    {action.kind==="delete"?<p className="mt-2 text-sm">This permanently deletes the saved plan. Flashcards are unaffected.</p>:<label className="mt-3 block text-sm font-semibold">Plan name<input maxLength={120} className="mt-1 w-full rounded-lg border p-2" value={name} onChange={e=>setName(e.target.value)}/></label>}
    {error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    <div className="mt-4 flex justify-end gap-2"><button className="btn btn-secondary" disabled={busy} onClick={()=>setAction(null)}>Cancel</button><button className="btn btn-primary" disabled={busy||(action.kind!=="delete"&&!name.trim())} onClick={()=>void submit()}>{action.kind==="delete"?"Delete plan":"Save"}</button></div></>}
  </dialog>
 </section>;
}
