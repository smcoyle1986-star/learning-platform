# My Page production verification — pending finalisation

## Release identity

- Live: https://classendo.com/dashboard and https://www.classendo.com
- Production deployment: `dpl_2UbSbWE6eQZ68kNpeBkArqK8AvC7`
- Application source: `b097ef4bc00706b11b75d2ab88ae447183bff9b4`
- Source tree: `be1c6e29546e6389c2f948f60aebda510fca5198`
- Approved staging deployment: `dpl_B6NqaQH2vVHVNKJh6scm3CVeKu1J`
- Rollback: `dpl_7PbPA2nBsT1WFRNQPx2njC2sr4dQ`, source `7a06c5c81f3fc7fae4f32f3061dd1ef88c763909`. Verified READY after promotion.
- Remote baseline before release: `91387f255be44c0d203cd39cabf55fc077791706`. Independent fresh GitHub retrieval verified ancestry, exact source and tree. Both production aliases resolve to the new deployment. This documentation commit is separate from the deployed application.
- Persistent vocabulary learning remains disabled. Guarded preflight and build passed, including release safeguards, TypeScript, focused lint and Google critical-feature guard.

## Database

Production project `tsccyjrniiamnwgrtvpw` and isolated staging project `abtlfkrxdxbhgkjgqxiu` were verified. The production dashboard listed the 27 December 21:44:54 UTC physical backup with a restore action. PITR is not enabled. No restore was performed or independently tested. The management token lacked backup-read permission, so backup availability was checked in the authorized dashboard. Storage objects are excluded from database backups.

Applied in order, each transaction returned success:

1. `personal-lesson-folders.sql` — SHA-256 `9eb5572839f46342b70222c2722c36a1318f3d99d6d0c540f4276a38848dd0c0`
2. `personal-lesson-folder-queries.sql` — SHA-256 `f556d9f7599ff1055b3c89b162d16bff642fbe6876b25590b3f874f2148bb83e`
3. `personal-folder-community-copy.sql` — SHA-256 `a62249cc409b1451167a17f09d456cf94a90e6f741415fe3034952f90311857b`

Post-migration catalog checks confirmed both tables have RLS, owner policies, composite ownership foreign keys, required indexes and the five expected functions. Table SELECT remains denied to authenticated users; service role has access. Only the intended Community copy RPC is executable by authenticated users. There were zero folder assignments immediately after migration. Existing lessons remain unfiled by default. No existing lesson, favorite, archive, account or membership data was migrated.

The migrations add objects and a redundant ownership index without altering existing application columns or policies. The old application remains compatible with the expanded schema by inspection. On significant regression, use `vercel rollback dpl_7PbPA2nBsT1WFRNQPx2njC2sr4dQ --scope classendo` after rechecking its availability, then verify both aliases. Preserve the additive schema and folder metadata. Database restore is a separate recovery decision and may lose newer writes. Storage recovery requires separate evidence.

## Live checks

- Read-only authenticated browser checks showed the compact lesson grid, navigation, Favorites and Archive, global search, move and save dialogs. The tested account had no personal folders, Favorites or archived lessons, so no live folder creation, moves, favorite changes or archival writes were performed.
- Community Open in My Page opened the selected existing lesson preview. The live account had no folder to verify a filed lesson against. Filed-copy navigation and write flows were previously tested with synthetic staging accounts.
- Shared tray retained 12 cards across Flashcards, Games, Worksheets and Printables. Tray-to-Classroom navigation rendered the first card.
- Live worksheet export returned HTTP 200 in Vercel request logs. The browser reported a download event without a local file path, so its bytes were not independently inspected. Synthetic Print Cards export returned a valid one-page PDF, verified with pdfinfo.
- Homepage Free Resources banner and public resource, game, Flashcards, Worksheet and Printables routes responded successfully. Guest Premium download and unauthenticated dashboard API returned 401.
- Free/Premium write limits, cross-account ownership, email verification and locked lessons were exercised in staging and automated tests. Production entitlement writes and real Google OAuth sign-in were not tested with customer accounts.
- One authenticated browser reload to first tile took approximately 3.7 s for a 255-lesson account. Search to results took approximately 3.2 s. Collection heading changes took approximately 64–78 ms. These interaction measurements include browser automation overhead and do not isolate server timings.

## Approval

Production is deployed and verified within the limits above. Release finalisation remains pending manual owner approval. Do not update the authoritative baseline until the guarded finalisation command succeeds and a fresh GitHub checkout is verified.
