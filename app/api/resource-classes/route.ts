import type { NextRequest } from "next/server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getBillingAccessForUser } from "@/lib/billing/access";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { isLevel, isWeek, programmes, progressKey, type ClassLevels, type Programme, type TeachingClass } from "@/lib/free-resources/resource-catalogue/classes";

const columns = "id,name,levels,progress,archived,revision";
const reply = (data: object, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function account(request: NextRequest) {
  if (!resourceLibraryEnabledOnServer()) return reply({}, 404);
  const user = await getRequestUser(request).catch(() => null);
  if (!user) return reply({}, 401);
  const admin = getSupabaseAdmin();
  try {
    const access = await getBillingAccessForUser(admin, user.id);
    return { admin, userId: user.id, premium: access.isPremium };
  } catch { return reply({}, 503); }
}

export async function GET(request: NextRequest) {
  const auth = await account(request);
  if (auth instanceof Response) return auth;
  const programme = request.nextUrl.searchParams.get("programme");
  const level = Number(request.nextUrl.searchParams.get("level"));
  let query = auth.admin.from("resource_classes").select(columns).eq("user_id", auth.userId);
  if (programme) {
    if (!programmes.includes(programme as Programme) || !isLevel(level)) return reply({}, 400);
    query = query.eq("archived", false).contains("levels", { [programme]: level });
  }
  const { data, error } = await query.order("created_at").order("id");
  if (error) return reply({}, 503);
  if (auth.premium) return reply({ classes: data });
  return reply({ classes: (data as TeachingClass[]).map(item => ({
    id: item.id, name: item.name, levels: item.levels, archived: item.archived,
    counts: Object.fromEntries(programmes.flatMap(programme => {
      const level = item.levels[programme];
      return level ? [[programme, new Set(item.progress[progressKey(programme, level)] ?? []).size]] : [];
    })),
  })) });
}

function readSetup(body: Record<string, unknown>) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80 || !body.levels || typeof body.levels !== "object" ||
      !body.progress || typeof body.progress !== "object") return null;
  const levels: ClassLevels = {};
  const progress: TeachingClass["progress"] = {};
  for (const programme of programmes) {
    const level = (body.levels as Record<string, unknown>)[programme];
    if (level == null) continue;
    if (!isLevel(level)) return null;
    const key = progressKey(programme, level);
    const completed = (body.progress as Record<string, unknown>)[key] ?? [];
    if (!Array.isArray(completed) || !completed.every(isWeek)) return null;
    levels[programme] = level;
    progress[key] = [...new Set(completed)].sort((a, b) => a - b);
  }
  return Object.keys(levels).length ? { name, levels, progress } : null;
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({}, 403);
  const auth = await account(request);
  if (auth instanceof Response) return auth;
  if (!auth.premium) return reply({}, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return reply({}, 400);
  const setup = body.action === "create" || body.action === "edit" ? readSetup(body) : null;
  const table = auth.admin.from("resource_classes");
  if (body.action === "create") {
    if (!setup) return reply({}, 400);
    const { data, error } = await table.insert({ ...setup, user_id: auth.userId }).select(columns).single();
    return error ? reply({}, 503) : reply({ item: data }, 201);
  }
  if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return reply({}, 400);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await table.select(columns).eq("id", body.id).eq("user_id", auth.userId).maybeSingle();
    if (error) return reply({}, 503);
    if (!data) return reply({}, 404);
    const item = data as TeachingClass;
    let changes: Partial<TeachingClass>;
    if (body.action === "edit" && setup && !item.archived) {
      if (body.revision !== item.revision) return reply({}, 409);
      changes = { ...setup, progress: { ...item.progress, ...setup.progress } };
    } else if (body.action === "archive" && typeof body.archived === "boolean") {
      changes = { archived: body.archived };
    } else if (body.action === "week" && !item.archived && programmes.includes(body.programme) &&
        isLevel(body.level) && isWeek(body.week) && typeof body.completed === "boolean") {
      const programme: Programme = body.programme;
      if (item.levels[programme] !== body.level) return reply({}, 409);
      const key = progressKey(programme, body.level);
      const completed = new Set(item.progress[key] ?? []);
      if (body.completed) completed.add(body.week);
      else completed.delete(body.week);
      changes = { progress: { ...item.progress, [key]: [...completed].sort((a, b) => a - b) } };
    } else return reply({}, 400);
    const updated = await table.update({ ...changes, revision: item.revision + 1 })
      .eq("id", item.id).eq("user_id", auth.userId).eq("revision", item.revision).select(columns).maybeSingle();
    if (updated.error) return reply({}, 503);
    if (updated.data) return reply({ item: updated.data });
  }
  return reply({}, 409);
}
