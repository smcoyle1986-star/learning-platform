# Phase 4B implementation and migration review

## Scope

Permanent lesson plans use a separate table and never consume the flashcard lesson allowance. Generation, settings, complete instructions, temporary drafts and PDF downloads remain available to guests and registered users. Edit and Replace require an authenticated account, including at the activity endpoint. Other draft fields remain editable for guests.

Premium accounts can create, update, rename and copy plans. Owners can read, download and delete their plans after expiry. Expiry never deletes a plan. Permanent writes require current Premium access, including active paid subscriptions, welcome trials and complimentary grants as defined by the existing billing rules.

## Storage and access

The proposed additive migration is `supabase/migrations/202612290001_lesson_plan_saves.sql`. It requires the existing subscription, welcome-trial and administrator entitlement schema. Review those prerequisites in the target environment before applying it.

The table stores an owner, name, versioned snapshot, generator version, revision and timestamps. The owner and updated/name indexes support the collection. RLS permits authenticated owners to select only their own rows. Anonymous access and direct authenticated writes are revoked. The trusted server verifies the request identity and invokes a service-only mutation function. That function checks current entitlement for every permanent write except deletion, scopes every operation to the owner and checks revisions before mutation. Concurrent writes are serialized per owner. Create retries with the same ID and payload are idempotent.

Snapshots contain the applied draft and a copy of the vocabulary references, with pending settings excluded. Opening restores the stored content without running the generator. Unsupported snapshot versions are rejected. Creator image URLs are not stored in permanent snapshots. Existing authorized image resolution may restore available images. Missing images remain text references. Resource links retain their existing access checks.

## Recovery

The registration prompt offers to retain the guest lesson in this tab for 30 minutes. After authentication the teacher chooses whether to open it. Existing account drafts are retained in an account-scoped recovery history. A separate confirmation also protects opening saved plans. The current lesson remains available if recovery is declined. Email links opened in another browser or tab may not have the guest session data.

## Rollback

Disable the new save and collection entry points if needed. Retain the table and its snapshots while investigating. The migration does not alter existing lesson or flashcard tables. Any eventual destructive removal requires a separately approved backup and rollback migration.

## Verification before migration approval

Local PostgreSQL tests exercise the proposed SQL with isolated schema and membership fixtures, including RLS, denied writes, cross-owner operations, revision conflicts, expired access and trial/complimentary access. Snapshot tests use the existing generator and check edits, pending settings, version rejection and handoff expiry. Browser review uses local guest drafts and simulated authenticated responses for the My Page collection. These do not verify real authentication, billing, storage or deployed database integration.

After separate approval, verify migration prerequisites and grants on isolated staging, then use isolated Guest, Free, Premium and expired Premium accounts to exercise real save/open/update/copy/rename/delete, search, PDF fidelity, access changes, cross-account denial, concurrent edits, missing resources and guest registration recovery. Check the existing My Page collections and Lesson Tray. No migration has been applied to staging or production as part of Phase 4B.
