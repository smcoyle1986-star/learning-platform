import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizeLesson } from "@/lib/lessons/repository";
import type { BillingAccessSnapshot } from "@/lib/billing/types";
import type { LessonCard, LessonRecord } from "@/lib/lessons/types";

type VocabImageRow = {
  noun_id?: string | null;
  lemma?: string | null;
  category?: string | null;
  image_path?: string | null;
  is_default?: boolean | null;
  is_premium?: boolean | null;
};

type RawCard = {
  id: string;
  lesson_set_id: string;
  front: string | null;
  back: string | null;
  creator_image_id: string | null;
  content_type: string | null;
  position: number | null;
  basic_back_override: string | null;
};

const CARD_QUERY_PAGE_SIZE = 1000;

/** Keep encoded PostgREST filters well below common proxy URL limits. */
export function chunkImagePaths(paths: string[], maxEncodedLength = 1800) {
  const chunks: string[][] = [];
  let batch: string[] = [];
  let size = 0;
  for (const path of paths) {
    const length = encodeURIComponent(path).length + 6;
    if (length > maxEncodedLength) throw new Error("An image path is too long to check safely.");
    if (size + length > maxEncodedLength) { chunks.push(batch); batch = []; size = 0; }
    batch.push(path); size += length;
  }
  if (batch.length) chunks.push(batch);
  return chunks;
}


async function loadAllOwnedCards(
  supabase: SupabaseClient,
  lessonIds: string[],
) {
  const cards: RawCard[] = [];

  // Bound URL size even when a teacher has hundreds or thousands of lessons.
  for (let start = 0; start < lessonIds.length; start += 50) {
    const ids = lessonIds.slice(start, start + 50);
    for (let from = 0; ; from += CARD_QUERY_PAGE_SIZE) {
      const { data, error } = await supabase
        .from("cards")
        .select("id,lesson_set_id,front,back,creator_image_id,content_type,position,basic_back_override")
        .in("lesson_set_id", ids)
        .order("lesson_set_id", { ascending: true })
        .order("position", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + CARD_QUERY_PAGE_SIZE - 1);
      if (error) throw error;
      const page = (data ?? []) as RawCard[];
      cards.push(...page);
      if (page.length < CARD_QUERY_PAGE_SIZE) break;
    }
  }

  return cards;
}

function matchesImagePath(stored: string | null, path: string | null | undefined) {
  if (!stored || !path) return false;
  const cleanStored = decodeURIComponent(stored.split("?")[0]).replace(/^\/+/, "");
  const cleanPath = decodeURIComponent(path).replace(/^\/+/, "");
  return cleanStored === cleanPath || cleanStored.endsWith(`/${cleanPath}`);
}

function findPremiumVariant(card: RawCard, images: VocabImageRow[]) {
  return images.find((image) => image.is_premium && matchesImagePath(card.back, image.image_path)) ?? null;
}

function findFreeVariant(premium: VocabImageRow, images: VocabImageRow[]) {
  const candidates = images.filter((image) => {
    if (image.is_premium || !image.image_path) return false;
    if (premium.noun_id) return image.noun_id === premium.noun_id;
    return image.category === premium.category && image.lemma === premium.lemma;
  });
  return candidates.sort((left, right) => Number(Boolean(right.is_default)) - Number(Boolean(left.is_default)))[0] ?? null;
}

function publicImageUrl(supabase: SupabaseClient, imagePath: string) {
  return imagePath.startsWith("http")
    ? imagePath
    : supabase.storage.from("vocab-images").getPublicUrl(imagePath).data.publicUrl;
}

async function loadOwnedSetsAndImages(supabase: SupabaseClient, userId: string, requestedLessonIds?: string[]) {
  const sets: Array<Record<string, unknown>> = [];
  for (let from = 0; ; from += CARD_QUERY_PAGE_SIZE) {
    let setsQuery = supabase
      .from("lesson_sets")
      .select("id,name,created_at,last_used,is_public,use_count,basic_active,basic_locked_at,is_favorite,archived_at")
      .eq("user_id", userId);
    if (requestedLessonIds) setsQuery = setsQuery.in("id", requestedLessonIds);
    const { data, error } = await setsQuery.order("last_used", { ascending: false }).order("id", { ascending: true }).range(from, from + CARD_QUERY_PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []) as Array<Record<string, unknown>>;
    sets.push(...page);
    if (page.length < CARD_QUERY_PAGE_SIZE) break;
  }

  const lessonIds = (sets ?? []).map((row) => String(row.id));
  if (!lessonIds.length) return { sets: [], cards: [] as RawCard[], images: [] as VocabImageRow[] };
  const cards = await loadAllOwnedCards(supabase, lessonIds);
  let images: VocabImageRow[] = [];
  if (!requestedLessonIds) {
    for (let from = 0; ; from += CARD_QUERY_PAGE_SIZE) {
      const result = await supabase.from("vocab_images").select("noun_id,lemma,category,image_path,is_default,is_premium").order("id", { ascending: true }).range(from, from + CARD_QUERY_PAGE_SIZE - 1);
      if (result.error) throw result.error;
      const page = (result.data ?? []) as VocabImageRow[];
      images.push(...page);
      if (page.length < CARD_QUERY_PAGE_SIZE) break;
    }
  } else {
    // A dashboard page only needs image variants referenced by its visible sets.
    const paths = Array.from(new Set(cards.flatMap((card) => {
      if (!card.back) return [];
      const raw = String(card.back).split("?")[0];
      let pathname = raw;
      try { pathname = new URL(raw).pathname; } catch { /* Stored paths are not absolute URLs. */ }
      return [raw.replace(/^\/+/, ""), decodeURIComponent(pathname).replace(/^\/+/, "")];
    })));
    if (paths.length) {
      for (const batch of chunkImagePaths(paths)) {
        const referenced = await supabase.from("vocab_images").select("noun_id,lemma,category,image_path,is_default,is_premium").in("image_path", batch);
        if (referenced.error) throw referenced.error;
        images.push(...((referenced.data ?? []) as VocabImageRow[]));
      }
      const nounIds = Array.from(new Set(images.map((image) => image.noun_id).filter((id): id is string => Boolean(id))));
      if (nounIds.length) {
        const seen = new Set(images.map((image) => image.image_path));
        for (let start = 0; start < nounIds.length; start += 50) {
          const variants = await supabase.from("vocab_images").select("noun_id,lemma,category,image_path,is_default,is_premium").in("noun_id", nounIds.slice(start, start + 50));
          if (variants.error) throw variants.error;
          for (const image of (variants.data ?? []) as VocabImageRow[]) {
            if (image.image_path && !seen.has(image.image_path)) { images.push(image); seen.add(image.image_path); }
          }
        }
      }
      if (images.some((image) => image.is_premium && !image.noun_id)) {
        const fallback = await supabase.from("vocab_images").select("noun_id,lemma,category,image_path,is_default,is_premium");
        if (fallback.error) throw fallback.error;
        images = (fallback.data ?? []) as VocabImageRow[];
      }
    }
  }
  return { sets: sets ?? [], cards, images };
}

