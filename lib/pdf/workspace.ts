import { existsSync } from "node:fs";
import { mkdtemp, rm, statfs } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type BrowserContext } from "playwright";
import serverlessChromium from "@sparticuz/chromium";

export class PdfRenderUnavailable extends Error {
  constructor() {
    super("PDF export is temporarily unavailable. Please try again shortly.");
    this.name = "PdfRenderUnavailable";
  }
}

// Limits apply to this Node process only. Other instances can share temporary storage.
const MAX_ACTIVE = 2;
const MIN_FREE_BYTES = 128 * 1024 * 1024;
let active = 0;

export async function withPdfWorkspace<T>(render: (context: BrowserContext) => Promise<T>): Promise<T> {
  // Chromium is outside the Node staging egress guard.
  if (process.env.CLASSENDO_ENV === "staging" || active >= MAX_ACTIVE) {
    throw new PdfRenderUnavailable();
  }
  active++;
  let workspace: string | undefined;
  let context: BrowserContext | undefined;
  try {
    const space = await statfs(tmpdir());
    if (Number(space.bavail) * Number(space.bsize) < MIN_FREE_BYTES) throw new PdfRenderUnavailable();
    workspace = await mkdtemp(join(tmpdir(), "classendo-pdf-"));
    const local = [
      process.env.PLAYWRIGHT_CHROMIUM_PATH,
      process.env.CHROME_PATH,
      process.env.GOOGLE_CHROME_BIN,
      ...(process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"] : []),
    ].find((path) => path && existsSync(path));
    const executablePath = local ?? (process.platform === "linux" ? await serverlessChromium.executablePath() : chromium.executablePath());
    context = await chromium.launchPersistentContext(join(workspace, "profile"), {
      executablePath,
      headless: true,
      args: local || process.platform !== "linux" ? ["--no-sandbox", "--disable-setuid-sandbox"] : serverlessChromium.args,
      env: { ...process.env, TMPDIR: workspace, TMP: workspace, TEMP: workspace },
    });
    return await render(context);
  } catch (error) {
    if (error instanceof PdfRenderUnavailable) throw error;
    // Browser errors can include private image URLs.
    throw new PdfRenderUnavailable();
  } finally {
    try {
      if (context) await context.close().catch(() => undefined);
      if (workspace) await rm(workspace, { recursive: true, force: true, maxRetries: 3 }).catch(() => {
        console.error("PDF workspace cleanup failed");
      });
    } finally {
      active--;
    }
  }
}

