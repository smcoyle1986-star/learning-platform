import { NextRequest, NextResponse } from "next/server";
import { getResource } from "@/lib/free-resources/resource-catalogue";
import { setResourceJourney } from "@/lib/free-resources/resource-catalogue/library-server";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";

export async function GET(request: NextRequest) {
  if (!resourceLibraryEnabledOnServer()) return new Response(null, { status: 404 });
  const { searchParams } = request.nextUrl;
  const resource = getResource(searchParams.get("resource") ?? "");
  const to = searchParams.get("to");
  if (!resource || (to !== "signup" && to !== "login" && to !== "upgrade")) return new Response(null, { status: 404 });

  const destination = new URL(`/${to}`, request.nextUrl.origin);
  if (to !== "upgrade") destination.searchParams.set("next", resource.path);
  const response = NextResponse.redirect(destination, { headers: { "Cache-Control": "private, no-store" } });
  if (to !== "login") setResourceJourney(response, to, resource.id);
  return response;
}
