# Classendo production baseline and development workflow

The Phase 4 release was deployed on 30 November 2026 as Vercel deployment `dpl_CnxqryuHCxn1Znm6dLV6uaKe8sTq` using production configuration. Its source came from the authoritative worktree, not a Git commit. The retained release directory was compared with that worktree: 1,621 non-documentation files matched. The baseline commit made from those files records the release retrospectively; it does not change the original deployment's metadata. Production project: `learning-platform`; production Supabase: `tsccyjrniiamnwgrtvpw`. Staging uses the separate `classendo-staging` project and Supabase `abtlfkrxdxbhgkjgqxiu`.

## Future development and release

1. Start from the reviewed release baseline in the authoritative worktree and create a feature branch. Preserve unrelated work in the original checkout. Confirm the branch and working tree before changing code.
2. Implement and run focused checks, including the Google critical-feature build guard. Deploy the candidate to the existing protected staging project with staging configuration and synthetic data; review the affected workflows.
3. Record the reviewed commit and obtain explicit production approval. Verify the source tree matches that commit, the project is `learning-platform`, production configuration and assets are selected, migrations and compatibility have been reviewed, and a rollback deployment is available. Build and deploy that commit using production configuration; never promote a staging-configured artifact.
4. Verify the live alias, smoke-test the affected paths without modifying customer data, and record commit, deployment ID, migration and rollback details.

Production Vercel is connected to `smcoyle1986-star/learning-platform`. Vercel production tracks `main`, and automatic assignment of production domains is enabled: every commit pushed to `main` creates a production deployment. Do not push or update `main` without explicit release approval and a reviewed deployment-control approach. Do not assume a feature-branch push cannot create a preview deployment. Keep the build guard script `scripts/check-critical-features.mjs` and its inclusion in `.vercelignore`.

## Recovery and database changes

The last recorded application rollback candidate for the Phase 4 release is `dpl_6jZTwSQqMpMoFYFKKFWLh447iV4d`. Confirm that it is available and compatible with the current database before any rollback; restore the application first and preserve additive activation schema and earned rewards. Rolling back the application does not undo database writes.

On 30 November 2026, the production Supabase dashboard displayed seven daily physical backups, latest 29 November 21:45 UTC. Point-in-time recovery was not enabled. Restoring a backup may lose newer database changes and can disrupt the application: verify project, chosen timestamp, scope and consequences, and obtain approval before any restore. Storage object contents are not included in database backups: restoring database metadata does not recover deleted images. No restore test has been performed and no separate object backup has been confirmed.

The Supabase migrations dashboard displayed no CLI migration history. This does not mean the database is unchanged: production atomic save and Phase 3 activation SQL were applied by guarded scripts, with records in `docs/phase12-production-release/`, `docs/phase3-production-release/`, and `docs/staging-progress-2026-11-27.md`. Retain migration files, preconditions, verification and deployment records; future schema changes require separate approval and a compatibility/rollback plan.

The old production-derived authentication-function ambiguities were corrected and tested in staging. On 30 November, a read-only catalog hash comparison confirmed both live function definitions still match the old exported definitions which failed synthetic staging tests. Production logs contained one ambiguous `user_id` error on the email-verification confirmation route in the preceding 24 hours; this is evidence of a failed request, not a count of affected users. The extent of any Google signup impact remains unknown. The user approved the staged corrections, which were subsequently applied transactionally to production and verified. See `docs/auth-production-release/transaction.sql`, `rollback.sql` and the progress record; the rollback restores the known-ambiguous originals. Do not apply SQL blindly.

## Git integration control

On 30 November 2026, the production Vercel Git connection was disconnected with approval to prevent automatic deployments while aligning GitHub. Vercel reported project settings would be preserved but warned that branch-specific configuration may no longer apply. The existing production deployment and domains remained assigned. While disconnected, a reviewed Git commit must be deployed explicitly to the production project after approval, with the exact commit and deployment recorded. Never reconnect Git without first reviewing automatic production-domain assignment and approving the resulting deployment behaviour.

GitHub main was reconciled by preserving both histories and taking the verified production source tree. The pre-documentation alignment merge was `7237ab16c0661ad19ef4a6adc9c271ae8c4faf9d`; the later documentation-only commit records the verified outcome. The previous Phase 4 deployment remains a CLI deployment and cannot retroactively gain a source-commit identity. `next-env.d.ts` is generated and ignored rather than committed.
