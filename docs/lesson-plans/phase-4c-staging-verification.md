# Phase 4C staging verification

## Deployment

The guarded staging workflow deployed source `501b19f61b5a645c84357d6a15be424e691683f4` to project `classendo-staging` as `dpl_7u6eEHTn9P2VybJrYe2dHnb9nZn7`. The deployment is READY and protected by Vercel authentication. The reviewed URL is https://classendo-staging-73n3kj76w-classendo.vercel.app . The existing `staging.classendo.com` alias still points to an earlier deployment and was not reassigned.

The verified staging Supabase project is `abtlfkrxdxbhgkjgqxiu`. The production baseline remains `cac58af3832dcda710797362b5c49257a3fbaea1`. No production database or deployment was changed. Persistent vocabulary learning remains disabled.

## Database

The staging SQL editor confirmed PostgreSQL 17.12, the subscription and complimentary-entitlement prerequisite columns, and absence of `lesson_plan_saves`. The Free-plan backup screen reported no scheduled backups. The additive migration was applied in a transaction with a staging-schema preflight. It was applied manually through the SQL editor, so reconcile migration history before using a migration runner against this project.

Post-checks confirmed the primary key and both owner indexes, enabled RLS, an authenticated owner-only SELECT policy, no anonymous table access, no authenticated write or truncate access, and service-only execution of both security-definer functions. The service role has the required table privileges. No existing lesson or flashcard tables were altered.

## Verification

- The guarded release suite, TypeScript, focused lint, 24 lesson tests and the local PostgreSQL migration test passed.
- Real staging browser sessions verified Free editing, compatible replacement with confirmation and undo, guest registration prompts and consent-based recovery without losing an existing account draft.
- Premium UI saving, opening without regeneration, edited instructions and notes, and updating passed. Real API checks covered copy, rename, search, deletion, exact snapshot round trips, idempotent create, concurrent revision conflicts, cross-account denial and Free write denial.
- A time-limited complimentary grant on the isolated Free QA account was tested through actual authentication and billing resolution. After expiry, read and delete succeeded and permanent writes were denied. The temporary grant and test plan were removed, and the Free allowance returned to six. Flashcard lesson count did not change during permanent-plan operations.
- A rollback-only staging SQL check confirmed that the welcome-trial state is accepted by both entitlement functions. A live welcome-trial signup and authenticated trial UI were not exercised.
- Missing image fallback and unavailable resource handling were checked with a synthetic saved snapshot. Desktop and mobile checks confirmed the sidebar, mobile drawer and My Resources link. The existing resource-library feature flag controls My Resources. The prior local screenshot had that flag disabled.
- Existing My Page collections, Flashcards, Classroom, Games, Worksheets, Printables and Free Resources passed route smoke checks. This does not establish every interaction on those pages.

## Limitations and cleanup

The existing staging PDF safety control rejects browser-based PDF export because browser subprocess egress is not isolated. Guest and saved-plan export requests reached the endpoint and returned that explicit error. No control was bypassed and no PDF redesign was made. A real staging PDF download and fidelity check remain outstanding until the existing isolation requirement is met. Local PDF download checks were performed in Phase 4B.

The synthetic Premium plan named `Phase 4C QA vocabulary` remains available for owner review. Other temporary plans and the temporary complimentary grant were removed. The QA account's browser-local draft recovery was exercised in isolated browser contexts.

The staging test scripts use the authorised Vercel session cookie file and the existing Keychain QA accounts. Never commit or log the cookie or credentials. The membership test requires a separately prepared, time-limited grant on the verified synthetic Free QA account and cleanup afterward. The scripts must only target the verified staging project.
