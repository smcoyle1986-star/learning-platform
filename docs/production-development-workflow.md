# Classendo production baseline and development workflow

## Current production release — 18 December 2026

- Application commit: `2485861539b773fffd19cf6bf014031c86fd2808` on `codex/class-download-progress`; the same source was approved in staging.
- Live production deployment: `dpl_EEjxQZAXd27QAgnPvQXbjhMurQZm` in `learning-platform`, built using production configuration and promoted after candidate checks.
- Immediate application rollback: `dpl_CfTMJgyNUEXdti24SvNgTjHgQbjs` (previous release, commit `04a9e9de0aa43bd004033647ba5dee2866bbd798`). If a critical regression requires rollback, run `vercel rollback dpl_CfTMJgyNUEXdti24SvNgTjHgQbjs --scope classendo` and verify the live alias. This is an application rollback; no database or storage changes were made in this release.
- Scope: membership-aware download modals and animation, class completion preferences and independent progress, and read-only class summaries after Premium or trial expiry.
- Verification: staging membership and trial tests passed; production candidate routes and a free PDF download passed; after promotion the live alias, homepage, library, resource page, login, games, sitemap, signed-in My Page and My Classes controls passed focused smoke checks.

## Current production release — 12 December 2026

Future development and release work must consult this record and verify the current Vercel production deployment before choosing a baseline. The authoritative development worktree is `/Users/Sean/.codex/worktrees/classendo-homepage-redesign/learning-platform`, on branch `codex/homepage-navigation-redesign`.

- Deployed application source commit: `db0a1ddb96c80ddecb9fd9ecfb7a9a4dbc135b49`.
- Production deployment: `dpl_6YKBm7SZXNyY1BeLCEWVF5ciSDtT`, READY in the `learning-platform` project and assigned to `classendo.com`, `www.classendo.com`, and the configured Vercel production domains.
- Application rollback deployment: `dpl_8DCPuLKAvFw2WZh1NWV9EUAjk1CB`.
- Release scope: allow the Games page lesson tray to scroll away while browsing, leaving more room for game cards.
- Database migrations: none in this release. No database changes were applied.

The application deployment was built from an isolated archive of the application source commit with the `learning-platform` production project configuration. This record is a subsequent documentation-only commit and is separate from the deployed application source. Protected staging remains on `dpl_6FH62FtAkFzG8QX7FJ2TjFQqvEsG`. Production Git integration remains disconnected.

## Previous production release — 10 December 2026

Future development and release work must consult this record and verify the current Vercel production deployment before choosing a baseline. The authoritative development worktree is `/Users/Sean/.codex/worktrees/classendo-homepage-redesign/learning-platform`, on branch `codex/homepage-navigation-redesign`.

- Deployed application source commit: `c32ff719384d0f4e6ed33294f9400caddfd2f58d`.
- Production deployment: `dpl_8DCPuLKAvFw2WZh1NWV9EUAjk1CB`, READY in the `learning-platform` project and assigned to `classendo.com`, `www.classendo.com`, and the configured Vercel production domains.
- Application rollback deployment: `dpl_BjjTEBjhZZLawfEw6nfDbdMceyPM`.
- Release scope: Games page header overlap correction, Classroom Mode sticky-control offset, and a desktop navigation breakpoint that fits the reviewed 100% zoom layout.
- Database migrations: none in this release. No database changes were applied.

The application deployment was built from an isolated archive of the application source commit with the `learning-platform` production project configuration. This record is a subsequent documentation-only commit and is separate from the deployed application source. Protected staging remains on `dpl_FyR3PMkS5Bis7z7CksSAtbkJzaAs`. Production Git integration remains disconnected.

## Previous production release — 7 December 2026

Future development and release work must consult this record and verify the current Vercel production deployment before choosing a baseline. The authoritative development worktree is `/Users/Sean/.codex/worktrees/classendo-homepage-redesign/learning-platform`, on branch `codex/homepage-navigation-redesign`.

- Deployed application source commit: `814e3231d854ee51697b34d17541e6d6bd01f091`.
- Production deployment: `dpl_BjjTEBjhZZLawfEw6nfDbdMceyPM`, READY in the `learning-platform` project and assigned to `classendo.com`, `www.classendo.com`, and the configured Vercel production domains.
- Application rollback deployment: `dpl_DLNmGJDZkrPjYPCm74Chw8ottbg8`.
- Release scope: homepage and navigation redesign, membership-aware actions, signup and Classroom Mode usability improvements, revised game instructions and screenshots, and game image and text clipping corrections.
- Database migrations: none in this release. No database changes were applied.

The application deployment was built from an isolated archive of the application source commit with the `learning-platform` production project configuration. The separate documentation-only commit was `6a3ebf03fc2f7db20cc26d958afd6da68e5a3bc0`. Protected staging was on `dpl_DBRiXLBDRUwBu7n96ZSZGnhTB7R3` at that release. The interactive new-account signup-to-save test was deferred to the owner's manual testing after source comparison confirmed the authentication and lesson-saving handoff logic was unchanged.

