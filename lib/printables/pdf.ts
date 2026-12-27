import { optimisePrintImages, restorePrintImages } from "@/lib/pdf/print-image";
import { withPdfWorkspace } from "@/lib/pdf/workspace";
import { buildPrintableHtml } from "@/lib/printables/export";
import { PrintableBuildOptions } from "@/lib/printables/types";

async function renderHtmlToPdfBuffer(html: string) {
  return withPdfWorkspace(async (context) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1056, height: 816 });
    await page.setContent(html, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const selection = await optimisePrintImages(page);
    await page.waitForTimeout(200);

    const pdfOptions = {
      format: "letter" as const,
      landscape: true,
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

export async function createPrintablePdfBuffer(opts: PrintableBuildOptions) {
  const html = buildPrintableHtml(opts);
  return renderHtmlToPdfBuffer(html);
}
