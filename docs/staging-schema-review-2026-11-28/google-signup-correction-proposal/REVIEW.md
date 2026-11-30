# Staging-only Google signup correction proposal

Approval required. The rollback-only synthetic Google completion test reached an ambiguous `signup_conversion_id` in `complete_classendo_google_signup`. Its staging source matches the read-only production schema export. This establishes a staging failure and a potential production signup/trial risk, not the rate of production impact. No production writes or runtime tests were performed.

The proposed function change qualifies the conflicting email-verification table references and preserves the function body otherwise, signature, owner, existing EXECUTE ACL, SECURITY DEFINER and empty search path. The guarded SQL checks the observed staging function definition hash and security metadata before change and checks security metadata afterward. Review the diff; run only on staging within a transaction after explicit approval.

Afterward rerun the full synthetic verification, 14-day trial, signup-conversion, replay, lesson-save and cross-user tests under rollback. Real Google login and OAuth callback remain untested until the separate Google test project is configured. Any production change requires separate review, testing and approval.
