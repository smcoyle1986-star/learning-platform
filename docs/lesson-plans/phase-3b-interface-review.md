# Phase 3B interface review

The Lesson Plans page uses the existing Classendo page header, shared Lesson Tray, theme and billing access checks. The workspace uses the Phase 2L draft and generator. The settings sidebar collapses on smaller screens. The four workspace tabs expose the timeline, preparation, vocabulary and teacher notes.

## Draft behaviour

Settings remain pending until the teacher generates a plan. Generation and activity replacement ask for confirmation before replacing a current plan. Cancellation keeps the current draft. Undo restores the previous draft. Account drafts use the existing account-scoped browser storage and guest drafts use session storage. Older narrative drafts remain available. PDF export uses the current draft and remains available to guests and Free accounts.

Activity replacement goes through the existing lesson assembly rules, with the same role, resource kind, allocated time, skill overlap and access checks. Preparation and resource recommendations are updated. Alternative lengths are supplied by the engine only after it checks those lengths with the same settings.

## Review evidence

Local checks covered the educational engine and draft tests, TypeScript, focused lint, the Google critical-feature guard and the release regression suite. Browser checks used synthetic guest vocabulary for generation, grammar and phonics confirmation, validation, editing, reload, replacement, undo and a real PDF download. Desktop, laptop, tablet and mobile layouts were reviewed.

The longer example used a locally generated synthetic draft with simulated resource access. Signed-in account switching, live membership refresh and a real entitled game or worksheet launch still need owner-approved staging verification. No staging or production deployment was made for this phase. Permanent saving remains deferred to Phase 4. Persistent vocabulary learning remains disabled.
