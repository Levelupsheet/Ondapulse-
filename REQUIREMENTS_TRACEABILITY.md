# V2.0 requirements traceability

| Directive sections | Checkpoints | Evidence |
| --- | --- | --- |
| 1–4, 51–53 | CP1, CP11, CP13 | deploy/universe, ecosystem, deploy/deployment-manifest.json |
| 5 | CP2 | universe/identity-service.mjs, migrations 001 and 003, server/google.js |
| 6–10 | CP3 | migrations 001 and 002 and universe/checks/ledger.mjs. Billing and verified reward workflows remain open. |
| 11–16, 41–43 | CP4 | universe/models.mjs, universe/request-cost.mjs and server/cost.js. Shared routing and dual-model execution remain open. |
| 17–20, 27–28, 38, 44 | CP5, CP6 | server/providers.js, server/radar.js. Account-specific permissions and licensing remain gates. |
| 21–23 | CP6 | server/scan.js, existing scan jobs and scoring tests. |
| 24–26, 29 | CP7 | Alpha access persistence in migration 002. Server publication and research UI remain open. |
| 30–36, 39 | CP8, CP13 | Existing backup and restore scripts under deploy/universe. V2 retention and EC2 restoration remain pending. |
| 37, 40 | CP9 | Existing OndaSheeT admin and budget controls. Unified reporting remains open. |
| 45–48 | CP10 | Product repos and cinematic portal links. Cross-app sessions and reward eligibility remain open. |
| 49–50, 54–55 | CP12, CP14 | Unit tests, disposable PostgreSQL checks and browser fixture results in TEST_RESULTS.md. Live seven-day benchmark pending. |
| 56–59 | All | Directive, tracker, checkpoint and handoff. See tracker for current state. |

## OndaAI V2.2

V2.2 sections 1–3, 6 and 8. Existing snapshot and research services back server/onda-scan.js and the Intelligence view. The public scan serves deterministic scores and existing warning evidence. Sections 4, 5 and 7 are partial or pending. Browser text recognition is capability-gated. Investor profiles and premium orchestration are pending.

## Abyss deployment correction

Abyss correction maps to CP10, CP11, CP12, CP13 and CP14. Review Levelupsheet/SheeT LICENSING.md, tools/release-media.mjs and tests/guest-service.test.mjs. Unified all-app scope, media policy and launcher are in deploy/universe/release.py.
