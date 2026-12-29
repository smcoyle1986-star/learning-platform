# Phase 2H verification

Baseline 32e8f7d07397dbc03d1a27a24347bcb8ab643983. The typed registry retains all 63 definitions.

## Educational changes

Kindergarten uses short picture, oral and movement responses. Adult beginners use a practical card request and handover without increasing language complexity. Stress comparison requires explicit confirmation of contrasting stress, rather than assuming it from spelling or card count. The complete confirmed grammar model, literal substitutions and exclusions appear in Materials once; activities refer to that reference. Essential preparation is separate from classroom timing.

The generated review contains the original 29 scenarios, controlled comparisons using eight cards, additional vocabulary sets and bounded projects. These are synthetic engine outputs with simulated entitlements. Regenerate with `npx tsx scripts/lesson-plans/generate-review.ts`.

## Feasibility

The six previously rejected original scenarios remain constrained by the available bounded progression. The following alternatives were checked by running the engine with the same cards and requested resource counts.

| Scenario | Maximum in current progression | Feasible durations in minutes |
| --- | --- | --- |
| 9 Appointments | 40 | 40, 30 |
| 11 Town routes | 78 | 60, 50, 40, 30 |
| 12 Community events | 104 | 90, 60, 50, 40, 30 |
| 23 Mixed event planning | 58 | 40, 30 |
| 26 Community places | 70 | 60, 50, 40, 30 |
| 29 Event planning extended | 60 | 50, 40 |

Scenario 25 also rejects under the revised sequence, with a 50-minute bound and verified 50- and 40-minute alternatives. These are scheduling limits of the available sequence, not proof that the vocabulary is insufficient. A compatible bounded project or a changed objective may support a longer lesson. Missing phonics confirmation and unavailable requested games are separate prerequisite and entitlement failures. No subset is silently chosen.

## Verification

17 automated tests passed, along with TypeScript and diff checks. Tests cover explicit stress confirmation, age and proficiency demands, and feasibility suggestions alongside existing registry, grammar, phonics, timing and entitlement checks.

Local Chromium regression scripts passed with the isolated synthetic authentication fixture. Checks covered editing, reload, confirmation and undo, controlled export failure, shared tray navigation and sequential account isolation, including unowned legacy drafts. The downloaded PDF opened with a parser, contained four pages and included both edited procedures and teacher notes. Download took 2,200 ms and produced 749,202 bytes in this run. No customer accounts or staging services were used.

## Limitations

The generated examples need owner educational review. Stress contrast and grammatical compatibility depend on teacher confirmation. Resource access uses existing entitlement predicates and synthetic snapshots; live play of every game and live billing were not verified. Routine authentication refresh was not separately forced. Feasible durations are limited by current templates, not a guarantee that no other teaching design is possible. No database, infrastructure or deployment changes were made. Persistent vocabulary learning remained disabled.
