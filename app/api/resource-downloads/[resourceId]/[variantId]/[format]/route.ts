import { NextResponse, type NextRequest } from "next/server";
import { claimAuthRateLimit } from "@/lib/auth/server-verification";
import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
import { browserGuestHash, downloadBrowserId, setDownloadBrowser } from "@/lib/free-resources/resource-catalogue/library-server";
import { getBillingAccessForUser } from "@/lib/billing/access";
import { getResource, downloadId } from "@/lib/free-resources/resource-catalogue";
import { DOWNLOAD_LINK_SECONDS, getDownloadAsset, RESOURCE_DOWNLOAD_BUCKET } from "@/lib/free-resources/resource-catalogue/download-assets";
import { minimumDownloadAudience } from "@/lib/free-resources/resource-catalogue/download-policy";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

type Allowance = { allowed: boolean; limit: number | null; remaining: number | null; resetsAt: string | null };

function reply(body: { code?: string; url?: string; allowance?: Allowance }, status = 200, browser?: string) {
  const response = NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  if (browser) setDownloadBrowser(response, browser);
  return response;
}

export async function POST(request: NextRequest, context: RouteContext<"/api/resource-downloads/[resourceId]/[variantId]/[format]">) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return reply({ code: "origin_not_allowed" }, 403);

  const { resourceId, variantId, format } = await context.params;
  if (format !== "pdf" && format !== "docx") return reply({ code: "unavailable" }, 404);

  const resource = getResource(resourceId);
  const variant = resource?.variants.find((item) => item.id === variantId);
  if (!resource || !variant) return reply({ code: "unavailable" }, 404);
  const audience = minimumDownloadAudience(resource, variantId, format);
  const asset = getDownloadAsset(downloadId(resource, variant, format));
  if (!audience || !asset) return reply({ code: "unavailable" }, 404);

  try {
    const library = resourceLibraryEnabledOnServer();
    const user = library || audience !== "guest" ? await getRequestUser(request) : null;
    if (audience !== "guest") {
      if (!user) return reply({ code: "sign_in_required" }, 401);
      if (audience === "premium" && !(await getBillingAccessForUser(getSupabaseAdmin(), user.id)).isPremium) {
        return reply({ code: "premium_required" }, 403);
      }
    }

    const browser = library && !user ? downloadBrowserId(request) : undefined;
    if (library) {
      const network = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim();
      const checks = [claimAuthRateLimit({
        action: "resource_download_subject",
        subjects: [user ? `user:${user.id}` : `browser:${browser}`],
        maxRequests: 90, windowSeconds: 60,
      })];
      if (!user && network) checks.push(claimAuthRateLimit({
        action: "resource_download_network", subjects: [network], maxRequests: 300, windowSeconds: 60,
      }));
      if (!(await Promise.all(checks)).every(Boolean)) return reply({ code: "too_many_requests" }, 429, browser);
    }

    const admin = getSupabaseAdmin();
    const { data, error } = await admin.storage.from(RESOURCE_DOWNLOAD_BUCKET)
      .createSignedUrl(asset.objectKey, DOWNLOAD_LINK_SECONDS, { download: asset.filename });

    if (error || !data?.signedUrl) {
      console.error("Catalogue download signing failed", { status: error && "statusCode" in error ? error.statusCode : undefined });
      return reply({ code: "temporarily_unavailable" }, 503);
    }
    if (!library) return reply({ url: data.signedUrl });

    // Never expose a prepared link until the transaction has admitted the download.
    // Preparing it first avoids charging the allowance when Storage signing fails.
    const { data: recorded, error: recordError } = await admin.rpc("record_resource_download", {
      p_user_id: user?.id ?? null,
      p_guest_hash: browser ? browserGuestHash(browser) : null,
      p_resource_id: resource.id,
      p_file_id: downloadId(resource, variant, format),
    });
    if (recordError || !recorded) throw recordError ?? new Error("Download could not be recorded");
    const allowance = recorded as Allowance;
    return allowance.allowed
      ? reply({ url: data.signedUrl, allowance }, 200, browser)
      : reply({ code: "guest_limit", allowance }, 429, browser);
  } catch (error) {
    // The shared bearer-token helper throws for an invalid or expired token.
    if (error && typeof error === "object" && "status" in error && (error.status === 401 || error.status === 403)) {
      return reply({ code: "sign_in_required" }, 401);
    }
    console.error("Catalogue download request failed");
    return reply({ code: "temporarily_unavailable" }, 503);
  }
}
