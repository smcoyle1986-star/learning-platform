# Classendo production baseline and development workflow

## Current release control — 22 December 2026

The live alias was verified at `dpl_7QX7Tn6RL327XK2sgRxMU9XQ4oMg`, documented source `46b465abfe434fab0bea26d265a4b42a92c370f9`. Its CLI metadata does not independently identify the source. The production project is `learning-platform`; staging is the separate protected `classendo-staging` project. The record below for 17 December is historical, not the current baseline. The earlier worktree and branch references below are historical as well.

The authoritative candidate development worktree is `/Users/Sean/.codex/worktrees/resource-modal-recovery/learning-platform` in the separate release repository, branch `codex/resource-modal-recovery`. Until the candidate is reviewed and approved, `46b465abfe434fab0bea26d265a4b42a92c370f9` remains the recorded production baseline. Preserve the other repositories, branches and uncommitted changes; reconcile approved work explicitly, never by replacing the tree with an older worktree. The release repository currently has a local-only history: make it durably available to release operators before relying on another checkout.

For every release, independently inspect the current `classendo.com` deployment and its recorded source; if its source mapping is unknown or disagrees with the ledger, stop and reconcile it. In the release worktree, run `node scripts/check-release-source.mjs <live-production-full-sha> <candidate-full-sha>`: it requires a clean tree, an exact HEAD, and ancestry from the verified live source. Run `npm run test:release`, the Google critical-feature guard, TypeScript and the applicable real staging integration checks. The automated browser tests use synthetic identities and intercepted API writes; they do not replace a real staging download, guest limit, or account-entitlement check.

Deploy only the exact tested commit. Tag **every** CLI deployment with `--meta sourceCommit=<full-sha>` and record deployment ID, project, source SHA, environment, build settings, verification, and rollback in this ledger. Verify the returned deployment metadata; no metadata or a dirty upload blocks release. Never use the branded staging alias as evidence of a current candidate without checking its deployment ID. Preview uses staging Supabase and staging settings; production must be rebuilt from the approved source using production settings after explicit owner approval. Do not promote a Preview artifact.

Production builds require `NEXT_PUBLIC_CLASSENDO_ENV=production`, `NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED=true`, `NEXT_PUBLIC_SUPABASE_URL=https://tsccyjrniiamnwgrtvpw.supabase.co`, `CLASSENDO_ENV=production`, `RESOURCE_LIBRARY_ENABLED=true` and Vercel's `VERCEL_ENV=production`. Verify the private resource bucket, catalogue manifest and guest limit before production approval. The public flags are compiled into the build. The currently recorded rollback is `dpl_CP3np56DYk6jtyY5ET9sZtpRYXtD`; confirm availability and database compatibility before any rollback.

## Current production release — 17 December 2026

- Application commit: `04a9e9de0aa43bd004033647ba5dee2866bbd798` on `codex/free-resources-release`.
- Live Vercel deployment: `dpl_CfTMJgyNUEXdti24SvNgTjHgQbjs` in `learning-platform`. The tested production candidate was promoted to `classendo.com` without a rebuild.
- Immediate application rollback: `dpl_6YKBm7SZXNyY1BeLCEWVF5ciSDtT`, verified READY. If a critical regression requires rollback, run `vercel rollback dpl_6YKBm7SZXNyY1BeLCEWVF5ciSDtT --scope classendo` and recheck the live alias. Application rollback preserves the additive schema and storage changes.
- Production preparation: both additive resource-library and My Classes migrations committed after an isolated restore rehearsal. All 2,760 private resource assets and 25 replacement lesson-pack PDFs passed checksum verification. The original lesson-pack PDFs were backed up locally before replacement.
- Post-promotion checks: homepage, Free Resources, spelling resource page, login route, authenticated dashboard and saved lesson access, and existing teaching-tool routes passed. Live PDF and DOCX bytes matched the manifest. The production sitemap returned 770 URLs and included pages from all four new resource collections.

## Pre-release production baseline — 17 December 2026

