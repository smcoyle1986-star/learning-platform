# Staging verification reminder investigation

## Finding

The observed reminder on the staging Premium trial account is explained by its Classendo verification record. A read-only staging query found an email-provider account with a Supabase confirmation timestamp, a matching Classendo verification row and a null Classendo verified_at. The trial was activated separately during staging testing. Supabase confirmation alone does not satisfy the existing policy for email/password accounts.

The status endpoint calls getClassendoVerification, which uses get_classendo_verification_grace. The database checks the matching Classendo verified_at, or a confirmed Google-provider identity. The client renders the reminder when the returned verified flag is false. It refreshes on mount, window focus and visibility changes. A stale browser session is not needed to explain the result.

The deployed production source e41caebb09c07e90da9ec4b2d0567fc1326bd39e contains the same reminder, status endpoint and server verification logic. Its recorded Google verification SQL uses the same substantive verification predicate as the current staging function. The staging function returns a null deadline, consistent with the current application no longer using deadline countdowns. Production account data and live production database function definitions were not inspected or changed.

## Release handling

This is a staging test-account state discrepancy following manual trial activation, with Resend intentionally unconfigured. The Classendo verification timestamp is missing for this account, not a new application field or a regression in the compared code. Do not treat Supabase confirmation as proof of Classendo email verification. The finding does not establish that all production accounts have matching verification records.

No Resend configuration, authentication changes, database writes or deployment were made for this investigation. The reminder is documented as an expected consequence of the staging test setup. Continue release preparation with the existing outstanding learning, alerting and integration gates in the Premium verification report.
