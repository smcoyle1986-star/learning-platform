import { showsLessonTray } from "../lessons/tray-visibility";

/** Dashboard and landing already provide their own checklist. */
export function showsCompactActivationChecklist(pathname: string) {
  return showsLessonTray(pathname) && pathname !== "/dashboard";
}
