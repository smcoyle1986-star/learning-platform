# Classendo Phase 5 — Admin Dashboard Redesign

## Objective

Redesign the Classendo admin dashboard into a coherent, permanent business intelligence and administration platform.

The audit is complete. All seven dashboard sections have been discussed and approved by the owner.

The dashboard must measure Classendo's three fundamental business objectives:

1. Acquiring more users.
2. Increasing meaningful engagement and retention.
3. Converting users into paying Premium subscribers.

Do not organise analytics around individual feature releases. Every future feature should fit into the shared reporting architecture without requiring another dashboard redesign.

## Development constraints

- ZERO additional usage resets remain available. Credit efficiency is essential.
- Continue from the established authoritative development worktree and staging environment.
- Reuse the completed Astra audit. Do not conduct another broad audit.
- Preserve all working customer-facing functionality, particularly Google authentication, registration, trial access, lesson saving and Stripe payments.
- Do not expand infrastructure or introduce new services.
- Reuse existing components, database structures, events and administrative functionality wherever appropriate.
- Perform proportionate, risk-based testing.
- Do not repeat successful tests unless affected by subsequent changes.
- Make routine implementation decisions autonomously.
- Stop for owner approval only when encountering a material security, data integrity, architectural or production risk.
- Do not deploy to production without explicit approval.
- Prioritise tangible implementation over lengthy investigations and reports.

## Master specification

Create and maintain:

`docs/admin-dashboard-master-specification.md`

Use the following approved requirements as the authoritative specification for Phase 5 and future dashboard development.

# 1. Navigation and design

Business analytics:
- Overview
- Acquisition
- Product Use
- Resources
- Revenue

Management:
- Users
- Operations

Use a consistent green and cream design aligned with Classendo's existing branding.

Provide a persistent desktop sidebar and compact responsive mobile navigation.

Remove redundant navigation entries by integrating their useful functionality into the appropriate approved sections.

Preserve existing working administrative functionality.

Use shared components for metric cards, charts, tables, filters, pagination, loading states, empty states, errors and unavailable data.

Support drilldowns from aggregate reports to filtered reports and individual user records where appropriate.

# 2. Shared measurement architecture

Create a shared metric registry defining each metric's:

- Stable identifier.
- Display name.
- Business purpose.
- Calculation.
- Numerator and denominator where applicable.
- Authoritative data source.
- Eligible population.
- Supported dimensions and filters.
- Time window.
- Data coverage and limitations.

All dashboard sections must consume consistent definitions rather than independently calculating equivalent metrics.

Use existing Next.js, Supabase and Stripe architecture. Do not introduce a data warehouse or separate analytics service.

Use server-side aggregation and pagination where appropriate. Add indexes only where justified by actual reporting requirements.

## Reporting periods

- Today.
- Yesterday.
- Last 7 days.
- Last 30 days.
- Last 90 days.
- All time.
- Custom range.

Default to the last 30 complete days.

Use Korea Standard Time consistently, with correct timestamp boundaries.

Clearly identify partial current-day data.

Provide previous equivalent period comparisons where meaningful.

Distinguish current snapshots from historical period metrics.

## Data integrity

- Exclude known internal and test accounts consistently.
- Preserve an explicit administrative option to include excluded records where appropriate.
- Distinguish unique users from event counts.
- Distinguish registered accounts from anonymous browser identities.
- Respect existing analytics consent and privacy controls.
- Do not assume one guest browser represents one person.
- Do not assume Vercel visitors can be linked to Supabase accounts.
- Preserve historical guest activity when an identity subsequently registers.
- Distinguish zero, unavailable, incomplete and failed data.
- Never manufacture historical measurements.
- Record metric coverage start dates where necessary.
- Use stable resource and event identifiers.
- Deduplicate successful outcome events appropriately.
- Distinguish resource origin from workflow entry point.
- Record membership access at the time of activity where supported.
- Do not retrospectively assign current membership status to historical activity.
- Use mature, consistently observed cohorts for conversion and retention comparisons.
- Use ordered, linked populations for sequential funnels.

## Shared activation definitions

Product activation:
A registered account successfully performs a qualifying meaningful teaching-related activity.

Core workflow activation:
A registered account successfully saves a personal lesson and subsequently meaningfully uses that same saved lesson in Classroom Mode or a game.

Meaningful engagement includes:
- Successful personal lesson creation or copying.
- Qualifying Classroom Mode interactions.
- Qualifying game interactions.
- Successful worksheet creation.
- Meaningful resource reuse.

