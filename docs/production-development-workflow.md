# Classendo production baseline and development workflow

## Mandatory guarded release completion

Use the GitHub `codex/production-baseline` branch as the development baseline. Push the exact reviewed candidate to a GitHub feature branch before production preflight. Its source must descend from the current remote baseline, which must contain the live production source. Do not force-push or replace an unexpectedly advanced branch.

1. Use the existing protected staging workflow and obtain approval for the exact staging SHA. Record **Staging approved**.
2. Run `node scripts/deploy-production.mjs --check <clean-candidate-checkout>`. After explicit deployment approval, set `CLASSENDO_PRODUCTION_APPROVED_COMMIT` to the full SHA and run the same command with `--deploy`. The script uploads a Git archive and tags its source tree and provenance. Verify the unaliased production candidate and rollback readiness.
3. With the same approval variable set, run `node scripts/promote-production-release.mjs <deployment-id> <source-sha>`. It checks GitHub retrieval, baseline ancestry, staging, deployment identity and archive metadata before promotion. A GitHub release journal is created under `codex/releases/<deployment-id>` before promotion. The resulting state is **Production deployed — pending finalisation**.
4. Perform the existing production smoke and regression checks on both domains. Run `node scripts/finalize-production-release.mjs --verified <deployment-id> <verification-reference>` to record **Production verified — awaiting owner approval**. References must identify real verification evidence and contain no secrets.
5. Only after the owner approves finalisation, set `CLASSENDO_PRODUCTION_FINAL_APPROVED_DEPLOYMENT` to the deployment ID and run `node scripts/finalize-production-release.mjs --approve <deployment-id> <owner-approval-reference>`. The command records approval, pushes the documentation record and exact deployed source to the authoritative baseline without force, and verifies a fresh checkout and both live aliases before reporting **Release complete**.

If a command is interrupted, rerun the same command with the same references. The remote journal preserves progress. A lost promotion response can be reconciled by rerunning the guarded promotion. A lost baseline-push response can be reconciled from the matching release record. If the baseline or live deployment changed unexpectedly, stop and reconcile manually. Never overwrite remote history. The deployed application SHA remains distinct from the documentation-only baseline commit.

The journal and metadata provide repository-level enforcement and recovery. A privileged operator can bypass them with direct Vercel CLI/API commands or forge metadata. Do not use direct promotion for routine releases. Platform permission changes would require separate approval. Keep existing rollback procedures and verify both aliases after a rollback. Persistent vocabulary learning remains disabled.

Run `node --test tests/production-release-safeguard.test.mjs` for the isolated safeguard tests. They use temporary Git repositories and a mock deployment driver.


## Current production release — Final PDF diagnostic removal, 26 December 2026

- Application source `60c475d1089289b69951eb5190e1e2b04cd6f2a1` is live as READY deployment `dpl_97EQtycZABhbV5Tihig93BZUCAqU` on both `classendo.com` and `www.classendo.com`. Protected staging deployment `dpl_7sJYaLidWG6nAEyhv53ifebyFQK4` used the same source.
- The guarded release checks, release suite, TypeScript, lint and Google guard passed. Candidate public routes returned 200 and unauthenticated PDF export returned 401. Both live aliases and public smoke routes were verified after promotion.
- Compatible rollback `dpl_392ker3B62viNnUptAjwgAJUdLce` is READY with source `048aff8f067783462da16a84e800430074674f72`. For a critical regression run `vercel rollback dpl_392ker3B62viNnUptAjwgAJUdLce --scope classendo` and verify both aliases. The immediately preceding deployment contained temporary diagnostics.
- Application code matches the pre-diagnostic source, including removal of the temporary PDF resource instrumentation. Persistent vocabulary learning remains disabled. No environment, database, Storage or membership changes were made. The underlying PDF failure remains unresolved; no permanent fix was deployed.
- See [diagnostic evidence](worksheet-pdf-production-diagnostics-2026-12-26.md) and the [engineering proposal](worksheet-pdf-engineering-proposal-2026-12-26.md). Documentation commits after the application source do not identify a new deployment.

## Current production release — PDF diagnostic removal, 26 December 2026

