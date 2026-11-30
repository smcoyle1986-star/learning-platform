import { LessonRecord } from "@/lib/lessons/types";
import { resolveLessonImageUrl } from "@/lib/lessons/image";

type DashboardPreviewModalProps = {
  lesson: LessonRecord | null;
  onClose: () => void;
  onSave?: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
};

export default function DashboardPreviewModal({
  lesson,
  onClose,
  onSave,
  saveLabel = "Save now",
  saveDisabled = false,
}: DashboardPreviewModalProps) {
  if (!lesson) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">{lesson.name}</h3>
          <button
            onClick={onClose}
            className="text-sm text-gray-500 hover:text-black"
          >
            Close
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto grid grid-cols-2 gap-3">
          {lesson.cards.map((card, index) => (
            <div
              key={`${card.id}-${index}`}
              className="border rounded-lg p-3 text-sm bg-[var(--color-bg-soft)]"
            >
              {card.image && card.image !== "/placeholder.png" ? (
                <div className="mb-2 w-full h-24 rounded-md bg-white border border-black/5 overflow-hidden flex items-center justify-center">
                  <img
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
        {onSave ? <div className="mt-5 flex justify-end"><button type="button" className="btn btn-primary" onClick={onSave} disabled={saveDisabled}>{saveLabel}</button></div> : null}
      </div>
    </div>
  );
}