Use existing Classroom Mode and game qualification signals where reliable.

Ordinary page visits, logins, searches, previews, selections and tool launches alone do not qualify as meaningful engagement.

These discovery events remain useful secondary measurements.

Do not treat the Quick Start checklist as the authoritative activity ledger.

Do not claim that qualifying interactions prove actual classroom teaching.

Resource reuse requires meaningful use of the same stable resource on different KST reporting days.

# 3. Overview

Headline metrics:

- Unique recorded visitors.
- New completed registrations.
- Current total completed registered accounts.
- Active registered users.
- Returning registered users.
- Current active trials.
- Current paying subscribers.
- Monthly recurring revenue.
- Visitor-to-registration conversion, only where reliably linked.
- New paying subscribers.

Include:

- Visitor trends.
- Registration and active-user trends.
- Registration cohort outcomes covering activation, return and payment.
- Leading acquisition sources.
- Leading countries.
- Operational items requiring attention.

Do not display unrelated visitor and registration populations as a conversion funnel.

Do not require returning activity before payment when reporting independent cohort outcomes.

Keep detailed resource rankings, user management and diagnostic logs outside Overview.

# 4. Acquisition

Headline metrics:

- Unique recorded visitors.
- Pageviews.
- Views per visitor.
- Completed registrations.
- Reliably linked visitor-to-registration conversion.
- Verified members of registration cohorts.
- Cohort verification rate.
- New initial trial users.

Reporting areas:

- Traffic trends.
- Registration trends.
- Acquisition channels.
- Geographic performance.
- Landing page performance.
- Registration and verification journey.
- Device performance.
- Marketing campaign performance.

Support daily, weekly and monthly aggregation where appropriate.

Acquisition channels:
Organic search, social, AI referrals, paid campaigns, direct, other and unknown.

Distinguish direct traffic from unknown attribution.

Report visitors, registrations, activation and paid outcomes by channel, country and landing page where reliable attribution exists.

Distinguish declared country from approximate observed country.

Report Google and email registration methods.

Registration funnel stages:
Actual registration initiation, completed registration, verification and initial trial activation.

Do not treat signup page visits as registration initiation.

Support desktop, mobile and tablet breakdowns where measurable.

Support UTM campaign reporting and future advertising spend, cost per registration and customer acquisition cost.

Do not build Meta or Google Ads integrations now.

Investigate Vercel traffic access narrowly within Acquisition implementation. If unavailable, clearly label the affected metrics rather than blocking unrelated work.

# 5. Product Use

Tabs:
- Activation.
- Engagement.
- Retention.

## Activation

Measure:

- Product-activated accounts.
- Core workflow-activated accounts.
- Seven-day activation rates for both definitions.
- Eventual activation.
- First personal lesson save rate.
- First meaningful activity rate.
- Median time to first save.
- Median time to product activation.
- Median time to core workflow activation.

Include a linked personal lesson journey:

Completed registration → personal lesson saved → same lesson meaningfully used → same lesson reused on another day.

Use equivalent observation windows and mature registration cohorts.

Display weekly activation trends.

## Engagement

Measure:

- Meaningfully active guest browser identities.
- Meaningfully active registered accounts.
- Daily active registered users.
- Weekly active registered users.
- Monthly active registered users.
- Average distinct active days.
- Successful new personal lesson creations.
- Distinct reused lessons.

Include teaching tool breakdowns showing unique users, meaningful activities and activities per active user.

Include membership-at-activity breakdowns.

Keep detailed individual resource performance within Resources.

## Retention

Measure:

- Returning guest browser identities.
- Returning registered users.
- Week 1 retention: meaningful activity on days 7–13 after first meaningful use.
- Week 4 retention: meaningful activity on days 28–34.
- Previously active accounts inactive for 30 days.
- Reactivated accounts following at least 30 days of inactivity.
- Lesson reuse rate.

Include weekly retention cohort heatmaps with immature cells marked unavailable.

Include meaningful activity frequency distributions.

Support date, membership, role, country, acquisition source, teaching tool, registration cohort and entry-point filters where applicable.

# 6. Resources

Tabs:
- Flashcards & Topics.
- Lessons.
- Games.
- Worksheets.
- Printables & Lesson Plans.

Distinguish four levels of resource value:
Discovery, usage, adoption and reuse.

Do not force every resource into all four stages or present unrelated counts as a sequential funnel.

