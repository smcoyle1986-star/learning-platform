import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { resourceLibraryEnabledOnServer } from "./library-feature-server";
import { wholeResourceDownloaded, type Download, type ResourceActivity } from "./activity";

export async function readResourceActivity(userId: string): Promise<ResourceActivity> {
  const admin = getSupabaseAdmin();
  const [saved, history] = await Promise.all([
    readPages((from, to) => admin.from("resource_favourites").select("resource_id").eq("user_id", userId)
      .order("saved_at", { ascending: false }).order("resource_id").range(from, to)),
    readPages<Download>((from, to) => admin.from("resource_recent_downloads").select("resource_id,file_id,requested_at")
      .eq("user_id", userId).order("requested_at", { ascending: false }).order("file_id").range(from, to)),
  ]);
  return {
    saved: new Set(saved.map(row => row.resource_id)),
    downloaded: new Set(history.filter(wholeResourceDownloaded).map(row => row.resource_id)),
    history,
  };
}

async function readPages<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const size = 500;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await fetchPage(from, from + size - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < size) return rows;
  }
}

export const currentResourceActivity = cache(async () => {
  if (!resourceLibraryEnabledOnServer() || !(await cookies()).getAll().some(cookie => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name))) return null;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? readResourceActivity(user.id).catch(() => null) : null;
});
