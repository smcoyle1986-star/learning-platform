# Site-wide lesson tray: staging review

The shared tray reuses the Flashcards tray controls and the existing account and guest tray stores. It is available from site navigation and game headers. The modal offers actions appropriate to the current activity, with Edit Lesson and a tab-local, account-scoped return link. Games and other activities that may lose in-progress state ask before navigation. Worksheet drafts are held in session storage for the return; guest Lesson Plan drafts are retained when the tray changes. A running game continues using the cards it started with until a new game is started.

## Release gates that remain open

The synthetic local Guest, Free and Premium checks are not a substitute for authenticated staging integration. Real Free and Premium staging checks, including saved lessons, Creator, Classroom, games, worksheets, printables, Lesson Plans and Community, remain outstanding. Do not claim those checks passed without executing them with authorised test accounts. The user has chosen not to provide account credentials at this stage.

Suggestion-learning production readiness also remains open: verify the staging-only scheduled cleanup and its failure alerting, consent and withdrawal handling, and the 12-month sealed-outcome retention with authorised integration tests before enabling the feature. Keep existing environment safeguards and feature flags in effect. This tray change does not authorise a database migration, a production deployment, or enabling learning.

The work in an active game, Classroom session or other activity may be reset when leaving; the confirmation makes that explicit. Review responsive navigation and the return workflow in staging on desktop and mobile before promoting a release.
