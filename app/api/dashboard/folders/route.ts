import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function handle(request: NextRequest, method: "GET" | "POST" | "PATCH" | "DELETE") {
  try {
    const user = await getRequestUser(request);
    if (!user) return reply({ error: "Sign in to organise lessons." }, 401);
    const db = getSupabaseAdmin();
    if (method !== "GET") {
      const { data: allowed, error } = await db.rpc("classendo_account_within_verification_grace", { target_user_id: user.id });
      if (error) throw error;
      if (!allowed) return reply({ error: "Verify your email to continue." }, 403);
      const body = await request.json().catch(() => null) as { id?: string; name?: string } | null;
      if (!body || (method !== "POST" && !uuid.test(body.id ?? ""))) return reply({ error: "Invalid folder." }, 400);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (method !== "DELETE" && (!name || name.length > 80)) return reply({ error: "Enter a folder name of up to 80 characters." }, 400);
      const result = method === "POST"
        ? await db.from("lesson_folders").insert({ user_id: user.id, name }).select("id,name").single()
        : method === "PATCH"
          ? await db.from("lesson_folders").update({ name, updated_at: new Date().toISOString() }).eq("id", body.id!).eq("user_id", user.id).select("id,name").maybeSingle()
          : await db.from("lesson_folders").delete().eq("id", body.id!).eq("user_id", user.id).select("id").maybeSingle();
      if (result.error?.code === "23505") return reply({ error: "A folder with this name already exists." }, 409);
      if (result.error) throw result.error;
      if (!result.data) return reply({ error: "Folder not found." }, 404);
      return reply({ folder: result.data });
    }
    const { data, error } = await db.rpc("dashboard_folder_summary", { p_user_id: user.id });
    if (error) throw error;
    return reply(data);
  } catch (error) {
    console.error("Folder operation failed", (error as { code?: string }).code);
    return reply({ error: "Could not complete the folder operation." }, 500);
  }
}
export const GET = (r: NextRequest) => handle(r, "GET");
export const POST = (r: NextRequest) => handle(r, "POST");
export const PATCH = (r: NextRequest) => handle(r, "PATCH");
export const DELETE = (r: NextRequest) => handle(r, "DELETE");
