# Lesson Plans Phase 1

The editable stages carry stable IDs and supply the activity preview and PDF. Title, objective, materials, assessment and notes remain editable plan fields. Previous narrative fields are retained as previous draft text when loading older scoped drafts.

Settings changes carry edits to matching activities. Changes that replace an edited activity require confirmation. Regeneration and individual replacement retain an in-memory undo snapshot. Undo is available until navigation or account changes.

Authenticated drafts use a key containing the authenticated user ID. Guests continue using session storage. The old unscoped account key is left untouched because its owner cannot be established. Recovery of that key needs a separate ownership decision. No database or membership changes are included.

Focused tests cover storage keys, legacy parsing and carrying edits across settings changes. TypeScript and targeted lint were run. Browser access to the local development origin was declined by the browser approval gate, so interactive browser verification remains outstanding. Signed-in account switching and PDF export fidelity still need browser verification before release. The existing PDF layout remains in place pending Phase 5.
