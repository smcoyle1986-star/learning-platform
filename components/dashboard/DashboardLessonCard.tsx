"use client";

import { useState } from "react";
import { Folder, Layers, MoreHorizontal, Play, Star } from "lucide-react";

import { requestMoveLesson } from "@/lib/lessons/folders-client";
import { LessonRecord } from "@/lib/lessons/types";

type DashboardLessonCardProps = {
  lesson: LessonRecord;
  enterLabel?: string;
  enterButtonClassName?: string;
  onPreview: (lesson: LessonRecord) => void;
  onOpenFlashcards: (lesson: LessonRecord) => void;
  onEdit: (lesson: LessonRecord) => void;
  onOpenGames: (lesson: LessonRecord) => void;
  onDelete: (lessonId: string) => void;
  onEnterClassroom: (lesson: LessonRecord) => void;
  onOpenWorksheets: (lesson: LessonRecord) => void;
  onPrint: (lesson: LessonRecord) => void;
  onConvertToBasic: (lesson: LessonRecord) => void;
  onUpgrade: () => void;
  isPremium: boolean;
  viewMode?: "grid" | "list";
  showLibraryControls?: boolean;
  libraryStatePending?: boolean;
  onToggleFavorite?: (lesson: LessonRecord) => void;
  onToggleArchived?: (lesson: LessonRecord) => void;
};

export default function DashboardLessonCard({
  lesson,
  enterLabel = "Enter Classroom",
  enterButtonClassName = "btn btn-primary px-3 py-1.5 text-xs",
  onPreview,
  onOpenFlashcards,
  onEdit,
  onOpenGames,
  onDelete,
  onEnterClassroom,
  onOpenWorksheets,
  onPrint,
  onConvertToBasic,
  onUpgrade,
  isPremium,
  viewMode = "grid",
  showLibraryControls = false,
  libraryStatePending = false,
  onToggleFavorite,
  onToggleArchived,
}: DashboardLessonCardProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const setLimitLocked = lesson.lockReasons?.includes("set_limit") ?? false;
  const premiumImagesLocked = lesson.lockReasons?.includes("premium_images") ?? false;
  const locked = Boolean(lesson.isLocked);
  const editLocked = !isPremium && Boolean(lesson.containsPremiumImages);
  const archived = Boolean(lesson.archivedAt);

  const action = "rounded-lg px-2.5 py-2 text-left text-xs text-[#405342] hover:bg-[#edf4e9] disabled:opacity-40";
  return <article className={`relative min-w-0 rounded-xl border bg-white p-3.5 shadow-sm ${locked ? "border-amber-300" : "border-[#d7e2d2]"} ${viewMode === "list" ? "md:flex md:items-center md:gap-4" : ""}`}>
    <div className="min-w-0 flex-1">
      <div className="flex items-start gap-2">
        <button type="button" onClick={() => onPreview(lesson)} title={lesson.name} className="min-w-0 flex-1 truncate text-left text-base font-semibold text-[#304034] hover:underline">{lesson.name}</button>
        {showLibraryControls && <>
          <button type="button" title={lesson.isFavorite ? "Remove from Favorites" : "Add to Favorites"} aria-label={lesson.isFavorite ? "Remove from Favorites" : "Add to Favorites"} aria-pressed={Boolean(lesson.isFavorite)} disabled={libraryStatePending} onClick={() => onToggleFavorite?.(lesson)} className={`rounded-md p-1 ${lesson.isFavorite ? "text-amber-500" : "text-slate-500 hover:text-amber-500"}`}><Star size={17} fill={lesson.isFavorite ? "currentColor" : "none"}/></button>
          <button type="button" title="Move to folder" aria-label="Move to folder" onClick={() => requestMoveLesson(lesson.id, lesson.folderId ?? null)} className="rounded-md p-1 text-[#50734e] hover:bg-[#edf4e9]"><Folder size={18}/></button>
        </>}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-[#5c6b5e]">
        <span>{lesson.cardCount ?? lesson.cards?.length ?? 0} cards</span><span>{lesson.useCount ?? 0} uses</span><span>{lesson.isPublic ? "Public" : "Private"}</span>
        {lesson.folderName && <span className="font-medium">{lesson.folderName}</span>}
        {archived && <span>Archived</span>}
      </div>
      {(setLimitLocked || premiumImagesLocked || lesson.containsPremiumImages) && <p className="mt-1 text-xs font-medium text-purple-700">{setLimitLocked ? "Locked · Basic set limit" : premiumImagesLocked ? "Locked · Premium images" : "Premium images · Basic version active"}</p>}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={() => onEnterClassroom(lesson)} disabled={locked} className={enterButtonClassName + " inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg disabled:opacity-40"}><Play size={13}/>{enterLabel}</button>
      <button type="button" onClick={() => onOpenFlashcards(lesson)} disabled={locked} className="rounded-lg border border-[#d7e2d2] px-2 py-1.5 text-xs font-medium text-[#405342] disabled:opacity-40"><Layers size={14} className="mr-1 inline"/>Flashcards</button>
      <div className="relative">
        <button type="button" aria-label="More tools" aria-expanded={toolsOpen} onClick={() => setToolsOpen(!toolsOpen)} className="rounded-lg border border-[#d7e2d2] p-1.5 text-[#405342]"><MoreHorizontal size={17}/></button>
        {toolsOpen && <div className="absolute right-0 z-30 mt-1 flex w-44 flex-col rounded-xl border border-[#d7e2d2] bg-white p-1 shadow-lg">
          <button className={action} onClick={() => { setToolsOpen(false); onPrint(lesson); }} disabled={locked}>Print</button>
          <button className={action} onClick={() => { setToolsOpen(false); onOpenWorksheets(lesson); }} disabled={locked}>Worksheets</button>
          <button className={action} onClick={() => { setToolsOpen(false); onOpenGames(lesson); }} disabled={locked}>Games</button>
          <button className={action} onClick={() => { setToolsOpen(false); onEdit(lesson); }} disabled={locked || editLocked}>Edit card text</button>
          {showLibraryControls && <button className={action} disabled={libraryStatePending} onClick={() => { setToolsOpen(false); onToggleArchived?.(lesson); }}>{archived ? "Unarchive lesson" : "Archive lesson"}</button>}
          {!isPremium && lesson.containsPremiumImages && <button className={action} onClick={onUpgrade}>Upgrade to Premium</button>}
          {!isPremium && premiumImagesLocked && lesson.basicConversionAvailable && <button className={action} onClick={() => { setToolsOpen(false); onConvertToBasic(lesson); }}>Convert to Basic</button>}
          <button className={action + " text-red-700"} onClick={() => { setToolsOpen(false); onDelete(lesson.id); }}>Delete lesson</button>
        </div>}
      </div>
    </div>
  </article>;
}
