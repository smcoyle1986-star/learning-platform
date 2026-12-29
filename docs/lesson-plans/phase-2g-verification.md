# Phase 2G verification

Phase 2F documentation was committed separately as `9026d8c`. The implementation remains isolated on `codex/lesson-plans-phase1`.

## Implementation

The registry wraps all 63 catalogue definitions with explicit prerequisite and stage-function contracts. Rendering starts with the catalogue procedure and retains its assessment, support and challenge. Exit retrieval is adapted to the actual response mode. Core activities have separate proficiency prompts. Format adaptations follow the response mode. Preparation-dependent activities require supplied inputs, while automatic selection favours ready-to-teach activities. An optional preferred activity can be requested subject to eligibility, objective, time and resource counts.

Grammar substitution requires one explicit literal slot, a complete model matching one confirmed word, and confirmation of compatible words. No inflections are inferred. The optional projects are a class visit, action interview and sound record, with explicit inputs and bounded steps. Projects are never calculated from unused minutes. Selected cards are grouped in fours and included in the teaching instructions. An explicit subset is disclosed in setup.

## Acceptance checks

1. All 63 rendered procedures are checked against their catalogue steps and assessment. Distinct core procedures are compared.
2. Tests check final response mode and assessment for speaking, reading, writing, listening, grammar and phonics.
3. Literal grammar substitution and rejection of missing or inconsistent slots are tested, including markup-like labels. No grammatical transformations are inferred.
4. Tests compare age, proficiency and format adaptations. Generated comparisons are included for owner evaluation.
5. Three bounded project examples and missing-input rejection are included.
6. Tests exercise 8–20 cards and explicit subsets. A duration that cannot accommodate the progression is rejected rather than silently truncating the set.
7. Actual billing predicates are tested with synthetic Free and Premium snapshots. Resource mechanics are based on the source catalogue. Live game play and worksheet editing were not exercised for every resource.
8. Determinism and variation across 20 variants are tested. Educator approval of the resulting procedures is outstanding.
9. Local Chromium tests cover guest editing, settings changes, individual replacement, confirmation and undo, reload, shared Classroom and Printables handoffs, controlled PDF failure, and sequential switching between two synthetic accounts in the same profile. Guest and unowned legacy draft separation are checked. Routine token refresh was not separately forced.

## Outputs and execution

[Generated review lessons](phase-2g-generated-review.md) contain the original 29 scenarios, including six explicit rejections, 20 additional controlled comparisons, and three project examples. The additional comparisons include mixed-image and long-duration cases that can reject. The script uses synthetic cards and simulated access. Run `npx tsx scripts/lesson-plans/generate-review.ts` to regenerate.

`npx tsx --test lib/lesson-plans/*.test.ts` passed 14 tests. TypeScript passed. Targeted lint reported no errors and three existing warnings in the lesson page.

Browser checks used a loopback-only, read-only synthetic authentication fixture on port 3199 and Next on port 3198, with vocabulary learning disabled. No staging or production account was used. The browser downloaded a 752,811-byte PDF in 2,142 ms in the final run. The four-page file was opened with a PDF parser and both edited procedures and teacher notes were found. Timing and size vary between runs. The fixture does not establish live staging entitlement behaviour.

Run the fixture with `node tests/helpers/lesson-plans-local-auth-fixture.mjs` and start Next with `CLASSENDO_ENV=test NEXT_PUBLIC_CLASSENDO_ENV=test NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3199 NEXT_PUBLIC_SUPABASE_ANON_KEY=synthetic-local-key SUPABASE_SERVICE_ROLE_KEY=synthetic-local-service-key NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED=false FLASHCARD_LEARNING_ENABLED=false npm run dev -- --hostname 127.0.0.1 --port 3198`. Then run the two `tests/lesson-plans-phase2g-*.mjs` scripts. The PDF browser script writes its synthetic download to `/private/tmp/classendo-phase2g-test.pdf`.

## Remaining limitations

Some long lessons and mixed or text-only sets cannot satisfy the available bounded sequence without additional input or a confirmed subset. The generator reports this and preserves the draft. Project facts, questions, classifications and grammatical compatibility depend on teacher confirmation. Educational quality and suitability of all optional procedures still require owner review. No deployment, database, infrastructure or permanent saving changes were made.
