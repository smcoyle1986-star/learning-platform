# Compatibility and lesson assembly

## Inputs and gates
Resolve the current tray, card content, entitlement and teacher settings first. Treat access as a hard constraint. Never infer that a tool accepts arbitrary tray cards. Check the tool's supported input and preparation requirements. An empty tray prompts selection; a text-only tray excludes picture-dependent tasks. No paid resource is silently substituted or advertised.

For each candidate check purpose, skill, age suitability, proficiency support, format, duration, vocabulary type, required images/text, preparation, membership and target compatibility. Exclude unsuitable candidates before scoring. Document 02 supplies patterns and prerequisites. Apply the following refinements.

- Sound work requires teacher-verified pronunciation and spelling. Do not infer phonics from initial letters alone.
- Actions need demonstrable verbs. Contrast needs at least two meaningful alternatives. Sorting needs categories with defensible boundaries.
- Printed tasks require print access, sufficient copies and preparation time. If unavailable, use a display-based response where equivalent.
- Written tasks require literacy and authored content where the worksheet requires it. A teacher can model orally or use a compatible oral alternative.
- Game mechanics remain unchanged. Use game-specific content and controls only when supported. If the game cannot use the selected cards, use an eligible topic only with teacher consent or choose a non-game alternative.
- Individual lessons replace peer interaction with teacher–student exchange. Whole classes use simultaneous response or small groups where possible. Avoid elimination and lengthy queues.

## Assembly
1. Choose the primary purpose and an observable outcome. Select a suitable vocabulary subset.
2. Reserve time for setup, transitions, assessment and breaks. Count these in the total.
3. Select a progression from document 01. For new material, establish meaning before recall. For review, test first and teach gaps.
4. Fill stages with eligible patterns, respecting each duration range. Rank by purpose and skill fit, available content, participation and least preparation. Prefer a different response demand after a similar one.
5. Honour requested game and worksheet counts exactly when feasible. Count actual selected resources, not Classroom activities. Zero means zero. If impossible, explain the constraint and ask the teacher to change a setting or choose an available resource.
6. Allocate time within ranges. Avoid repeated games or duplicate tasks. Prefer one well-developed task to padding. If time remains, extend meaningful practice or add a check. Never silently exceed the duration.
7. End with an individual or sampled evidence check. Preserve teacher edits and report any changed stages.

| Duration | Example allocation in minutes |
|---|---|
| 30 | Setup 2, model 5, supported practice 8, use 10, check 5 |
| 40 | Setup 3, model 6, practice 10, use 15, check 6 |
| 50 | Setup 3, input 8, practice 12, use 20, check 7 |
| 60 | Setup 4, input 10, practice 14, use 24, check 8 |
| 90 | Setup 5, input 15, practice 20, break 5, use 30, check 15 |
| 120 | Setup 5, input 20, practice 25, break 10, use 35, review 15, check 10 |

These are budgets, not required phases. Review may replace input with a diagnostic. Split longer work into short turns and include movement or rest. For young learners, distribute resets throughout the budget.

## Variation and replacement
Use a stable seed from the plan and regeneration counter to break equal-score ties. Avoid repeating the same pattern within a lesson unless it is a delayed check. Vary vocabulary subset, response mode and grouping while preserving progression. Replacing a stage must preserve its outcome, duration budget, resource counts and prerequisites for the next stage. Show the reason for a replacement. Keep edited stages locked unless the teacher explicitly selects them for replacement.

When a resource is unavailable, offer a compatible Classroom alternative such as C04 for recall or C13 for exchange. A worksheet check may become C18 with paper if writing remains appropriate. A printed sorting task may become C17 only when reading is suitable. If no equivalent exists, explain the limitation and request a revised selection. Do not describe an alternative as the unavailable game or worksheet.

## Deterministic selection contract

Treat activity records as hard constraints. Purpose must equal the pattern's declared purpose, except a review lesson may use a teach pattern after its diagnostic and an introduction may use practice or review patterns after modelling. Skills are matched to the stage outcome, not necessarily every stage of the lesson. Format adaptations in document 02 are mandatory. Text-only paths may use text mode only where the procedure explicitly permits it. Require each listed preparation and actual entitlement. Unknown entitlement, unspecified content or an unresolved requirement excludes a candidate until resolved.

Rank eligible candidates by the following integer score: primary purpose fit 30, selected skill fit 20, different response mode from prior stage 10, no additional preparation 5, and no repetition in the plan 5. Reject repeat IDs except a deliberate delayed check. On equal score sort by a stable hash of plan seed, generation counter and activity ID, then by ID. Use backtracking over candidates to satisfy exact resource counts and stage order before assigning durations. Allocate the minimum of each selected activity, then distribute remaining minutes in order without exceeding maxima. Reserve setup, transitions and breaks as separately labelled time. If no feasible allocation exists, show the conflicting constraints and proposed explicit revisions. Never silently alter a count.

A replacement retains the stage purpose, relevant skill, available minutes and resource category. Re-run all gates and verify earlier and later prerequisites. If the listed alternative is in another category, explain the count change and require an explicit revision. If the stage has edits, preview the replacement and require confirmation. Preserve every other edit and retain undo according to Phase 1 behavior.