## Flashcards & Topics

Measure vocabulary searches, unique search identities, most searched vocabulary, unsuccessful searches, selected flashcards, meaningfully used flashcards, topic popularity and Free/Premium resource usage.

Record search result counts where necessary.

Normalise search terms appropriately.

Include unique-user counts alongside search frequencies to identify genuine vocabulary demand.

Report topic users, meaningful usage and associated personal lesson creation.

## Lessons

Measure successful personal lesson creations, updates, current personal lesson inventory, unique creators, lessons per creator, lessons used, lessons reused, Community copies and public lesson publications.

Distinguish Classendo-provided resources from user-created resources.

Record resource origin separately from workflow entry point.

Report provided lesson usage, personal copies and reuse.

## Games

Measure starts, meaningful sessions, unique users, repeat users, completion rates where applicable, active playing time where reliable, saved lesson usage and topic usage.

Integrate existing Free Analytics game reporting into this unified report.

Use stable game identifiers so new games do not require dedicated analytics components.

Do not interpret incomplete games as inherently unsuccessful experiences.

## Worksheets

Measure previews, successful generation, durable saves, unique creators, confirmed PDF exports, repeat users and saved lesson usage.

Distinguish generation, saving, export and download clicks.

Do not claim to measure physical printing or classroom use.

## Printables & Lesson Plans

Measure resource views, unique recorded visitors, download clicks, confirmed PDF exports, successful lesson plan generation, repeat resource users, reliably attributed registrations and paid conversions.

Support resource type, topic, access classification, membership, country, role, resource origin and entry-point filters.

Ranking tables must support appropriate sorting, searching, pagination and comparisons.

# 7. Revenue

Tabs:
- Financial Overview.
- Trials & Conversion.
- Subscriber Retention.
- Subscription Management.

## Financial Overview

Measure:

- Monthly recurring revenue.
- Annual recurring revenue.
- Gross successful collections.
- Refunds.
- Net collections after refunds.
- Current paying subscribers.
- New paying subscribers.
- Average recurring revenue per subscriber.
- Monthly plan subscribers.
- Annual plan subscribers.

Use authoritative live Stripe records.

Normalise annual recurring subscriptions to monthly value.

Distinguish recurring revenue, actual collections, taxes, fees and payouts.

Separate currencies where applicable.

Do not count trials or complimentary access as paying subscriptions.

## Trials & Conversion

Measure active trials, initial trial starts, effective trial expirations, trial-to-paid conversion, Free-to-paid conversion, median time to first payment and upcoming trial expirations.

Distinguish initial trial access, reward extensions, complimentary access and payment-backed subscriptions.

Report conversion within 30 days of initial trial activation.

Separately report conversion by seven days after effective trial expiration, accounting for earned extensions.

Only display final conversion rates for mature cohorts.

Include conversion breakdowns by acquisition source, country, registration method and prior engagement.

Compare payment outcomes against preceding product activation, core workflow activation and repeated meaningful engagement using equivalent observation windows.

Include a reliably linked Premium purchase journey:
Pricing viewed → plan selected → checkout created → successful first payment.

Do not change existing trial, reward or billing rules.

## Subscriber Retention

Measure successful renewals, renewal rates, scheduled cancellations, effective subscriber losses, subscriber churn, recurring revenue churn, failed payments and reactivated subscribers.

Include subscriber movement and recurring revenue trends.

Distinguish scheduled cancellations from actual subscriber losses.

Support cancellation reason reporting if data becomes available. Do not build a cancellation survey now.

## Subscription Management

Retain existing management and reconciliation functionality.

Display account, plan, subscription status, actual application access, first payment, next renewal, cancellation status, payment history and Stripe links.

Preserve existing owner permissions, MFA requirements and audit safeguards.

Investigate Stripe reconciliation narrowly during Revenue implementation. Do not rebuild the existing payment integration.

# 8. Users

Areas:
- Registered User Directory.
- Guest Directory.
- Individual User Profiles.

## Registered User Directory

Display current registered account, verification and membership counts as filter shortcuts.

Provide searchable, sortable and paginated account tables.

Support filters for membership, verification, role, country, registration date, authentication method, activation, meaningful activity, trial status and acquisition source.

Support optional additional table columns.

## Individual User Profiles

Provide account summary and five tabs:

- Overview.
- Activity.
- Resources.
- Membership & Billing.
- Admin History.

