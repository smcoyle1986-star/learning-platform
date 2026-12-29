# Phase 4D staging

## Vocabulary sources

Guests use the existing Flashcards starter definitions and database image lookup. Registered teachers use the Games topic data without starting a game. Saved flashcard lessons are loaded through the existing access-aware repository. All selections use the shared tray. Changing the tray requires confirmation when it contains different cards. Existing plans remain applied until the teacher confirms regeneration.

## Migration history reconciliation

On isolated staging project `abtlfkrxdxbhgkjgqxiu`, the migrations dashboard showed no CLI history. A read-only check confirmed the existing lesson table, three indexes, owner policy, RLS, service-only mutation function and denied client writes. A guarded transaction created the restricted `supabase_migrations.schema_migrations` history table and recorded version `202612290001` as already applied. A subsequent query verified the version, RLS and denied authenticated read access. The lesson migration was not rerun.

Before any future migration-runner use, verify the target project and compare `supabase migration list` and `supabase db push --dry-run` against the reviewed schema and local migration directory. Other historical SQL was applied outside the CLI history. Stop on any unexpected migration or drift. No production history was changed.

## Outstanding checks

Staging PDF downloads remain blocked by the existing browser egress isolation guard. Live welcome-trial signup and UI verification remain outstanding. Keep both checks for the appropriate later phases. Persistent vocabulary learning remains disabled.

## Guarded staging verification

- Application source `ef29babe80426204f63ad0a10c810bf93b14b837`, deployed to isolated `classendo-staging` as `dpl_7RDyjw9FnRjcL1uo5RwFgwu7y98d`. The protected preview is https://classendo-staging-1nqkv2wwq-classendo.vercel.app/lessons . The deployment returned READY.
- The guarded release suite, TypeScript and targeted lint passed. Persistent vocabulary learning remains disabled. No production deployment or database change was made.
- On the final preview, an empty-tray generation attempt opened the picker. Selecting Food loaded six cards, exposed the generation action and generated a timeline. The Flashcards handoff and browser back preserved the plan. Desktop, 834px tablet and 390px mobile layouts were checked.
- On the preceding preview with the same picker, real Free and Premium staging sessions showed Games topics and account-scoped saved lessons. Premium selected a topic and generated without launching a game. Free generated from its existing shared tray. A Free topic replacement confirmation could not be completed reliably in the browser automation session, so that specific confirmation remains for owner review. Guest custom selection and return with pending settings were exercised on the preceding preview.
- Staging currently serves its existing fixture artwork for several flashcards. The picker resolves the same image sources as the existing tools. Some Games topics use the staging placeholder defined by the existing topic data. Production artwork was not substituted.
- The final one-line change after the responsive review routes topic vocabulary to Flashcards through the shared tray instead of passing a topic identifier as a saved-lesson ID. The guarded release checks were rerun for that commit.
- Screenshots are in the owner review directory `phase-4d` under the current Codex visualizations session. Final-build screenshots use the `final-` prefix, with `final-loaded-picker.jpg` showing loaded artwork. The earlier custom-selection and authenticated screenshots are from the preceding preview.

The Phase 4C PDF isolation and live welcome-trial checks remain outstanding. Broader private-vocabulary and cross-tool interaction checks should be revisited during owner review. No production baseline was advanced.
