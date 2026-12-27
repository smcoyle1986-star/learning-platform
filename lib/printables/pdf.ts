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
    await page.waitForTimeout(200);

    return await page.pdf({
      format: "letter",
      landscape: true,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
  });
}

export async function createPrintablePdfBuffer(opts: PrintableBuildOptions) {
  const html = buildPrintableHtml(opts);
  return renderHtmlToPdfBuffer(html);
}
