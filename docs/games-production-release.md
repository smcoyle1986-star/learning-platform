# Games production release — 26 December 2026

- Approved source and deployed application commit `ce0e5a9d159f57ef8def6d490cddfa3dd1c69ed1`
- Approved staging `dpl_97TUPiXvAb15u3BT7WHocdHnUZ7s`
- Production `dpl_EjLvnatDrRx7SyEoajAWcBj1KeTY`, READY, promoted to both production domains
- Rollback `dpl_BzMjEzWBi6NCvNvj4z8JosU5n3ST`, source `71fe269a4b9d761caa6a4260c73d299688f24c21`

The guarded production build passed the release tests, TypeScript, focused lint and Google critical-feature checks. The exact approved source was rebuilt with production configuration. No environment, database, authentication, Storage or entitlement changes were made.

Both production aliases were verified with Vercel. Read-only browser checks confirmed successful responses for the homepage, Free Resources, a resource detail, Games, Flashcards, Community and My Page routes. The public browser showed settings surfaces for the game routes checked and team scoreboards on Card Reveal, KaBoom!, Spin and Speak and Memory Flip. Guest My Page displayed its sign-in prompt. Authenticated membership and personal Lesson Tray access were not independently exercised on production. An isolated live Spell round accepted physical keyboard input after a hint, displayed locked letters, and awarded points through the existing spinner. A separate Scramble attempt timed out waiting for the wheel result, so live Scramble completion was not independently confirmed. The Whack-a-Word start overlay interrupted the automated settings click. Automated release safeguards and the approved staging review provide additional coverage. No significant regression was observed in the checks completed.
