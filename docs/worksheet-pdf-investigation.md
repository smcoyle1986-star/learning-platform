# Worksheet PDF investigation

Baseline fcb5f275385ee1e83f36b132b15ea37e18639434 corresponds to live application source 71f45d1299b8427607f81bd102243a9e36367536, deployment dpl_GUkcfuiR5PMNKz8hTh73XH7iuC9K. No production settings or data were changed.

## Evidence and remaining uncertainty

- In the signed-in production browser, a populated school-subjects tray failed to download Matching, Crossword and Question Builder PDFs. Chrome reported a failed fetch after roughly 10 seconds. The corresponding Vercel requests logged HTTP 200 streaming responses; this does not establish that the browser received a complete body. Print Cards also failed in that browser session.
- A separate clean browser successfully downloaded complete multi-page Print Cards PDFs from production with public sample material, including an 8.65 MB response. A public worksheet demo also initiated a download, but its browser integration did not expose the file for validation. The original authenticated worksheet failure remains unproven in a clean, isolated production session.
- Both exports use the shared Chromium launcher, HTML-to-PDF rendering and binary response/fetch/blob flow. Worksheet access requires authentication; basic Print Cards permits guests. Full-size image inputs differ from optimized preview images. Neither response size alone nor a generic Chromium failure is established as the cause.
- Git history shows the initial worksheet export at 650fcc5, authentication and framework changes at 9e81d97, shared serverless Chromium and tracing at da6c643, and export analytics at 373f97d. The recent crossword change c7c8daf adjusts layout, while 71f45d1 changes navigation. The worksheet export route, renderer and shared browser launcher are unchanged between 71f45d1 and the baseline. Deployment history identifies deployed revisions, but does not record successful complete browser downloads. The previous production deployment also exhibited the failure. A last proven working deployment and causal change could not be established from available records.

## Regression test

Run `node tests/worksheet-pdf-browser.mjs` from the repository root with Playwright Chromium installed (on macOS the test defaults to Google Chrome). It starts an isolated local Next server and a synthetic authentication fixture, uses public local artwork, and checks actual browser downloads for Matching and Crossword against complete response bytes, PDF signature, EOF, cross-reference and page count. If pdfinfo is available it independently opens each downloaded PDF. No production credentials or Storage are used. This verifies local download integrity only.

## Spelling resources

The Free Resources spelling catalogue exposes pre-generated PDF and Word assets through a Premium-aware Storage signed-URL route. It shares the hosting and Supabase infrastructure, but does not call the worksheet Chromium renderer. The requested customised spelling review builder could not be identified in the inspected catalogue or source. No isolated Premium account was available to test it. An exact builder URL and an authorized isolated account would enable that check.

## Release status

No application fix is proposed or deployed. Establish the failing response boundary in an authorized isolated browser session and correlate it with server response completion before changing export behavior. Staging Chromium PDF generation is intentionally disabled by existing safeguards; do not disable those safeguards for testing. Production remains untouched and persistent vocabulary learning remains disabled.