Application source `048aff8f067783462da16a84e800430074674f72` is live as `dpl_392ker3B62viNnUptAjwgAJUdLce` on both production domains. Its application tree matches the prior release source `71f45d1299b8427607f81bd102243a9e36367536`; this release removes the owner-approved temporary PDF diagnostics, not the underlying PDF bug. The pre-diagnostic deployment `dpl_GUkcfuiR5PMNKz8hTh73XH7iuC9K` remains READY as a compatible application rollback candidate. The temporary diagnostic deployment was `dpl_B8U1JupvozYZa9mWxVVoChRkDC1i`. Staging `dpl_ANT1uD8rGdASLGakJkMWUKK4krnf` used the same removal commit and remains protected. The guarded preflight, release suite, TypeScript, lint and Google guard passed; both live aliases and public routes passed smoke checks. Persistent vocabulary learning remains disabled. No environment or database changes were made. See [diagnostic evidence](worksheet-pdf-production-diagnostics-2026-12-26.md); the PDF export failure remains unresolved.

## Current production release — Worksheets and Printables, 26 December 2026

The approved application source `71f45d1299b8427607f81bd102243a9e36367536` is live as `dpl_GUkcfuiR5PMNKz8hTh73XH7iuC9K` on classendo.com. The immediate rollback candidate is `dpl_EjLvnatDrRx7SyEoajAWcBj1KeTY` (source `ce0e5a9d159f57ef8def6d490cddfa3dd1c69ed1`), verified READY. The candidate was built using production configuration and approved staging `dpl_BBY4cUcmrhrhh4txwtrkz7WifyPq`.

An initial promotion was rolled back after browser worksheet PDF exports failed. The same error was reproduced on the previous version, and the exact approved candidate was re-promoted. See [release verification](worksheets-printables-production-release-2026-12-26.md) for limitations. No database or Storage migration was applied. Persistent vocabulary learning remains disabled.

## Authoritative production baseline — Games and scoreboards, 26 December 2026

- Released application source: `ce0e5a9d159f57ef8def6d490cddfa3dd1c69ed1`. Production deployment `dpl_EjLvnatDrRx7SyEoajAWcBj1KeTY` is READY on `classendo.com` and `www.classendo.com`.
- Approved staging deployment: `dpl_97TUPiXvAb15u3BT7WHocdHnUZ7s`. The production candidate was built with production configuration and promoted after approval.
- Immediate rollback: `dpl_BzMjEzWBi6NCvNvj4z8JosU5n3ST`, source `71fe269a4b9d761caa6a4260c73d299688f24c21`. Run `vercel rollback dpl_BzMjEzWBi6NCvNvj4z8JosU5n3ST --scope classendo` and verify both aliases if a significant regression occurs.
- The guarded release suite, TypeScript, focused lint and Google critical-feature guard passed. Both live aliases resolve to the released deployment. Public Games, homepage, resources, Flashcards and Community routes responded successfully. See [Games release verification](games-production-release.md) for scope and limitations.
- Persistent vocabulary suggestion learning remains disabled. No production environment, database, authentication, Storage or membership configuration was changed. Future work starts from the GitHub `codex/production-baseline` tip.

## Previous production baseline — Lesson images and Premium preview navigation, 26 December 2026

- Released application source: `71fe269a4b9d761caa6a4260c73d299688f24c21`. Production deployment `dpl_BzMjEzWBi6NCvNvj4z8JosU5n3ST` is READY on both live domains.
- Immediate rollback: `dpl_9rX4Ja3DoHskBR9JhJYnQpkAEfaJ`, verified READY, source `77bdea6c2a91826d4f723f035002aa7b2e45abcc`. For a significant regression run `vercel rollback dpl_9rX4Ja3DoHskBR9JhJYnQpkAEfaJ --scope classendo` and verify both aliases.
- Approved staging `dpl_6Zyfhqp8iCnn2GG6xwDVuu5pMHqf` used the same commit. Production was rebuilt with production configuration. Persistent learning remains disabled. No environment, database, authentication, Storage or membership changes were made.
- Start future work from the GitHub `codex/production-baseline` tip after verifying the live source. Documentation commits follow the deployed SHA. See [release verification](preview-image-staging.md).
- Prefer `components/images/ResponsiveStorageImage.tsx` for future vocabulary displays, including V5 integration. Choose candidates for the rendered size and density, retain original fallback and signed-source handling, and preserve stable IDs and saved mappings. Keep Classroom at 1024px and maintain print-quality Worksheet and Printable outputs.

