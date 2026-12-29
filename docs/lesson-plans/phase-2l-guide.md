# Phase 2L developer guide and verification

The Phase 2J guide remains applicable to activity and resource integration. Stable activity IDs and all 63 definitions are retained. The complete generated output is in phase-2l-generated-review.md. The full line-by-line comparison with Phase 2J is in phase-2l-complete-comparison.diff.

## Plan settings and snapshots

The plan's preferences describe the settings used to generate its content. Pending preferences are stored separately in the same account-scoped or guest draft. The settings controls edit pending preferences when a plan exists. A notice identifies the applied and pending core settings. The current lesson, its metadata and PDF continue to use applied preferences. Discard clears pending settings. Generating a fresh plan applies them only after the existing edited-content confirmation. Cancellation retains the current draft and pending settings. Undo restores the preceding draft and its pending settings.

Existing drafts without pending preferences load unchanged. No previous generator baseline is reconstructed. Generation provenance is 2l.1 for new plans. Existing provenance and content remain intact until an explicit replacement. Individual activity replacement uses applied settings, checks current entitlements and appends newly required preparation while retaining teacher-edited materials. The corresponding activity edit can be undone.

## Assembly and assessment

The engine explores up to 64 valid base sequences after an unavailable slot or scheduling failure. All attempts use eligibility, resource counts and duration gates. Extensions and resource choices remain bounded. Failure messages describe the search limitation. Suggested duration alternatives are generated using the same settings and access.

Assessment support explicitly follows the first independent attempt. Confirmed phonics and grammar remain teacher-controlled. The printable information-gap task requires printable access, includes materials and explains individual, pair and whole-class arrangements. Other speaking tasks use the display.

## Results and limits

The original 29 scenarios were regenerated and compared with Phase 2J. Twenty-two generate and seven remain rejected at their requested durations. They are 9, 11, 12, 23, 25, 26 and 29. The generated plans preserve their stage counts in this fixture. Assessment support, preparation, prompt wording and scheduling explanations changed. The complete diff includes controlled comparisons and bounded projects as well as all 29 cases.

The current teaching-group list establishes which cards are included, but it does not prove adequate classroom practice of every card. Mixed sets still reject activities that need images on every card. The bounded search does not exhaust every possible resource or project sequence. Printable availability uses the existing local billing-access predicate. Live billing and classroom timings were not verified. The generated lessons remain subject to educator review.

The 21 automated tests cover the registry, deterministic generation, grammar and phonics checks, teaching groups, preparation, mixed sets and resource denial. TypeScript passed. Targeted lint reported three existing page warnings. Local Chromium tests covered an older generated draft whose content differs from the current engine, pending settings, cancellation, regeneration and undo, sequential account switching, guest and legacy separation, forced successful authentication refresh, shared tray navigation and export failure. The final PDF download took 2,821 ms and was 805,480 bytes. The actual downloaded PDF had four pages and contained both edited procedures, the old orientation, teacher notes and the applied 50-minute setting while 40 minutes was pending. Persistent vocabulary learning was disabled. No deployment or database operation was performed.
