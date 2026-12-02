# Phase 5I release preparation

Status: candidate prepared for review; production migration and deployment are not authorised by this preparation request. Protected staging deployment `dpl_9ZGnf8nbaRoBrQeri3p2KRRFofPg` is READY at https://staging.classendo.com; it was built from the Phase 5H working source, not a Git commit. The release candidate commit that contains this document identifies that source. The deployable source was compared to the staging upload directory; verify the release-day checkout and production configuration before deployment. Production hotfix ancestors: `54f1245`, `ee5f7ba`, `b3acc01`.

## Migration proposal and preconditions

`production-migration-PROPOSED.sql` combines the staging-tested 5F and 5H SQL in one transaction: (1) outcome coverage and observations, (2) worksheet resource constraint, (3) additive analytics-event types, (4) service-only paginated directory and profile functions. It preserves the current event-type expression, aborts on unexpected constraints or pre-existing new objects, and does not alter auth, billing, trial or customer records. Existing application code can continue working with the additional tables, functions and allowed event types. This is a proposal, not a verified production migration: on release day independently verify project reference `tsccyjrniiamnwgrtvpw`, current schema/function definitions, object absence, ownership, RLS/grants, constraint semantics and latest backup. Check for duplicate event types and stop if the preconditions differ; do not force the migration through. Rehearse the exact proposal in a rollback-only transaction against an appropriately matched database before approval. Take and securely retain the original event-type constraint definition and relevant permissions. Review transaction/lock and table validation impact against production size. No SQL or credentials should be sent to chat.

## Release sequence (requires separate production authorisation)

1. Confirm the exact committed source and trusted build environment, current production deployment ID/domain, Vercel production project and environment, clean build provenance, database target, available backup and rollback operator. Protect production credentials. Do not promote the staging artifact.
2. Complete the preflight above and approve the exact migration and rollback. Apply it using `ON_ERROR_STOP` as a single transaction; abort on any mismatch. Check new objects, ownership, RLS, service-role-only grants, event-type constraint and old-application compatibility.
3. Build and deploy the committed candidate with production configuration and assets; verify the deployed commit and domain. Check admin authentication/MFA, navigation, existing customer-facing functionality and errors without modifying real customer accounts or resources.
4. With an authorised owner, read-only compare a small representative set of production aggregates against authoritative sources and disclose incomplete coverage. Verify KST boundaries and exclusions; compare billing to Stripe without creating transactions or changing accounts. Investigate mismatches before relying on figures.

## Recovery

Application rollback: record the current production deployment before release, then use Vercel's documented rollback/promote capability to restore that exact prior deployment and verify the domain and smoke checks. The additive migration is designed to remain compatible with that application, subject to release-day verification. Do not promote staging or change production environment values.

Database rollback: first roll back the application and stop new outcome writes. Prefer leaving the additive schema and expanded constraint in place to preserve generated observations. Do not blindly drop tables or narrow constraints: newer event types and observations may now exist. If a database reversal is genuinely necessary, separately approve and review a data-preserving plan against the original constraint/grants and current rows; use the existing backup and documented provider recovery as a last resort. A full database restore risks losing intervening customer activity and is not pre-approved.

## Known limitations and release-day validation

5F: consent, pre-instrumentation history, best-effort delivery and unavailable dimensions limit outcome and retention coverage; staging PDF instrumentation was not tested end-to-end. 5G: real financial data and Stripe reconciliation were not tested in staging; payment attribution, discounts, refunds and historical coverage may be partial, and several churn/renewal, reactivation and purchase-funnel metrics remain unavailable. Compare representative Stripe data on release day. 5H: inactivity, payment-backed segmentation and verification/acquisition directory filters are unavailable; linked guest accounts do not establish registration, activity can be partial, and production-scale query behaviour remains to be checked. Vercel visitor reporting remains unavailable. Avoid interpreting unknown as zero.

## Continuation

Resume from this document and `docs/staging-progress-2026-11-27.md`. Reconfirm current production deployment and schema; request explicit production migration/deployment approval before acting. Do not repeat completed phases or staging validation unless relevant source or schema has changed.