## Previous production baseline — Lesson previews and navigation, 26 December 2026

- Released application source: `77bdea6c2a91826d4f723f035002aa7b2e45abcc`.
- Production deployment: `dpl_9rX4Ja3DoHskBR9JhJYnQpkAEfaJ`, READY and assigned to `classendo.com` and `www.classendo.com`.
- Immediate rollback candidate: `dpl_8HnqtoYEem6v4bhBuWyCjPGj5Ebh`, READY with source `d16f2e44bd84103fae1a0840449fd43f5164926d`. If a critical regression occurs, run `vercel rollback dpl_8HnqtoYEem6v4bhBuWyCjPGj5Ebh --scope classendo` and verify both live aliases.
- Approved staging deployment `dpl_FQ1ze3HDXewFuT1CH8J97GaF9RKB` used the same source. Production was rebuilt with production configuration and promoted after approval.
- Persistent learning remains disabled. No database, authentication, Storage or membership configuration changes were made.
- The authoritative development branch remains GitHub `codex/production-baseline`. Its documentation commits may follow the released application SHA. Start future work from the branch tip and verify the live source.
- See [release verification](lesson-preview-navigation-release.md) for smoke checks and limitations.

## Previous production baseline — Flashcards release, 26 December 2026

- Released application source: `d16f2e44bd84103fae1a0840449fd43f5164926d`.
- Production deployment: `dpl_8HnqtoYEem6v4bhBuWyCjPGj5Ebh`, READY in `learning-platform`, verified on `classendo.com` and `www.classendo.com`.
- Immediate rollback: `dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1`, verified READY with source `e41caebb09c07e90da9ec4b2d0567fc1326bd39e`. For a critical regression, use `vercel rollback dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1 --scope classendo` and verify the live aliases.
- Branded staging `dpl_F2iA9buoMJUi2VNGHWdDdR6LpntB` remains on the exact released source. The production build used production configuration and was verified before promotion.
- Persistent suggestion learning remains disabled. No learning migrations, secrets, or feedback activation were applied. No production database or Storage migration was performed.
- Future development must start from a descendant of the released source on `codex/production-baseline`. This subsequent documentation commit is not the deployed application SHA. Production Git integration remains disconnected.
- See [release verification](flashcards-production-evidence/release.md) for checks and limitations.

## Previous production baseline — 22 December 2026

- Released application source: `e41caebb09c07e90da9ec4b2d0567fc1326bd39e`; live production deployment `dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1`, READY and assigned to `classendo.com` after owner approval. The immediate prior READY production deployment `dpl_7QX7Tn6RL327XK2sgRxMU9XQ4oMg` is the application rollback candidate; verify compatibility and availability before rollback.
- **Single development baseline:** GitHub `smcoyle1986-star/learning-platform`, branch `codex/production-baseline`, checked out in `/Users/Sean/.codex/worktrees/resource-modal-recovery/learning-platform`. The branch tip is a descendant of the released application SHA and includes release tooling and records; documentation-only commits after the application release do not change what was deployed. Fetch this branch and verify the current live deployment source before starting any feature, including the flashcards redesign. Create feature branches from its current tip, preserve all other worktrees, and integrate later production fixes before staging.
- Mandatory release checks: use `npm run test:release`, TypeScript, targeted lint, the Google guard and production/staging environment gates; deploy through `scripts/deploy-staging.mjs` or `scripts/deploy-production.mjs`, which require clean committed source and verify ancestry from the live production commit. Production additionally requires explicit approval, production configuration, candidate verification and rollback readiness. Every deployment must record its exact source SHA and ID. The staging and production artifacts must use the same reviewed application source, while each build uses its own environment.
- The production Git integration is disconnected. Repository scripts do not prevent a privileged direct Vercel CLI/API deployment from bypassing them; global enforcement requires separately approved platform controls. Do not reconnect Git or update `main` without approval. Do not treat the old original checkout or historical worktrees as release baselines.
- No database or Storage migration was performed. Live checks confirmed the homepage showcase, valid PDF and Word files, guest allowance and limit modal, guest registration modal, guest Premium denial and Image Reveal topic preview. Controlled tests cover Free and Premium prompts, class selection and completion preferences; no real customer account was modified to simulate those states.