Before promotion, the `classendo.com` alias resolved to READY deployment `dpl_6YKBm7SZXNyY1BeLCEWVF5ciSDtT` in the `learning-platform` project. Its Vercel source type is CLI and the deployment metadata does not identify a Git commit. The Free Resources release candidate uses documented production baseline `db0a1ddb96c80ddecb9fd9ecfb7a9a4dbc135b49`; do not claim that Vercel independently proves this deployment-to-commit mapping. The release candidate must remain a reviewed commit and be rebuilt with production configuration after explicit approval.

The production Supabase project is `tsccyjrniiamnwgrtvpw`. Read-only catalog checks on 17 December found none of the required `resource_library_settings`, `resource_guest_windows`, `resource_favourites`, `resource_recent_downloads`, `resource_library_events`, or `resource_classes` tables, or `record_resource_download(uuid,text,text,text)`. A read-only check confirmed all seven objects in the isolated staging project. The migration SQL is additive: it creates new service-role-only tables and a download RPC referencing `auth.users`; it does not alter saved lesson, worksheet, subscription, entitlement, or authentication tables. Existing staging application tests exercise these flows. A fresh idempotent migration replay was not performed because the isolated Supabase SQL editor required an authenticated dashboard session that was unavailable during this pass; production must not be used as a rehearsal environment.

Production Supabase showed daily physical backups for 10–16 December, with the latest at 16 December 21:45 UTC. Point-in-time recovery is not enabled. Database backups do not include Storage objects. Confirm a current backup immediately before migration and retain separate recoverable copies/checksums for any objects to be replaced.

Production Vercel has the existing Stripe, Resend, Supabase, verification and rate-limit environment variable names assigned to Production; secret values were not read. The `classendo-staging` Preview project has no Stripe key or price ID variables, so its pricing API remains blocked until separate Stripe test-mode configuration is provided. Production has no `RESOURCE_LIBRARY_ENABLED` variable; absence keeps the new production catalogue gate closed.

The production `free-resources` bucket is public and contains the 25 twelve-card PDFs under `12-card-packs`. A separate private `resource-downloads` bucket is not present. The approved catalogue manifest contains 2,760 unique PDF/DOCX assets (1,317,082,549 bytes); all 2,760 source files passed a local SHA-256 dry run against their content-hash object keys, and the largest is 955,680 bytes. The 25 corrected PDFs (78,415,502 bytes total) passed a separate checksum dry run against a committed manifest; each differs from its backed-up original. `scripts/upload-resource-assets.mjs` is dry-run-first, target-locked to the production project for any apply, verifies private/public bucket modes, verifies uploaded checksums and requires a separate backup directory before legacy replacements. No production bucket was created or changed. Keep the 25 PDF replacement action separate.

The release candidate uses separate client-safe and server-only catalogue gates. Production pages require `NEXT_PUBLIC_CLASSENDO_ENV=production`, build-time `NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED=true`, and the exact production Supabase URL. Server actions, APIs and signed downloads additionally require `VERCEL_ENV=production` and `RESOURCE_LIBRARY_ENABLED=true`. Staging requires its staging marker, staging Supabase URL and `CLASSENDO_ENV=staging`; project mismatches and Preview deployments fail closed. Neither production gate variable is currently configured, so catalogue pages and resource endpoints remain disabled there. Focused checks cover both gates, staging, default-off production, explicit production enablement and cross-project/Preview denial. Because `NEXT_PUBLIC_*` values are inlined at build time, set both production flags only for the approved release build after the migrations and private bucket are ready.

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

## Free Resources release candidate preparation

This branch starts from production source `db0a1ddb96c80ddecb9fd9ecfb7a9a4dbc135b49` for deployment `dpl_6YKBm7SZXNyY1BeLCEWVF5ciSDtT`. Its Free Resources source was reconciled from the retained assembly associated with staging deployment `dpl_CrsKJPenMBiArsV3Q87XJtUSrv4w`. Vercel exposed only part of that deployment's file inventory; exact source equivalence has not been established. Later production game, admin and classroom changes were retained. Preview testing must validate the resulting merge before release approval. Production library gate, schema, private storage, Stripe staging configuration and 25 corrected storage PDFs remain separate release prerequisites.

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
