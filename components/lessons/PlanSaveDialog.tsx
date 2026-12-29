"use client";
import { useEffect, useRef, useState } from "react";
import { planRequest, PlanRequestError } from "@/lib/lesson-plans/client";
import { makePlanSnapshot, type SavedPlan } from "@/lib/lesson-plans/saved";
import type { LessonRecord } from "@/lib/lessons/types";
import type { LessonPlanDraft } from "@/lib/lesson-plans/types";

export default function PlanSaveDialog({mode,lesson,draft,onClose,onSaved}:{
 mode:"new"|"update"|"copy"; lesson:LessonRecord; draft:LessonPlanDraft;
 onClose:()=>void; onSaved:(plan:SavedPlan)=>void;
}) {
 const dialog=useRef<HTMLDialogElement>(null), id=useRef<string>("");
 const [name,setName]=useState(mode==="copy"?`${draft.savedPlan?.name??draft.title} — copy`:draft.savedPlan?.name??draft.title);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[conflict,setConflict]=useState(false);
 useEffect(()=>{dialog.current?.showModal();},[]);
 async function save(){
  if(busy || !name.trim()) return;
  setBusy(true);setError("");setConflict(false);
  try {
   if(!id.current) id.current=crypto.randomUUID();
   const snapshot=makePlanSnapshot(lesson,draft);
   const updating=mode==="update" && draft.savedPlan;
   const plan=await planRequest<SavedPlan>(updating?`saves/${updating.id}`:"saves",updating?"PATCH":"POST",
    updating?{revision:updating.revision,snapshot}:{id:id.current,name:name.trim(),snapshot});
   onSaved(plan);onClose();
  } catch(e){setError(e instanceof Error?e.message:"Could not save plan.");setConflict(e instanceof PlanRequestError&&e.status===409);}
  finally{setBusy(false);}
 }
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} aria-labelledby="save-plan-title"
  className="m-auto w-[min(92vw,440px)] rounded-2xl border border-[#d4e1ce] bg-white p-6 text-[#304332] shadow-xl backdrop:bg-black/40">
  <h2 id="save-plan-title" className="text-xl font-bold">{mode==="update"?"Update saved plan":mode==="copy"?"Save a copy":"Save lesson plan"}</h2>
  <p className="mt-2 text-sm text-[#60705d]">{mode==="update"?"Save the current changes to this plan.":"The current lesson and its instructions will be saved. Pending settings are excluded."}</p>
  {mode!=="update"&&<label className="mt-4 block text-sm font-semibold">Plan name<input autoFocus maxLength={120} className="mt-1 w-full rounded-xl border p-2 font-normal" value={name} onChange={e=>setName(e.target.value)}/></label>}
  {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error} {conflict&&"Your current draft is still available."}</p>}
  <div className="mt-5 flex justify-end gap-2"><button className="btn btn-secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy||!name.trim()} onClick={()=>void save()}>{busy?"Saving…":mode==="update"?"Update plan":"Save plan"}</button></div>
 </dialog>;
}
