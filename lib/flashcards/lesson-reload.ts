import { lessonCardsEqual } from "@/lib/lessons/tray";
import type { LessonCard } from "@/lib/lessons/types";

/** An explicit saved-lesson link must not silently overwrite an edited tray. */
export function shouldOfferSavedLessonReload(requestedId: string | null, storedId: string | null, current: LessonCard[], lastSaved: LessonCard[]) {
  return Boolean(requestedId && requestedId === storedId && !lessonCardsEqual(current, lastSaved));
}
