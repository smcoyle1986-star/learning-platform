/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { getBillingAccessForUser } from "@/lib/billing/access";
import { normalizeLesson } from "@/lib/lessons/repository";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
const privateJson = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
const allowedSizes = new Set([12, 24, 36]);
const filters = ["all", "favorites", "public", "private", "locked", "archive"] as const;
type Filter = typeof filters[number];
type LessonPageMetadata = {
  lesson_id: string;
  card_count: number | null;
  contains_premium_images: boolean;
  basic_conversion_available: boolean;
  basic_version_available: boolean;
  premium_images_need_conversion: boolean;
};
export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
    const params = request.nextUrl.searchParams;
    const page = Math.min(1000000, Math.max(1, Math.floor(Number(params.get("page")) || 1)));
    const pageSize = allowedSizes.has(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 12;
    const search = (params.get("search") ?? "").trim().toLocaleLowerCase();
    const filter = filters.includes(params.get("filter") as Filter) ? params.get("filter") as Filter : "all";
    const sort = params.get("sort") ?? "recent";
    const db = getSupabaseAdmin();
    const access = await getBillingAccessForUser(db, user.id);
    const scope = params.get("scope") ?? "all";
    const folderId = params.get("folderId");
    if (!["all","unfiled","folder","favorites","recent"].includes(scope) ||
      scope === "folder" && (!folderId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(folderId))) {
      return NextResponse.json({ error: "Invalid lesson scope." }, { status: 400 });
    }
    const [pageResult, countsResult] = await Promise.all([
      db.rpc("dashboard_scoped_lessons", { p_user_id: user.id, p_scope: scope, p_folder_id: folderId,
        p_search: search, p_filter: filter, p_sort: sort, p_page: page, p_size: pageSize }),
      db.rpc("dashboard_lesson_library_counts", { p_user_id: user.id, p_include_locked: !access.isPremium }),
    ]);
    if (pageResult.error) throw pageResult.error;
    if (countsResult.error) throw countsResult.error;
    const rows = (pageResult.data?.items ?? []) as Record<string, any>[];
    const total = Number(pageResult.data?.total ?? 0);
    const counts = (countsResult.data ?? {}) as Partial<Record<Filter, number>>;
    const countByFilter: Record<Filter, number> = {
      all: Number(counts.all ?? 0), favorites: Number(counts.favorites ?? 0),
      public: Number(counts.public ?? 0), private: Number(counts.private ?? 0),
      locked: Number(counts.locked ?? 0), archive: Number(counts.archive ?? 0),
    };
    const ids = rows.map((row) => String(row.id));
    // Both lookups depend only on the page IDs and can run concurrently.
    const [metadataResult, assignments] = await Promise.all([
      ids.length
        ? db.rpc("dashboard_lesson_page_metadata", {
            p_user_id: user.id, p_lesson_ids: ids, p_include_card_count: true,
          })
        : Promise.resolve({ data: [] as LessonPageMetadata[], error: null }),
      ids.length
        ? db.from("lesson_folder_assignments").select("lesson_id,folder_id,lesson_folders(name)")
            .eq("user_id", user.id).in("lesson_id", ids)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (metadataResult.error) throw metadataResult.error;
    const metadataById = new Map(
      ((metadataResult.data ?? []) as LessonPageMetadata[]).map((metadata) => [String(metadata.lesson_id), metadata]),
    );
    if (assignments.error) throw assignments.error;
    const foldersByLesson = new Map((assignments.data ?? []).map((a) => [a.lesson_id, a]));
    const items = rows.map((row) => {
      const metadata = metadataById.get(String(row.id));
      const containsPremiumImages = Boolean(metadata?.contains_premium_images);
      const premiumImagesNeedConversion = Boolean(metadata?.premium_images_need_conversion);
      const lockReasons: Array<"set_limit" | "premium_images"> = [];
      if (!access.isPremium && !Boolean(row.basic_active)) lockReasons.push("set_limit");
      if (!access.isPremium && premiumImagesNeedConversion) lockReasons.push("premium_images");
      const cardCount = Number(metadata?.card_count ?? 0);
      return {
        ...normalizeLesson({
          ...row,
          cards: [],
          contains_premium_images: containsPremiumImages,
          basic_conversion_available: Boolean(metadata?.basic_conversion_available),
          basic_version_available: Boolean(metadata?.basic_version_available),
          is_locked: lockReasons.length > 0,
          lockReasons,
        }),
        cardCount,
        folderId: foldersByLesson.get(String(row.id))?.folder_id ?? null,
        folderName: (foldersByLesson.get(String(row.id))?.lesson_folders as unknown as { name: string } | null)?.name ?? null,
      };
    });
    return privateJson({ items, total, counts: countByFilter, page, pageSize });
  } catch (error) {
    console.error("Dashboard lessons query failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load lessons." }, { status: 500 });
  }
}

