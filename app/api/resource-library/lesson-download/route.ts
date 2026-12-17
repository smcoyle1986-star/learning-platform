import type { NextRequest } from "next/server";
import { getResource, downloadId } from "@/lib/free-resources/resource-catalogue";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

export async function POST(request: NextRequest) {
  if (!resourceLibraryEnabledOnServer()) return new Response(null, { status: 404 });
  if (request.headers.get("origin") !== request.nextUrl.origin) return new Response(null, { status: 403 });
  const user = await getRequestUser(request).catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  const { resourceId } = await request.json().catch(() => ({}));
  const resource = typeof resourceId === "string" ? getResource(resourceId) : undefined;
  if (resource?.kind !== "lesson-pack") return new Response(null, { status: 404 });
  const { error } = await getSupabaseAdmin().from("resource_recent_downloads").upsert({
    user_id: user.id,
    resource_id: resource.id,
    file_id: downloadId(resource, resource.variants[0], "pdf"),
    requested_at: new Date().toISOString(),
  }, { onConflict: "user_id,file_id" });
  return new Response(null, { status: error ? 503 : 204 });
}
