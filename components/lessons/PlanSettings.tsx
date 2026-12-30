"use client";

import { useEffect, useRef } from "react";
import { BookOpen, ChevronDown, Clock, GraduationCap, Settings2, Users } from "lucide-react";
import type { LessonRecord } from "@/lib/lessons/types";
import type { LessonLevel, LessonPlanPreferences } from "@/lib/lesson-plans/types";
import { grammarPreview, readGrammarInput, grammarReviewed } from "@/lib/lesson-plans/grammar-input";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import { resolveLessonImageUrl } from "@/lib/lessons/image";
import { validatePlanFields } from "@/lib/lesson-plans/field-validation";
import { activityRegistry } from "@/lib/lesson-plans/activity-registry";

type Props = {
  onChoose: () => void; lessons: LessonRecord[]; lessonId: string | null; onLesson: (id: string) => void;
  settings: LessonPlanPreferences; level: LessonLevel; onLevel: (level: LessonLevel) => void;
  update: <K extends keyof LessonPlanPreferences>(key: K, value: LessonPlanPreferences[K]) => void;
  validationAttempt:number; pickerOpen:boolean; generate: () => void; loading: boolean; canGenerate: boolean; guest: boolean;
};
const field = "mt-1 block w-full min-w-0 rounded-xl border border-[#d4dfce] bg-white px-3 py-2 text-sm font-normal text-[#304332] focus:outline-none focus:ring-2 focus:ring-[#7fa36a]";
const label = "block text-sm font-semibold text-[#40533b]";

