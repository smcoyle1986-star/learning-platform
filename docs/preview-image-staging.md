# Lesson image staging review

Staging deployment `dpl_9xdgrjkeKCQoTrcdGvPfyrBrmNRU` is READY at https://staging.classendo.com. Application source `904d1a5ed4a1def1c358651f26c8e3906e79bd73` includes Community covers in `4ce21d7` and both preview dialogs in `904d1a5`. The preceding staging deployment was `dpl_FQ1ze3HDXewFuT1CH8J97GaF9RKB`. This initial review preceded the final staging candidate below.

The guarded staging release verified live ancestry from `77bdea6`, staging configuration and disabled persistent learning. Release tests, TypeScript, targeted lint and the Google guard passed. Community, My Page, Flashcards and Classroom returned HTTP 200 on the protected candidate.

Local Chromium component checks used synthetic lessons and two production public images. Cold transfers dropped from about 2 MB to 19 KB for covers and 1× previews, and 112 KB for 2× previews. Warm transfers were zero. Both dialogs scrolled, closed and invoked the expected teaching callbacks. A simulated missing derivative fell back to the original. Already-derived and synthetic signed URLs passed through unchanged. Authenticated staging uploads and end-to-end tray handoff remain unverified.

## Follow-up review

The protected staging alias now serves READY deployment `dpl_6Zyfhqp8iCnn2GG6xwDVuu5pMHqf` from `71fe269a4b9d761caa6a4260c73d299688f24c21`. The separately reversible fix raises the sticky header while a desktop menu is open over a Premium preview. Chromium verified Account and More on Community, Editor and Creator with synthetic Free access. All four affected routes including My Page returned HTTP 200. Release checks, TypeScript, targeted lint and Google guard passed. Persistent learning remains disabled.

Three local Chromium runs per version used the full Community page, controlled account and lesson responses, six production public images and a simulated 10 Mbps connection with 30 ms latency. Median navigation to six decoded covers fell from 5.58 to 1.46 seconds cold and from 331 to 327 ms warm. Cold image transfer fell from 5.24 MB to 51.5 KB. Warm transfers were zero. The six-card preview reused those covers. The v4 illustrations differ from the masters and remained clear at display size.

Signed-in staging showed four covers and seven images in both previews on the previous candidate. Staging fixture URLs bypass derivatives. Local browser checks confirmed a synthetic signed URL, My Page tray preparation and Community handoff to Classroom. No real signed upload was available in the reviewed lessons. The existing staging account tray was preserved.

## Production release — 26 December 2026

The owner approved `71fe269a4b9d761caa6a4260c73d299688f24c21` with the documented staging limitations. The guarded production workflow verified the clean checkout, ancestry, staging identity, production configuration and disabled learning. The release suite, TypeScript, targeted lint and Google guard passed. The production candidate returned HTTP 200 for the homepage, Community, My Page, Flashcards and a Free Resources page before promotion.

Both live domains resolved to READY deployment `dpl_BzMjEzWBi6NCvNvj4z8JosU5n3ST` with the approved SHA. Rollback `dpl_9rX4Ja3DoHskBR9JhJYnQpkAEfaJ` remained READY. No environment, database, authentication, Storage or membership changes were made.

Live signed-in checks confirmed 12 Community covers at 160px, nine preview images at 480px, and 12 My Page preview images at 480px. My Page took longer than the eight-second initial wait to show the preview, then loaded all images. Both dialogs closed and showed teaching controls. Account and More opened. The existing 12-card tray was visible across the three pages and expanded on Flashcards. Search for dog returned decoded images. The live tray was preserved. An isolated guest downloaded a valid free PDF (64,241 bytes) and editable Word document (897,443 bytes).
