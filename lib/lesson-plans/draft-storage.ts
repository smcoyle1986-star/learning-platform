import { DEFAULT_LESSON_PLAN_PREFERENCES, EMPTY_LESSON_PLAN_DRAFT, GUEST_LESSON_PLAN_DRAFT_KEY, LessonPlanDraft } from "./types";

export function lessonPlanStorageKey(userId: string | null) {
  return userId ? `classendo-lesson-plan-draft:v2:${userId}` : GUEST_LESSON_PLAN_DRAFT_KEY;
}

// Old account drafts have no verified owner. Leave their original key untouched.
export function parseLessonPlanDraft(raw: string | null): LessonPlanDraft {
  if (!raw) return { ...EMPTY_LESSON_PLAN_DRAFT };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ...EMPTY_LESSON_PLAN_DRAFT };
    const draft = { ...EMPTY_LESSON_PLAN_DRAFT, ...parsed,
      preferences: { ...DEFAULT_LESSON_PLAN_PREFERENCES, ...parsed.preferences, ageGroup: parsed.preferences?.ageGroup === "primary" ? "lower-primary" : parsed.preferences?.ageGroup ?? DEFAULT_LESSON_PLAN_PREFERENCES.ageGroup },
      stages: Array.isArray(parsed.stages) ? parsed.stages : [],
      recommendedTools: Array.isArray(parsed.recommendedTools) ? parsed.recommendedTools : [],
    } as LessonPlanDraft;
    if (!parsed.legacyNarrative && parsed.manuallyEdited === undefined) {
      const fields = ["warmUp", "guidedPractice", "independentPractice", "wrapUp"] as const;
      draft.legacyNarrative = Object.fromEntries(fields.filter(k => typeof parsed[k] === "string" && parsed[k].trim()).map(k => [k, parsed[k]]));
      draft.manuallyEdited = Boolean(Object.keys(draft.legacyNarrative).length || parsed.title || parsed.objective || parsed.notes || parsed.stages?.length);
    }
    return draft;
  } catch { return { ...EMPTY_LESSON_PLAN_DRAFT }; }
}

export function stageSchedule(draft: LessonPlanDraft) {
  return draft.stages.map(s => `${s.time} · ${s.title} — ${s.teacherAction} Students: ${s.studentAction} Check: ${s.checkForUnderstanding}`).join("\n");
}

export function carryEditedContent(current: LessonPlanDraft, previous: LessonPlanDraft, next: LessonPlanDraft) {
  if (!current.manuallyEdited) return { draft: next, incompatible: false };
  let incompatible = false;
  const result = { ...next, manuallyEdited: true, legacyNarrative: current.legacyNarrative };
  for (const key of ["title", "focus", "objective", "materials", "assessment", "notes"] as const) {
    if (current[key] !== previous[key]) result[key] = current[key];
  }
  const fields = ["title", "teacherAction", "studentAction", "checkForUnderstanding", "support", "challenge"] as const;
  const claimed = new Set<string>();
  result.stages = next.stages.map(stage => {
    // Stage positions can move when a duration changes. Match the same
    // instructional identity and tool before applying teacher edits.
    const same = (old: typeof stage) => stage.patternId
      ? old.patternId === stage.patternId && old.purpose === stage.purpose && old.tool?.id === stage.tool?.id && old.tool?.kind === stage.tool?.kind
      : !old.patternId && old.id === stage.id;
    const old = current.stages.find(s => !claimed.has(s.id) && same(s));
    if (!old) return stage;
    claimed.add(old.id);
    const baseline = previous.stages.find(s => s.id === old.id);
    if (!baseline) return stage;
    const merged = { ...stage };
    for (const key of fields) if (old[key] !== baseline[key]) {
      if (key === "support" || key === "challenge") merged[key] = old[key];
      else merged[key] = old[key] ?? "";
    }
    return merged;
  });
  for (const old of current.stages) {
    const baseline = previous.stages.find(s => s.id === old.id);
    if (baseline && !claimed.has(old.id) && fields.some(k => old[k] !== baseline[k])) incompatible = true;
  }
  result.schedule = stageSchedule(result);
  return { draft: result, incompatible };
}
