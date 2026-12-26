// Run with: node --import tsx tests/worksheet-crossword-layout.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { buildWorksheetDocumentHtml } from "../lib/worksheets/export.ts";
import { buildWorksheetDraft } from "../lib/worksheets/types.ts";

const words = ["swimming class","French","computer class","social studies","Spanish","Chinese","geography","German","Korean","history","math","science","physical education","music","art","biology","chemistry","algebra","literature","economics","drama","engineering","astronomy","statistics"];
const image = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="lightblue"/></svg>');
const cards = words.map((word, index) => ({ id: String(index), word, image }));
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined);
const browser = await chromium.launch({ headless: true, executablePath });
let cases = 0;
try {
  const page = await browser.newPage({ viewport: { width: 860, height: 1218 } });
  for (const count of [4, 8, 12, 24]) for (const clueMode of ["image", "both", "text"]) {
    for (const difficulty of ["easy", "medium", "hard"]) for (const seed of [1, 2, 7, 42]) {
      const draft = { ...buildWorksheetDraft("crossword"), difficulty, clueMode, shuffleSeed: seed };
      const html = buildWorksheetDocumentHtml(cards.slice(0, count), draft, { includeTeacherCopy: false, previewMode: true });
      await page.emulateMedia({ media: "screen" });
      await page.setContent(html);
      const measure = () => page.evaluate(`(() => {
        const page = document.querySelector(".worksheet-page").getBoundingClientRect();
        const panel = document.querySelector(".crossword-panel").getBoundingClientRect();
        const clues = document.querySelector(".clue-grid").getBoundingClientRect();
        const cells = [...document.querySelectorAll(".cw-cell:not(.cw-empty)")].map(e => e.getBoundingClientRect());
        const images = [...document.querySelectorAll(".clue-image-wrap")].map(e => e.getBoundingClientRect().width);
        const footer = document.querySelector(".worksheet-footer").getBoundingClientRect();
        return { pageHeight: page.height, panelBottom: panel.bottom-page.top, cellBottom: Math.max(...cells.map(r=>r.bottom))-page.top, clueTop: clues.top-page.top, footerBottom: footer.bottom-page.top, cellWidth: cells[0]?.width, images };
      })()`);
      const screen = await measure();
      await page.emulateMedia({ media: "print" });
      await page.setViewportSize({ width: 1200, height: 1700 });
      const print = await measure();
      const label = JSON.stringify({ count, clueMode, difficulty, seed, screen, print });
      for (const result of [screen, print]) {
        assert.ok(result.cellBottom <= result.clueTop + 1, label);
        assert.ok(result.panelBottom <= result.clueTop + 1, label);
        assert.ok(result.footerBottom <= result.pageHeight + 1, label);
        assert.ok(result.cellWidth >= 10, label);
        assert.ok(result.images.every(width => width >= 79), label);
      }
      assert.ok(Math.abs(screen.cellWidth - print.cellWidth) < 1, label);
      await page.setViewportSize({ width: 860, height: 1218 });
      cases++;
    }
  }
  console.log(`PASS ${cases} crossword layouts in screen and print media`);
} finally { await browser.close(); }
