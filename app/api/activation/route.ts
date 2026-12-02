import { after, NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getBillingAccessForUser, isPremiumSubscription, canAccessGame, canAccessWorksheetType } from "@/lib/billing/access";

import { loadLessonSetsWithAccess } from "@/lib/billing/lesson-set-access";
import { GAME_NAMES } from "@/lib/games/topics";
import { buildWorksheetDraft, WORKSHEET_TYPES, type WorksheetType } from "@/lib/worksheets/types";
import { buildWorksheetDocumentHtml } from "@/lib/worksheets/export";
import { normalizeLessonCard } from "@/lib/lessons/tray";
import { writeObservation } from "@/lib/activation/observation-write";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const db = getSupabaseAdmin();
    const { error: syncError } = await db.rpc("classendo_sync_activation", { p_user_id: user.id });
    if (syncError) throw syncError;
    const [access, milestones, progress] = await Promise.all([
      getBillingAccessForUser(db, user.id),
      db.from("classendo_activation_milestones").select("first_lesson_at,classroom_at,game_at,worksheet_at,second_lesson_at,return_at").eq("user_id", user.id).maybeSingle(),
      db.from("classendo_activation_progress").select("rewarded_at").eq("user_id", user.id).maybeSingle(),
    ]);
    if (milestones.error || progress.error) throw milestones.error ?? progress.error;
    return NextResponse.json({ milestones: milestones.data, rewardedAt: progress.data?.rewarded_at ?? null,
      trialEndsAt: access.welcomeTrial.endsAt, paid: isPremiumSubscription(access.subscription),
      hasTrial: Boolean(access.welcomeTrial.used && access.welcomeTrial.startedAt) });
  } catch (error) {
    console.error("Could not load activation progress", error);
    return NextResponse.json({ error: "Could not load progress." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const body = await request.json().catch(() => null);
    const lessonId = typeof body?.lessonId === "string" ? body.lessonId : "";
    const kind = body?.kind;
    if (!["classroom", "game", "worksheet"].includes(kind)) return NextResponse.json({ error: "Invalid activity." }, { status: 400 });
    const db = getSupabaseAdmin();
    const access = await getBillingAccessForUser(db, user.id);
    if (kind === "worksheet") {
      const type = body?.worksheetType as WorksheetType;
      const validType = WORKSHEET_TYPES.some((item) => item.id === type && item.available);
      const rawCards: unknown[] = Array.isArray(body?.cards) ? body.cards : [];
      if (!validType || !canAccessWorksheetType(access, type) || rawCards.length < 1 || rawCards.length > 100) return NextResponse.json({ error: "Worksheet is not available." }, { status: 403 });
      const cards = rawCards.map(normalizeLessonCard);
      if (cards.some((card) => !card.word || card.word.length > 200)) return NextResponse.json({ error: "Invalid worksheet cards." }, { status: 400 });
      // Generate the existing worksheet document server-side; a page view alone cannot complete this step.
      buildWorksheetDocumentHtml(cards, buildWorksheetDraft(type), { previewMode: true });
    } else {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lessonId)) return NextResponse.json({ error: "Invalid lesson." }, { status: 400 });
      if (kind === "game" && (typeof body?.gameId !== "string" || !Object.hasOwn(GAME_NAMES, body.gameId) || !canAccessGame(access, body.gameId))) return NextResponse.json({ error: "Game is not available." }, { status: 403 });
      const lesson = (await loadLessonSetsWithAccess(db, user.id, access, [lessonId]))[0];
      if (!lesson || lesson.isLocked || !lesson.cards.length) return NextResponse.json({ error: "Saved lesson is not available." }, { status: 403 });
    }
    // Reward behaviour remains on the original UTC-day path; a rare KST-day
    // boundary may request analytics alone without re-running reward logic.
    if (body?.analyticsOnly !== true || kind === "worksheet") {
      const { error } = await db.rpc("classendo_sync_activation", { p_user_id: user.id, p_kind: kind, p_lesson_id: kind === "worksheet" ? null : lessonId });
      if (error) throw error;
    }
    // Worksheet selection builds a preview, not a confirmed successful creation.
    if (kind !== "worksheet" && body?.analyticsConsent === true && request.headers.get("origin") === request.nextUrl.origin) {
      const row={user_id:user.id,kind,resource_id:kind === "worksheet" ? null : lessonId,resource_key:kind === "worksheet" ? body.worksheetType : kind === "game" ? body.gameId : null,access_at_event:access.accountPlan};
      after(async()=>{ await writeObservation(()=>db.from("classendo_product_observations").insert(row)); });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Could not record lesson activation", error);
    return NextResponse.json({ error: "Could not record progress." }, { status: 500 });
  }
}
