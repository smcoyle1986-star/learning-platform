# Phase 4D staging

## Vocabulary sources

Guests use the existing Flashcards starter definitions and database image lookup. Registered teachers use the Games topic data without starting a game. Saved flashcard lessons are loaded through the existing access-aware repository. All selections use the shared tray. Changing the tray requires confirmation when it contains different cards. Existing plans remain applied until the teacher confirms regeneration.

## Migration history reconciliation

On isolated staging project `abtlfkrxdxbhgkjgqxiu`, the migrations dashboard showed no CLI history. A read-only check confirmed the existing lesson table, three indexes, owner policy, RLS, service-only mutation function and denied client writes. A guarded transaction created the restricted `supabase_migrations.schema_migrations` history table and recorded version `202612290001` as already applied. A subsequent query verified the version, RLS and denied authenticated read access. The lesson migration was not rerun.

Before any future migration-runner use, verify the target project and compare `supabase migration list` and `supabase db push --dry-run` against the reviewed schema and local migration directory. Other historical SQL was applied outside the CLI history. Stop on any unexpected migration or drift. No production history was changed.

## Outstanding checks

Staging PDF downloads remain blocked by the existing browser egress isolation guard. Live welcome-trial signup and UI verification remain outstanding. Keep both checks for the appropriate later phases. Persistent vocabulary learning remains disabled.
