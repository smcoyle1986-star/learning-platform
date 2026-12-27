// Local synthetic fixtures only. Run with node --import tsx scripts/benchmark-worksheet-pdf.mts OUTPUT_DIRECTORY.
import { mkdir, writeFile } from "node:fs/promises";
import { statfs } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { withPdfWorkspace } from "../lib/pdf/workspace";
import { optimisePrintImages, restorePrintImages } from "../lib/pdf/print-image";
import { buildWorksheetPreviewHtml } from "../lib/worksheets/export";
import { DEFAULT_WORKSHEET_DRAFT, WORKSHEET_TYPES } from "../lib/worksheets/types";
import { buildPrintableHtml } from "../lib/printables/export";

const output = process.argv[2];
if (!output) throw new Error("Provide an output directory");
await mkdir(output, { recursive: true });
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://synthetic.supabase.co";
const assets = new Map<string, Buffer>();
const cards: { id: string; word: string; image: string }[] = [];
for (let i = 0; i < 12; i++) {
  const size = 1400;
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = (y * size + x) * 4;
    pixels[n] = (x + i * 19) % 256;
    pixels[n + 1] = (y + i * 31) % 256;
    pixels[n + 2] = ((x ^ y) + i * 11) % 256;
    pixels[n + 3] = x > 80 && y > 80 && x < size - 80 && y < size - 80 ? 255 : 0;
  }
  const image = await sharp(pixels, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
  const root = "https://synthetic.supabase.co/storage/v1/object/public/vocab-images/";
  assets.set(root + `test-${i}.png`, image);
  for (const width of [480, 1024]) {
    assets.set(root + `derived/v4/test-${i}-${width}.webp`, await sharp(image).resize(width, width, { fit: "inside", withoutEnlargement: true }).webp({ quality: width === 1024 ? 82 : 76, alphaQuality: 100 }).toBuffer());
  }
  cards.push({ id: String(i), word: ["apple", "bread", "carrot", "dinner", "egg", "fish", "grape", "honey", "ice", "juice", "kiwi", "lemon"][i], image: root + `test-${i}.png` });
}
const results: object[] = [];
async function free() {
  const s = await statfs(tmpdir());
  return Number(s.bavail) * Number(s.bsize);
}
async function measure(name: string, html: string, landscape: boolean, save: boolean, letter = false) {
  for (const optimized of [false, true]) {
    const before = await free();
    const start = performance.now();
    const pdf = await withPdfWorkspace(async context => {
      await context.route("https://synthetic.supabase.co/**", async route => {
        const body = assets.get(route.request().url());
        await route.fulfill(body ? { body, contentType: route.request().url().endsWith(".png") ? "image/png" : "image/webp" } : { status: 404 });
      });
      const page = await context.newPage();
      await page.setViewportSize(landscape ? { width: 1123, height: 794 } : { width: 794, height: 1123 });
      await page.emulateMedia({ media: "print" });
      await page.setContent(html, { waitUntil: "load" });
      const selection = optimized ? await optimisePrintImages(page) : null;
      const during = await free();
      const result = await page.pdf({ format: letter ? "letter" : "A4", landscape, printBackground: true, preferCSSPageSize: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
      let chosen = result;
      if (selection?.hasLargeVariant) {
        await restorePrintImages(page, selection.originals);
        const original = await page.pdf({ format: letter ? "letter" : "A4", landscape, printBackground: true, preferCSSPageSize: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
        if (original.length < chosen.length) chosen = original;
      }
      results.push({ name, optimized, bytes: chosen.length, elapsedMs: Math.round(performance.now() - start), freeBefore: before, freeDuring: during });
      return chosen;
    });
    if (save) await writeFile(join(output, `${name}-${optimized ? "after" : "before"}.pdf`), pdf);
  }
}
for (const type of WORKSHEET_TYPES) {
  const draft = { ...DEFAULT_WORKSHEET_DRAFT, type: type.id, title: "Synthetic vocabulary" };
  const html = await buildWorksheetPreviewHtml(cards, draft);
  await measure(type.id, html, type.id === "bullseye", ["matching", "crossword"].includes(type.id));
}
for (const per of [1, 2, 4, 8]) {
  const pages = Array.from({ length: Math.ceil(cards.length / per) }, (_, index) => cards.slice(index * per, (index + 1) * per));
  const html = buildPrintableHtml({ pages, contentOption: "picture+word", inkSaving: false, siteHeaderHtml: "" });
  await measure(`cards-${per}`, html, true, per === 4, true);
}
await writeFile(join(output, "measurements.json"), JSON.stringify(results, null, 2));
