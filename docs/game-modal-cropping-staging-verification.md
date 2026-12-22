# Game modal cropping fix — staging verification

- Application source commit: `78dbe7f04a09c397aaeaeba8fb6beb8be739b7bb` on `codex/game-modal-cropping-fix`.
- Staging candidate: `dpl_Dm5bBeg3h9tZh748ZthcQi7mwfzS` in `classendo-staging`, READY at https://classendo-staging-p88hs1ssd-classendo.vercel.app.
- This was an unaliased Preview deployment. Existing staging aliases and project environment settings were not changed.
- The staging build guard rejects populated `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. The candidate build and runtime received empty per-deployment overrides for those two variables; no shared environment variables were edited. The critical-feature guard passed and the Vercel build completed.
- Local browser layout checks used an embedded SVG and the compiled application CSS. Connect Four, Conquer, Kaboom, and Memory Flip passed 40 checks across 1366×768, 1024×600, 768×512, 1280×720, and 1920×1080 viewports, with hidden and long revealed words. Checks covered image/frame bounds, text and instruction bounds, action button bounds, and absence of inner scroll containers.
- On the staging candidate, Connect Four, Conquer, Kaboom, and Memory Flip flows opened at representative viewport sizes. Word reveal, image-only state, and answer/close buttons were exercised. The layout controls and text remained within their panels.
- Limitation: the vocabulary image sources selected by the staging game data returned broken images in the browser. The synthetic-image CSS checks verified proportional fitting and complete image bounds, but the real staging images could not be visually confirmed.

## Production status

No production deployment was made. The workflow records production source commit `2485861539b773fffd19cf6bf014031c86fd2808` on `codex/class-download-progress`, but that commit and branch are absent from the local repository and the configured Git remote. The current production deployment metadata also has no Git source. Deploying from the available `codex/homepage-navigation-redesign` baseline could omit production changes, so a production release requires the recorded source commit or its authoritative worktree to be made available first.
