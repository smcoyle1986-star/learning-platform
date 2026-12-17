import type { NextRequest } from "next/server";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { getResource } from "@/lib/free-resources/resource-catalogue";
import { wholeResourceDownloaded } from "@/lib/free-resources/resource-catalogue/activity";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!resourceLibraryEnabledOnServer()) return reply({}, 404);
  const resource = getResource(request.nextUrl.searchParams.get("resource") ?? "");
  if (!resource) return reply({}, 404);
  const user = await getRequestUser(request).catch(() => null);
  if (!user) return reply({}, 401);
  const admin = getSupabaseAdmin();
  const [favourite, downloads] = await Promise.all([
    admin.from("resource_favourites").select("resource_id")
      .eq("user_id", user.id).eq("resource_id", resource.id).maybeSingle(),
    admin.from("resource_recent_downloads").select("resource_id,file_id,requested_at")
      .eq("user_id", user.id).eq("resource_id", resource.id),
  ]);
  return favourite.error || downloads.error ? reply({}, 503) : reply({
    saved: Boolean(favourite.data),
    downloaded: downloads.data.some(wholeResourceDownloaded),
    worksheetDownloaded: downloads.data.length > 0 && !downloads.data.some(wholeResourceDownloaded),
  });
}

export async function POST(request: NextRequest) {
  if (!resourceLibraryEnabledOnServer()) return reply({}, 404);
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({}, 403);
  const { resourceId, saved } = await request.json().catch(() => ({})) as { resourceId?: unknown; saved?: unknown };
  const resource = typeof resourceId === "string" ? getResource(resourceId) : undefined;
  if (!resource || typeof saved !== "boolean") return reply({}, 400);
  const user = await getRequestUser(request).catch(() => null);
  if (!user) return reply({}, 401);

  const table = getSupabaseAdmin().from("resource_favourites");
  const { error } = saved
    ? await table.upsert({ user_id: user.id, resource_id: resource.id }, { onConflict: "user_id,resource_id", ignoreDuplicates: true })
    : await table.delete().eq("user_id", user.id).eq("resource_id", resource.id);
  return error ? reply({}, 503) : reply({ saved });
}