The Phase 4 release was deployed on 30 November 2026 as Vercel deployment `dpl_CnxqryuHCxn1Znm6dLV6uaKe8sTq` using production configuration. Its source came from the authoritative worktree, not a Git commit. The retained release directory was compared with that worktree: 1,621 non-documentation files matched. The baseline commit made from those files records the release retrospectively; it does not change the original deployment's metadata. Production project: `learning-platform`; production Supabase: `tsccyjrniiamnwgrtvpw`. Staging uses the separate `classendo-staging` project and Supabase `abtlfkrxdxbhgkjgqxiu`.

## Free Resources reconciled Preview — 17 December 2026

Release worktree: `/Users/Sean/learning-platform/release-worktrees/free-resources-release`, branch `codex/free-resources-release`, application commit `7b3b3bf501131452b5d1bd62a047c5600cc39658` based on production commit `db0a1ddb96c80ddecb9fd9ecfb7a9a4dbc135b49`. A Git archive of that commit was deployed to the isolated `classendo-staging` Preview `dpl_D2tSehWGZunMhT4NFrWKfjKKfCJp` (https://classendo-staging-2ayb00aip-classendo.vercel.app). It was not promoted or assigned to the branded staging domain. The prior branded staging deployment remains `dpl_CrsKJPenMBiArsV3Q87XJtUSrv4w`. The source is a reconciliation of the production commit and retained staging assembly; complete identity with the earlier staging upload is unproven. This record does not approve production deployment. Production feature gate, schema, private resource storage, Stripe staging API and the 25 corrected production PDFs remain outstanding.

## Future development and release

Every staging deployment must be built from an identifiable Git commit in a durable development worktree, with its commit and deployment ID recorded. Incorporate production fixes made after the development baseline before deploying a new staging candidate. Temporary directories may be used for builds, but must never be the authoritative source. Protect existing production functionality with focused regression checks. Production releases must use reviewed, reproducible commits, require explicit owner approval, and have a documented rollback procedure.

1. Start from the reviewed release baseline in the authoritative worktree and create a feature branch. Preserve unrelated work in the original checkout. Confirm the branch and working tree before changing code.
2. Implement and run focused checks, including the Google critical-feature build guard. Deploy the candidate to the existing protected staging project with staging configuration and synthetic data; review the affected workflows.
3. Record the reviewed commit and obtain explicit production approval. Verify the source tree matches that commit, the project is `learning-platform`, production configuration and assets are selected, migrations and compatibility have been reviewed, and a rollback deployment is available. Build and deploy that commit using production configuration; never promote a staging-configured artifact.
4. Verify the live alias, smoke-test the affected paths without modifying customer data, and record commit, deployment ID, migration and rollback details.

The production Vercel Git connection was disconnected on 30 November 2026. Do not reconnect it or update `main` without explicit approval and a reviewed deployment-control approach. Feature-branch pushes may still create preview deployments in connected projects. Keep the build guard script `scripts/check-critical-features.mjs` and its inclusion in `.vercelignore`.

## Recovery and database changes

The last recorded application rollback candidate for the Phase 4 release is `dpl_6jZTwSQqMpMoFYFKKFWLh447iV4d`. Confirm that it is available and compatible with the current database before any rollback; restore the application first and preserve additive activation schema and earned rewards. Rolling back the application does not undo database writes.

On 30 November 2026, the production Supabase dashboard displayed seven daily physical backups, latest 29 November 21:45 UTC. Point-in-time recovery was not enabled. Restoring a backup may lose newer database changes and can disrupt the application: verify project, chosen timestamp, scope and consequences, and obtain approval before any restore. Storage object contents are not included in database backups: restoring database metadata does not recover deleted images. No restore test has been performed and no separate object backup has been confirmed.

The Supabase migrations dashboard displayed no CLI migration history. This does not mean the database is unchanged: production atomic save and Phase 3 activation SQL were applied by guarded scripts, with records in `docs/phase12-production-release/`, `docs/phase3-production-release/`, and `docs/staging-progress-2026-11-27.md`. Retain migration files, preconditions, verification and deployment records; future schema changes require separate approval and a compatibility/rollback plan.

The old production-derived authentication-function ambiguities were corrected and tested in staging. On 30 November, a read-only catalog hash comparison confirmed both live function definitions still match the old exported definitions which failed synthetic staging tests. Production logs contained one ambiguous `user_id` error on the email-verification confirmation route in the preceding 24 hours; this is evidence of a failed request, not a count of affected users. The extent of any Google signup impact remains unknown. The user approved the staged corrections, which were subsequently applied transactionally to production and verified. See `docs/auth-production-release/transaction.sql`, `rollback.sql` and the progress record; the rollback restores the known-ambiguous originals. Do not apply SQL blindly.

## Git integration control

On 30 November 2026, the production Vercel Git connection was disconnected with approval to prevent automatic deployments while aligning GitHub. Vercel reported project settings would be preserved but warned that branch-specific configuration may no longer apply. The existing production deployment and domains remained assigned. While disconnected, a reviewed Git commit must be deployed explicitly to the production project after approval, with the exact commit and deployment recorded. Never reconnect Git without first reviewing automatic production-domain assignment and approving the resulting deployment behaviour.

GitHub main was reconciled by preserving both histories and taking the verified production source tree. The pre-documentation alignment merge was `7237ab16c0661ad19ef4a6adc9c271ae8c4faf9d`; the later documentation-only commit records the verified outcome. The previous Phase 4 deployment remains a CLI deployment and cannot retroactively gain a source-commit identity. `next-env.d.ts` is generated and ignored rather than committed.