export const levelNames = {beginner:"Beginner",middle:"Intermediate",high:"Advanced"};
export const ageNames = {"early-years":"Kindergarten","lower-primary":"Lower primary",primary:"Primary","upper-primary":"Upper primary",secondary:"Secondary",adult:"Adults"};
export const formatNames = {individual:"Individual","small-group":"Small group","whole-class":"Whole class"};
export const skillNames = {balanced:"All skills",speaking:"Speaking",listening:"Listening",reading:"Reading",writing:"Writing",phonics:"Phonics"};
export function planSummary(p:LessonPlanPreferences, l:LessonLevel) {
  return [p.durationMinutes+" min",ageNames[p.ageGroup],levelNames[l],
    p.targetLanguage!==undefined
      ? (p.purpose==="teach"?"Teach grammar":p.purpose==="practice"?"Practise grammar":"Review grammar")
      : p.skillFocus==="phonics"
      ? (p.purpose==="teach"?"Teach phonics":p.purpose==="practice"?"Practise phonics":"Review phonics")
      : (p.purpose==="teach"?"Teach new words":p.purpose==="practice"?"Practise vocabulary":"Review vocabulary"),
    formatNames[p.classFormat],skillNames[p.skillFocus],
    ...(p.gameCount?[p.gameCount+" game"+(p.gameCount===1?"":"s")]:[]),
    ...(p.worksheetCount?[p.worksheetCount+" worksheet"+(p.worksheetCount===1?"":"s")]:[])].join(" · ");
}
export default function PlanSettings({lessons,lessonId,onLesson,settings:p,level,onLevel,update,generate,loading,guest,onChoose,validationAttempt,pickerOpen}:Props) {
  const lesson=lessons.find(l=>l.id===lessonId);
  const targets=useRef<HTMLDetailsElement>(null);
  const root=useRef<HTMLDivElement>(null);
  const focusedAttempt=useRef(0);
  const errors=validationAttempt ? validatePlanFields(p,lesson?.cards) : {};
  const fieldProps=(key:string,base=field)=>({
    "data-validation-field":key,
    "aria-invalid":errors[key] ? true : undefined,
    "aria-describedby":errors[key] ? "plan-error-"+key : undefined,
    className:base+(errors[key] ? " !border !border-red-600 focus:!ring-red-500" : ""),
    style:{scrollMarginTop:"160px"},
  });
  const fieldError=(key:string)=>errors[key] ? <span id={"plan-error-"+key} className="mt-1 block text-xs font-medium text-red-700">{errors[key]}</span> : null;
  const mode=p.skillFocus==="phonics"?"phonics":p.targetLanguage!==undefined?"grammar":"vocabulary";
  useEffect(()=>{if(mode!=="vocabulary" && targets.current) targets.current.open=true;},[mode]);
  useEffect(()=>{
    if(!validationAttempt) {focusedAttempt.current=0;return;}
    if(pickerOpen || focusedAttempt.current===validationAttempt || !root.current) return;
    const invalid=Array.from(root.current.querySelectorAll<HTMLElement>('[aria-invalid="true"]'));
    if(!invalid.length) return;
    for(const control of invalid) {
      let ancestor=control.parentElement;
      while(ancestor && ancestor!==root.current) {
        if(ancestor instanceof HTMLDetailsElement) ancestor.open=true;
        ancestor=ancestor.parentElement;
      }
    }
    focusedAttempt.current=validationAttempt;
    const frame=requestAnimationFrame(()=>{
      const first=invalid[0].matches("fieldset, div") ? invalid[0].querySelector<HTMLElement>("input, button, textarea, select") ?? invalid[0] : invalid[0];
      first.focus({preventScroll:true});
      invalid[0].scrollIntoView({block:"start",behavior:"smooth"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[validationAttempt,pickerOpen]);
  function changeMode(value:string) {
    if(value==="grammar") {
      if(p.skillFocus==="phonics") update("skillFocus","balanced");
      update("targetLanguage",p.targetLanguage??"");
      if(p.targetLanguage===undefined) update("grammarInput",p.grammarInput??{question:"",answer:"",decisions:{}});
    } else if(value==="phonics") {
      update("confirmedExample",undefined);update("substitutionModel",undefined);
      update("targetLanguage",undefined);
      update("skillFocus","phonics");
    } else {
      update("confirmedExample",undefined);update("substitutionModel",undefined);
      update("targetLanguage",undefined);
      if(p.skillFocus==="phonics") update("skillFocus","balanced");
    }
  }
  const section=(name:string,summary:string,children:React.ReactNode)=><details ref={name==="Grammar & phonics"?targets:undefined} className="border-t border-[#d1dfcb] py-2">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-1 font-semibold text-[#40533b]">
      <span>{name}<small className="block text-xs font-normal text-[#667562]">{summary}</small></span><ChevronDown size={16} className="shrink-0"/>
    </summary><div className="space-y-3 pt-3">{children}</div>
  </details>;
  const generateButton=<button type="button" className="btn btn-primary w-full" disabled={loading} onClick={generate}><Settings2 size={16}/>Generate Lesson Plan</button>;
  const input=readGrammarInput(p);
  const grammarCards=(lesson?.cards??[]).filter(c=>!p.selectedCardIds||p.selectedCardIds.includes(c.id));
  const preview=grammarPreview(input,grammarCards);
  return <div ref={root} className="space-y-3">
    {generateButton}
    <div className={label}><span className="flex items-center gap-2"><BookOpen size={16}/>Lesson topic</span>
      <button type="button"  {...fieldProps("vocabulary","btn btn-secondary mt-2 w-full justify-start text-left")} onClick={onChoose}>{lesson ? lesson.name : "Choose vocabulary"}</button>
      {fieldError("vocabulary")}
      {lesson && <button type="button" className="mt-1 text-xs font-semibold text-[#526b49] underline" onClick={onChoose}>Change vocabulary</button>}
    </div>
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
        {Object.entries(p.targetLanguage!==undefined ? {teach:"Teach a grammar pattern",practice:"Practise grammar",review:"Review grammar"} : p.skillFocus==="phonics" ? {teach:"Teach a sound",practice:"Practise phonics",review:"Review phonics"} : {teach:"Teach new words",practice:"Practise vocabulary",review:"Review vocabulary"}).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
    <label className={label}><span className="flex items-center gap-2"><Clock size={16}/>Lesson length</span>
      <select className={field} value={p.durationMinutes} onChange={e=>update("durationMinutes",Number(e.target.value) as typeof p.durationMinutes)}>
        {[30,40,50,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
    {section("Class & skills",formatNames[p.classFormat]+" · "+skillNames[p.skillFocus],<>
      <label className={label}>Class format<select className={field} value={p.classFormat} onChange={e=>update("classFormat",e.target.value as typeof p.classFormat)}>{Object.entries(formatNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label className={label}>Skill focus<select className={field} value={p.skillFocus} onChange={e=>{
        const skill=e.target.value as typeof p.skillFocus;
        if(skill==="phonics") {update("targetLanguage",undefined);update("confirmedExample",undefined);update("substitutionModel",undefined);}
        update("skillFocus",skill);
      }}>{Object.entries(skillNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label className={label}>Student count<input type="number" min={1} className={field} value={p.studentCount??""} onChange={e=>update("studentCount",e.target.value?Math.max(1,Math.floor(Number(e.target.value))):undefined)}/></label>
      <label className={label}>Support<select className={field} value={p.supportLevel} onChange={e=>update("supportLevel",e.target.value as typeof p.supportLevel)}><option value="high">More support</option><option value="standard">Standard</option><option value="challenge">More challenge</option></select></label>
    </>)}
    {section("Games & worksheets",p.gameCount+" games · "+p.worksheetCount+" worksheets",<>
      {(["gameCount","worksheetCount"] as const).map(k=><label key={k} className={label}>{k==="gameCount"?"Games":"Worksheets"}<select className={field} value={p[k]} onChange={e=>update(k,Number(e.target.value) as 0|1|2)}>{[0,1,2].map(n=><option key={n} value={n}>{n===0?"None":n}</option>)}</select></label>)}
      {(p.gameCount>0 || p.worksheetCount>0)&&<p className="text-xs text-[#52634b]">Plans can include games and worksheets. Launching them depends on your account access. A teacher-led alternative is included.</p>}
    </>)}
    {section("Grammar & phonics",p.targetLanguage?"Grammar: "+p.targetLanguage:p.skillFocus==="phonics"?"Phonics selected":"Optional targets",<>
      {mode==="grammar"&&<>
        <label className={label}>Target question (optional)<input {...fieldProps("question")} placeholder="Can you ___?" value={input.question} onChange={e=>update("grammarInput",{...input,question:e.target.value,modelCardId:undefined,reviewed:false})}/>{fieldError("question")}</label>
        <label className={label}>Target answer or sentence<input {...fieldProps("answer")} placeholder="Yes, I can. / I can run." value={input.answer} onChange={e=>update("grammarInput",{...input,answer:e.target.value,modelCardId:undefined,reviewed:false})}/>{fieldError("answer")}</label>
        <p className="text-xs text-[#52634b]">Use ___ or ... for a missing word. Separate alternative answers with /.</p>
        {lesson && input.answer.trim() && <>
          {!preview.model && !preview.models.length && !errors.answer && !errors.question && <p className="text-xs text-[#52634b]">Add a card word or use a blank such as ___.</p>}
          {preview.models.length>1 && <fieldset {...fieldProps("grammarModel","rounded-lg")} tabIndex={-1}><legend className={label}>Choose the example card</legend>{preview.models.map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="radio" name="grammar-model" checked={preview.model?.id===c.id} onChange={()=>update("grammarInput",{...input,modelCardId:c.id,reviewed:false})}/>{c.word}</label>)}{fieldError("grammarModel")}</fieldset>}
          {preview.model && <fieldset className="space-y-2"><legend className={label}>Check each sentence</legend>
            <p className="text-xs text-[#52634b]">Check the examples. Edit the language or leave out unsuitable cards.</p>
            {preview.examples.map(({card,text})=><div key={card.id} {...fieldProps("grammar-"+card.id,"rounded-xl border border-[#d4dfce] bg-white p-2")} tabIndex={-1}>
              <div className="flex items-center gap-2"><ResponsiveStorageImage src={resolveLessonImageUrl(card.image??card.back??card.image_id)||"/placeholder.png"} alt={card.word} sizes="44px" widths={[160]} className="h-11 w-11 rounded-lg object-contain"/><span className="text-sm font-semibold">{card.word}</span></div>
              <label className={label}>Example sentence<textarea rows={2} className={field} value={text} onChange={e=>{
                update("grammarInput",{...input,examples:{...input.examples,[card.id]:e.target.value},reviewed:false});
              }}/></label>
              <div className="mt-2 flex flex-wrap gap-3 text-xs">{(["include","exclude"] as const).map(choice=><label key={choice} className="flex items-center gap-1"><input type="radio" name={"grammar-"+card.id} checked={choice==="include" ? input.decisions[card.id]!=="exclude" : input.decisions[card.id]==="exclude"} onChange={()=>update("grammarInput",{...input,decisions:{...input.decisions,[card.id]:choice},reviewed:false})}/>{choice==="include"?"Include":"Leave out"}</label>)}</div>{fieldError("grammar-"+card.id)}
            </div>)}
            <label className="flex items-start gap-2 text-sm"><input {...fieldProps("grammarReview","")} type="checkbox" checked={grammarReviewed(input,grammarCards)} onChange={e=>update("grammarInput",{...input,reviewed:e.target.checked})}/>I have checked the included examples.</label>{fieldError("grammarReview")}
          </fieldset>}
        </>}
      </>}
      {p.skillFocus==="phonics"&&<label className={label}>Confirmed sound and spelling<input {...fieldProps("sound")} value={p.phonicsSound??""} onChange={e=>update("phonicsSound",e.target.value)}/>{fieldError("sound")}</label>}
      {p.skillFocus==="phonics"&&lesson&&<fieldset {...fieldProps("phonicsCards","rounded-lg")} tabIndex={-1}><legend className={label}>Confirm matching words</legend>
        {lesson.cards.map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.confirmedWords?.includes(c.word)??false} onChange={e=>{const words=new Set(p.confirmedWords??[]);if(e.target.checked) words.add(c.word);else words.delete(c.word);update("confirmedWords",[...words]);}}/>{c.word}</label>)}
        {fieldError("phonicsCards")}
      </fieldset>}
    </>)}
    {section("Advanced settings",p.preferredActivityId?"Activity selected":p.project?"Project selected":"Optional",<>
      {lesson&&<fieldset {...fieldProps("words","rounded-lg")} tabIndex={-1}><legend className={label}>Words to teach</legend>{lesson.cards.map(c=><label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!p.selectedCardIds||p.selectedCardIds.includes(c.id)} onChange={e=>{const ids=new Set(p.selectedCardIds??lesson.cards.map(x=>x.id));if(e.target.checked)ids.add(c.id);else ids.delete(c.id);update("selectedCardIds",[...ids]);}}/>{c.word}</label>)}<button className="text-sm underline" onClick={()=>update("selectedCardIds",undefined)}>Use all words</button>{fieldError("words")}</fieldset>}
      <label className={label}>Preferred activity<select className={field} value={p.preferredActivityId??""} onChange={e=>update("preferredActivityId",e.target.value||undefined)}><option value="">Choose automatically</option>{[...activityRegistry.values()].map(d=><option key={d.id} value={d.id}>{d.catalogue.name} · {d.catalogue.resource}</option>)}</select></label>
      {p.preferredActivityId==="C07"&&<label className="flex gap-2 text-sm"><input {...fieldProps("stress","")} type="checkbox" checked={!!p.stressContrastConfirmed} onChange={e=>update("stressContrastConfirmed",e.target.checked)}/>I confirm the words have different stress patterns.{fieldError("stress")}</label>}
      {p.preferredActivityId&&activityRegistry.get(p.preferredActivityId)?.requirements.filter((r):r is keyof NonNullable<LessonPlanPreferences["activityInputs"]>=>["question","categories","contrast","descriptions","statements","context","labels","sequence","clues"].includes(r)).map(r=><label key={r} className={label+" capitalize"}>{r}<textarea {...fieldProps("activity-"+r)} value={p.activityInputs?.[r]??""} onChange={e=>update("activityInputs",{...p.activityInputs,[r]:e.target.value})}/>{fieldError("activity-"+r)}</label>)}
      <label className={label}>Project<select className={field} value={p.project?.kind??""} onChange={e=>update("project",e.target.value?{kind:e.target.value as "visit"|"interview"|"sound"}:undefined)}><option value="">None</option><option value="visit">Plan a class visit</option><option value="interview">Action interview</option><option value="sound">Sound and spelling record</option></select></label>
      {p.project?.kind==="visit"&&<><label className={label}>Visitor&apos;s needs<input {...fieldProps("scenario")} value={p.project.scenario??""} onChange={e=>update("project",{...p.project!,scenario:e.target.value,confirmed:false})}/>{fieldError("scenario")}</label><label className={label}>Facts for both places<input {...fieldProps("facts")} value={p.project.facts??""} onChange={e=>update("project",{...p.project!,facts:e.target.value,confirmed:false})}/>{fieldError("facts")}</label></>}
      {p.project&&<label className="flex gap-2 text-sm"><input {...fieldProps("project","")} type="checkbox" checked={!!p.project.confirmed} onChange={e=>update("project",{...p.project!,confirmed:e.target.checked})}/>I confirm the inputs and matching cards.{fieldError("project")}</label>}
    </>)}
    {generateButton}
  </div>;
}
