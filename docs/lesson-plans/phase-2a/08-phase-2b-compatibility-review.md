# Phase 2B Section 1 compatibility review

Review baseline `13940aee66285b2e98801f8c9d9747c5e45c26cf`. Application implementation awaits explicit approval.

## Findings

The catalogue contains 63 patterns including 12 worksheet procedures. Classroom supports image, text and image+text display. Spin and Speak uses Act, Read, Spell and Scramble, with letter entry or tile arrangement for the latter two. The wheel determines the task. Four Corners reveals a card after a surviving random round. Connect Four requires teacher marking of the response before a token drops. Printables supports picture-only and picture+word. Separate word labels require teacher preparation.

The sample 14 C08 allocation has been corrected to seven minutes plus one minute for transition. All 15 sample totals match their advertised durations. Duration bounds were checked for the labelled activity intervals. Some sample instructions are teacher adaptations of a tool and require the stated preparation.

## Access and implementation requirements

Use `lib/billing/access.ts` functions `canAccessGame`, `canAccessWorksheetType` and `canUsePrintableOptions` with the current billing snapshot. Game access for an own tray differs from ready-made topic access. Weekly featured IDs change. Worksheet advanced controls and print options have additional restrictions. Resolve access for the exact content and action before recommending it. Unknown access must produce a clear explanation or an accessible alternative with an explicit count revision.

Resource identifiers come from `app/games/page.tsx` and `lib/worksheets/types.ts`. Map educational pattern IDs to resource IDs, allowing several patterns to share one resource. Count each selected game or worksheet stage once. A replacement must preserve the stage outcome and requested counts or require explicit revision.

## Remaining implementation decisions

- Treat catalogue requirements such as meaningful contrasts, correct pronunciation, teacher examples and image semantics as teacher-confirmed prerequisites when metadata cannot establish them. Exclude dependent patterns until confirmed.
- Some catalogue activities use teacher-led adaptations and conditional replacements. Validate the precise resource prerequisites and entitlement at selection time. Do not automatically infer that a replacement meets the same skill or resource count.
- Sample access scenarios are conditional on current featured resources and actual topic content. Their totals are checked; live entitlement and complete semantic eligibility have not been verified in a running generator.
- Map legacy Primary to Lower Primary as an editable default, retaining existing draft content and avoiding automatic regeneration, per the current owner instruction.

## Approval boundary

The owner may authorize Phase 2B after reviewing these findings. No application files, database, infrastructure or deployment were changed. Persistent vocabulary learning remains disabled. The generator and runtime regression checks belong to the separately authorized implementation.
