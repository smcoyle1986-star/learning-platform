import { optimisePrintImages, restorePrintImages } from "@/lib/pdf/print-image";
import { LessonCard } from "@/lib/lessons/types";
import { withPdfWorkspace } from "@/lib/pdf/workspace";
import { buildWorksheetPreviewHtml } from "@/lib/worksheets/export";
import { WorksheetDraft } from "@/lib/worksheets/types";

function escapeFileName(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "worksheet"
  );
}

async function renderHtmlToPdfBuffer(html: string, landscape: boolean) {
  return withPdfWorkspace(async (context) => {
    const page = await context.newPage();
    await page.setViewportSize(landscape ? { width: 1123, height: 794 } : { width: 794, height: 1123 });

    await page.setContent(html, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const selection = await optimisePrintImages(page);
    await page.waitForTimeout(200);

    const pdfOptions = {
      format: "A4" as const,
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    };
    const optimized = await page.pdf(pdfOptions);
    // Chromium can encode large transparent WebP images much less efficiently.
    // Compare the actual PDFs for 1024px candidates before returning one.
    if (!selection.hasLargeVariant) return optimized;
    await restorePrintImages(page, selection.originals);
    const original = await page.pdf(pdfOptions);
    return optimized.length < original.length ? optimized : original;
  });
}

export async function createWorksheetPdfBuffer(
  cards: LessonCard[],
  draft: WorksheetDraft,
  options: { includeTeacherCopy?: boolean } = {}
) {
  const html = await buildWorksheetPreviewHtml(cards, draft, {
    includeTeacherCopy: options.includeTeacherCopy ?? false,
    previewMode: false,
  });

  return renderHtmlToPdfBuffer(html, draft.type === "bullseye");
}

export function buildWorksheetPdfFileName(title: string) {
  return `${escapeFileName(title)}.pdf`;
}
