# Lesson preview and navigation release

Released 26 December 2026 after owner approval of staging deployment `dpl_FQ1ze3HDXewFuT1CH8J97GaF9RKB`.

## Deployment

- Application source `77bdea6c2a91826d4f723f035002aa7b2e45abcc`
- Production `dpl_9rX4Ja3DoHskBR9JhJYnQpkAEfaJ` in `learning-platform`
- Rollback `dpl_8HnqtoYEem6v4bhBuWyCjPGj5Ebh`, READY, source `d16f2e44bd84103fae1a0840449fd43f5164926d`
- Both live aliases confirmed on the new deployment. Production was built with production settings. Persistent learning remained disabled.
- No database, authentication, Storage or membership changes.

## Verification

The guarded release verified source ancestry, staging identity and production settings. The release suite, TypeScript, targeted lint and Google guard passed.

Live signed-in smoke checks confirmed My Page and Community preview dialogs and their teaching controls, the main More menu, Flashcards search and the shared tray. Existing tray contents were preserved, so teaching actions were inspected without activating them on the live account. Owner staging review covered the approved changes.

The homepage Free Resources showcase appeared. An isolated guest downloaded valid PDF and Word files, received three distinct resources and was denied the fourth. A Premium Word request returned sign-in required. Free and Premium account boundaries remain covered by the release checks and staging review.
