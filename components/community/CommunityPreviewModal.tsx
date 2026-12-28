"use client";

import PreviewTeachingActions, { type PreviewTeachingPath } from "@/components/shared/PreviewTeachingActions";
import { LessonPreviewCard, LessonPreviewLayout } from "@/components/shared/LessonPreviewLayout";
import type { CommunityCardPreview, CommunityLessonSet } from "@/lib/community/types";

type Props = {
  setItem: CommunityLessonSet | null;
  authorName?: string;
  cards: CommunityCardPreview[];
  loading: boolean;
  canAddToDashboard: boolean;
  isOwner?: boolean;
  onClose: () => void;
  onTeach: (path: PreviewTeachingPath) => void;
  onPrepare: () => void;
  onAddToDashboard: (setItem: CommunityLessonSet) => void;
};

export default function CommunityPreviewModal({ setItem, authorName, cards, loading, canAddToDashboard, isOwner = false, onClose, onTeach, onPrepare, onAddToDashboard }: Props) {
  if (!setItem) return null;
  return <LessonPreviewLayout titleId="community-lesson-preview-title" title={setItem.name}
    subtitle={`${authorName ? `By ${authorName}` : setItem.user_id}${setItem.tags?.length ? ` · ${setItem.tags.join(", ")}` : ""}`}
    onClose={onClose}
    action={<button type="button" disabled={!canAddToDashboard} onClick={() => onAddToDashboard(setItem)}
      className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-55">{canAddToDashboard ? isOwner ? "Open in My Page" : "Add to My Page" : "Premium required"}</button>}
    footer={<PreviewTeachingActions onPrepare={onPrepare} onNavigate={onTeach} disabled={loading || !cards.length}/>}>
    {loading ? <p className="text-sm text-[var(--color-text-muted)]">Loading cards…</p> : !cards.length
      ? <p className="text-sm text-[var(--color-text-muted)]">No cards to preview</p>
      : cards.map(card => <LessonPreviewCard key={card.id} word={card.front} image={card.back}
          detail={card.back ? "Includes image/back content" : "No image/back content"}/>)}
  </LessonPreviewLayout>;
}
