/** Tab-local return point. Only same-origin, local paths are ever accepted. */
const KEY = "classendo-lesson-edit-return";
export type LessonActivityReturn = { path: string; label: string; owner: string };

export function activityLabel(path: string): string {
  if (path.startsWith('/flashcards/classroom')) return 'Classroom';
  if (path.startsWith('/games')) return 'Games';
  if (path.startsWith('/worksheets')) return 'Worksheets';
  if (path.startsWith('/printables')) return 'Print Cards';
  if (path.startsWith('/lessons')) return 'Lesson Plans';
  if (path.startsWith('/teacher/editor')) return 'Card Editor';
  if (path.startsWith('/teacher/community')) return 'Community';
  if (path.startsWith('/dashboard')) return 'My Page';
  return 'previous page';
}
export function safeActivityPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /[\u0000-\u001f]/.test(path) || path.length > 2048) return false;
  try { return new URL(path, 'https://classendo.invalid').origin === 'https://classendo.invalid'; } catch { return false; }
}
export function saveActivityReturn(path: string, owner: string): boolean {
  if (!safeActivityPath(path) || !owner) return false;
  try {
    const data: LessonActivityReturn = { path, owner, label: activityLabel(path) };
    sessionStorage.setItem(KEY, JSON.stringify(data));
    return sessionStorage.getItem(KEY) === JSON.stringify(data);
  } catch { return false; }
}
export function readActivityReturn(owner: string): LessonActivityReturn | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as LessonActivityReturn | null;
    return data && data.owner === owner && safeActivityPath(data.path) && data.label === activityLabel(data.path) ? data : null;
  } catch { return null; }
}
export function clearActivityReturn() { try { sessionStorage.removeItem(KEY); } catch {} }
export function activityMayLoseWork(path: string): boolean {
  return path.startsWith('/worksheets') || path.startsWith('/lessons') || path.startsWith('/printables') || path.startsWith('/flashcards/classroom') || path.startsWith('/teacher/editor') || (path.startsWith('/games/') && !path.startsWith('/games/topics') && !path.startsWith('/games/custom'));
}