export async function loadLessonSetsWithAccess(
  supabase: SupabaseClient,
  userId: string,
  access: BillingAccessSnapshot,
  lessonIds?: string[],
): Promise<LessonRecord[]> {
  const loaded = await loadOwnedSetsAndImages(supabase, userId, lessonIds);
  const cardsBySet = new Map<string, RawCard[]>();
  for (const card of loaded.cards) {
    const key = String(card.lesson_set_id);
    cardsBySet.set(key, [...(cardsBySet.get(key) ?? []), card]);
  }

  return loaded.sets.map((set) => {
    const rawCards = cardsBySet.get(String(set.id)) ?? [];
    let containsPremiumImages = false;
    let basicConversionAvailable = true;
    let premiumImagesNeedConversion = false;

    const cards: LessonCard[] = rawCards.map((card) => {
      const premiumVariant = findPremiumVariant(card, loaded.images);
      const containsPremium = Boolean(card.creator_image_id || premiumVariant);
      const freeVariant = premiumVariant ? findFreeVariant(premiumVariant, loaded.images) : null;
      containsPremiumImages ||= containsPremium;
      if (card.creator_image_id || (premiumVariant && !freeVariant)) basicConversionAvailable = false;
      if (containsPremium && !card.basic_back_override) premiumImagesNeedConversion = true;

      const effectiveBack = !access.isPremium && containsPremium
        ? card.basic_back_override ?? null
        : card.back;

      return {
        id: String(card.id),
        word: String(card.front ?? ""),
        image: effectiveBack,
        back: effectiveBack,
        creator_image_id: access.isPremium ? card.creator_image_id : null,
        position: card.position ?? 0,
        type: card.content_type ?? undefined,
      };
    });

    const lockReasons: LessonRecord["lockReasons"] = [];
    if (!access.isPremium && !Boolean(set.basic_active)) lockReasons.push("set_limit");
    if (!access.isPremium && containsPremiumImages && premiumImagesNeedConversion) lockReasons.push("premium_images");

    return normalizeLesson({
      ...set,
      cards,
      basicActive: Boolean(set.basic_active),
      containsPremiumImages,
      basicVersionAvailable: containsPremiumImages && !premiumImagesNeedConversion,
      basicConversionAvailable: containsPremiumImages && basicConversionAvailable,
      lockReasons,
      isLocked: lockReasons.length > 0,
    });
  });
}

export async function convertLessonSetToBasic(
  supabase: SupabaseClient,
  userId: string,
  lessonSetId: string,
) {
  const loaded = await loadOwnedSetsAndImages(supabase, userId);
  const ownedSet = loaded.sets.find((set) => String(set.id) === lessonSetId);
  if (!ownedSet) throw new Error("Lesson set not found.");

  const cards = loaded.cards.filter((card) => String(card.lesson_set_id) === lessonSetId);
  const updates: Array<{ id: string; basic_back_override: string; basic_converted_at: string }> = [];
  for (const card of cards) {
    if (card.creator_image_id) {
      throw new Error("Creator images cannot be converted automatically. Upgrade to Premium to use this set.");
    }
    const premiumVariant = findPremiumVariant(card, loaded.images);
    if (!premiumVariant) continue;
    const freeVariant = findFreeVariant(premiumVariant, loaded.images);
    if (!freeVariant?.image_path) {
      throw new Error(`No free Image 1 version is available for ${card.front || "one of these cards"}.`);
    }
    updates.push({
      id: String(card.id),
      basic_back_override: publicImageUrl(supabase, freeVariant.image_path),
      basic_converted_at: new Date().toISOString(),
    });
  }

  for (const update of updates) {
    const { error } = await supabase
      .from("cards")
      .update({
        basic_back_override: update.basic_back_override,
        basic_converted_at: update.basic_converted_at,
      })
      .eq("id", update.id)
      .eq("lesson_set_id", lessonSetId);
    if (error) throw error;
  }
  return { convertedCards: updates.length };
}
