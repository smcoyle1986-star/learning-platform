# Reusable staging test accounts

The isolated `classendo-staging` Supabase project is `abtlfkrxdxbhgkjgqxiu`.
Production is `tsccyjrniiamnwgrtvpw` and must never be used for this workflow.

## Accounts

- `classendo-staging-qa-free@example.com` — Classendo verified, Free.
- `classendo-staging-qa-premium@example.com` — Classendo verified, Premium test subscription state, no Stripe association.
- `classendo-staging-qa-unverified@example.com` — Supabase Auth confirmed, Classendo verification deliberately pending. Use for Classendo verification restrictions. The existing grace policy still applies.

Generated passwords are stored only in the local macOS Keychain under service
`classendo-staging-qa`, with account names `free`, `premium` and `unverified`.
No password, access token, session, or service key belongs in Git, logs, screenshots,
traces or reports. Keychain entries are machine/user specific. Use the approved
secure credential-sharing process for another authorised workstation.

## Browser tests

Verify the deployment belongs to `classendo-staging` and its Supabase URL matches
the staging project before signing in. Vercel Deployment Protection is separate
and requires an authorised session. The helper in
`tests/helpers/staging-test-account.mjs` signs in through the ordinary login page
using Keychain. Import `signInStagingTestAccount(page, "free" | "premium" |
"unverified", stagingUrl)` in an authorised Playwright test. Disable tracing,
screenshots and verbose logging during credential entry. Use separate browser
contexts for cross-account tests. Create clearly synthetic private lessons and
folders, and do not alter real customer data.

The application's verification is separate from Supabase Auth confirmation.
For the unverified test, the Auth email is confirmed so normal login works while
the Classendo verification record remains pending. Test the existing protected
features and grace policy as implemented. Do not disable verification or RLS.

## Provisioning and recovery

Use the Supabase Auth signup/admin facilities only in the verified staging
project. Generate unique passwords and store them in Keychain before signup.
For Classendo verification, use the staging SQL Editor or authorised service
administration to set `classendo_email_verifications.verified_at` and the matching
normalised email for the two synthetic verified users only. Leave the third
record pending. Confirm the exact user IDs, synthetic metadata and email before
writing. For Premium, set the isolated synthetic user's `user_subscriptions`
state to `active` / `premium` with no Stripe customer or subscription. Keep Free
as `free` / `free` and check no trial or complimentary entitlement is active.
Never alter real accounts, global auth settings, email delivery, policies or
production data. Verify the resulting status using the normal billing and
verification endpoints.

If Keychain entries are missing, stop and use authorised secure recovery or
provision a new explicitly synthetic staging account. Do not reset a real
account or place credentials in a repository. No application verification
bypass is needed. Persistent vocabulary learning must remain disabled.
