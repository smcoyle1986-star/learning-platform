# Flashcards staging verification — 26 December 2026

## Status

Premium trial activation and representative real authenticated staging checks passed as described below. Production remains unchanged. Release activation remains blocked by the outstanding learning and alerting checks and the gaps listed below.

This supplements [the final readiness report](flashcards-final-release-readiness.md). Earlier evidence remains valid where the application change did not affect it.

## Changes since the previous report

- Fixed combined search correction when a list includes a vocabulary item absent from the catalogue. The previous segmentation required every word to be known, so a query such as `cat, dog ball horse, run, play, jump` could leave a multiword group unsplit. The revised logic can preserve an unknown word alongside independently recognised list words and still requires confirmation.
- Restored the compact getting-started checklist on appropriate teaching selection pages alongside the lesson tray. Reused the existing checklist and progress logic, with contextual placement.
- Guarded staging deployments were verified for commits `55e349e` and `1457d32`. The latest review page is [Flashcards](https://classendo-staging-50s6xlw6a-classendo.vercel.app/flashcards), from `1457d32fd5037cfa3f779ba739cf7608a4087b68`.
- The search fix passed 24 focused tests. The checklist passed three focused tests. The guarded staging release checks, TypeScript and targeted lint passed. Existing lint warnings remain.
- The owner's existing staging account received its 14-day welcome trial through a guarded staging-only update. No subscription payment or paid entitlement was created. The dashboard displayed active Premium trial access and the checklist progressed to 4/6.

## Real authenticated Premium checks

The owner’s existing signed-in staging session was used. These are application checks against the staging deployment, distinct from the earlier local fixture tests.

| Workflow | Result |
| --- | --- |
| Save and retrieve a private lesson | Passed, seven cards returned in My Page |
| Edit a saved lesson in Flashcards | Passed, changed and restored test text and saved |
| Favourite and unfavourite | Passed on the test lesson |
| Classroom and Games | Passed lesson handoff, game launch and exit |
| Print Cards | Preview and controls loaded; final print output not verified |
| Worksheet | Saved and retrieved a private matching worksheet |
| Lesson Plans | Generated a plan from a saved lesson; export control enabled |
| Community | Library loaded and identified the owner's lesson |
| My Resources and My Classes | Pages loaded; created, expanded and archived a test class |
| Creator | Premium upload interface and quota displayed; actual upload not verified |
| Resource download | Browser blocked the signed PDF navigation; actual download not verified in this session |

Temporary QA lesson, worksheet and class were archived. A read-only check confirmed their archived state and private visibility where applicable. During cleanup an existing lesson was briefly archived by mistake, then restored. Its active and private state was confirmed. The original seven-card tray was restored. The account's trial and genuine checklist progress remain in place.

An email verification reminder remained visible even though the staging auth record showed a confirmation timestamp. The staging email-provider account lacks the separate Classendo verification timestamp. See the [investigation](flashcards-verification-reminder-investigation.md) for the baseline comparison. Administrator image generation remains unconfigured; this is separate from the teacher Creator upload flow.

## Remaining release requirements

- Complete actual Creator upload and custom-card checks, real resource download and final print/export output checks. Cross-account ownership and private/public access denial require a second independently authenticated identity. The owner's earlier Free review is useful evidence, but does not prove these boundaries.
- Verify combined search correction for the reported query under the Free account if not already covered by the owner's retest.
- Persistent suggestion learning remains disabled. Earlier migration, retention, RLS, threshold, withdrawal and scheduled cleanup database evidence is recorded in the previous report and staging release records. These checks do not establish application-level consent, submission, qualification, withdrawal or disabled-mode behaviour.
- Establish and verify automated alert delivery for both failed and missed cleanup runs using existing infrastructure where possible. The daily job and a successful test run are already documented. No alert delivery has been verified.
- Verify end-to-end learning in an isolated staging activation with synthetic feedback after monitoring is ready. Keep production learning disabled until approval and all activation gates pass.
- Obtain final approval of the exact candidate and separately approve production migration, configuration and deployment using the guarded sequence in the prior report. No production changes or payments were made.

No new migration or production deployment was performed for this verification.
