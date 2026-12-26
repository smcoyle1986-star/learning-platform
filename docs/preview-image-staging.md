# Lesson image staging review

Staging deployment `dpl_9xdgrjkeKCQoTrcdGvPfyrBrmNRU` is READY at https://staging.classendo.com. Application source `904d1a5ed4a1def1c358651f26c8e3906e79bd73` includes Community covers in `4ce21d7` and both preview dialogs in `904d1a5`. The preceding staging deployment was `dpl_FQ1ze3HDXewFuT1CH8J97GaF9RKB`. Production approval is pending.

The guarded staging release verified live ancestry from `77bdea6`, staging configuration and disabled persistent learning. Release tests, TypeScript, targeted lint and the Google guard passed. Community, My Page, Flashcards and Classroom returned HTTP 200 on the protected candidate.

Local Chromium component checks used synthetic lessons and two production public images. Cold transfers dropped from about 2 MB to 19 KB for covers and 1× previews, and 112 KB for 2× previews. Warm transfers were zero. Both dialogs scrolled, closed and invoked the expected teaching callbacks. A simulated missing derivative fell back to the original. Already-derived and synthetic signed URLs passed through unchanged. Authenticated staging uploads and end-to-end tray handoff remain unverified.
