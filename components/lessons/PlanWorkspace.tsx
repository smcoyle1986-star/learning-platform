"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, Download, FileText, Gamepad2, Layers, Pencil, RefreshCw, School, Undo2, X } from "lucide-react";
import type { LessonRecord } from "@/lib/lessons/types";
import type { LessonPlanDraft, LessonPlanStage, LessonToolRecommendation } from "@/lib/lesson-plans/types";
import { resourceGuidance, type LaunchAccess } from "@/lib/lesson-plans/resource-guidance";
import { activityDisplayName } from "@/lib/lesson-plans/display";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";

type EditKey = "title"|"teacherAction"|"studentAction"|"checkForUnderstanding"|"support"|"challenge";
type DraftKey = "title"|"focus"|"objective"|"materials"|"assessment"|"notes";
type Props = {
  launchAccess:LaunchAccess; chooseVocabulary:()=>void; startPlan:()=>void; draft:LessonPlanDraft; lesson:LessonRecord|null; guest:boolean; summary:string;
  update:<K extends DraftKey>(key:K,value:LessonPlanDraft[K])=>void;
  saveActivity:(id:string,values:Record<EditKey,string>)=>Promise<void>; replaceActivity:(id:string)=>void;
  guestActivity:()=>void; savePlan:()=>void; premium:boolean;
  exportPdf:()=>void; exporting:boolean; pdfError:string; undo?:()=>void; clear:()=>void;
  openResource:(tool:LessonToolRecommendation)=>void;
  openFlashcards:()=>void; openClassroom:()=>void; openPrintables:()=>void;
};
const editLabels:Record<EditKey,string>={title:"Activity name",teacherAction:"Teacher instructions",studentAction:"Student instructions",checkForUnderstanding:"Check understanding",support:"Support",challenge:"Challenge"};
const keys:EditKey[]=["title","teacherAction","studentAction","checkForUnderstanding","support","challenge"];
const small="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d7e2d2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#40583d] hover:bg-[#edf5e8] focus-visible:outline-2 focus-visible:outline-[#648a55]";
const panel="rounded-2xl border border-[#dce4d8] bg-white p-4 shadow-sm";

