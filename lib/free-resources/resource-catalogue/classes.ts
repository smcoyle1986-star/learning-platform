export const programmes = ["spelling", "guided-writing"] as const;
export type Programme = typeof programmes[number];
export const programmeNames: Record<Programme, string> = {
  spelling: "Spelling & Vocabulary",
  "guided-writing": "Guided English Writing",
};
export const weeks = Array.from({ length: 42 }, (_, index) => index + 1);
export type ClassLevels = Partial<Record<Programme, number>>;
export type TeachingClass = {
  id: string; name: string; archived: boolean; revision: number;
  levels: ClassLevels; progress: Record<string, number[]>;
};
export const progressKey = (programme: Programme, level: number) => `${programme}:${level}`;
export const isLevel = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 6;
export const isWeek = (value: unknown): value is number =>
  typeof value === "number" && weeks.includes(value);

export function classProgramme(item: TeachingClass, programme: Programme, level: number) {
  const completed = new Set(item.progress[progressKey(programme, level)] ?? []);
  const next = weeks.find(week => !completed.has(week));
  return { completed, next };
}

export function classWeekPath(programme: Programme, level: number, week: number) {
  return `/free-resources/${programme}/level-${level}/week-${String(week).padStart(2, "0")}`;
}
