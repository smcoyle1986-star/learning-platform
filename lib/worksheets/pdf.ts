import { LessonCard } from "@/lib/lessons/types";
import { launchPdfBrowser } from "@/lib/pdf/browser";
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

type PdfStage = "html" | "launch" | "content" | "network" | "print" | "close";
type PdfStageObserver = (stage: PdfStage, milliseconds: number, failed: boolean) => void;

async function measure<T>(stage: PdfStage, observer: PdfStageObserver | undefined, run: () => Promise<T>): Promise<T> {
  const start = performance.now();
  let failed = true;
  try {
    const result = await run();
    failed = false;
    return result;
  } finally {
    observer?.(stage, Math.round(performance.now() - start), failed);
  }
}

async function renderHtmlToPdfBuffer(html: string, landscape: boolean, observer?: PdfStageObserver) {
  const browser = await measure("launch", observer, () => launchPdfBrowser());

  try {
    const page = await browser.newPage({
      viewport: landscape
        ? { width: 1600, height: 1000 }
        : { width: 1200, height: 1700 },
    });

    await measure("content", observer, () => page.setContent(html, { waitUntil: "load" }));
    await page.emulateMedia({ media: "print" });
    await measure("network", observer, () => page.waitForLoadState("networkidle")).catch(() => undefined);
    await page.waitForTimeout(200);

    return await measure("print", observer, () => page.pdf({
      format: "A4",
      landscape,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    }));
  } finally {
    await measure("close", observer, () => browser.close());
  }
}

export async function createWorksheetPdfBuffer(
  cards: LessonCard[],
  draft: WorksheetDraft,
  options: { includeTeacherCopy?: boolean; observeStage?: PdfStageObserver } = {}
) {
  const html = await measure("html", options.observeStage, () => buildWorksheetPreviewHtml(cards, draft, {
    includeTeacherCopy: options.includeTeacherCopy ?? false,
    previewMode: false,
  }));

  return renderHtmlToPdfBuffer(html, draft.type === "bullseye", options.observeStage);
}

export function buildWorksheetPdfFileName(title: string) {
  return `${escapeFileName(title)}.pdf`;
}
