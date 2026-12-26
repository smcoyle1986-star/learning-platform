"use client";

import PreviewTeachingActions, { type PreviewTeachingPath } from "@/components/shared/PreviewTeachingActions";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import PreviewDialog from "@/components/shared/PreviewDialog";
import { CommunityCardPreview, CommunityLessonSet } from "@/lib/community/types";
import { resolveLessonImageUrl } from "@/lib/lessons/image";

type CommunityPreviewModalProps = {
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

export default function CommunityPreviewModal({
  setItem,
  authorName,
  cards,
  loading,
  canAddToDashboard,
  isOwner = false,
  onClose,
  onTeach,
  onPrepare,
  onAddToDashboard,
}: CommunityPreviewModalProps) {
  if (!setItem) return null;

  return (
    <PreviewDialog titleId="community-lesson-preview-title" onClose={onClose} className="w-[calc(100vw-2rem)] max-w-4xl p-4 sm:p-6">
      <div className="mb-4 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 break-words">
          <h3 id="community-lesson-preview-title" className="text-xl font-semibold">{setItem.name}</h3>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {authorName ? `By ${authorName}` : setItem.user_id}
            {setItem.tags && setItem.tags.length > 0 ? ` · ${setItem.tags.join(", ")}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            disabled={!canAddToDashboard}
            onClick={() => onAddToDashboard(setItem)}
            title={
              canAddToDashboard
                ? isOwner
                  ? "Open this set in My Page"
                  : "Add this set to My Page"
                : "Upgrade to Premium to use Community sets in My Page"
            }
            className="px-4 py-2 rounded-lg bg-[var(--color-primary)] text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {canAddToDashboard
              ? isOwner
                ? "Open in My Page"
                : "Add to My Page"
              : "Premium required"}
          </button>

          <button
            type="button" data-preview-close
            onClick={onClose}
            className="px-4 py-2 rounded-lg border bg-[var(--color-bg-soft)]"
          >
            Close
          </button>
        </div>
      </div>

      <div className="mb-4 shrink-0 text-sm text-[var(--color-text-muted)]">
        Preview the card language first, then copy the set into My Page to edit or teach from it.
      </div>

      <div className="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto overscroll-contain sm:grid-cols-3">
        {loading ? (
          <div className="text-[var(--color-text-muted)]">Loading cards…</div>
        ) : cards.length === 0 ? (
          <div className="text-[var(--color-text-muted)]">No cards to preview</div>
        ) : (
          cards.map((card) => (
            <div key={card.id} className="border rounded-lg p-3 bg-[var(--color-bg-soft)]">
              {card.back ? (
                <div className="mb-3 aspect-video rounded-md overflow-hidden bg-white border">
                  <ResponsiveStorageImage
                    sizes="(max-width: 639px) 160px, 144px"
                    widths={[160, 480]}
                    loading="lazy"
                    src={resolveLessonImageUrl(card.back)}
                    alt={card.front}
                    className="h-full w-full bg-white object-contain p-1"
                  />
                </div>
              ) : null}
              <div className="text-sm font-medium mb-2">{card.front}</div>
              <div className="text-xs text-[var(--color-text-muted)]">
                {card.back ? "Includes image/back content" : "No image/back content"}
              </div>
            </div>
          ))
        )}
      </div>
      <div className="mt-4"><PreviewTeachingActions onPrepare={onPrepare} onNavigate={onTeach} disabled={loading || !cards.length} /></div>
    </PreviewDialog>
  );
}