export default function PlanWorkspace({launchAccess,chooseVocabulary,startPlan,draft,lesson,guest,summary,update,saveActivity,replaceActivity,guestActivity,savePlan,premium,exportPdf,exporting,pdfError,undo,clear,openFlashcards,openClassroom,openPrintables,openResource}:Props) {
  const [tab,setTab]=useState("Lesson Plan");
  const [expanded,setExpanded]=useState<Set<string>>(new Set());
  const [edit,setEdit]=useState<{stage:LessonPlanStage; values:Record<EditKey,string>}|null>(null);
  const [saveError,setSaveError]=useState("");
  const [saving,setSaving]=useState(false);
  const [sectionEdit,setSectionEdit]=useState<{key:DraftKey; value:string}|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const lastFocus=useRef<HTMLElement|null>(null);
  const modalOpen=!!edit||!!sectionEdit;
  useEffect(()=>{
    const el=dialog.current;
    if(modalOpen && el && !el.open) {lastFocus.current=document.activeElement as HTMLElement;el.showModal();}
    if(!modalOpen && el?.open) {el.close();lastFocus.current?.focus();}
  },[modalOpen]);
  function close(){setEdit(null);setSectionEdit(null);}
  function startEdit(stage:LessonPlanStage){
    if(guest){guestActivity();return;}
    setSaveError("");
    setEdit({stage,values:Object.fromEntries(keys.map(k=>[k,k==="title"?activityDisplayName(stage):stage[k]??""])) as Record<EditKey,string>});
  }
  async function save(){
    if(saving) return;
    setSaving(true);setSaveError("");
    try {
      if(edit) await saveActivity(edit.stage.id,edit.values);
      if(sectionEdit) update(sectionEdit.key,sectionEdit.value);
      close();
    } catch(e){setSaveError(e instanceof Error?e.message:"Could not save changes.");}
    finally{setSaving(false);}
  }
  function toggle(id:string){setExpanded(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;});}
  function editSection(key:DraftKey){setSectionEdit({key,value:draft[key]});}
  const hasPlan=!!draft.stages.length;
  const grammar=draft.preferences.targetLanguage;
  const phonics=draft.preferences.skillFocus==="phonics";
  const section=(key:DraftKey,title:string)=><div className={panel}><div className="flex items-center justify-between gap-2"><h3 className="font-bold">{title}</h3><button className={small} onClick={()=>editSection(key)}><Pencil size={14}/>Edit</button></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{draft[key]||"No notes yet."}</p></div>;
  return <>
    <div className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-xl font-bold">{hasPlan?(guest&&draft.title==="My Guest Lesson Lesson Plan"?"My Guest Lesson Plan":draft.title):"Your lesson workspace"}</h2>
          {hasPlan&&<p className="mt-1 text-xs text-[#60705d]">{summary}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPlan&&<button className={small} onClick={savePlan}>{draft.savedPlan&&premium?"Save changes":"Save plan"}</button>}
          {undo&&<button className={small} onClick={undo}><Undo2 size={15}/>Undo</button>}
          <button className="btn btn-primary" disabled={!hasPlan||!lesson||exporting} onClick={exportPdf}><Download size={16}/>{exporting?"Downloading…":"Download PDF"}</button>
        </div>
      </div>
      {draft.savedPlan&&!premium&&<p className="mt-2 text-sm">Your saved plans are safe. View and download them anytime. Upgrade to save new plans or save changes to existing plans.</p>}
      {pdfError&&<p role="alert" className="mt-2 text-sm text-red-700">{pdfError}</p>}
      {hasPlan&&draft.recommendedTools.some(t=>resourceGuidance(t,launchAccess)&&!resourceGuidance(t,launchAccess)!.allowed)&&
        <p className="mt-2 text-xs text-[#52634b]">Some planned resources require account access. Expand an activity for its access requirements and teacher-led alternative.</p>}
      {hasPlan&&<>
        <div className="mt-3 rounded-xl bg-[#f0f6eb] px-3 py-2 text-sm"><span className="font-bold">Learning objective </span>{draft.objective} <button className="ml-1 text-xs font-semibold text-[#456c3b] underline" onClick={()=>editSection("objective")}>Edit</button></div>
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Teaching resources">
          <button className={small} onClick={openFlashcards} disabled={!lesson}><BookOpen size={15}/>Flashcards</button>
          <button className={small} onClick={openClassroom} disabled={!lesson}><School size={15}/>Classroom</button>
          <button className={small} onClick={openPrintables} disabled={!lesson}><Layers size={15}/>Printables</button>
          {draft.recommendedTools.filter(t=>t.kind==="game"||t.kind==="worksheet").map((t,i)=><button key={i} className={small} onClick={()=>openResource(t)}>{t.kind==="game"?<Gamepad2 size={15}/>:<FileText size={15}/>} {t.label}{!resourceGuidance(t,launchAccess)?.allowed&&" · Restricted"}</button>)}
        </div>
      </>}
    </div>
    {!hasPlan?<div className={panel}><h3 className="font-bold">{draft.legacyNarrative ? "Previous draft" : "Start a lesson plan"}</h3>
      {draft.legacyNarrative ? <div className="space-y-2">{Object.entries(draft.legacyNarrative).map(([k,v])=><p key={k} className="whitespace-pre-wrap text-sm"><strong>{k}: </strong>{v}</p>)}
        {(["title","focus","objective","materials","assessment","notes"] as const).map(k=>draft[k]&&<div key={k}><button className={small} onClick={()=>editSection(k)}>Edit {k}</button><p className="whitespace-pre-wrap text-sm">{draft[k]}</p></div>)}</div>
        : lesson ? <><p className="mt-1 text-sm text-[#60705d]">{lesson.name} · {lesson.cards.length} cards selected</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={startPlan}>Generate Lesson Plan</button><button className="btn btn-secondary" onClick={chooseVocabulary}>Change vocabulary</button></div></> : <><p className="mt-1 text-sm text-[#60705d]">Choose vocabulary to start your lesson.</p><button className="btn btn-primary mt-3" onClick={chooseVocabulary}><BookOpen size={16}/>Choose vocabulary</button></>}</div>:<>
      <div className="flex flex-wrap gap-1 border-b border-[#d7e2d2]" role="tablist" aria-label="Lesson workspace">
        {["Lesson Plan","Preparation","Vocabulary","Teacher Notes"].map(t=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)} className={`rounded-t-xl px-3 py-2 text-sm font-semibold ${tab===t?"border-b-2 border-[#527b43] bg-white text-[#40583d]":"text-[#60705d] hover:bg-[#edf5e8]"}`}>{t}</button>)}
      </div>
      <div role="tabpanel" className="space-y-3">
        {tab==="Lesson Plan"&&<>
          <div className={panel}>
            <div className="flex items-center justify-between"><h3 className="font-bold">Before class</h3><button className="text-xs font-semibold text-[#456c3b] underline" onClick={()=>setTab("Preparation")}>View preparation</button></div>
            <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-[#52634b]">{draft.materials.replace(/^Before class:\s*/i,"")}</p>
          </div>
          {(grammar||phonics)&&<div className={panel}><h3 className="font-bold">{phonics?"Phonics target":"Grammar target"}</h3>
            <p className="mt-1 text-sm">{phonics?draft.preferences.phonicsSound:grammar}</p>
            {grammar&&<p className="text-sm">Confirmed example: {draft.preferences.confirmedExample}</p>}
            {draft.preferences.confirmedWords?.length?<p className="text-sm text-[#60705d]">Matching words: {draft.preferences.confirmedWords.join(", ")}</p>:null}
          </div>}
          <div className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold">Lesson timeline</h3>
              <div className="flex gap-2"><button className={small} onClick={()=>setExpanded(new Set(draft.stages.map(s=>s.id)))}>Expand all</button><button className={small} onClick={()=>setExpanded(new Set())}>Collapse all</button></div>
            </div>
            <div className="mt-3 space-y-2">
              {draft.stages.map(stage=><article key={stage.id} className="rounded-xl border border-[#dce4d8] bg-[#fafbf8]">
                <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <button className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={expanded.has(stage.id)} onClick={()=>toggle(stage.id)}>
                    <ChevronDown size={17} className={expanded.has(stage.id)?"rotate-180":""}/>
                    <span><span className="block text-xs font-semibold text-[#60705d]">{stage.time}</span><span className="font-bold">{activityDisplayName(stage)}{draft.stages.filter(s=>activityDisplayName(s)===activityDisplayName(stage)).length>1 ? ` · ${draft.stages.filter(s=>activityDisplayName(s)===activityDisplayName(stage)).findIndex(s=>s.id===stage.id)+1}` : ""}</span></span>
                  </button>
                  <button className={small} onClick={()=>startEdit(stage)}><Pencil size={14}/>Edit</button>
                  <button className={small} onClick={()=>guest?guestActivity():replaceActivity(stage.id)}><RefreshCw size={14}/>Replace</button>
                </div>
                {expanded.has(stage.id)&&<div className="space-y-3 border-t border-[#dce4d8] px-4 py-3 text-sm leading-6">
                  <p className="text-[#60705d]">{stage.purpose}</p>
                  {stage.tool&&<p className="font-semibold text-[#456c3b]">{stage.tool.label}</p>}
                  {stage.tool&&resourceGuidance(stage.tool,launchAccess)&&<div className="rounded-lg bg-[#edf5e8] p-2 text-xs">
                    <p>{resourceGuidance(stage.tool,launchAccess)!.requirement}</p>
                    <p>{resourceGuidance(stage.tool,launchAccess)!.alternative}</p>
                  </div>}
                  {keys.filter(k=>k!=="title"&&k!=="support"&&k!=="challenge").map(k=><div key={k}><strong>{editLabels[k]}</strong><p className="whitespace-pre-wrap">{stage[k]}</p></div>)}
                  {(stage.support||stage.challenge)&&<details><summary className="cursor-pointer font-semibold text-[#456c3b]">Support & challenge</summary>{(["support","challenge"] as const).map(k=>stage[k]&&<p key={k}><strong>{editLabels[k]}:</strong> {stage[k]}</p>)}</details>}
                </div>}
              </article>)}
            </div>
          </div>
          {section("assessment","Assessment")}
          {draft.legacyNarrative&&Object.entries(draft.legacyNarrative).map(([k,v])=><div key={k} className={panel}><strong>Previous draft · {k}</strong><p className="whitespace-pre-wrap text-sm">{v}</p></div>)}
        </>}
        {tab==="Preparation"&&<>{section("materials","Preparation")}{draft.recommendedTools.map((t,i)=><div key={i} className={panel}><strong>{t.label}</strong><p className="text-sm">{t.reason}</p></div>)}</>}
        {tab==="Vocabulary"&&<div className={panel}><h3 className="font-bold">Lesson vocabulary</h3><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {lesson?.cards.map(c=><div key={c.id} className="overflow-hidden rounded-xl border border-[#dce4d8] bg-[#f6f8f3]"><VocabularyImage src={c.image}/><p className="p-2 text-center text-sm font-semibold">{c.word}</p></div>)}
        </div></div>}
        {tab==="Teacher Notes"&&<>{section("title","Plan title")}{section("focus","Lesson focus")}{section("objective","Learning objective")}{section("assessment","Assessment")}{section("notes","Teacher notes")}</>}
      </div>
      <button className={small} onClick={()=>{if(window.confirm("Clear this lesson plan?"))clear();}}>Clear plan</button>
    </>}
    <dialog ref={dialog} aria-labelledby="lesson-editor-title" onCancel={close} onClose={close} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-2xl border border-[#d7e2d2] bg-white p-4 text-[#304332] shadow-xl backdrop:bg-black/40">
      <div className="flex items-center justify-between gap-3"><h2 id="lesson-editor-title" className="text-lg font-bold">{edit?"Edit activity":"Edit "+(sectionEdit?.key??"section")}</h2><button aria-label="Close editor" className={small} onClick={close}><X size={18}/></button></div>
      <div className="mt-3 space-y-3">
        {edit&&keys.map(k=><label key={k} className="block text-sm font-semibold">{editLabels[k]}
          {k==="title"?<input className="mt-1 w-full rounded-lg border border-[#cddac7] p-2 font-normal" value={edit.values[k]} onChange={e=>setEdit({...edit,values:{...edit.values,[k]:e.target.value}})}/>:
          <textarea rows={3} className="mt-1 w-full rounded-lg border border-[#cddac7] p-2 font-normal" value={edit.values[k]} onChange={e=>setEdit({...edit,values:{...edit.values,[k]:e.target.value}})}/>}</label>)}
        {sectionEdit&&<textarea aria-label="Section text" rows={6} className="w-full rounded-lg border p-2" value={sectionEdit.value} onChange={e=>setSectionEdit({...sectionEdit,value:e.target.value})}/>}
      </div>
      {saveError&&<p role="alert" className="text-sm text-red-700">{saveError}</p>}
      <div className="sticky bottom-0 mt-3 flex justify-end gap-2 border-t bg-white py-3"><button className={small} onClick={close}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={()=>void save()}>{saving?"Saving…":"Save changes"}</button></div>
    </dialog>
  </>;
}

function VocabularyImage({src}:{src?:string|null}) {
 const [failed,setFailed]=useState<string|null>(null);
 if(!src || failed===src) return <div className="flex aspect-[4/3] items-center justify-center bg-[#edf2e9] text-xs text-[#60705d]">Image unavailable</div>;
 return <ResponsiveStorageImage src={src} alt="" sizes="160px" widths={[160,320]} className="aspect-[4/3] w-full object-contain" onError={()=>setFailed(src)}/>;
}
