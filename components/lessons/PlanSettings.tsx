"use client";

import { useEffect, useRef } from "react";
import { BookOpen, ChevronDown, Clock, GraduationCap, Settings2, Users } from "lucide-react";
import type { LessonRecord } from "@/lib/lessons/types";
import type { LessonLevel, LessonPlanPreferences } from "@/lib/lesson-plans/types";
import { activityRegistry } from "@/lib/lesson-plans/activity-registry";

type Props = {
  lessons: LessonRecord[]; lessonId: string | null; onLesson: (id: string) => void;
  settings: LessonPlanPreferences; level: LessonLevel; onLevel: (level: LessonLevel) => void;
  update: <K extends keyof LessonPlanPreferences>(key: K, value: LessonPlanPreferences[K]) => void;
  generate: () => void; loading: boolean; canGenerate: boolean; guest: boolean;
};
const field = "mt-1 block w-full min-w-0 rounded-xl border border-[#d4dfce] bg-white px-3 py-2 text-sm font-normal text-[#304332] focus:outline-none focus:ring-2 focus:ring-[#7fa36a]";
const label = "block text-sm font-semibold text-[#40533b]";

export const levelNames = {beginner:"Beginner",middle:"Intermediate",high:"Advanced"};
export const ageNames = {"early-years":"Kindergarten","lower-primary":"Lower primary",primary:"Primary","upper-primary":"Upper primary",secondary:"Secondary",adult:"Adults"};
export const formatNames = {individual:"Individual","small-group":"Small group","whole-class":"Whole class"};
export const skillNames = {balanced:"All skills",speaking:"Speaking",listening:"Listening",reading:"Reading",writing:"Writing",phonics:"Phonics"};
export function planSummary(p:LessonPlanPreferences, l:LessonLevel) {
  return [p.durationMinutes+" min",ageNames[p.ageGroup],levelNames[l],
    p.targetLanguage
      ? (p.purpose==="teach"?"Teach grammar":p.purpose==="practice"?"Practise grammar":"Review grammar")
      : p.skillFocus==="phonics"
      ? (p.purpose==="teach"?"Teach phonics":p.purpose==="practice"?"Practise phonics":"Review phonics")
      : (p.purpose==="teach"?"Teach new words":p.purpose==="practice"?"Practise vocabulary":"Review vocabulary"),
    formatNames[p.classFormat],skillNames[p.skillFocus],
    ...(p.gameCount?[p.gameCount+" game"+(p.gameCount===1?"":"s")]:[]),
    ...(p.worksheetCount?[p.worksheetCount+" worksheet"+(p.worksheetCount===1?"":"s")]:[])].join(" · ");
}
export default function PlanSettings({lessons,lessonId,onLesson,settings:p,level,onLevel,update,generate,loading,canGenerate,guest}:Props) {
  const lesson=lessons.find(l=>l.id===lessonId);
  const targets=useRef<HTMLDetailsElement>(null);
  const mode=p.skillFocus==="phonics"?"phonics":p.targetLanguage!==undefined?"grammar":"vocabulary";
  useEffect(()=>{if(mode!=="vocabulary" && targets.current) targets.current.open=true;},[mode]);
  function changeMode(value:string) {
    if(value==="grammar") {
      if(p.skillFocus==="phonics") update("skillFocus","balanced");
      update("targetLanguage",p.targetLanguage??"");
    } else if(value==="phonics") {
      update("targetLanguage",undefined);
      update("skillFocus","phonics");
    } else {
      update("targetLanguage",undefined);
      if(p.skillFocus==="phonics") update("skillFocus","balanced");
    }
  }
  const section=(name:string,summary:string,children:React.ReactNode)=><details ref={name==="Grammar & phonics"?targets:undefined} className="border-t border-[#d1dfcb] py-2">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-1 font-semibold text-[#40533b]">
      <span>{name}<small className="block text-xs font-normal text-[#667562]">{summary}</small></span><ChevronDown size={16} className="shrink-0"/>
    </summary><div className="space-y-3 pt-3">{children}</div>
  </details>;
  const generateButton=<button type="button" className="btn btn-primary w-full" disabled={!canGenerate || (mode==="grammar" && !p.targetLanguage?.trim())} onClick={generate}><Settings2 size={16}/>Generate Lesson Plan</button>;
  return <div className="space-y-3">
    {generateButton}
    <label className={label}><span className="flex items-center gap-2"><BookOpen size={16}/>Lesson topic</span>
      <select className={field} value={lessonId??""} onChange={e=>onLesson(e.target.value)}>
        <option value="">{loading?"Loading lessons…":"Choose a lesson"}</option>
        {lessons.map(l=><option key={l.id} value={l.id}>{l.name} · {l.cards.length} cards</option>)}
      </select>
    </label>
    {!loading&&!lessons.length&&<p className="text-xs text-[#52634b]">{guest?"Choose free cards in Flashcards to begin.":"Create a lesson in Flashcards to begin."} <a className="underline" href="/flashcards">Open Flashcards</a></p>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
      <label className={label}><span className="flex items-center gap-2"><Users size={16}/>Student age</span>
        <select className={field} value={p.ageGroup} onChange={e=>update("ageGroup",e.target.value as typeof p.ageGroup)}>
          {Object.entries(ageNames).filter(([k])=>k!=="primary"||p.ageGroup==="primary").map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></label>
      <label className={label}><span className="flex items-center gap-2"><GraduationCap size={16}/>English level</span>
        <select className={field} value={level} onChange={e=>onLevel(e.target.value as LessonLevel)}>
          {Object.entries(levelNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    </div>
    <label className={label}>Lesson type
      <select className={field} value={mode} onChange={e=>changeMode(e.target.value)}>
        <option value="vocabulary">Vocabulary</option><option value="grammar">Grammar</option><option value="phonics">Phonics</option>
      </select>
    </label>
    <label className={label}>Lesson goal
      <select className={field} value={p.purpose} onChange={e=>update("purpose",e.target.value as typeof p.purpose)}>
        {Object.entries(p.targetLanguage ? {teach:"Teach a grammar pattern",practice:"Practise grammar",review:"Review grammar"} : p.skillFocus==="phonics" ? {teach:"Teach a sound",practice:"Practise phonics",review:"Review phonics"} : {teach:"Teach new words",practice:"Practise vocabulary",review:"Review vocabulary"}).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
    <label className={label}><span className="flex items-center gap-2"><Clock size={16}/>Lesson length</span>
      <select className={field} value={p.durationMinutes} onChange={e=>update("durationMinutes",Number(e.target.value) as typeof p.durationMinutes)}>
        {[30,40,50,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
    {section("Class & skills",formatNames[p.classFormat]+" · "+skillNames[p.skillFocus],<>
      <label className={label}>Class format<select className={field} value={p.classFormat} onChange={e=>update("classFormat",e.target.value as typeof p.classFormat)}>{Object.entries(formatNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label className={label}>Skill focus<select className={field} value={p.skillFocus} onChange={e=>{
        const skill=e.target.value as typeof p.skillFocus;
        if(skill==="phonics") update("targetLanguage",undefined);
        update("skillFocus",skill);
      }}>{Object.entries(skillNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label className={label}>Student count<input type="number" min={1} className={field} value={p.studentCount??""} onChange={e=>update("studentCount",e.target.value?Math.max(1,Math.floor(Number(e.target.value))):undefined)}/></label>
      <label className={label}>Support<select className={field} value={p.supportLevel} onChange={e=>update("supportLevel",e.target.value as typeof p.supportLevel)}><option value="high">More support</option><option value="standard">Standard</option><option value="challenge">More challenge</option></select></label>
    </>)}
    {section("Games & worksheets",p.gameCount+" games · "+p.worksheetCount+" worksheets",<>
      {(["gameCount","worksheetCount"] as const).map(k=><label key={k} className={label}>{k==="gameCount"?"Games":"Worksheets"}<select className={field} value={p[k]} onChange={e=>update(k,Number(e.target.value) as 0|1|2)}>{[0,1,2].map(n=><option key={n} value={n}>{n===0?"None":n}</option>)}</select></label>)}
      {guest&&<p className="text-xs text-[#52634b]">Games and worksheets with your cards require eligible account access.</p>}
    </>)}
    {section("Grammar & phonics",p.targetLanguage?"Grammar: "+p.targetLanguage:p.skillFocus==="phonics"?"Phonics selected":"Optional targets",<>
      {mode==="grammar"&&<label className={label}>Grammar target<input className={field} value={p.targetLanguage??""} placeholder="e.g. Can you…?" onChange={e=>update("targetLanguage",e.target.value)}/><span className="block text-xs font-normal">Enter the pattern students will practise.</span></label>}
      {mode==="grammar"&&<>
        <label className={label}>Complete example<input className={field} value={p.confirmedExample??""} onChange={e=>update("confirmedExample",e.target.value)}/></label>
        <label className={label}>Example with a word slot (optional)<input className={field} placeholder="Can you {word}?" value={p.substitutionModel??""} onChange={e=>update("substitutionModel",e.target.value)}/></label>
      </>}
      {p.skillFocus==="phonics"&&<label className={label}>Confirmed sound and spelling<input className={field} value={p.phonicsSound??""} onChange={e=>update("phonicsSound",e.target.value)}/></label>}
      {(p.targetLanguage||p.skillFocus==="phonics")&&lesson&&<fieldset><legend className={label}>Confirm matching words</legend>
        {lesson.cards.map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.confirmedWords?.includes(c.word)??false} onChange={e=>{const words=new Set(p.confirmedWords??[]);if(e.target.checked) words.add(c.word);else words.delete(c.word);update("confirmedWords",[...words]);}}/>{c.word}</label>)}
      </fieldset>}
    </>)}
    {section("Advanced settings",p.preferredActivityId?"Activity selected":p.project?"Project selected":"Optional",<>
      {lesson&&<fieldset><legend className={label}>Words to teach</legend>{lesson.cards.map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!p.selectedCardIds||p.selectedCardIds.includes(c.id)} onChange={e=>{const ids=new Set(p.selectedCardIds??lesson.cards.map(x=>x.id));if(e.target.checked)ids.add(c.id);else ids.delete(c.id);update("selectedCardIds",[...ids]);}}/>{c.word}</label>)}<button className="text-sm underline" onClick={()=>update("selectedCardIds",undefined)}>Use all words</button></fieldset>}
      <label className={label}>Preferred activity<select className={field} value={p.preferredActivityId??""} onChange={e=>update("preferredActivityId",e.target.value||undefined)}><option value="">Choose automatically</option>{[...activityRegistry.values()].map(d=><option key={d.id} value={d.id}>{d.catalogue.name} · {d.catalogue.resource}</option>)}</select></label>
      {p.preferredActivityId==="C07"&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={!!p.stressContrastConfirmed} onChange={e=>update("stressContrastConfirmed",e.target.checked)}/>I confirm the words have different stress patterns.</label>}
      {p.preferredActivityId&&activityRegistry.get(p.preferredActivityId)?.requirements.filter((r):r is keyof NonNullable<LessonPlanPreferences["activityInputs"]>=>["question","categories","contrast","descriptions","statements","context","labels","sequence","clues"].includes(r)).map(r=><label key={r} className={label+" capitalize"}>{r}<textarea className={field} value={p.activityInputs?.[r]??""} onChange={e=>update("activityInputs",{...p.activityInputs,[r]:e.target.value})}/></label>)}
      <label className={label}>Project<select className={field} value={p.project?.kind??""} onChange={e=>update("project",e.target.value?{kind:e.target.value as "visit"|"interview"|"sound"}:undefined)}><option value="">None</option><option value="visit">Plan a class visit</option><option value="interview">Action interview</option><option value="sound">Sound and spelling record</option></select></label>
      {p.project?.kind==="visit"&&<><label className={label}>Visitor&apos;s needs<input className={field} value={p.project.scenario??""} onChange={e=>update("project",{...p.project!,scenario:e.target.value,confirmed:false})}/></label><label className={label}>Facts for both places<input className={field} value={p.project.facts??""} onChange={e=>update("project",{...p.project!,facts:e.target.value,confirmed:false})}/></label></>}
      {p.project&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={!!p.project.confirmed} onChange={e=>update("project",{...p.project!,confirmed:e.target.checked})}/>I confirm the inputs and matching cards.</label>}
    </>)}
    {generateButton}
  </div>;
}