## Historical release preparation — 22 December 2026

The live alias was verified at `dpl_7QX7Tn6RL327XK2sgRxMU9XQ4oMg`, documented source `46b465abfe434fab0bea26d265a4b42a92c370f9`. The Vercel deployment API now reports `gitCommitSha=46b465abfe434fab0bea26d265a4b42a92c370f9`; retain the original local deployment record as corroboration. The production project is `learning-platform`; staging is the separate protected `classendo-staging` project. The record below for 17 December is historical, not the current baseline. The earlier worktree and branch references below are historical as well.

The authoritative candidate development worktree is `/Users/Sean/.codex/worktrees/resource-modal-recovery/learning-platform` in the separate release repository, branch `codex/resource-modal-recovery`. Until the candidate is reviewed and approved, `46b465abfe434fab0bea26d265a4b42a92c370f9` remains the recorded production baseline. Preserve the other repositories, branches and uncommitted changes; reconcile approved work explicitly, never by replacing the tree with an older worktree. The branch is durably backed by `https://github.com/smcoyle1986-star/learning-platform` as `codex/resource-modal-recovery` (remote `github-release`). Fetch and verify that branch before starting new work; the original checkout is not the release source.

For every release, independently inspect the current `classendo.com` deployment and its recorded source; if its source mapping is unknown or disagrees with the ledger, stop and reconcile it. In the release worktree, run `node scripts/check-release-source.mjs <live-production-full-sha> <candidate-full-sha>`: it requires a clean tree, an exact HEAD, and ancestry from the verified live source. Run `npm run test:release`, the Google critical-feature guard, TypeScript and the applicable real staging integration checks. The automated browser tests use synthetic identities and intercepted API writes; they do not replace a real staging download, guest limit, or account-entitlement check.

Use `npm run deploy:staging` from a clean committed branch. This guarded command fetches the live production deployment and source metadata, rejects candidates that do not descend from it, verifies the staging project ID and the five required production environment values, runs the release suite, TypeScript and focused lint, then deploys the exact commit with source metadata. The production build guard blocks incorrect or missing production library configuration. If live source metadata is missing, the command fails closed. No repository script can prevent a privileged operator from bypassing it with a direct CLI/API deployment from another checkout; enforcing that globally requires a separately approved deployment-control or project-permission change. Do not describe this command as an unbypassable platform control.

For production, use the release-tooling branch's `scripts/deploy-production.mjs` with a separate clean checkout of the exact approved staging source. Run `--check <checkout>` before asking for owner deployment approval. After explicit approval of that SHA, set `CLASSENDO_PRODUCTION_APPROVED_COMMIT` to the approved SHA and run `--deploy <checkout>`. The command checks the live production ancestry, requires the branded staging deployment to use that exact commit, checks production project and environment settings, runs the same release suite, TypeScript, lint and Google guard, and creates an unaliased production-configured candidate. It rechecks the deployment identities and settings immediately before upload. Test the candidate and obtain no additional authorization beyond the owner's approved deployment scope before promoting; verify the live domain, and retain the former live deployment for rollback. Never promote a staging-configured artifact.

Only after successful production verification, record the released application SHA and deployment ID in this workflow and the authoritative development instructions, update the durable release branch, and require future work to start from a descendant of that released SHA. Preserve the prior checkout and unrelated work. A later documentation-only record must name the application SHA and must not be mistaken for the deployed commit.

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

## Current production baseline — worksheet PDF reliability

The approved deployed application source is `7a06c5c81f3fc7fae4f32f3061dd1ef88c763909`, served by `dpl_7PbPA2nBsT1WFRNQPx2njC2sr4dQ` on both production domains. The owner approved the live PDF review. The rollback deployment `dpl_97EQtycZABhbV5Tihig93BZUCAqU` is recorded in the release record; confirm its availability before any rollback. See [the release record](worksheet-pdf-production-release-2026-12-27.md). Start new development from `codex/production-baseline`, which includes the deployed source and subsequent release documentation. Production Git integration remains disconnected.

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

## Reusable staging test accounts

Before authenticated staging review, follow [the staging test-account workflow](staging-test-accounts.md).
Use the normal login and existing verification and membership policies. Keep
persistent vocabulary learning disabled.
