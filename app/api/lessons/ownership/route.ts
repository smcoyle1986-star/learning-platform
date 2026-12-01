import { NextRequest, NextResponse } from "next/server";

import { getBillingAccessForUser } from "@/lib/billing/access";
import { loadLessonSetsWithAccess } from "@/lib/billing/lesson-set-access";
import { selectionAlreadyOwned } from "@/lib/lessons/ownership";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { normalizeLessonCard } from "@/lib/lessons/tray";
import type { LessonCard } from "@/lib/lessons/types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!Array.isArray(body?.cards) || body.cards.length < 1 || body.cards.length > 200) {
      return NextResponse.json({ error: "A valid lesson selection is required." }, { status: 400 });
    }
    const cards = body.cards.map(normalizeLessonCard) as LessonCard[];
    const words = Array.from(new Set(cards.map((card) => card.word).filter((word) => typeof word === "string" && word.length > 0)));
    if (!words.length) return NextResponse.json({ alreadyOwned: false });

    const db = getSupabaseAdmin();
    const candidateIds: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("lesson_sets")
        .select("id,cards!inner(front)")
        .eq("user_id", user.id)
        .in("cards.front", words)
        .order("id", { ascending: true })
        .range(from, from + 999);
      if (error) throw error;
      const page = data ?? [];
      candidateIds.push(...page.map((row) => String(row.id)));
      if (page.length < 1000) break;
    }
    const uniqueCandidateIds = Array.from(new Set(candidateIds));
    if (!uniqueCandidateIds.length) return NextResponse.json({ alreadyOwned: false });

    const access = await getBillingAccessForUser(db, user.id);
    const candidates = await loadLessonSetsWithAccess(db, user.id, access, uniqueCandidateIds);
    const topicId = typeof body.topicId === "string" ? body.topicId : null;
    const alreadyOwned = selectionAlreadyOwned(candidates, cards, topicId);
    return NextResponse.json({ alreadyOwned });
  } catch (error: unknown) {
    console.error("Failed to check lesson ownership:", error);
    return NextResponse.json({ error: "Could not check saved lesson ownership." }, { status: 500 });
  }
}
