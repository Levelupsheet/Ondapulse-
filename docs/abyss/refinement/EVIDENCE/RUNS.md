# Reproducible V3 evidence

15 December 2026. All gameplay runs here used local builds. No real account, session secret or production balance was imported. Use adjacent clean checkouts named `web` and `flight`. Commands below start in `web`. The candidate [manifest](../../../../deploy/deployment-manifest.json) pins the two source revisions [9c603e58](https://github.com/Levelupsheet/Ondapulse-/commit/9c603e5860ed83f0c293dae31db1be2541413a7a) / [cc4ed2e7](https://github.com/Levelupsheet/SheeT/commit/cc4ed2e7fabe0a0a041eade4e384c689ce6b732c). The diagnostic branch also contains the later standalone account probe and this evidence.

## Executed checks

| Area | Result | Scope |
|---|---|---|
| Onda server | 152 passed | Rules, session, extraction, match lifecycle, rewards and platform regressions |
| SheeT client | 78 passed | Roll, guest handling, controls, rendering and deterministic rules |
| Orbit | 3 passed | Transactional isolation, retry and restoration |
| Deployment | 9 passed | Legacy generation, malformed entry, absent hull, archive, atomic switch and rollback |
| Wider regression | Passed | Onda production build, Nexus and Quantum package tests, portal routing and compression |
| Candidate archive | Passed | Clean installs, type checks, tests and checksums. Production-only build into an isolated root. All 12 planet asset responses matched disk with the expected content types. |
| Account flow | Passed | Two fresh PGlite databases with actual Onda schema and Universe SQL functions |
| Public activation | NOT_RUN | Read-only health probes only. See [release decision](../RELEASE_GATE.md). |

The first post-pin deployment suite detected that the negative legacy media fixture still used the new planet setting. Both fixture phases now select the legacy policy. The corrected run and full rerun passed. Vite emitted bundle-size advisories. The renderer remains lazy behind the expedition path.

## Repeat the suites

Use Node 24, npm 11, Python with Playwright and a Chromium executable. The recorded run used 24.24.0, 11.21.3 and 141.0.7390.0 on Linux. Set CHROMIUM_BIN to the test executable when using a nondefault binary. Install in disposable checkouts. The flight repository has historical tracked build output and dependencies. The browser runner archives clean source into temporary storage.

```sh
npm ci --ignore-scripts
npm ci --ignore-scripts --prefix orbit
node --test test/*.test.js
npm run build
npm test --prefix orbit
npm run build --prefix orbit
node orbit/test/account-flow.mjs
node orbit/test/balance.mjs
node test/abyss-transport.bench.mjs
npm ci --ignore-scripts --prefix nexus
npm test --prefix nexus
npm ci --ignore-scripts --prefix quantum
npm test --prefix quantum
(cd nexus && python3 portal-test.py)
(cd deploy/universe && python3 -m unittest test_release)
bash orbit/test/refinement.sh ../flight all
```

The browser runner prints its temporary path. For the flight suite run `npm test` in its flight subdirectory. Start `PORT=8049 node server.js` there for `python3 ../flight/tests/phone-hangar.py` from the web checkout. The production packager also runs the complete flight suite in a clean tree.

## Browser cases

- **mission** used a real guest roll, the 1152 × 680 desktop viewport and a level-18, gear-three starting fixture at stage four. Only starting state and input policy were supplied. The guest intro is chosen before the fixture sets the stage. The wave, mini-boss, major, consecutive impact sequences, visible drops, planet offer, server-independent ground battle and boarding all ran in the client. Flight ticks stopped during ground play. The final build retained 81 carried shards and reached stage five with enemies. The synthetic guest setup does not confer verified rewards.
- **choice** deliberately served one 404. The pilot continued in space. Touch, C and emulated controller B each passed the planet. Pausing for 6.1 seconds did not land. Standard extraction preempted descent. All six countdown labels were seen, with 6,072 ms to iframe insertion in the paired browser runner. The Warden suit reached ground, paused, boarded and returned. **recovery** exercised a WebGL2 context loss, Canvas steering, restoration and pause.
- **boss, gap, auto and watch** used separate authenticated contexts at 1100 × 660 and 390 × 780. The real first-party proxy called the flight service against PGlite. Login and the upstream transport were local fixtures. Independent solo starts were seeded just after clear with 23 cargo and destination stages five and two. Both accepted the match, extracted and joined stage two. Both fired and observed bullets. One test supplied buff state, advanced the shared quota and steered using actual pointer input. The shared lethal ticks matched at 407 and again at 410 in a clean replay. Each survivor collected a single new shard, moving from seven to eight. No client kill or settlement was submitted. Forced lethal damage exercised desktop and touch spectating separately. Both returned to the hangar. X canceled an automatic transfer and the pilots successfully requeued.
- **resume** captured a previously unhandled first-flight reload. A signed touch pilot left the queue, reloaded, waited beyond the ordinary two-second lease and selected Resume. One start, one offer recovery, land, resume, activate and return all received HTTP 200. The pilot boarded and saw stage five. The proof uses the account proxy. No Google credentials were used.
- **Independent planet transactions** used a disposable database, ten complete touch visits, one intentionally broken model, a lost settlement acknowledgement and a paused reload. Inventory rose by exactly ten and three artifact counts each reached ten. Failure left inventory unchanged.
- **Economy** used two independently committed databases. An actual 22-shard repair could not be repeated. Three 30-shard warps were accepted, the fourth rejected, and 9,231 of 9,343 shards remained. Duplicated 49 and 110 SP grants each credited once. Insufficient SP was rejected twice. A deliberately lost debit acknowledgement recovered the same ship. A full roster rejected replacement without consent. Three successful 50 SP purchases left 9 SP. The retired hull retained its XP and stage in history. The separate phone UI mock supplied a 24-shard quote to test rendering. The SQL test computes the real quote.
- **Version boundaries** — the long flight run predates the last batching and timeout changes. The long planetary run predates extra test instrumentation. The browser suite used the first paired pins, followed by another complete stage-four mission on the final pair. Final suites, package and direct serving checks used the final pins. Detailed timing limits are in [performance](PERFORMANCE.md).

## Other loopback fixtures

Build `orbit/dist-test` with `cd orbit && npx --no-install vite build --mode test --outDir dist-test`. Never deploy this instrumented bundle. Map the directory to /orbit/ under a temporary HTTP root on 127.0.0.1 port 8044. Then run these checks from the web checkout, one browser at a time.

```sh
python3 orbit/test/touch.py
python3 orbit/test/expedition.py --software --desktop --cycles 1
python3 orbit/test/expedition.py --software --webgpu --cycles 10 --seconds 1200
```

For the signed visit test start `node orbit/test/visit-host.mjs` on loopback port 8083. Run `VISIT_COUNT=10 python3 orbit/test/visits.py` in a second process. The phone and controller tests emulate input. They cannot certify iOS Safari, Android thermal limits, a real gamepad or public-network latency.

## Visual evidence

[Capture checksums](captures/SHA256SUMS) cover reduced-size real Playwright frames. These are synthetic QA identities. Flight and space impacts were reviewed independently from the database results.

| Space | Approach | Ground |
|---|---|---|
| ![Mini](captures/mini.jpg) | ![Planet](captures/planet.jpg) | ![Keeper](captures/combat.jpg) |
| ![Impact](captures/impact.jpg) | ![Entry](captures/entry.jpg) | ![Final blow](captures/keeper.jpg) |
| ![Drop](captures/drop.jpg) | ![Inbound](captures/inbound.jpg) | ![Boarding](captures/board.jpg) |
| ![Pair](captures/pair.jpg) | ![Receipt](captures/receipt.jpg) | ![Next stage](captures/resumed.jpg) |

See [balance outcomes](BALANCE.md) and [the feature register](../FEATURE_REGISTER.md).

## Second-cycle evidence

[Current build, 250 tests, visual checks and signed visits](REPLAY.md) supersede the original counts above. Keep the original runs as the comparison point. Release identity and the deployment hold are in [the gate](../RELEASE_GATE.md).
