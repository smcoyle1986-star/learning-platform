import "server-only";

import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getReportingExclusions, includeReportEvent } from "./reporting/exclusions";
import { kstDay, type ReportPeriod } from "./reporting/periods";
import { guestActivity } from "./reporting/guest-activity";
import { recordIdentityDay } from "./reporting/identity-days";

export type FreeAnalyticsItem = { label: string; category: string | null; count: number };
export type FreeAnalyticsBreakdownItem = FreeAnalyticsItem & {
  starts: number;
  interactions: number;
  completions: number;
  ownVocabularyClicks: number;
  signupStarts: number;
  signupCompletions: number;
  recordedIdentities: number;
  repeatIdentities: number;
};
export type FreeAnalyticsFunnelStage = {
  key: string;
  label: string;
  sessions: number;
};

export type FreeAnalyticsSnapshot = {
  guestActivity: {active:number;returning:number};
  periodDays: number | null;
  summary: {
    hubSessions: number;
    starts: number;
    meaningfulInteractions: number;
    completions: number;
    signupStarts: number;
    signupCompletions: number;
    demoStarts: number;
    startedWithoutInteraction: number;
    interactedWithoutCompletion: number;
    anotherGames: number;
    anotherTopics: number;
    ownVocabularyClicks: number;
  };
  funnel: FreeAnalyticsFunnelStage[];
  conversionFunnel: FreeAnalyticsFunnelStage[];
  games: FreeAnalyticsBreakdownItem[];
  topics: FreeAnalyticsBreakdownItem[];
  topicsById: FreeAnalyticsBreakdownItem[];
  campaigns: FreeAnalyticsBreakdownItem[];
  countries: FreeAnalyticsBreakdownItem[];
  devices: FreeAnalyticsBreakdownItem[];
  accountTiers: FreeAnalyticsItem[];
  finishActions: FreeAnalyticsItem[];
  trend: { date: string; starts: number; interactions: number; completions: number; signups: number }[];
};

type EventRow = {
  id: string;
  user_id: string | null;
  anonymous_id: string | null;
  event_type: string;
  game_key: string | null;
  topic_id: string | null;
  topic_label: string | null;
  topic_category: string | null;
  account_tier: string;
  action: string | null;
  session_key: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer_host: string | null;
  landing_path: string | null;
  country_code: string | null;
  device_type: string | null;
  created_at: string;
};

const FUNNEL_STAGES = [
  { key: "hub", label: "Free Games hub", eventType: "hub_viewed" },
  { key: "game", label: "Game selected", eventType: "game_selected" },
  { key: "topic", label: "Topic selected", eventType: "topic_selected" },
  { key: "started", label: "Game started", eventType: "game_started" },
  { key: "interacted", label: "Meaningful interaction", eventType: "meaningful_interaction" },
  { key: "completed", label: "Game completed", eventType: "game_completed" },
] as const;

const CONVERSION_STAGES = [
  { key: "own-vocabulary", label: "Use your own vocabulary clicked", eventType: "use_own_vocabulary_clicked" },
  { key: "signup-started", label: "Signup started", eventType: "signup_started" },
  { key: "signup-completed", label: "Signup completed", eventType: "signup_completed" },
] as const;

function sessionId(row: EventRow) {
  return row.session_key || `event:${row.id}`;
}

function uniqueCount(rows: EventRow[]) {
  return new Set(rows.map(sessionId)).size;
}

