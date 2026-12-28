"use client";

import PreviewTeachingActions, { type PreviewTeachingPath } from "@/components/shared/PreviewTeachingActions";
import { LessonPreviewCard, LessonPreviewLayout } from "@/components/shared/LessonPreviewLayout";
import type { LessonRecord } from "@/lib/lessons/types";

type Props = {
  lesson: LessonRecord | null;
  onClose: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  onTeach?: (path: PreviewTeachingPath) => void;
  onPrepare?: () => void;
};

export default function DashboardPreviewModal({ lesson, onClose, onSave, saveLabel = "Save now", saveDisabled = false, onTeach, onPrepare }: Props) {
  if (!lesson) return null;
  return <LessonPreviewLayout titleId="dashboard-lesson-preview-title" title={lesson.name} onClose={onClose}
    action={onSave && <button type="button" className="btn btn-primary" onClick={onSave} disabled={saveDisabled}>{saveLabel}</button>}
    footer={onTeach && <PreviewTeachingActions onPrepare={onPrepare ?? (() => {})} onNavigate={onTeach} disabled={Boolean(lesson.isLocked || !lesson.cards.length)}/>}>
    {lesson.cards.map((card, index) => <LessonPreviewCard key={`${card.id}-${index}`} word={card.word} image={card.image}/>)}
  </LessonPreviewLayout>;
}
