# Session handoff · SheeTy Abyss Web

## Follow camera and four-second transitions · 16 December 2026

Continue from main in both repositories. Read [the paired release evidence and rollback notes](KESTREL_FOLLOW.md) first. The older branch instructions and opt-in defaults below describe the prior checkpoint. The new owner request supersedes the six-second approach requirement.

## Earlier checkpoint on 16 December 2026

Resume on `codex/abyss-web-v4` in both repositories. Review the two branch heads and any later commits before editing. GitHub source revisions for this playable candidate are [SheeT e0e31f9b](https://github.com/Levelupsheet/SheeT/commit/e0e31f9b38eec151431cb8d55496604a1c1be3da) and [Ondapulse- a5916499](https://github.com/Levelupsheet/Ondapulse-/commit/a59164991613a48d1621bd78bc2850ab145c0994). Tests and documents follow the code. The [latest artifact digests](evidence/latest.sha256) apply to the local production-mode flag-on build. No private key, cookie, database or paid resource is required for loopback.

The V4 program remains active with zero features accepted for release. Read [progress](DEVELOPMENT_PROGRESS.md), [test status](TEST_MATRIX.md), [performance](PERFORMANCE_BENCHMARKS.md) and [next task](NEXT_TASK.md) first. Gate 0 has source and inventory evidence. No new infrastructure backup or production snapshot was taken. Gates 1 and 2 have partial local evidence. Gate 5 has two-client lab evidence. Gates 3, 4, 6 and 7 remain open. Keep the current ground game playable. Do not start a broad replacement before the P0 loop is stable.

## Source map and recovery

- SheeT owns public flight, local simulation and authenticated input routing in src/flight.js, local-session.js, landing.js, mission.js, destination.js, render3d.js, render2d.js and hull.js. The browser runs the shared rules via its own fixed step and Three.js or Canvas renderer. Leave the tracked historical output and dependencies alone. Work on a disposable copy for installs.
- Ondapulse- owns the authority under server, the shared surface simulation in server/expedition-sim.js, the isolated planet build in orbit and the release manifest in deploy. Check both copies of abyss-simulation.js byte for byte. The working flight tick is 60 Hz and ground tick is 30 Hz.
- The guest test harness seeds only its explicitly documented fixtures in a temporary copy. Build regular Orbit for release and dist-test for loopback. Never deploy dist-test or a seeded flight.
- The existing deployment manifest still pins Onda fabe06bbf0f6add01966037f81f7367b32042dce and SheeT 99a04329195a7f4e96eefa5ba995b1244674e52c. Preserve the entire current manifest, release directory and ledger. No schema, workflow, EC2 or cost changes in this pass. Keep Ascension, Nexus, Quantum and unrelated services out of scope.
- [Health probes](evidence/health.txt) were read-only. Portal, flight, health, planet and broker returned HTTP 200. Both staging paths returned upstream 503 here. Live flight still referenced SheeTyGame-RvrzJzx-.js. Production V4 was never activated. The existing universe-production workflow verifies main before the deploy job, which also checks SHEETY_DEPLOY_ENABLED. Recheck the current configuration at release. It does not replace the Abyss gates.
- After acceptance, run the candidate through the established manifest and deployment workflow. Record the exact prior live generation, rollback verification and backups before promotion. For feature rollback, use the matched pair with flags off and the worker retirement build before reverting to a version without worker handling. Preserve accounts, unsent input and inventory. If health, paired play, charge isolation or asset checks fail, restore the previous matched release using the authorized rollback procedure. Never improvise a live data rollback.

See the [feature registry](FEATURE_REGISTRY.md), [acceptance criteria](ACCEPTANCE_CRITERIA.md), [review standards](VISUAL_QUALITY_STANDARDS.md), [assets](ASSET_MANIFEST.md), [known issues](KNOWN_BUGS.md) and [decisions](DECISIONS.md). Continue from the repository on the next active run.

## Latest verification

GitHub branch heads were advanced without force. The release configuration was unchanged. No push-triggered GitHub Actions runs were returned for the V4 candidate checkpoint. The current workflow targets main. The 263 checks, builds, reference images, SQL, game replays and synthetic link tests in the matrix ran locally. The flag-off compatibility smoke passed. Recheck the last art change through ten visits and delayed multiplayer in addition to the hardware work. The matched desktop change was small. Do not close A06 or M01 based on this session.
