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
    await page.waitForTimeout(200);

    return await page.pdf({
      format: "A4",
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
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