Display registration, verification, authentication method, acquisition, first landing page, last sign-in, last meaningful activity, activation, membership and trial information where available.

Display personal resource inventory and meaningful activity summaries.

Provide chronological timelines with three detail levels:
Key events, product activity and full recorded activity.

Use pagination and avoid loading unbounded histories.

Preserve existing administrative actions and security protections.

## Guest Directory

Display anonymous browser identifiers, first and last recorded visits, approximate country, attribution, sessions, meaningful active days, tools used and reliably linked registration outcomes.

Allow investigation of recorded guest journeys.

Where an existing reliable identity link exists, make the recorded guest journey accessible through the registered account profile.

Do not introduce intrusive tracking.

## Predefined user segments

- Recently registered.
- Registered but never meaningfully active.
- Active but never saved a lesson.
- Core workflow activated.
- Highly engaged: at least four meaningful activity days in the last 30 days.
- Trials expiring within seven days.
- Engaged users with expired trials.
- Previously active but inactive for 30 days.
- Current paying subscribers.

Implement these as reusable filters rather than separate reporting systems.

Treat the highly engaged threshold as configurable reporting logic, not a proven business benchmark.

# 9. Operations

Areas:
- Operations Overview.
- Content Management.
- Community Management.
- Feedback.
- System Health.
- Settings & Security.

## Operations Overview

Display unresolved feedback, pending moderation, known billing discrepancies and recorded service issues.

Link directly to relevant management interfaces.

Display service checks with timestamps and honest unavailable states.

## Content Management

Retain existing flashcard, vocabulary, category, topic, lesson, asset and upload management.

Provide relevant content inventory and available content quality information.

Link to unsuccessful vocabulary searches.

Do not build new content editors as part of this redesign.

## Community Management

Retain existing publication, moderation, reporting and resolution functionality.

Display published user lessons, pending reviews, outstanding reports, resolved reports and restricted content where supported.

## Feedback

Retain existing feedback workflows.

Support lightweight categorisation of bug reports, feature suggestions, content requests, usability issues, billing/account issues and general feedback.

Do not build a complete support ticketing system.

## System Health

Use existing available service checks and error records for the website, database, authentication, Stripe, email, image storage, PDF generation and AI services.

Provide links to external service dashboards when detailed monitoring is unavailable.

Move the existing Activity Explorer into Operations as a diagnostic tool.

Do not build new monitoring infrastructure.

## Settings & Security

Retain existing administrative permissions, MFA protections, configuration checks, billing configuration and administrative audit logs.

Provide appropriate external service links and development documentation references.

Never expose credentials or secrets.

Do not add deployment or database administration controls.

# 10. Implementation roadmap

Phase 5A: Astra audit — complete.

Phase 5B: Dashboard requirements and design approval — complete.

Phase 5C: Shared metric definitions and correction of existing analytics.

Phase 5D: Shared UI components, navigation and Overview.

Phase 5E: Acquisition.

Phase 5F: Product Use and Resources.

Phase 5G: Revenue.

Phase 5H: Users and Operations.

Phase 5I: Integration, focused validation and approved production release.

# Current implementation task: Phase 5C only

Begin implementation immediately after recording the master specification.

Use the completed audit to identify the existing authoritative sources and reusable reporting functionality.

Implement the shared metric foundation and correct the known misleading analytics definitions.

Prioritise:

1. Consistent completed-registration and internal/test exclusion definitions.
2. Correct Free, trial, complimentary and payment-backed membership distinctions.
3. Shared KST reporting boundaries and date-range handling.
4. Consistent meaningful activity and activation definitions.
5. Correct labelling of clicks, selections, starts and successful outcomes.
6. Removal or correction of invalid conversion funnels.
7. Explicit unavailable and incomplete data states.
8. Shared reusable reporting logic for subsequent dashboard sections.

Do not attempt to implement every future metric during Phase 5C.

Do not spend this phase resolving Vercel traffic access or independently reconciling all Stripe records.

Do not conduct another broad audit.

Avoid unnecessary schema changes. Any genuinely necessary migration must be narrowly scoped, additive where possible and validated against staging.

Deliver actual working improvements, not just a specification and another proposed plan.

At completion, provide a concise report containing:

- Master specification location.
- Implemented changes.
- Files and migrations changed.
- Known analytics inaccuracies corrected.
- Remaining unavailable measurements.
- Focused validation performed.
- Any material blockers.
- Readiness for Phase 5D.

Do not deploy to production.

Begin Phase 5C now.