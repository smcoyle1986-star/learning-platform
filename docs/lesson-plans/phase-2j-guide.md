# Phase 2J developer guide and verification

## Extending the library

The catalogue retains the original procedures and stable IDs. Add a catalogue entry, a typed contract in activity-registry.ts and an explicit entry in resource-contracts.json. The resource entry contains the real resource ID, kind, default skills and skills allowed on explicit request. Verify the resource controls and access predicates against the actual application before adding it. Resource names can change without changing the ID.

Declare prerequisites and the educational functions the activity actually serves. Include the teacher procedure, learner response, assessment, support, challenge and duration bounds in the catalogue. Add prerequisite checks for any new input type and expose teacher confirmation where needed. Update materials.ts for essential physical materials and preparation. A new resource kind or input type still requires a code change.

To make a classroom activity automatically selectable, add its ID to a suitable ordered progression or extension in engine.ts. Check the stage function and preserve the final assessment. Resource capabilities do not imply that the underlying game teaches a skill without an accompanying task. Verify exact requested counts and entitlement denial. Test rendered procedures, missing inputs, materials, duration and assessment with representative learners. Regenerate the review fixtures with npx tsx scripts/lesson-plans/generate-review.ts and review complete lessons.

## Snapshots and versions

New drafts record content schema, generator, library, rules and progression versions. These identify the generation context. Stored teacher facing content remains authoritative. Loading an old draft does not run the generator or assign an invented version. Existing account scoped keys and the unowned legacy key remain unchanged. Explicit regeneration retains the existing confirmation and undo flow. Future schema changes need non destructive readers and migration tests. Permanent storage requires a separately approved ownership and migration design.

## Verification

The original Phase 2H output remains in phase-2h-generated-review.md. Phase 2J output is in phase-2j-generated-review.md. The engine tries up to 64 alternative base sequences after a scheduling failure, using the same eligibility gates. Suggested durations are tested with the same inputs. This search does not exhaust all possible extensions or project designs. Mixed sets still require all cards to have images for picture dependent activities. No automatic picture subset is assumed.

19 automated tests and TypeScript passed. Local browser scripts passed editing, reload, undo, sequential synthetic account switching, legacy isolation, shared tray navigation and controlled PDF failure. The downloaded four page PDF contained edited procedures and notes. The final download took 2,653 ms and was 749,981 bytes. Routine authentication refresh was not independently forced. Live billing and classroom timing remain unverified.

The feature branch was pushed to GitHub and retrieved independently with a shallow fetch at 701270f3bde81b6323fedec1472cefe68614f5eb before implementation. Full clones stalled. Verify the final feature tip after pushing. No production baseline was advanced. No deployment or database changes were made. Vocabulary learning remained disabled in the test environment.

## Remaining review

The 64 sequence bound and fixed extension lists can still reject feasible sequences outside the search. Preparation is derived from requirements and response modes, with some project specific handling. Review all rendered instructions for physical materials and contradictions. The older learner information gap uses hidden cards and listener identification, with paraphrasing at High. It still needs educator review for meaningful communication across vocabulary types. Version identifiers are currently constants and require deliberate updates when educational behaviour changes.
