export function dashboardLessonSearchScope(view: string, search: string) {
  if (view === "archive" || search.trim()) return "all";
  if (view.startsWith("folder:")) return "folder";
  if (view === "lessons") return "unfiled";
  if (view === "favorites") return "favorites";
  if (view === "recent") return "recent";
  return "all";
}
