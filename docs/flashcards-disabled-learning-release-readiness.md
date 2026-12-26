# Flashcards release with learning disabled

## Decision and status

Persistent learning is deferred. Preserve its implementation, migrations and evidence. No production learning migrations or secrets are required for this release. No deployment or production changes were made during this preparation.

**Core release verification remains incomplete.** The authenticated resource download passed. Creator upload, cross-account access boundaries and final server-generated PDF output remain unverified for the reasons below.

## Evidence reused and new findings

- Existing release regression, TypeScript, targeted lint, search, checklist and authenticated lesson workflows are recorded in [the Premium report](flashcards-premium-staging-verification-2026-12-26.md). They were not rerun.
- On the reviewed staging Preview, the mixed pasted list `cat, dog ball horse, run, play, jump` opened the combined correction dialog. Accepting it preserved the ordered list. This exercises the ordinary pasted-list search and correction path with learning off. The code calls the normal search review with an empty learned-pair list when disabled. The client skips feedback recording and the server rejects collection unless both flags and the environment safeguards allow it.
- Read-only Vercel configuration inspection found neither learning flag set for production or staging Preview. The staging production-style fixture path is restricted to the local fixture environment. No learning secrets were configured or feedback submitted for this check. Verify the production flag values again immediately before building.
- A real authenticated Free Word resource download produced a valid DOCX archive containing the document, 897,443 bytes. This was a staging download.
- The Premium trial account reached Creator and selected a synthetic PNG. The upload was rejected with “Verify your email before uploading Creator content.” No custom card was created, so usage remains unverified. The closed verification investigation explains the account state.
- The lesson-plan PDF export returned “PDF export is disabled in staging until browser egress is isolated.” This is an existing staging safety control in `lib/pdf/browser.ts`. It was not bypassed. Print Now was invoked, but no final printed or saved output was verified.
- Private lesson and worksheet save/retrieval and other Premium workflows were previously tested. Cross-account denial requires two independently authenticated staging accounts; the available browser session supplies only one identity. No cross-account result is claimed.
- Other entitlement behaviour is covered by the prior report and owner review. Creator's verification gate prevented the remaining actual upload test.

## Guarded release preparation

The production script now rejects production learning flags unless absent or explicitly false, both at preflight and immediately before upload. This is a release-control change only. The application learning implementation is unchanged.

Live production was read-only verified as deployment `dpl_3RZhQaBSxGy5NsJAm1zNrxV9tPW1`, source `e41caebb09c07e90da9ec4b2d0567fc1326bd39e`, and is the immediate rollback candidate. The reviewed staging Preview `dpl_6VedmN5zXCpyijUxEYHXaUXriM2J` is READY at application commit `1457d32fd5037cfa3f779ba739cf7608a4087b68`. The branded staging alias currently points to the older production source. Subsequent report and release-control commits are not deployed.

The existing production guard requires the branded staging deployment to match the exact clean candidate commit. This gate currently fails. After the remaining core checks and owner review, obtain staging deployment approval for the final committed candidate and verify the branded staging alias and source metadata. Then use the guarded production preflight. The standard guard includes release checks; reuse existing evidence for unchanged code and avoid an additional general audit. Production deployment requires explicit approval for that exact commit. The guarded script creates a production-configured candidate without a domain assignment. Promotion and alias verification require the approved release procedure.

Before final approval, use an already verified Premium staging account for a real Creator upload and custom-card handoff, and two separately authenticated staging accounts for private/public access and ownership denial. Verify final print/export through an approved safe environment that supports it. Do not disable the staging PDF egress guard or change authentication to force these checks. Record the results and remove only test artifacts.

No payment, authentication configuration, learning migration, or production deployment was initiated.

## Final staging verification — 26 December 2026

- Corrected only the owner's existing staging Classendo verification timestamp after checking the matching email-provider identity. The existing trial and saved data were retained. A synthetic Creator PNG uploaded successfully, its custom card was saved and added to the tray, and Classroom displayed all eight cards including the custom image.
- The owner created and signed into a separate Free staging account. The owner saved distinct private and public QA lessons. In the second authenticated session, Community search listed the public QA lesson and omitted the private one. The private Flashcards edit link did not restore the owner's cards. Community displayed the expected Free-plan restriction. This verifies the UI access boundary, with no cross-account mutation attempted.
- Archived both QA lessons through My Page and restored the original seven-card tray. The synthetic Creator upload remains in the owner's staging library because image deletion is irreversible.
- The owner confirmed a successful physical PDF print. Existing isolated PDF output evidence was reused. The affected PDF and export implementation is unchanged from the reviewed source. The staging PDF egress guard remains enabled and server-side staging PDF generation was not tested.
- Existing authenticated Word download, entitlement, search and release-suite evidence remains valid. The application tree is unchanged from reviewed commit `1457d32fd5037cfa3f779ba739cf7608a4087b68`; subsequent changes are documentation and release controls only. The guarded staging script can reuse that evidence only when its application-tree comparison passes.
- Persistent learning remains disabled. No learning migrations or secrets are needed for this release. Production deployment remains subject to explicit approval of the exact staged commit.
