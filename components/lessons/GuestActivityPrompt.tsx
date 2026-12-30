"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LessonRecord } from "@/lib/lessons/types";
import type { LessonPlanDraft } from "@/lib/lesson-plans/types";
import { HANDOFF_KEY, makeHandoff } from "@/lib/lesson-plans/saved";

export default function GuestActivityPrompt({lesson,draft,onClose,resource=false}:{lesson:LessonRecord|null;draft:LessonPlanDraft;onClose:()=>void;resource?:boolean}) {
 const ref=useRef<HTMLDialogElement>(null),router=useRouter();
 const [destination,setDestination]=useState<"login"|"signup"|null>(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 function proceed(keep:boolean){
  if(keep && lesson && draft.stages.length) {
   try{sessionStorage.setItem(HANDOFF_KEY,JSON.stringify(makeHandoff(lesson,draft)));}
   catch {return;}
  } else sessionStorage.removeItem(HANDOFF_KEY);
  onClose();router.push(`/${destination}?next=%2Flessons`);
 }
 return <dialog ref={ref} aria-labelledby="guest-activity-title" onCancel={onClose} className="m-auto w-[min(92vw,440px)] rounded-2xl border border-[#d4e1ce] bg-white p-6 text-[#304332] shadow-xl backdrop:bg-black/40">
  <h2 id="guest-activity-title" className="text-xl font-bold">{destination?"Keep this guest lesson?":resource?"Access teaching resources":"Make this lesson your own"}</h2>
  <p className="mt-2 text-sm text-[#60705d]">{destination?"Keep a temporary copy in this tab while you sign in. You can choose whether to open it after signing in.":resource?"Sign in to check your resource access. Some games and worksheets require Premium.":"A free account unlocks lesson customisation, including activity editing and replacement."}</p>
  <div className="mt-5 flex flex-wrap justify-end gap-2">
   <button className="btn btn-secondary" onClick={onClose}>Not now</button>
   {destination?<><button className="btn btn-secondary" onClick={()=>proceed(false)}>Continue without lesson</button><button className="btn btn-primary" onClick={()=>proceed(true)}>Keep and continue</button></>:<>
    <button className="btn btn-secondary" onClick={()=>setDestination("login")}>Log in</button><button className="btn btn-primary" onClick={()=>setDestination("signup")}>Create free account</button></>}
  </div>
 </dialog>;
}
