"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { customGameUrl, GAME_NAMES } from "@/lib/games/topics";
import { WORKSHEET_TYPES } from "@/lib/worksheets/types";
import type { LessonToolRecommendation } from "@/lib/lesson-plans/types";
import PageHeader from "@/components/navigation/PageHeader";
import PlanSettings, { planSummary } from "@/components/lessons/PlanSettings";
import PlanWorkspace from "@/components/lessons/PlanWorkspace";
import { useAuth } from "@/components/AuthProvider";
import { loadLessonsWithAccessFromServer } from "@/lib/lessons/repository";
import { findTopicForCards } from "@/lib/games/topics";
import { LessonCard, LessonRecord } from "@/lib/lessons/types";
import { readLessonTray, lessonCardsEqual, subscribeToLessonTray, writeLessonTray, writeLastSavedTray, setEditingLessonSetId, setLessonSourceTopic } from "@/lib/lessons/tray";
import {
  DEFAULT_LESSON_PLAN_PREFERENCES,
  EMPTY_LESSON_PLAN_DRAFT,
  LessonLevel,
  LessonPlanDraft,
  LessonPlanPreferences,
} from "@/lib/lesson-plans/types";
import { lessonPlanStorageKey, parseLessonPlanDraft, stageSchedule } from "@/lib/lesson-plans/draft-storage";
import { buildLessonPlanDraft } from "@/lib/lesson-plans/generate";
import { lessonMaterials } from "@/lib/lesson-plans/materials";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { prepareGrammarPreferences } from "@/lib/lesson-plans/grammar-input";
import { validatePlanFields } from "@/lib/lesson-plans/field-validation";
import { LessonSelectionError } from "@/lib/lesson-plans/engine";
import { activityDisplayName } from "@/lib/lesson-plans/display";
import { planRequest } from "@/lib/lesson-plans/client";
import { HANDOFF_KEY, makePlanSnapshot, openPlanSnapshot, readHandoff, type PlanSnapshot, type SavedPlan } from "@/lib/lesson-plans/saved";
import type { LessonPlanStage } from "@/lib/lesson-plans/types";
import { hydrateCreatorLessonCards } from "@/lib/creator/client";
import PlanSaveDialog from "@/components/lessons/PlanSaveDialog";
import VocabularyPicker from "@/components/lessons/VocabularyPicker";
import { resourceGuidance } from "@/lib/lesson-plans/resource-guidance";
import GuestActivityPrompt from "@/components/lessons/GuestActivityPrompt";

function readRecovery(raw:string|null):LessonPlanDraft[] {
  if(!raw) return [];
  try {
    const parsed=JSON.parse(raw);
    return (Array.isArray(parsed)?parsed:[parsed]).map(value=>parseLessonPlanDraft(JSON.stringify(value)));
  } catch {return [];}
}

