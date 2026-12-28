import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export async function PUT(request: NextRequest) {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  try {
    const user = await getRequestUser(request);
    if (!user) return reply({ error: "Sign in to organise lessons." }, 401);
    const body = await request.json().catch(() => null) as { lessonId?: unknown; folderId?: unknown } | null;
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!body || typeof body.lessonId !== "string" || !uuid.test(body.lessonId) ||
      !(body.folderId === null || typeof body.folderId === "string" && uuid.test(body.folderId))) return reply({ error: "Invalid assignment." }, 400);
    const db = getSupabaseAdmin();
    const grace = await db.rpc("classendo_account_within_verification_grace", { target_user_id: user.id });
    if (grace.error) throw grace.error;
    if (!grace.data) return reply({ error: "Verify your email to continue." }, 403);
    const { error } = await db.rpc("set_lesson_folder", { p_user_id: user.id, p_lesson_id: body.lessonId, p_folder_id: body.folderId });
    if (error?.code === "P0002") return reply({ error: "Lesson or folder not found." }, 404);
    if (error) throw error;
    return reply({ ok: true });
  } catch (error) {
    console.error("Lesson assignment failed", (error as { code?: string }).code);
    return reply({ error: "Could not move the lesson." }, 500);
  }
}

export async function GET(request: NextRequest) {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  try {
    const user = await getRequestUser(request);
    if (!user) return reply({ error: "Sign in to view folders." }, 401);
    const id = request.nextUrl.searchParams.get("lessonId") ?? "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return reply({ error: "Invalid lesson." }, 400);
    const db = getSupabaseAdmin();
    const lesson = await db.from("lesson_sets").select("id").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (lesson.error) throw lesson.error;
    if (!lesson.data) return reply({ error: "Lesson not found." }, 404);
    const assignment = await db.from("lesson_folder_assignments").select("folder_id").eq("lesson_id", id).eq("user_id", user.id).maybeSingle();
    if (assignment.error) throw assignment.error;
    return reply({ folderId: assignment.data?.folder_id ?? null });
  } catch { return reply({ error: "Could not load the lesson folder." }, 500); }
}
