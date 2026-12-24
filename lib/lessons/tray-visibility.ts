/** The tray belongs on selection and lesson-building pages, not active presentations. */
export function showsLessonTray(pathname: string): boolean {
  return ["/flashcards", "/games", "/games/topics", "/games/custom", "/worksheets", "/printables", "/lessons", "/teacher/community", "/teacher/editor", "/creator", "/dashboard", "/dashboard/resources", "/dashboard/classes"].includes(pathname);
}