// Older guest drafts identify their vocabulary by the shared tray signature.
function legacyGuestLesson(cards:LessonCard[]):LessonRecord {
  const signature=cards.map(c=>`${c.id}:${c.word}:${c.image??""}`).join("|");
  let hash=2166136261;
  for(let i=0;i<signature.length;i++){hash^=signature.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return {id:`guest-session-${(hash>>>0).toString(36)}`,name:"My Guest Lesson",cards};
}

export default function LessonsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [generationError, setGenerationError] = useState("");
  const [validationAttempt,setValidationAttempt]=useState(0);
  const [alternativeDurations, setAlternativeDurations] = useState<readonly number[]>([]);
  const [pickerOpen,setPickerOpen]=useState(false);
  const [tray,setTray]=useState<LessonCard[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guestPrompt,setGuestPrompt]=useState(false);
  const [resourcePrompt,setResourcePrompt]=useState(false);
  const [saveMode,setSaveMode]=useState<"new"|"update"|"copy"|null>(null);
  const [saveNotice,setSaveNotice]=useState("");
  const [incoming,setIncoming]=useState<{kind:"guest"|"saved";snapshot:PlanSnapshot;plan?:SavedPlan}|null>(null);
  const [recoveryAvailable,setRecoveryAvailable]=useState(false);
  const handled=useRef("");
  const incomingOwner=useRef<string|null>(null);
  const currentOwner=useRef<string|null>(null);
  currentOwner.current=user?.id??null;
  const [actionError,setActionError]=useState("");
  const billing = useBillingAccess();

  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<LessonPlanDraft>(EMPTY_LESSON_PLAN_DRAFT);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [undoDraft, setUndoDraft] = useState<LessonPlanDraft | null>(null);
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const isGuest = !authLoading && !user;
  const storageKey = lessonPlanStorageKey(user?.id ?? null);
  const draftHydrated = hydratedKey === storageKey && !authLoading;
  const settings = draft.pendingPreferences ?? draft.preferences;
  const settingsLevel = draft.pendingLevel ?? draft.level;
  const settingsLessonId = draft.pendingLessonId ?? draft.selectedLessonId ?? null;

  useEffect(() => {
    if (authLoading) return;
    const storage = user?.id ? window.localStorage : window.sessionStorage;
    let next = EMPTY_LESSON_PLAN_DRAFT;
    try { next = parseLessonPlanDraft(storage.getItem(storageKey)); } catch { /* storage unavailable */ }
    setDraft(next);
    setUndoDraft(null);
    setPdfError("");
    setHydratedKey(storageKey);
  }, [authLoading, storageKey, user?.id]);

  useEffect(() => {
    if(authLoading) return;
    return subscribeToLessonTray(setTray,user ? "account" : "guest");
  },[authLoading,user?.id]);

  useEffect(() => {
    if(authLoading) return;
    if(!user) { setLessons([]);setLoading(false);return; }
    let mounted=true;
    setLoading(true);
    loadLessonsWithAccessFromServer().then(next=>{
      if(mounted) setLessons(next.filter(l=>!l.isLocked));
    }).catch(()=>{if(mounted)setLessons([]);}).finally(()=>{if(mounted)setLoading(false);});
    return ()=>{mounted=false;};
  },[authLoading,user?.id]);

  // A populated tray is a starting point only when no lesson has been selected.
  useEffect(()=>{
    if(!draftHydrated || !tray.length) return;
    const url=new URL(window.location.href);
    const returning=url.searchParams.get("from")==="flashcards";
    if(returning || (!draft.selectedLessonId && !draft.pendingLessonId && !draft.stages.length)) {
      if(returning && draft.sourceSnapshot && lessonCardsEqual(draft.sourceSnapshot.cards,tray) && !draft.pendingLessonId) {
        url.searchParams.delete("from");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);return;
      }
      const topic=findTopicForCards(tray);
      const lesson={id:"tray:"+tray.map(c=>c.id).join("|"),name:topic?.title??"Current Lesson Tray",cards:tray};
      setDraft(current=>{
        if(current.stages.length) return {...current,pendingLessonId:lesson.id,pendingSourceSnapshot:lesson,
          pendingPreferences:{...(current.pendingPreferences??current.preferences),selectedCardIds:undefined,confirmedWords:[],stressContrastConfirmed:false,grammarInput:(current.pendingPreferences??current.preferences).grammarInput ? {...(current.pendingPreferences??current.preferences).grammarInput!,modelCardId:undefined,reviewed:false} : undefined}};
        return {...current,selectedLessonId:lesson.id,sourceSnapshot:lesson};
      });
      if(returning){url.searchParams.delete("from");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
    }
  },[draftHydrated,tray]); // Do not reapply on ordinary draft edits.

  // Returning from the shared tray keeps the teacher's edited draft.
  useEffect(() => {
    if (authLoading || !draftHydrated || loading || user || !lessons[0] || !draft.stages.length) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("resume_tray_edit") !== "1") return;
    setDraft(current => ({ ...current, selectedLessonId: lessons[0].id }));
    url.searchParams.delete("resume_tray_edit");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [authLoading, draftHydrated, loading, user, lessons, draft.stages.length]);

  useEffect(() => {
    if (!draftHydrated || authLoading) return;
    try {
      (user?.id ? window.localStorage : window.sessionStorage).setItem(storageKey, JSON.stringify(draft));
    } catch { /* storage may be disabled */ }
  }, [authLoading, draft, draftHydrated, storageKey, user?.id]);

  const legacyLesson=useMemo(()=>isGuest && tray.length ? legacyGuestLesson(tray) : null,[isGuest,tray]);
  useEffect(()=>{
    if(!draftHydrated || !legacyLesson) return;
    setDraft(current=>!current.sourceSnapshot && current.selectedLessonId===legacyLesson.id
      ? {...current,sourceSnapshot:legacyLesson} : current);
  },[draftHydrated,legacyLesson]);

  const selectedLesson = useMemo(
    () => draft.sourceSnapshot?.id===draft.selectedLessonId ? draft.sourceSnapshot : lessons.find((lesson) => lesson.id === draft.selectedLessonId) ?? (legacyLesson?.id===draft.selectedLessonId ? legacyLesson : null),
    [lessons, draft.selectedLessonId,draft.sourceSnapshot,legacyLesson]
  );

  useEffect(()=>{
    const source=draft.sourceSnapshot;
    if(!user || !source?.cards.some(c=>c.creator_image_id && !c.image)) return;
    let active=true;
    void hydrateCreatorLessonCards(source.cards).then(cards=>{
      if(active && cards.some((c,i)=>c.image!==source.cards[i].image))
        setDraft(current=>current.sourceSnapshot===source?{...current,sourceSnapshot:{...source,cards}}:current);
    }).catch(()=>{/* Unavailable images remain as text references. */});
    return ()=>{active=false;};
  },[draft.sourceSnapshot,user]);

  const recoveryKey=user?.id?`classendo-lesson-plan-recovery:v1:${user.id}`:"";
  useEffect(()=>{
    const owner=user?.id??null;
    if(incomingOwner.current!==owner) {
      incomingOwner.current=owner;handled.current="";setIncoming(null);setSaveMode(null);setGuestPrompt(false);
    }
    if(!user) return;
    if(!draftHydrated || loading) return;
    setRecoveryAvailable(Boolean(localStorage.getItem(recoveryKey)));
    const url=new URL(window.location.href),id=url.searchParams.get("savedPlan");
    const key=user.id+":"+(id??"handoff");
    if(handled.current===key) return;
    handled.current=key;
    let active=true;
    if(id) {
      void planRequest<SavedPlan>(`saves/${encodeURIComponent(id)}`).then(plan=>{
        if(active && handled.current===key) {
          openPlanSnapshot(plan); // Reject unsupported versions without regenerating.
          setIncoming({kind:"saved",snapshot:plan.snapshot,plan});
        }
      }).catch(e=>{if(active)setActionError(e instanceof Error?e.message:"Could not open plan.");});
    } else {
      const snapshot=readHandoff(sessionStorage.getItem(HANDOFF_KEY));
      if(snapshot) setIncoming({kind:"guest",snapshot});
      else sessionStorage.removeItem(HANDOFF_KEY);
    }
    return ()=>{active=false; if(handled.current===key) handled.current="";};
  },[user,draftHydrated,loading,recoveryKey]);

  function finishIncoming(accept:boolean) {
    if(!incoming) return;
    if(accept) {
      if(draft.stages.length) {
        try{
          const previous=readRecovery(localStorage.getItem(recoveryKey));
          localStorage.setItem(recoveryKey,JSON.stringify([draft,...previous]));setRecoveryAvailable(true);
        }
        catch{setActionError("Could not preserve your current draft. Please try again.");return;}
      }
      setUndoDraft(draft);
      setDraft(incoming.plan?openPlanSnapshot(incoming.plan):{...incoming.snapshot.draft,sourceSnapshot:incoming.snapshot.lesson});
    }
    if(incoming.kind==="guest") sessionStorage.removeItem(HANDOFF_KEY);
    const url=new URL(window.location.href);url.searchParams.delete("savedPlan");
    window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
    setIncoming(null);
  }
  function restorePrevious() {
    if(!window.confirm("Restore the previous draft? Your current draft will be kept as the recovery copy.")) return;
    try {
      const [old,...rest]=readRecovery(localStorage.getItem(recoveryKey));
      if(!old) return;
      localStorage.setItem(recoveryKey,JSON.stringify([draft,...rest]));setUndoDraft(draft);setDraft(old);
    } catch {setActionError("Could not restore the previous draft.");}
  }

  function replaceDraft(next: LessonPlanDraft, confirmGeneration = false) {
    if ((draft.manuallyEdited || (confirmGeneration && draft.stages.length > 0)) &&
        !window.confirm("Replace the current lesson plan? You can undo this change.")) return;
    if (next === draft) return;
    setUndoDraft(draft.stages.length || draft.manuallyEdited ? draft : null);
    setGenerationError("");
    setDraft(next);
  }

  function generatePlan() {
    const lesson = draft.pendingSourceSnapshot?.id === settingsLessonId ? draft.pendingSourceSnapshot : draft.sourceSnapshot?.id === settingsLessonId ? draft.sourceSnapshot : lessons.find(l => l.id === settingsLessonId) ?? (legacyLesson?.id===settingsLessonId ? legacyLesson : null);
    setValidationAttempt(n=>n+1);
    setGenerationError("");
    setAlternativeDurations([]);
    if (!lesson) {setSettingsOpen(true);setPickerOpen(true);return;}
    if (Object.keys(validatePlanFields(settings,lesson.cards)).length) {setSettingsOpen(true);return;}
    let next: LessonPlanDraft;
    try {
      const prepared=prepareGrammarPreferences(settings,lesson.cards);
      next = buildLessonPlanDraft(lesson, settingsLevel, draft.variant + 1, prepared, {
        game: id => Boolean(user && billing.canAccessGame(id)),
        worksheet: id => Boolean(user && billing.canAccessWorksheetType(id as Parameters<typeof billing.canAccessWorksheetType>[0])),
        printable: Boolean(billing.access),
        planning: true,
      });
    } catch (error) {
      const message=error instanceof Error ? error.message : "";
      const guidance=message.includes("literal") || message.includes("complete grammar model")
        ? "Review the target sentence and confirm matching cards in Grammar & phonics."
        : error instanceof LessonSelectionError || message.startsWith("Enter a target") || message.startsWith("Use a vocabulary") || message.startsWith("For each card") || message.startsWith("Confirm at least") || message.startsWith("Include the example")
          ? message : "The plan could not be generated. Your settings and lesson are safe. Please try again.";
      setGenerationError(guidance);
      setSettingsOpen(true);
      setAlternativeDurations(error instanceof LessonSelectionError ? error.alternativeDurations : []);
      return;
    }
    setValidationAttempt(0);
    replaceDraft({ ...next, manuallyEdited: false, savedPlan:draft.savedPlan, sourceSnapshot:draft.pendingSourceSnapshot?.id===lesson.id ? draft.pendingSourceSnapshot : draft.sourceSnapshot?.id===lesson.id ? draft.sourceSnapshot : undefined }, true);
  }

  function chooseVocabulary(lesson:LessonRecord,alreadyInTray=false) {
    const scope=isGuest?"guest":"account";
    const current=readLessonTray(scope);
    if(!alreadyInTray && !lessonCardsEqual(current,lesson.cards) && current.length &&
      !window.confirm("Replace the cards in your shared Lesson Tray? Your saved lessons will stay unchanged.")) return;
    if(!alreadyInTray && !lessonCardsEqual(current,lesson.cards)) {
      writeLessonTray(lesson.cards,scope);
      if(!isGuest){setEditingLessonSetId(null);writeLastSavedTray([]);setLessonSourceTopic(findTopicForCards(lesson.cards)?.id??null);}
    }
    setGenerationError("");
    setDraft(current=>{
      if(!current.stages.length) return {...current,selectedLessonId:lesson.id,sourceSnapshot:lesson,
        pendingLessonId:undefined,pendingSourceSnapshot:undefined,
        preferences:{...(current.pendingPreferences??current.preferences),selectedCardIds:undefined,confirmedWords:[],stressContrastConfirmed:false,grammarInput:(current.pendingPreferences??current.preferences).grammarInput ? {...(current.pendingPreferences??current.preferences).grammarInput!,modelCardId:undefined,reviewed:false} : undefined},pendingPreferences:undefined};
      return {...current,pendingLessonId:lesson.id,pendingSourceSnapshot:lesson,
        pendingPreferences:{...(current.pendingPreferences??current.preferences),selectedCardIds:undefined,confirmedWords:[],stressContrastConfirmed:false,grammarInput:(current.pendingPreferences??current.preferences).grammarInput ? {...(current.pendingPreferences??current.preferences).grammarInput!,modelCardId:undefined,reviewed:false} : undefined}};
    });
    setPickerOpen(false);
  }

  function changeLevel(level: LessonLevel) {
    setGenerationError("");
    setDraft(current => ({ ...current, pendingLevel: level }));
  }

  function updateDraft<K extends keyof LessonPlanDraft>(key: K, value: LessonPlanDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value, manuallyEdited: true }));
  }

  function updatePreference<K extends keyof LessonPlanPreferences>(
    key: K,
    value: LessonPlanPreferences[K],
  ) {
    setGenerationError("");
    setDraft(current => {
      const nextPreferences = { ...(current.pendingPreferences ?? current.preferences), [key]: value,
        ...(key === "selectedCardIds" || key === "preferredActivityId" ? { stressContrastConfirmed: false } : {}),
        ...(key === "selectedCardIds" && (current.pendingPreferences??current.preferences).grammarInput ? { grammarInput:{...(current.pendingPreferences??current.preferences).grammarInput!,reviewed:false} } : {}),
        ...(key === "targetLanguage" || key === "confirmedExample" || key === "phonicsSound" || key === "substitutionModel" ? { confirmedWords: [] } : {})
      };
      if (!current.stages.length && !current.pendingPreferences) return { ...current, preferences: nextPreferences };
      return { ...current, pendingPreferences: nextPreferences };
    });
  }

  async function saveActivity(id:string,values:Record<"title"|"teacherAction"|"studentAction"|"checkForUnderstanding"|"support"|"challenge",string>) {
    if(!user){setGuestPrompt(true);throw Error("Sign in to edit activities.");}
    if(!selectedLesson) throw Error("Choose a lesson first.");
    const stage=draft.stages.find(s=>s.id===id);
    if(!stage) throw Error("Activity not found.");
    const changes={...values,title:values.title===activityDisplayName(stage)?stage.title:values.title};
    const result=await planRequest<{stage:LessonPlanStage}>("activity","POST",{
      action:"edit",stageId:id,values:changes,snapshot:makePlanSnapshot(selectedLesson,draft)
    });
    if(currentOwner.current!==user.id) throw Error("Account changed. Please try again.");
    setDraft(current=>{
      const next={...current,manuallyEdited:true,stages:current.stages.map(s=>s.id===id?result.stage:s)};
      return {...next,schedule:stageSchedule(next)};
    });
  }

  async function replaceActivity(id:string) {
    if(!user){setGuestPrompt(true);return;}
    if(!selectedLesson) return;
    setActionError("");
    try {
      const {stage:candidate}=await planRequest<{stage:LessonPlanStage|null}>("activity","POST",{
        action:"replace",stageId:id,snapshot:makePlanSnapshot(selectedLesson,draft)
      });
      if(currentOwner.current!==user?.id) return;
      if(!candidate){setActionError("No compatible alternative is available for this activity.");return;}
      if(!window.confirm(`Replace this activity with “${candidate.title}”? You can undo.`)) return;
      setUndoDraft(draft);
      const next={...draft,manuallyEdited:true,stages:draft.stages.map(s=>s.id===id?{...candidate,id:s.id,time:s.time}:s)};
      const oldRequired=new Set(lessonMaterials(selectedLesson,draft.preferences,draft.stages).split("\n"));
      const required=lessonMaterials(selectedLesson,draft.preferences,next.stages).split("\n");
      const kept=draft.materials.split("\n").filter(line=>line&&!oldRequired.has(line));
      const tools=next.stages.flatMap(s=>s.tool?[s.tool]:[]);
      setDraft({...next,materials:[...new Set([...required,...kept])].join("\n"),recommendedTools:tools,
        recommendedGames:tools.filter(t=>t.kind==="game").map(t=>t.label).join(" · "),
        recommendedWorksheets:tools.filter(t=>t.kind==="worksheet").map(t=>t.label).join(" · "),schedule:stageSchedule(next)});
    } catch(e){setActionError(e instanceof Error?e.message:"Could not replace activity.");}
  }

  function clearDraft() {
    setUndoDraft(draft);
    setDraft({ ...EMPTY_LESSON_PLAN_DRAFT, preferences: DEFAULT_LESSON_PLAN_PREFERENCES });
    setGenerationError("");
  }

  function openLessonInPrintables() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); if(!draft.sourceSnapshot) setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push("/printables?from=lessons");
  }

  function openLessonInFlashcards() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); if(!draft.sourceSnapshot) setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push(isGuest || draft.sourceSnapshot ? "/flashcards" : `/flashcards?lesson_set_id=${selectedLesson.id}`);
  }

  function openLessonInClassroom() {
    if (!selectedLesson) return;
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (!isGuest) { writeLastSavedTray(selectedLesson.cards); if(!draft.sourceSnapshot) setEditingLessonSetId(selectedLesson.id); setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null); }
    router.push("/flashcards/classroom?from=lessons");
  }

  const launchAccess={signedIn:Boolean(user),premium:Boolean(billing.access?.isPremium),
    game:(id:string)=>billing.canAccessGame(id),
    worksheet:(id:string)=>billing.canAccessWorksheetType(id as Parameters<typeof billing.canAccessWorksheetType>[0])};
  function withPdfGuidance(plan:LessonPlanDraft):LessonPlanDraft {
    const annotate=(tool:LessonToolRecommendation)=>{
      const guidance=resourceGuidance(tool,launchAccess);
      return guidance ? {...tool,settings:{...tool.settings,accessGuidance:guidance.requirement,alternative:guidance.alternative}} : tool;
    };
    return {...plan,recommendedTools:plan.recommendedTools.map(annotate),
      stages:plan.stages.map(stage=>stage.tool ? {...stage,tool:annotate(stage.tool)} : stage)};
  }

  function openResource(tool: LessonToolRecommendation) {
    if (!selectedLesson) return;
    if ((tool.kind==="game" && !Object.hasOwn(GAME_NAMES,tool.id)) ||
        (tool.kind==="worksheet" && !WORKSHEET_TYPES.some(t=>t.id===tool.id && t.available))) {
      setGenerationError("This resource is no longer available. Your lesson instructions are still here.");
      setAlternativeDurations([]);
      return;
    }
    if (tool.kind === "game" && (!user || !billing.canAccessGame(tool.id)) ||
        tool.kind === "worksheet" && (!user || !billing.canAccessWorksheetType(tool.id as Parameters<typeof billing.canAccessWorksheetType>[0]))) {
      if(!user) setResourcePrompt(true);
      else setActionError("Premium is required to launch this resource. The teacher-led alternative is available in the lesson.");
      setAlternativeDurations([]);
      return;
    }
    writeLessonTray(selectedLesson.cards, isGuest ? "guest" : "account");
    if (user) {
      writeLastSavedTray(selectedLesson.cards);
      if(!draft.sourceSnapshot) setEditingLessonSetId(selectedLesson.id);
      setLessonSourceTopic(findTopicForCards(selectedLesson.cards)?.id ?? null);
    }
    if (tool.kind === "game") router.push(customGameUrl(tool.id));
    else if (tool.kind === "worksheet") router.push("/worksheets?from=lessons");
  }

  async function exportLessonPlanPdf() {
    if (!selectedLesson || !draft.selectedLessonId) return;

    setPdfError("");
    setIsPdfExporting(true);
    try {
      const response = await fetch("/api/lesson-plans/export-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lesson: selectedLesson,
          draft:withPdfGuidance(draft),
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download =
        `${(draft.title || `${selectedLesson.name} Lesson Plan`)
          .trim()
          .replace(/[^a-z0-9]+/gi, "-")
          .replace(/^-+|-+$/g, "") || "lesson-plan"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      setPdfError("The PDF could not be downloaded. Your draft is preserved. Please try again.");
      console.error("Failed to export lesson plan PDF:", error);
    } finally {
      setIsPdfExporting(false);
    }
  }

  if (!draftHydrated) return <p role="status">Loading lesson draft…</p>;

  const pending = Boolean(draft.pendingPreferences || draft.pendingLevel || draft.pendingLessonId);
  function discardSettings() {
    setGenerationError("");
    setDraft(current => ({ ...current, pendingPreferences: undefined, pendingLevel: undefined, pendingLessonId: undefined, pendingSourceSnapshot:undefined }));
  }

  return <div className="min-h-screen bg-[var(--color-bg-main)] text-[var(--color-text-main)]">
    {pickerOpen && <VocabularyPicker guest={isGuest} saved={lessons} loadingSaved={loading} tray={tray} onClose={()=>setPickerOpen(false)} onSelect={chooseVocabulary}/>}
    <PageHeader title="Lesson Plans" description="Plan classroom activities from your vocabulary and teaching goals."
      primaryItems={[{ label:"Classroom", href:"/flashcards/classroom", tone:"classroom" }]}
      secondaryItems={user ? [{label:"Flashcards",href:"/flashcards"},{label:"My Page",href:"/dashboard"},{label:"Community",href:"/teacher/community"}]
        : [{label:"Flashcards",href:"/flashcards"},{label:"Printables",href:"/printables"}]} />
    <main className="mx-auto grid max-w-7xl items-start gap-5 px-4 pb-24 pt-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:px-6">
      <aside id="lesson-settings" className="rounded-2xl border border-[#d4e3cc] bg-[#edf5e8] p-4 shadow-sm lg:sticky lg:top-36">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#40533b]">Lesson settings</h2>
          <button type="button" className="rounded-lg border border-[#c5d8bd] bg-white px-3 py-2 text-sm font-semibold lg:hidden" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(!settingsOpen)}>{settingsOpen?"Close":"Open settings"}</button>
        </div>
        <div className={settingsOpen?"block":"hidden lg:block"}>
        <PlanSettings lessons={[...lessons,...(draft.sourceSnapshot?[draft.sourceSnapshot]:[]),...(draft.pendingSourceSnapshot?[draft.pendingSourceSnapshot]:[])]} lessonId={settingsLessonId} onLesson={()=>setPickerOpen(true)} onChoose={()=>setPickerOpen(true)}
          validationAttempt={validationAttempt} pickerOpen={pickerOpen} settings={settings} level={settingsLevel} onLevel={changeLevel} update={updatePreference}
          generate={generatePlan} loading={loading} canGenerate={!!settingsLessonId && !loading} guest={isGuest}/>
        </div>
      </aside>
      <section className="min-w-0 space-y-3">
        {pending && draft.stages.length > 0 && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>Settings changed. Generate a plan to apply them.</span>
          <button className="font-semibold underline" onClick={discardSettings}>Discard changes</button>
        </div>}
        {generationError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <strong>Could not generate the plan.</strong> {generationError}
          <div className="mt-2 flex flex-wrap gap-2"><button className="font-semibold underline" onClick={()=>{setSettingsOpen(true);document.getElementById("lesson-settings")?.scrollIntoView({block:"start",behavior:"smooth"});}}>Review settings</button>
          <button className="font-semibold underline" onClick={generatePlan}>Try again</button></div>
          {alternativeDurations.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-2"><span>Try a verified length</span>
            {alternativeDurations.map(n=><button key={n} className="rounded-lg border border-amber-300 bg-white px-2 py-1 font-semibold" onClick={()=>{updatePreference("durationMinutes",n as LessonPlanPreferences["durationMinutes"]);setAlternativeDurations([]);}}>{n} min</button>)}
          </div>}
        </div>}
        <PlanWorkspace startPlan={generatePlan} chooseVocabulary={()=>setPickerOpen(true)} draft={draft} lesson={selectedLesson} guest={isGuest} update={updateDraft}
          saveActivity={saveActivity} replaceActivity={id=>void replaceActivity(id)}
          launchAccess={launchAccess} guestActivity={()=>setGuestPrompt(true)} premium={Boolean(billing.access?.isPremium)}
          savePlan={()=>{setSaveNotice("");setSaveMode(draft.savedPlan?"update":"new");}} summary={planSummary(draft.preferences,draft.level)}
          exportPdf={exportLessonPlanPdf} exporting={isPdfExporting} pdfError={pdfError}
          undo={undoDraft ? () => {setDraft(undoDraft);setUndoDraft(null);setGenerationError("");} : undefined}
          openFlashcards={openLessonInFlashcards} openClassroom={openLessonInClassroom} openPrintables={openLessonInPrintables} openResource={openResource}
          clear={clearDraft}/>
        {actionError&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{actionError} <button className="underline" onClick={()=>setActionError("")}>Dismiss</button></p>}
        {saveNotice&&<p role="status" className="text-sm">{saveNotice}</p>}
        {recoveryAvailable&&user&&<button className="text-sm font-semibold underline" onClick={restorePrevious}>Restore previous draft</button>}
        {draft.savedPlan&&billing.access?.isPremium&&selectedLesson&&<button className="btn btn-secondary" onClick={()=>setSaveMode("copy")}>Save a copy</button>}
      </section>
    </main>
    {resourcePrompt&&<GuestActivityPrompt resource lesson={selectedLesson} draft={draft} onClose={()=>setResourcePrompt(false)}/>}
    {guestPrompt&&<GuestActivityPrompt lesson={selectedLesson} draft={draft} onClose={()=>setGuestPrompt(false)}/>}
    {saveMode&&selectedLesson&&(billing.access?.isPremium?
      <PlanSaveDialog mode={saveMode==="update"&&draft.savedPlan?"update":saveMode==="copy"?"copy":"new"} lesson={selectedLesson} draft={draft}
        onClose={()=>setSaveMode(null)} onSaved={plan=>{if(currentOwner.current!==user?.id) return;setDraft(current=>({...current,savedPlan:{id:plan.id,revision:plan.revision,name:plan.name}}));setSaveNotice("Lesson plan saved.");}}/>:
      <dialog open className="fixed inset-0 z-50 m-auto w-[min(92vw,440px)] rounded-2xl border bg-white p-6 shadow-xl">
       <h2 className="text-xl font-bold">Save with Premium</h2><p className="mt-2 text-sm">Temporary drafts and PDF downloads remain available. Permanent saving requires Premium.</p>
       <div className="mt-4 flex gap-3"><button className="btn btn-secondary" onClick={()=>setSaveMode(null)}>Close</button><a className="btn btn-primary" href="/pricing">View Premium options</a></div>
      </dialog>)}
    {incoming&&<IncomingDialog kind={incoming.kind} onChoice={finishIncoming}/>}
  </div>;
}

function IncomingDialog({kind,onChoice}:{kind:"guest"|"saved";onChoice:(accept:boolean)=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();onChoice(false);}} className="m-auto w-[min(92vw,440px)] rounded-2xl border border-[#d4e1ce] bg-white p-6 text-[#304332] shadow-xl backdrop:bg-black/40">
  <h2 className="text-xl font-bold">{kind==="guest"?"Open your guest lesson?":"Open saved plan?"}</h2>
  <p className="mt-2 text-sm">Your current draft will be kept as a recovery copy if you open this lesson.</p>
  <div className="mt-4 flex flex-wrap justify-end gap-2"><button className="btn btn-secondary" onClick={()=>onChoice(false)}>Keep current draft</button><button className="btn btn-primary" onClick={()=>onChoice(true)}>Open lesson</button></div>
 </dialog>;
}
