# Flashcards final release verification

## Verdict

NOT READY FOR PRODUCTION. The owner approved the visual review. Real authenticated Free and Premium integration and automated cleanup failure alerting remain unverified. Persistent learning is disabled in the reviewed staging deployment.

## Candidate and baseline

- Reviewed application source `6ecf8098383f44adb0433471c8a6ae307411c1a8`
- Staging `dpl_FyHG3QwejL85gxH2gRG2wwrZKVUB` [Flashcards](https://classendo-staging-2w9b299xm-classendo.vercel.app/flashcards)
- Vercel reports READY, the staging project ID and exact source metadata.
- Live classendo.com still resolves to `dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1`. The release record identifies source `e41caebb09c07e90da9ec4b2d0567fc1326bd39e`. The fetched authoritative baseline `0e29378a9b2bd4c68e28622c13136111aebe06c6` and released source are ancestors of the candidate.
- The subsequent feature branch commit records deployment evidence only. No application changes are required by this review.

## Evidence

The release suite passed from a clean archive of the reviewed source, including the production guard, homepage, resource prompts and allowances, class tracking, and game modal checks. TypeScript and targeted lint passed. The 12 learning policy tests, embedded PostgreSQL learning tests including retention and rollback, and 23 targeted search, tray and return tests passed.

Reuse the staging Guest checks and local desktop/mobile checks recorded in [staging review](flashcards-refinement-staging-review.md). Earlier staging records in the local staging release progress document establish the approved migrations, fixture installation, a successful scheduled cleanup test and concurrent synthetic threshold checks. These checks preceded the final application candidate. The staging backup and restoration evidence is retained separately with explicit pg_cron and Storage limitations. No infrastructure preparation or migration was repeated for this review.

## Outstanding checks

Use isolated staging Free and Premium accounts with authorized access. Verify lesson and worksheet save, retrieval, edit, deletion, ownership and public/private visibility, existing saved lessons, Creator upload and custom cards, entitlement boundaries, tray handoffs, Classroom, games, printables, Lesson Plans, Community, My Page, resource downloads, favourites and classes. No production accounts or real payments are needed. Account credentials were not available in the existing release evidence.

Verify automated alert delivery on a controlled staging cleanup failure, including detection of missed runs. The daily staging job and its successful test run are recorded, but an alert integration has not been established. With an isolated staging learning deployment and synthetic feedback, verify actual consent, acceptance, rejection, thresholds, withdrawal, unavailable/disabled behaviour and cleanup through the application. Earlier rollback-only database checks covered expiry, retention, withdrawal and concurrent thresholds. They do not establish end-to-end authenticated behaviour or alert delivery. Remove only test data after verification. Keep learning flags off until these gates pass.

## Guarded production sequence

1. Resolve the outstanding checks and record owner approval of the exact candidate and any updated staging deployment. Recheck live production source and baseline ancestry, clean source, current release checks and production feature gates. Preserve the Free Resources configuration and existing functionality.
2. Obtain separate explicit approval for production migration and configuration changes. Verify the production project, current database schema, function ownership and privileges, current restorable backup and Storage recovery limits. Review and apply `migration.sql` once only if absent, then `retention-12-months.sql` after its preconditions pass. Verify RLS, RPC permissions and retention using read-only checks. Never apply `draft-migration.sql`.
3. Configure distinct production HMAC and cron secrets securely. Confirm the correct production project and scheduler and alert monitoring. Build the reviewed source with production configuration and learning flags disabled. Enable both learning flags only after monitoring, consent and cleanup have been verified and activation approved. The public flag requires a new production build.
4. Use the guarded production workflow to build the exact reviewed commit for the production project. Verify deployment metadata, live aliases and read-only smoke checks. Record the deployment ID, migration results and rollback ID. Update the authoritative production baseline after successful verification without reconnecting Git deployment automation.

## Rollback

The current live deployment `dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1` is the immediate rollback candidate after a new release. The older recorded fallback `dpl_7QX7Tn6RL327XK2sgRxMU9XQ4oMg` is also READY in the production project. Recheck availability and database compatibility immediately before any approved rollback. Disable learning collection first and retain cleanup and the signing secret while retained data expires. An application rollback does not reverse database writes. Preserve additive schema and arrange independent cleanup if the rollback removes the cron endpoint. Destructive SQL rollback requires separate approval and a data recovery plan.

No production deployment, database or configuration changes were made during this verification.
