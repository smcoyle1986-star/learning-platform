# Implementation specification for Luna Medium

## Scope and approval
Phase 2A is design only. Begin implementation only after explicit owner educational approval. Retain Phase 1 draft ownership, editing, export and regeneration protections. No external generation services, runtime AI, persistent vocabulary learning, database changes or deployment are authorized by this document.

## Proposed interfaces
Define a versioned static activity catalogue keyed by document 02 IDs. Each record contains purpose, resource identity, compatible outcomes, ages, proficiency support, formats, duration bounds, vocabulary predicates, content requirements, preparation, steps, participation, assessment, support, extension, target handling, entitlement predicate and replacement IDs. Keep display text separate from selection predicates. Encode actual tool identifiers from the existing registry and resolve current access at generation time. Pattern IDs are educational IDs and must never be treated as tool IDs.

Input includes tray card IDs and content snapshot, purpose, skills, age, proficiency, format, duration, requested resource counts, optional target text and confirmed examples, entitlement context and generation seed. Output includes ordered stages with stable IDs, pattern ID, duration, selected card IDs, resource reference, teacher instructions, participation, assessment, adaptations, target reference and rationale. Store teacher edits separately or mark edited fields explicitly. Follow existing local persistence and account scoping.

## Selection
Validate input and resource availability. Filter hard incompatibilities first. Use deterministic scoring for purpose and skill alignment, appropriate support, meaningful participation and preparation cost. Resolve ties using a seeded ordering. Allocate setup and checks, then select a compatible progression and exact resource counts. Validate total minutes, prerequisites and no duplicated resource counts. Return actionable errors when constraints cannot be satisfied. Never fabricate a resource or grant access.

Use stable template interpolation with teacher-confirmed examples only. Unknown target text remains a note. Never derive inflections from card labels. Treat all user text as plain text. Avoid displaying private data in diagnostics.

## Editing
Generate a new plan only on explicit action. Preview destructive regeneration and require confirmation when edits exist. Cancellation leaves the draft unchanged. Retain a recoverable previous snapshot for undo. Replacing a stage preserves edited content unless the teacher explicitly confirms replacement. Routine authentication refresh must not reset the draft. Keep account-owned and guest drafts isolated; never adopt unscoped legacy data automatically.

## Tests
- Unit-test each pattern predicate, resource gate and fallback, including missing images, text-only cards, incompatible targets and insufficient preparation.
- Test all six durations, three formats, age/proficiency combinations, zero and requested resource counts, deterministic seeds and coherent stage dependencies.
- Test guest, Free and Premium access against existing entitlement behavior, including shared tray handoffs.
- Verify edited text survives reload, settings changes, auth refresh, export failure and account switching. Verify regeneration cancel and undo.
- Compare canonical edited plan to downloaded PDF contents using actual file inspection.
- Review the twelve sample plans with the owner and test age-appropriate participation and assessment. Keep persistent vocabulary learning disabled.

## Acceptance
A teacher can see why each activity fits, teach it from the instructions, and obtain evidence of the stated outcome. No unavailable resource appears as usable. No teacher-authored content is silently replaced. Any unresolved product decision in document 06 requires owner approval before implementation.

## Approved configuration and eligibility

Implement the approved controls in document 06. Age values are kindergarten, lower primary, upper primary, secondary and adult. Keep proficiency independent. Primary skill, student count and target language are optional. Automatically include support and challenge and suggest secondary skill outcomes. Preserve exact game and worksheet counts and require confirmation for edited activity replacement. Permanent Premium saving is outside this phase. A4 portrait is the approved eventual PDF page size, with redesign separately scoped.

Use the per-activity eligibility records and detailed procedures in document 02. Apply the ordering and deterministic score in document 03. Treat an activity's lesson purpose as its stage purpose, and allow introductory and review sequences to contain suitable practice stages. Account for any separately labelled transition minutes in sample plans. A resource-count revision must be explicit if an alternative changes category.

Spin and Speak chooses Act, Read, Spell or Scramble through its wheel. Do not promise a specific outcome from a spin or describe it as a free-form question wheel. Require appropriate text and readiness for spelling and scramble, and use the teacher's question as an additional speaking prompt. Printables offers picture-plus-word and picture-only content, subject to entitlement. A separate word-only label must be teacher-prepared, not described as a Printables option.

## Source checks and review boundary

The resource descriptions were checked against the Phase 1 worktree's `components/classroom/ClassroomMode.tsx`, `app/games/spin-and-speak/page.tsx`, `app/games/yes-or-no/page.tsx`, `app/games/page.tsx`, `lib/worksheets/types.ts`, `components/worksheets/WorksheetHelpModal.tsx`, `components/worksheets/WorksheetsPageContent.tsx`, `components/printables/PrintablesOptionsPanel.tsx`, and `app/printables/page.tsx`. These source checks establish available options, not blanket entitlement for every account or a new browser verification. Resolve the current access object and content-specific eligibility at runtime.

The catalogue records teacher procedures. Before encoding any pattern, confirm its resource's current controls and content prerequisites against its implementation and entitlement functions. Fail closed when the information needed to decide is missing, and present a teacher-readable explanation. Do not make additional educational policy choices without owner review.

Four Corners chooses a surviving corner randomly and reveals a card only on a non-bomb round. It is not a vocabulary multiple-choice game. Connect Four opens a learning card after a column is selected, then the teacher marks the response and the game drops a token or misses a turn.
