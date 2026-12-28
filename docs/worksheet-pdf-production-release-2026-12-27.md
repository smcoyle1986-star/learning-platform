# Worksheet PDF reliability production release

- Approved application source: `7a06c5c81f3fc7fae4f32f3061dd1ef88c763909`.
- Production deployment: `dpl_7PbPA2nBsT1WFRNQPx2njC2sr4dQ` (READY, `learning-platform`).
- Both `classendo.com` and `www.classendo.com` resolve to this deployment. Vercel sourceCommit metadata matches the approved source.
- Previous production / rollback: `dpl_97EQtycZABhbV5Tihig93BZUCAqU`, source `60c475d1089289b69951eb5190e1e2b04cd6f2a1`, confirmed READY.
- Scope: request-owned Chromium workspaces and cleanup, concurrency and temporary-space safeguards, retryable errors, and print-image resolution selection with original fallbacks and single-render export.
- Production verification recorded successful worksheet and Print Cards requests, Free Resources downloads, homepage banner and navigation. The owner subsequently manually reviewed and approved live PDF downloads. Available runtime logs showed no PDF errors in the checked window. Production temporary-storage usage was not exposed by telemetry; separate private-membership test accounts were unavailable.
- No database migrations, Storage or configuration changes were made. Persistent vocabulary learning remains disabled.

This documentation-only record follows the deployed application commit. The authoritative baseline contains that exact commit in its history; use the application source SHA above when identifying the deployed release.
