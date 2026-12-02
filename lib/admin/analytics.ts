import "server-only";

import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getReportingExclusions, includeReportEvent } from "./reporting/exclusions";
import { reportingPeriod } from "./reporting/periods";

type JsonRecord = Record<string, unknown>;

export type AdminAnalyticsRankedItem = {
  key: string;
  label: string;
  category: string | null;
  count: number;
  generatedCount: number;
  savedCount: number;
  downloads: number;
  uses: number;
};

export type AdminAnalyticsTrend = {
  date: string;
  events: number;
  gamePlays: number;
  newUsers: number;
};

export type AdminAnalyticsSnapshot = {
  periodDays: number | null;
  generatedAt: string;
  summary: {
    trackedEvents: number;
    vocabularySearches: number;
    flashcardViews: number;
    worksheetGenerations: number;
    worksheetSaves: number;
    flashcardsOpened: number;
    classroomOpens: number;
    guestFlashcardsOpened: number;
    guestClassroomOpens: number;
    animalsDemoStarts: number;
    lessonPackViews: number;
    lessonPackDownloads: number;
    gamePlays: number;
    premiumUpgrades: number;
    newUsers: number;
    communityUses: number;
  };
  searchTerms: AdminAnalyticsRankedItem[];
  flashcards: AdminAnalyticsRankedItem[];
  games: AdminAnalyticsRankedItem[];
  worksheets: AdminAnalyticsRankedItem[];
  lessonPacks: AdminAnalyticsRankedItem[];
  communitySets: AdminAnalyticsRankedItem[];
  signupSources: AdminAnalyticsRankedItem[];
  trends: AdminAnalyticsTrend[];
};

type SignupAttributionRow = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer_host: string | null;
};

function record(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function nullableText(value: unknown) {
  return typeof value === "string" ? value : null;
}

function count(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function normalizeRanked(value: unknown): AdminAnalyticsRankedItem {
  const item = record(value);
  return {
    key: text(item.key),
    label: text(item.label, "Unknown"),
    category: nullableText(item.category),
    count: count(item.count),
    generatedCount: count(item.generated_count),
    savedCount: count(item.saved_count),
    downloads: count(item.downloads),
    uses: count(item.uses),
  };
}

function normalizeList(value: unknown) {
  return Array.isArray(value) ? value.map(normalizeRanked) : [];
}

export async function getAdminAnalyticsSnapshot(
  periodDays: number | null,
): Promise<AdminAnalyticsSnapshot> {
  const admin = getSupabaseAdmin();
  const range = reportingPeriod({ period: periodDays === null ? "all" : String(periodDays) });
  const exclusions = await getReportingExclusions(false);
  const attributionData: Array<SignupAttributionRow & { user_id: string }> = [];
  const demoUsageData: Array<{ id: string; session_key: string | null; user_id: string | null; anonymous_id: string | null }> = [];
  // Stable paging avoids treating PostgREST's row limit as a complete result.
  for (const table of ["signup_attributions", "analytics_events"] as const) {
    for (let offset = 0; offset < 20000; offset += 500) {
      let query = table === "signup_attributions"
        ? admin.from(table).select("user_id,utm_source,utm_medium,utm_campaign,referrer_host,created_at")
        : admin.from(table).select("id,user_id,anonymous_id,session_key,created_at").eq("event_type", "classroom_opened").eq("item_key", "animals-demo");
      query = query.lt("created_at", range.end).order("created_at", { ascending: false }).order(table === "signup_attributions" ? "user_id" : "id", { ascending: false }).range(offset, offset + 499);
      if (range.start) query = query.gte("created_at", range.start);
      const result = await query;
      if (result.error) throw new Error(`Could not load ${table} analytics: ${result.error.message}`);
      if (table === "signup_attributions") attributionData.push(...(result.data as unknown as typeof attributionData).filter(row => includeReportEvent(row, exclusions)));
      else demoUsageData.push(...(result.data as unknown as typeof demoUsageData).filter(row => includeReportEvent(row, exclusions)));
      if (result.data.length < 500) break;
      if (offset === 19500) throw new Error("Analytics reached its safety limit; narrow the date range.");
    }
  }
  const { data, error } = await admin.rpc("get_admin_analytics_snapshot", { period_days: periodDays });
  if (error) throw new Error(`Could not load analytics: ${error.message}`);
  const animalsDemoStarts = new Set(demoUsageData.map((item) => item.session_key || item.id)).size;

  const sourceCounts = new Map<string, AdminAnalyticsRankedItem>();
  for (const item of (attributionData ?? []) as SignupAttributionRow[]) {
    const source = text(item.utm_source) || text(item.referrer_host) || "Direct / unknown";
    const medium = text(item.utm_medium);
    const campaign = text(item.utm_campaign);
    const category = [medium, campaign].filter(Boolean).join(" · ") || null;
    const key = `${source.toLowerCase()}|${category ?? ""}`;
    const existing = sourceCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      sourceCounts.set(key, {
        key,
        label: source,
        category,
        count: 1,
        generatedCount: 0,
        savedCount: 0,
        downloads: 0,
        uses: 0,
      });
    }
  }
  const signupSources = [...sourceCounts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  const root = record(data);
  const summary = record(root.summary);
  return {
    periodDays: root.period_days === null ? null : count(root.period_days),
    generatedAt: text(root.generated_at),
    summary: {
      trackedEvents: count(summary.tracked_events),
      vocabularySearches: count(summary.vocabulary_searches),
      flashcardViews: count(summary.flashcard_views),
      worksheetGenerations: count(summary.worksheet_generations),
      worksheetSaves: count(summary.worksheet_saves),
      flashcardsOpened: count(summary.flashcards_opened),
      classroomOpens: count(summary.classroom_opens),
      guestFlashcardsOpened: count(summary.guest_flashcards_opened),
      guestClassroomOpens: count(summary.guest_classroom_opens),
      animalsDemoStarts,
      lessonPackViews: count(summary.lesson_pack_views),
      lessonPackDownloads: count(summary.lesson_pack_downloads),
      gamePlays: count(summary.game_plays),
      premiumUpgrades: count(summary.premium_upgrades),
      newUsers: count(summary.new_users),
      communityUses: count(summary.community_uses),
    },
    searchTerms: normalizeList(root.search_terms),
    flashcards: normalizeList(root.flashcards),
    games: normalizeList(root.games),
    worksheets: normalizeList(root.worksheets),
    lessonPacks: normalizeList(root.lesson_packs),
    communitySets: normalizeList(root.community_sets),
    signupSources,
    trends: Array.isArray(root.trends)
      ? root.trends.map((value) => {
        const item = record(value);
        return {
          date: text(item.date),
          events: count(item.events),
          gamePlays: count(item.game_plays),
          newUsers: count(item.new_users),
        };
      })
      : [],
  };
}
