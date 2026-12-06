# Session handoff

Read MASTER_DIRECTIVE_V2.0.md, MASTER_IMPLEMENTATION_TRACKER.md and REQUIREMENTS_TRACEABILITY.md.

The repository copy of the directive is a section-by-section transcription in condensed wording. The original conversation remains authoritative where wording differs.

Next implement a private portal OAuth session and CheaTSheeT callback binding using the independently authenticated resolver in universe/identity-service.mjs. Keep existing app identifiers for finance data and learning progress. Follow with a session-bound wallet read API. Keep payment fulfillment and game rewards disabled until verified. Add an OndaSheeT Alpha response boundary before making the SQL unlock function reachable from an application.

The last education security commit is Levelupsheet/LevelUp 1d288b515086e1d0f12bd4ee99a303e64053fea1. It passed 94 tests and built 116 static pages. The release manifest pins that education revision and an earlier V2 finance revision. Advance the finance pin to include the resolver binding after checking the OndaSheeT schema on an isolated copy.

Run npm run build, node --test and python3 deploy/universe/test_release.py. Apply universe/migrations/*.sql in order to a disposable PostgreSQL database, then run universe/checks/ledger.mjs using UNIVERSE_TEST_DATABASE_URL. Keep all schema writes isolated from production. Live OAuth, EC2 capacity and staging TLS require environment access. Financing, game media and provider release approvals remain open.

CP4 now has universe/request-cost.mjs for conservative integer cost estimates. Its four JavaScript fixture assertions passed in isolation. Next connect it to atomic PostgreSQL reservations and run node --test when the execution environment is available.

## OndaAI V2.2

V2.2 next task: persist the signed-in investor profile and reuse it in the scanner. Follow with browser-independent on-device OCR, recognized asset review and quantity/cost-basis extraction. Keep screenshot bytes out of server requests and avoid writing holdings automatically. Use the scanner API and result-link contract already in place.

## Abyss deployment correction

Abyss deployment correction: deploy/deployment-manifest.json pins the owner-authorized media guest release. --all includes it by default and configures the correct environment launcher. Old blanket rights booleans are obsolete. Check production and staging routes on EC2. Integrate shared identity and server-authoritative achievements before enabling competitive rewards.

## Automated EC2 deployment

Production install entry point: sudo ./deploy-all.sh --install --production --all --approve-production. See deploy/universe/PRODUCTION.md. Installer-managed roles, four databases, private configuration, migration rehearsal, systemd, Nginx, Certbot, health checks and rollback are implemented. The owner must point all four DNS records at the host and have private repository access. Live privileged installation is pending. Education pin includes a corrected migration chain for empty PostgreSQL databases and missing adaptive tables.

## Authoritative Abyss follow-up
Server files server/abyss-simulation.js, abyss-authority.js and abyss-authority-store.js implement fixed ticks, bounded input, server clock, session-scoped DB records and terminal scores. Staging-only renderer in SheeT src/authority-client.js is reachable after signing in to staging and adding ?authoritative=1, with ABYSS_AUTHORITATIVE_STAGING=1 in staging Onda environment. Production is hard denied. Next: disposable PostgreSQL migration + live HTTP replay tests, mobile/desktop parity and interpolation, full six-stage campaign with old media/audio/keyboard/touch/gamepad, load benchmark of transactional polling, adversarial tests, then ledger integration using independently authenticated account resolution. Do not grant SP from practice rows; no paid reroll until atomic debit is proven. Local 9 fixture tests passed; no live test claims.

## Abyss lifecycle follow-up
Unique start request UUIDs, explicit abandon, heartbeat/sweeper, bounded last 10 history, and independent daily limits implemented in both practice and staging; server-owned rarity loadouts red 12/300, green 16/400, blue 20/500, orange 26/650, purple 32/800 (armor/ammo). Fixed-step v2 invalidates v1 sessions; no verified production rewards or charges. Next run disposable PostgreSQL migration and lifecycle/concurrency tests, verify browser pagehide and background behavior and staging campaign parity. Test fixture results are not live verification.
