import PreviewTeachingActions, { type PreviewTeachingPath } from "@/components/shared/PreviewTeachingActions";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import PreviewDialog from "@/components/shared/PreviewDialog";
import { LessonRecord } from "@/lib/lessons/types";
import { resolveLessonImageUrl } from "@/lib/lessons/image";

type DashboardPreviewModalProps = {
  lesson: LessonRecord | null;
  onClose: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  onTeach?: (path: PreviewTeachingPath) => void;
  onPrepare?: () => void;
};

export default function DashboardPreviewModal({
  lesson,
  onClose,
  onSave,
  saveLabel = "Save now",
  saveDisabled = false,
  onTeach,
  onPrepare,
}: DashboardPreviewModalProps) {
  if (!lesson) return null;

  return (
    <PreviewDialog titleId="dashboard-lesson-preview-title" onClose={onClose} className="w-[calc(100vw-2rem)] max-w-md p-4 sm:p-6">
      <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
        <h3 id="dashboard-lesson-preview-title" className="min-w-0 break-words text-lg font-semibold">{lesson.name}</h3>
        <button
          type="button" data-preview-close
          onClick={onClose}
          className="shrink-0 text-sm text-gray-500 hover:text-black"
        >
          Close
        </button>
      </div>

      <div className="min-h-0 overflow-y-auto overscroll-contain grid grid-cols-2 gap-3">
        {lesson.cards.map((card, index) => (
          <div
            key={`${card.id}-${index}`}
            className="border rounded-lg p-3 text-sm bg-[var(--color-bg-soft)]"
          >
            {card.image && card.image !== "/placeholder.png" ? (
              <div className="mb-2 w-full h-24 rounded-md bg-white border border-black/5 overflow-hidden flex items-center justify-center">
                <ResponsiveStorageImage
                  sizes="96px"
                  widths={[160, 480]}
                  loading="lazy"
                  src={resolveLessonImageUrl(card.image)}
                  alt={card.word || "Card image"}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : null}
            {card.word || "Card"}
          </div>
        ))}
      </div>
      {onSave ? <div className="mt-5 flex shrink-0 justify-end"><button type="button" className="btn btn-primary" onClick={onSave} disabled={saveDisabled}>{saveLabel}</button></div> : null}
      {onTeach && <div className="mt-4"><PreviewTeachingActions onPrepare={onPrepare ?? (() => {})} onNavigate={onTeach} disabled={Boolean(lesson.isLocked || !lesson.cards.length)} /></div>}
    </PreviewDialog>
  );
}