function ranked(rows: EventRow[], key: (row: EventRow) => string | null, category?: (row: EventRow) => string | null): FreeAnalyticsItem[] {
  const items = new Map<string, { category: string | null; sessions: Set<string> }>();
  for (const row of rows) {
    const label = key(row);
    if (!label) continue;
    const existing = items.get(label) ?? { category: category?.(row) ?? null, sessions: new Set<string>() };
    existing.sessions.add(sessionId(row));
    items.set(label, existing);
  }
  return [...items.entries()]
    .map(([label, value]) => ({ label, category: value.category, count: value.sessions.size }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function funnelBreakdown(rows: EventRow[], key: (row: EventRow) => string | null, category?: (row: EventRow) => string | null): FreeAnalyticsBreakdownItem[] {
  const stages = ["game_started", "meaningful_interaction", "game_completed", "use_own_vocabulary_clicked", "signup_started", "signup_completed"] as const;
  const items = new Map<string, { label: string; category: string | null; all: Set<string>; counts: Record<(typeof stages)[number], Set<string>>; identities:Map<string,Set<string>> }>();
  for (const row of rows) {
    const label = key(row);
    if (!label) continue;
    const id = `${label}\u0000${category?.(row) ?? ""}`;
    const item = items.get(id) ?? {
      label,
      category: category?.(row) ?? null,
      all: new Set<string>(),
      identities: new Map<string,Set<string>>(),
      counts: Object.fromEntries(stages.map((stage) => [stage, new Set<string>()])) as Record<(typeof stages)[number], Set<string>>,
    };
    const session = sessionId(row);
    item.all.add(session);
    if (stages.includes(row.event_type as (typeof stages)[number])) item.counts[row.event_type as (typeof stages)[number]].add(session);
    if(row.event_type === "meaningful_interaction") {
      recordIdentityDay(item.identities,row);
    }
    items.set(id, item);
  }
  return [...items.values()].map((item) => ({
    label: item.label,
    category: item.category,
    count: item.all.size,
    starts: item.counts.game_started.size,
    interactions: item.counts.meaningful_interaction.size,
    completions: item.counts.game_completed.size,
    ownVocabularyClicks: item.counts.use_own_vocabulary_clicked.size,
    signupStarts: item.counts.signup_started.size,
    signupCompletions: item.counts.signup_completed.size,
    recordedIdentities:item.identities.size,
    repeatIdentities:[...item.identities.values()].filter(days=>days.size>1).length,
  })).sort((a, b) => b.starts - a.starts || b.count - a.count || a.label.localeCompare(b.label));
}

function campaignLabel(row: EventRow) {
  return row.utm_campaign || row.utm_source || row.referrer_host || "Direct / unknown";
}

function campaignDetail(row: EventRow) {
  const detail = row.utm_campaign
    ? [row.utm_source, row.utm_medium].filter(Boolean).join(" · ")
    : row.utm_medium || row.landing_path;
  return detail || null;
}

export async function getFreeAnalyticsSnapshot(period: ReportPeriod, includeInternal = false, knownExclusions?: Awaited<ReturnType<typeof getReportingExclusions>>, includeGuestClassroom=false): Promise<FreeAnalyticsSnapshot> {
  const admin = getSupabaseAdmin();
  const exclusions = knownExclusions ?? await getReportingExclusions(includeInternal);
  const rows: EventRow[] = [];
  const demoRows: Array<{id: string; session_key: string | null; user_id: string | null; anonymous_id: string | null}> = [];
  const classroomRows: Array<{user_id:string|null;anonymous_id:string|null;session_key:string|null;event_type:string;created_at:string}> = [];
  // Database API page caps vary; stable ordering and explicit safety limits prevent silent truncation.
  for (const table of ["free_game_events", "analytics_events"] as const) {
    for (let offset = 0; offset < 20000; offset += 500) {
      let query = table === "free_game_events"
        ? admin.from(table).select("id,user_id,anonymous_id,event_type,game_key,topic_id,topic_label,topic_category,account_tier,action,session_key,utm_source,utm_medium,utm_campaign,referrer_host,landing_path,country_code,device_type,created_at")
        : admin.from(table).select("id,user_id,anonymous_id,session_key,created_at").eq("event_type", "classroom_opened").eq("item_key", "animals-demo");
      query = query.lt("created_at", period.end).order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499);
      if (period.start) query = query.gte("created_at", period.start);
      const { data, error } = await query;
      if (error) throw new Error(`Could not load ${table} analytics: ${error.message}`);
      if (table === "free_game_events") rows.push(...(data as unknown as EventRow[]).filter(row => includeReportEvent(row, exclusions)));
      else demoRows.push(...(data as unknown as typeof demoRows).filter(row => includeReportEvent(row, exclusions)));
      if (data.length < 500) break;
      if (offset === 19500) throw new Error("Free Games reporting reached its safety limit; narrow the date range.");
    }
  }
  for(let offset=0;includeGuestClassroom && offset<20000;offset+=500) {
    let q=admin.from("analytics_events").select("id,user_id,anonymous_id,session_key,event_type,created_at").eq("event_type","classroom_interaction").is("user_id",null).lt("created_at",period.end).order("created_at").order("id").range(offset,offset+499);
    if(period.start) q=q.gte("created_at",period.start);
    const result=await q; if(result.error) throw result.error;
    classroomRows.push(...result.data.filter(row=>includeReportEvent(row,exclusions)));
    if(result.data.length<500) break;
    if(offset===19500) throw new Error("Classroom observation limit reached; narrow the date range.");
  }
  const rowsFor = (eventType: string) => rows.filter((row) => row.event_type === eventType);
  const funnel = FUNNEL_STAGES.map((stage) => {
    const sessions = uniqueCount(rowsFor(stage.eventType));
    return { key: stage.key, label: stage.label, sessions };
  });
  const conversionFunnel = CONVERSION_STAGES.map((stage) => {
    const sessions = uniqueCount(rowsFor(stage.eventType));
    return { key: stage.key, label: stage.label, sessions };
  });
  const starts = funnel.find((stage) => stage.key === "started")?.sessions ?? 0;
  const meaningfulInteractions = funnel.find((stage) => stage.key === "interacted")?.sessions ?? 0;
  const completions = funnel.find((stage) => stage.key === "completed")?.sessions ?? 0;
  const signupStarts = conversionFunnel.find((stage) => stage.key === "signup-started")?.sessions ?? 0;
  const signupCompletions = conversionFunnel.find((stage) => stage.key === "signup-completed")?.sessions ?? 0;
  const hubSessions = funnel[0]?.sessions ?? 0;

  const startedSessions = new Set(rowsFor("game_started").map(sessionId));
  const interactionSessions = new Set(rowsFor("meaningful_interaction").map(sessionId));
  const completedSessions = new Set(rowsFor("game_completed").map(sessionId));
  const startedWithoutInteraction = [...startedSessions].filter((id) => !interactionSessions.has(id)).length;
  const interactedWithoutCompletion = [...interactionSessions].filter((id) => !completedSessions.has(id)).length;

  const buckets = new Map<string, { date: string; starts: Set<string>; interactions: Set<string>; completions: Set<string>; signups: Set<string> }>();
  for (const row of rows) {
    const date = kstDay(row.created_at);
    const item = buckets.get(date) ?? { date, starts: new Set<string>(), interactions: new Set<string>(), completions: new Set<string>(), signups: new Set<string>() };
    if (row.event_type === "game_started") item.starts.add(sessionId(row));
    if (row.event_type === "meaningful_interaction") item.interactions.add(sessionId(row));
    if (row.event_type === "game_completed") item.completions.add(sessionId(row));
    if (row.event_type === "signup_completed") item.signups.add(sessionId(row));
    buckets.set(date, item);
  }

  return {
    guestActivity: guestActivity([...rows,...classroomRows]),
    periodDays: ["7", "30", "90"].includes(period.key) ? Number(period.key) : null,
    summary: {
      hubSessions,
      starts,
      meaningfulInteractions,
      completions,
      signupStarts,
      signupCompletions,
      demoStarts: new Set(demoRows.map((item) => item.session_key || item.id)).size,
      startedWithoutInteraction,
      interactedWithoutCompletion,
      anotherGames: uniqueCount(rowsFor("another_game_selected")),
      anotherTopics: uniqueCount(rowsFor("another_topic_selected")),
      ownVocabularyClicks: uniqueCount(rowsFor("use_own_vocabulary_clicked")),
    },
    funnel,
    conversionFunnel,
    games: funnelBreakdown(rows, (row) => row.game_key),
    topics: funnelBreakdown(rows, (row) => row.topic_label, (row) => row.topic_category),
    topicsById: funnelBreakdown(rows, (row) => row.topic_id, (row) => row.topic_category),
    campaigns: funnelBreakdown(rows, campaignLabel, campaignDetail),
    countries: funnelBreakdown(rows, (row) => row.country_code || "Unknown country"),
    devices: funnelBreakdown(rows, (row) => row.device_type || "Unknown device"),
    accountTiers: ranked(rowsFor("game_started"), (row) => row.account_tier),
    finishActions: ranked(rowsFor("finish_action"), (row) => row.action),
    trend: [...buckets.values()]
      .map((item) => ({ date: item.date, starts: item.starts.size, interactions: item.interactions.size, completions: item.completions.size, signups: item.signups.size }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30),
  };
}
