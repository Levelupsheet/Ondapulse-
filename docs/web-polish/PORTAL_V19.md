# SheeTy Universe · Portal V1.9

This is a web release candidate. The public game showed V15 during the December 23 review. The production jobs for runs [51387139015](https://github.com/Levelupsheet/Ondapulse-/actions/runs/51387139015), [51390499933](https://github.com/Levelupsheet/Ondapulse-/actions/runs/51390499933) and [51392438508](https://github.com/Levelupsheet/Ondapulse-/actions/runs/51392438508) passed verification and skipped deployment. Check W-18 in ISSUES.md and the current production setting before release.

## What visitors can do

- Play opens the configured Abyss game directly. Guest play remains available. The hero also offers the cinematic portal. Shared navigation connects all eight pages to Play, Race, Watch, Leaderboard, Rewards and Giveaway. The card registry excludes Nexus from discovery while preserving the existing game route and independent build.
- /rewards.html#leaderboard opens the board. The new GET /api/community/leaderboard uses existing profile, activity, exclusion and authoritative run records. It returns two anonymous top tens plus the authenticated pilot’s own totals and ranks when eligible. Only retained, finalized positive server scores qualify. The rankings do not claim a lifetime best. Pilot numbers can change. Factions read the existing feature-gated service. Keep that switch off until the separate rollout is approved.
- /rewards.html#badges shows participation badges at 1, 3 and 7 distinct UTC dates on the homepage or in Abyss. They are derived from recorded portal and Abyss activity. No consecutive streak, sale, entry or win is required. No points, balances, payouts or odds change. Verify activity retention before presenting them as permanent.
- /sweepstakes.html distinguishes the free waitlist, open free registration, existing confirmation and downtime. Google is the configured provider. The existing service and campaign govern the actual entry window and eligibility. No live campaign activation, drawing, real sign-in, entry or transaction took place during review. No migration is needed for this patch.

## Validation

Run the following in the full Ondapulse- checkout.

```sh
node --test test/community*.test.js test/portal.test.js test/universe-participation.test.js test/abyss-faction-store.test.js
```

This targeted set passed 26 tests on the candidate. The portal build ran in an isolated copy using the existing image fallback. All eight pages had one primary heading and a shared six-link menu. The internal URL and fragment audit found no missing targets among 36 distinct portal URLs. The Quantum destination is separately packaged and was checked on the live site.

The browser review covered widths of 320, 768 and 1310 CSS pixels for all eight headers, plus the entrance at 390. Local fixtures covered tied ranks, participation badges, all three tabs, the waitlist and registration states. The disconnected preview showed a recoverable leaderboard error. A mock provider checked redirects for new and returning sessions. A local SQLite compatibility check exercised the ranking logic with adapted PostgreSQL syntax.

## Integration and release

1. Review the portal build source in ecosystem/ and the service changes together. Build in a clean staging copy as the portal builder writes output files. Do not copy a local QA folder into a release. Preserve the other agents’ active game revisions.
2. Run the full repository and coupled release suites. Exercise the exact query on staging PostgreSQL with exclusions, tied scores, distinct UTC days, a private rank below tenth, null personal results and an empty board. Inspect response time and query plans before volume rollout. No source account identifier or real name may appear in the response.
3. Verify staging sign-in and callback destinations with authorized test accounts. Check the real media loop, reduced motion, full Three.js station, WebGL fallback, physical touch devices, wallet, prize history, rule dialogs and inactive campaign. Test an active campaign only in an approved nonproduction fixture.
4. Use one integrator to pin the reviewed Ondapulse- revision with its matching tree in deploy/deployment-manifest.json. The current portal build reads the checkout while the Onda service reads its release pin. A stale pin can leave a new UI pointing at an older API. Preserve other release pins unless their own checks require a coordinated change.
5. Use the existing authorized production release path after the operator has resolved W-18. Do not enable automatic deployment, change production flags or apply any unrelated database changes as part of this PR. Verify the deploy job itself and both public origins in a clean session. Record the actual versions, URLs and evidence. Roll back the portal and service together using the last verified release if launch, sign-in, leaderboard or entry regresses.
