# Worksheets and Printables staging verification

Candidate `71f45d1299b8427607f81bd102243a9e36367536` is READY as `dpl_BBY4cUcmrhrhh4txwtrkz7WifyPq` at https://staging.classendo.com. Production remains `dpl_EjLvnatDrRx7SyEoajAWcBj1KeTY`, source `ce0e5a9d159f57ef8def6d490cddfa3dd1c69ed1`. No production deployment or database migration was made.

## Changes

- `c7c8daf` fits the crossword grid to the space remaining after the heading and actual clue layout. The existing clue image size is retained.
- `71f45d1` opens Worksheets and Print Cards through client navigation after the authorised lesson request, refreshes creator images asynchronously with a guard against overwriting edited trays, and shows pending feedback. Worksheet preview generation is deferred until after the editor can paint.

## Verification

Local Chromium reproduced overlap in 9 of 11 seeded school-subject layouts before the fix. The focused regression passed 144 combinations of card counts, clue modes, difficulty and seed in screen and print media, checking grid, clue and page boundaries. The staging editor and a crossword were visually checked with the existing signed-in tray. The exact school-subject lesson was tested with synthetic cards locally.

Authenticated synthetic local browser navigation measurements, in milliseconds, from the lesson action to URL, interface, and preview respectively. Worksheet preview timing includes selecting Crossword. These are individual development-server runs, not production latency measurements.

| Tool | Before | After |
| --- | --- | --- |
| Worksheets, first run | 169 / 281 / 366 | 120 / 139 / 270 |
| Worksheets, repeat | 143 / 257 / 325 | 84 / 106 / 180 |
| Print Cards, first run | 249 / 361 / 364 | 112 / 138 / 146 |
| Print Cards, repeat | 1034 / 1132 / 1133 | 992 / 1016 / 1023 |

The local fixture returned lesson and image requests in roughly 1–5 ms. Browser script duration on the first worksheet run was 116 ms before and 69 ms after. The original 3–4 second delay was not reproduced locally. Source inspection showed sequential lesson and image hydration before a full page reload. Real staging network timings were not captured.

The guarded release suite, TypeScript and targeted lint passed. Local synthetic Free UI confirmed weekly Matching access and Crossword locking. The local fixture verified private upload ownership and cross-account/Free denial. Real Free staging account and real private Storage upload checks remain unverified. Local PDF generation with embedded synthetic images produced one-page and two-page crossword PDFs and a three-page Printables PDF. The existing staging PDF browser-egress restriction remains enabled, so staging PDF generation was not bypassed or tested through that endpoint. Persistent vocabulary learning remains disabled.
