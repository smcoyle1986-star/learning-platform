import type { Page } from "playwright";
import { getStaticVocabularyImageUrl } from "@/lib/images/storage";

export type PrintImageVariant = { url: string; maxSide: number };
export type PrintImageSource = { original: string; variants: PrintImageVariant[] };
export type PrintDimensions = { width: number; height: number };

/** CSS pixels are 1/96 inch in Chromium print. Account for object-fit cropping. */
export function selectPrintImage(
  source: PrintImageSource,
  box: PrintDimensions,
  original: PrintDimensions,
  fit: string,
  dpi = 300,
) {
  if (![box.width, box.height, original.width, original.height, dpi].every(n => Number.isFinite(n) && n > 0)) return source.original;
  const scale = fit === "cover"
    ? Math.max(box.width / original.width, box.height / original.height)
    : Math.min(box.width / original.width, box.height / original.height);
  const required = Math.max(original.width, original.height) * scale * dpi / 96;
  return [...source.variants].sort((a, b) => a.maxSide - b.maxSide)
    .find(v => v.maxSide >= required && v.maxSide < Math.max(original.width, original.height))?.url ?? source.original;
}

/** V4 adapter. Only the configured public bucket is eligible. Signed URLs remain untouched. */
export function publicV4PrintSource(original: string): PrintImageSource {
  const fallback = { original, variants: [] };
  try {
    const url = new URL(original);
    const configured = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    if (url.origin !== configured.origin || url.search || url.hash ||
        !url.pathname.startsWith("/storage/v1/object/public/vocab-images/") ||
        /\/(derived|fixtures|phonics)\//i.test(url.pathname)) return fallback;
    const variants = [480, 1024].flatMap(maxSide => {
      const variant = getStaticVocabularyImageUrl(original, maxSide);
      return variant ? [{ url: variant, maxSide }] : [];
    });
    return { original, variants };
  } catch {
    return fallback;
  }
}

/** Measure the actual print layout. Decode candidates before replacing the original. */
export async function optimisePrintImages(page: Page) {
  const images = await page.locator("img").evaluateAll(elements => elements.map(element => {
    const img = element as HTMLImageElement;
    const rect = img.getBoundingClientRect();
    return {
      src: img.currentSrc || img.src, width: rect.width, height: rect.height,
      naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
      fit: getComputedStyle(img).objectFit,
    };
  }));
  const sources = images.map(img => publicV4PrintSource(img.src));
  const candidates = images.map((img, index) => selectPrintImage(
    sources[index],
    img,
    { width: img.naturalWidth, height: img.naturalHeight },
    img.fit,
  ));
  const changed = await page.locator("img").evaluateAll(async (elements, urls) => {
    const changed: number[] = [];
    await Promise.all(elements.map(async (element, index) => {
      const img = element as HTMLImageElement;
      const url = urls[index];
      if (!url || url === (img.currentSrc || img.src)) return;
      const probe = new Image();
      probe.src = url;
      try {
        await Promise.race([
          probe.decode(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Image timeout")), 5000)),
        ]);
        if (probe.naturalWidth && probe.naturalHeight) {
          img.src = url;
          changed.push(index);
          await img.decode().catch(() => undefined);
        }
      } catch {
        // Keep the authorised original when the derivative is unavailable.
      }
    }));
    return changed;
  }, candidates);
  return {
    hasLargeVariant: changed.some(index => sources[index].variants.some(variant => variant.url === candidates[index] && variant.maxSide > 480)),
    originals: changed.map(index => ({ index, src: images[index].src })),
  };
}

export async function restorePrintImages(page: Page, originals: { index: number; src: string }[]) {
  await page.locator("img").evaluateAll(async (elements, sources) => {
    await Promise.all(sources.map(async ({ index, src }) => {
      const img = elements[index] as HTMLImageElement;
      img.src = src;
      await img.decode().catch(() => undefined);
    }));
  }, originals);
}
