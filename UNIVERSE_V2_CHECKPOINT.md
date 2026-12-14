# SheeTy Universe V2 · engineering and playtest checkpoint

14 December 2026 · Browser games · Preview release hold

The performance-only pair reached the production branch. GitHub verification passed, but [run 49345989697](https://github.com/Levelupsheet/Ondapulse-/actions/runs/49345989697) skipped its EC2 step. At 18:51 UTC public HTTPS still returned the earlier Abyss asset. The new encounters, permanent hull loss, 50 SP rolls, Kestrel IX and Quantum Gateway stay on paired preview branches. No production migration, balance change, new infrastructure or Unreal edit was made.

## Revisions

| Purpose | Repository | Revision |
| --- | --- | --- |
| Previous main manifest | Ondapulse- | a31af44e6518a460336889c3e49fc7f97d60ff4e |
| Original browser main | SheeT | a19098e92ee13a36deae26bc3a546061d3494a47 |
| P0 main manifest | Ondapulse- | f2df875d6d37cd74f826668ab67c88545f53f52d |
| P0 server | Ondapulse- | 1d0613580c6a1e98a769b1adde73eb3a26316eeb |
| P0 browser | SheeT | ea968c545d749a4dffde4f5d267ef5afe6ab168f |
| Kestrel lighting, camera and HUD | Ondapulse- | 1968129fcdb5813e783687faef2ddbc7ebc170ad |
| Preview app source | Ondapulse- | 6ea4ac79ec780a51bc7e18c8fae1509ff399b042 |
| Preview flight source | SheeT | 76e6f2164ad805f77656df5d6bb5bd4487ac904a |

Use the commit containing this report on [codex/universe-v2-preview](https://github.com/Levelupsheet/Ondapulse-/tree/codex/universe-v2-preview) for the release runner. Its manifest points to the preceding app source and [codex/abyss-v2-preview](https://github.com/Levelupsheet/SheeT/tree/codex/abyss-v2-preview). Full tree IDs are in `deploy/deployment-manifest.json`. The LevelUp pin is unchanged. Local and GitHub commit IDs differ for mirrored commits. The tree hashes were compared before each ref update.

## Implemented and exercised

- **Abyss performance.** The shipped client is a custom Three 0.160.1 and Canvas 2D game. Kept both rendering paths and the fixed-step v12 rules. Reduced work behind the playfield and in the HUD, adapted visual cost under load, isolated transport in a worker with a bounded snapshot backlog, and paced same-sequence retries under the two-second wing lease. Added compressed responses and reduced redundant community writes. This mitigates stalls. GPU contention and long frames remain.
- **Campaign.** A new opt-in run finishes each stage with a mini-boss. Interceptor, Foundry, Guardian and Hunter rotate. Major encounters follow at 4, 8, 12 and 16. Graviton Warden, Rift Leviathan, Solar Architect and Null Sovereign have distinct hazards, phases and warnings. The four identities recur at higher tiers with scaled encounters after 16. This is a finite roster. Black-hole attacks remain isolated from additional enemy spawns.
- **Graviton Warden.** The arena clears at entry. No meteors or adds spawn during the fight. Pull, contact damage inside 126 simulation units, warned sweeps, rings and late volleys pressure the pilot. Within 650 units the extra clock drain is 3.25 × (1 − distance / 650)², rounded to hundredths. Peak total drain is 4.25× for an unbuffed hull. The reward follows a surviving ship across flights. Its clock spends four ticks in five and hostile travel runs at 72% speed. A buffed co-op pilot slows the shared enemy field once. Pilot clocks are individual. Destruction clears the reward. Guest runs have no account entitlement.
- **Hull identity and rolls.** New encounter deaths retire the hull from use. Select a backup or exchange a wreck in its slot. Existing legacy saves retain their repair path. The replacement transaction preserves banked shards and stores the last retired record for each frame and color. A replacement has fresh progression. Free weights from common to highest are 10/6/3/1/1. The optional 50 SP roll uses 4/4/6/4/3. With all tiers available this is 76.2% common or uncommon for a free roll and 61.9% rare or better for a boost, up from 23.8%. The server draws rarity before frame, excludes owned combinations and redistributes exhausted tiers. No guarantee. Three slots maximum. Rolls require a settled hangar. The new ledger function and old price path must never serve the same pending order.
- **Kestrel IX.** A cleared flight can continue, extract normally or descend in solo preview. The same hull banks into descent, lands through haze and dust, then returns after the pilot beats the two-phase Relay Keeper and holds the extraction area. The server checkpoints ship damage and the flight. Unsecured items remain separate until settlement. A 90-second rejoin window, pause, sequence validation, rollback and idempotent receipts protect progress. Flight extraction remains separate. No multi-planet campaign or co-op ground expeditions yet.
- **Control parity.** Shared combat simulation and objective across quality tiers. WASD or arrows move, mouse or Space strikes, Shift dodges, Q and E trigger the two abilities. Mobile uses individual captured pointers for the stick and action cluster, adjustable placement, opacity and scale. Tested a stick plus three held buttons. Also exercised synthetic controller input, pause and reload. The HUD shows the same cooldowns with desktop keycaps or thumb controls. The 393 px portal and hangar checks cover the service links and custom restart, exchange, boost and wreck prompts. No browser confirmation opened during that flow.
- **Quantum.** Orbit builds the existing modes and simulation into a modular 3D browser entry. Gateway has shipyard structures, covered track segments, recessed lights, road panels and boost effects. Three original Blender chassis, two geometry levels per chassis and five paint variants preserve 15 ship identities. The other circuits keep their existing layouts and do not yet have equivalent environment work. Original HTML distribution remains available. Independent touch IDs, tilt opt-in, controllers and keyboard feed the existing race rules. Local races do not grant XP or SP.
- **Shared rendering.** Three 0.180.0, TypeScript and Vite 6.4.6 with hashed chunks, GLB loading, TSL effects, backend presentation probe and WebGL 2 fallback. The planetary scene uses articulated 3D pilots and creatures, layered machinery, textured ground, contact shading, attack lighting and separate mobile static lighting. High includes shadow detail. Auto tiers change visual workload only. If the minimum tier still struggles, the HUD offers a safe pause and return. The shared renderer chunk is about 1.01 MB minified or 282 KB gzip. The build warns about it. Further splitting needs measurement.

## Visual review and provenance

The owner’s references guided overhead framing, material contrast, legibility of the red danger areas and separation between characters and scenery. No Diablo imagery, third-party characters, Unreal packages or purchased Fab exports were included. The refinery surface uses a newly generated original 660,124-byte WebP mapped to 3D geometry. Original procedural meshes, light and animation supply depth and movement. `orbit/art/interceptors.py` produced six original GLBs in Blender 4.3.2, about 70–80 KB for each lower detail level and 437–470 KB for each detailed hull. The Quantum sky plates and music come from the existing repository. Abyss uses its existing game media. The build emits Three’s license. Verify rights to existing distributed media before expanding distribution.

The review board is the accompanying runtime archive. Keep a navy foundation, cyan navigation, violet hazard energy and warm key lighting. Check the three racing cameras against the hangar, starting grid and boosted chase images. A readable outer edge takes priority over luminous clutter. In combat keep the player's silhouette clear of boss bars and thumb zones. Compare original, revised and desktop views. Reviewers should assess motion separately from paused stills. The mobile ground frame still shows coarse edge sampling and the slow-frame warning. Better detailed actors and environment variety remain warranted before commercial art acceptance.

| Evidence inside SheeTy_Runtime_Evidence.zip | What to inspect |
| --- | --- |
| evidence/before*, evidence/recovery*, evidence/pbase-client*, evidence/p0-client* | Hangar, flight and simulated wing pair |
| evidence/hangar/*, evidence/portal-phone.jpg | Inventory, fleet, sale, replacement and service links |
| evidence/stage-*, evidence/horizon-* | Stage fixtures and black-hole engagement in both renderers |
| evidence/qbefore/*, evidence/final-race/*, evidence/race-webgpu-mobile-*, evidence/race-wk-mobile-* | Original racing, revised Gateway, boost, HUD and results |
| evidence/initial/*, evidence/touch-*.jpg, evidence/desktop-gl/*, evidence/desktop/* | Earlier ground scene, phone combat, desktop skills and earlier high shadow pass |
| evidence/trip-*, evidence/wk-*, evidence/verified/* | Landing choice, combat, departure and restored flight |

The separate H.264 recordings are browser captures. Kestrel_Mobile_Combat shows 844 × 390 Chromium emulation, autonomous finger input through the real DOM and the real simulation. The frame recorder reported a pending acknowledgement when the browser closed after extraction. The encoded 25.3 s clip and the screenshot sequence were inspected. Graviton_Warden uses a seeded stage 4 guest test, Kestrel_Descent uses a cleared guest encounter and simulated controller, and Quantum_Gateway shows the earlier mobile WebGPU run. The latter clips predate the last lighting or texture changes. The touch driver reads test state for steering and dispatches browser touch events. No capture is from a physical phone.

## Measurements

All times below are milliseconds in median / p95 / p99 order. Linux Chromium 141 ran with software graphics. The WebGPU tests used Chromium 158 and the Vulkan software adapter, explicitly forced. WebKit 26.5 ran on Linux. These are browser and viewport tests. Shared CPU load, shader compilation, recording and concurrent tests can change them substantially. No phone, desktop GPU, physical controller or WAN result is implied.

| Matched or exploratory run | Earlier | Changed |
| --- | --- | --- |
| Two pilots, 960 × 620 Canvas 2D | 83.4 / 816.7 / 1116.7 | 66.6 / 216.6 / 1116.6 |
| Same flight, 390 × 780 Canvas 2D | 83.3 / 783.4 / 1316.5 | 66.6 / 366.7 / 1033.3 |
| Solo 1024 × 660, short guest runs | 199.9 / 716.7 / 783.3 at 4.25 FPS | 116.6 / 416.6 / 566.6 at 7.28 FPS |
| Solo 390 × 844, short guest runs | 116.7 / 450.1 / 983.4 at 6.74 FPS | 83.4 / 316.7 / 366.7 at 8.96 FPS |
| Kestrel 740 × 360, low WebGL 2, one extraction each | 99.9 / 266.6 / 350.0 at 9.21 FPS | 66.7 / 183.4 / 383.3 at 10.87 FPS |

- The paired run uses two browser contexts, local server simulation and synthetic 60 ms round trip with roughly ±14 ms jitter. Over nine steady seconds the desktop p95 input interval went from 111 to 102 ms. The phone viewport went from 94 to 103 ms. After a 2.6 s main-thread stall the affected pilot's maximum input gap fell from 2,670 ms and abandonment to 236 ms and both pilots active. This supports improved stall resilience. It does not establish lower live multiplayer latency. A separate earlier single-client mocked wing run regressed from 19.58 to 4.73 FPS under CPU load. Guest samples used different random rolls and the local auth endpoint was unavailable. See paired measurements for the controlled comparison.
- The Node bench used two pilots, 3,600 ticks each and 1,600 snapshots with peak count 86. Serialization plus stepping measured 0.144 / 0.834 / 1.805 ms. Snapshot bytes dropped from 10,773,572 raw to 3,336,149 gzip. This excludes the cost of a real proxy, TLS, live database and WAN.
- On the last low scene comparison, maximum draw calls went from 91 to 90, long tasks from 9 to 11 and sampled JS heap from 27.15 to 21.22 MB. Tail latency regressed. Both runs reached extraction. The latest desktop WebGL 2 extraction at 980 × 600 under concurrent CPU load measured 2.19 FPS at 416.6 / 1083.3 / 1383.3 ms. The earlier forced high WebGPU extraction measured 1.19 FPS at 816.7 / 1200 / 1516.6 ms. WebGL draw instrumentation cannot count WebGPU submissions.
- **Targets remain open.** There is no evidence yet of sustained 30 FPS on supported phones or 60 FPS on desktop. The slow-frame hint visible in the capture is intentional. Measure GPU and texture memory, GC pauses, sustained thermals, device loss, input-to-photon latency, first-play transfers and network tails on real devices before changing release status.

### Endurance runs on earlier working previews

| Run | Duration and frame count | FPS and frame times | Complexity and sampled end heap |
| --- | --- | --- | --- |
| Abyss seeded stage 4, level 18, reduced motion, 390 × 752 Canvas 2D | 1,202 s, 34,536 frames | 28.72 at 16.7 / 116.6 / 233.3 | 257 objects, 8,881 boss ticks, 736 long tasks, 8.73 MB |
| Quantum Practice, low WebGL 2, 740 × 360 | 602 s, 3,913 frames | 6.51 at 133.4 / 333.3 / 500 | 160 peak draws, 54 long tasks, 16.48 MB |
| Kestrel low WebGL 2, 740 × 360 | 1,211 active seconds, 6,146 frames, 37 extractions | 5.08 at 133.4 / 516.7 / 933.4 | 179 peak draws, three simultaneous enemies, 276 long tasks, 16.49 MB |

The sustained runs preceded final art and texture-lifecycle changes. Repeat them on the release candidate. Observed loopback resource totals included 3.16 MB for Abyss and 3.22 MB for Quantum Practice, where hangar and grid were observed at 4.19 and 9.89 s including harness waits. These are reference samples for regression checks. They do not include every later track and must not be interpreted as guaranteed cold-start times. The archive includes time-series samples. JS heap alone cannot exclude GPU leaks.

## Verification and reproduction

The final suites passed 145 server tests, 68 browser-game Node tests, two isolated PostgreSQL-compatible PGlite tests and eight deployment tests. Type checks, bundle builds, client/server simulation byte comparison and Nexus response / gzip / cache regressions passed. Tests exercised stages 1–32, warnings, attack isolation, same-tick pilot death, reward persistence, replacement and legacy repair. The ledger test began at 100 SP, dropped the first acknowledgement after a debit, recovered at 50 without another charge, reached 0 on a separate order and rejected the next. No live balances were used.

There were ten consecutive authorized fixture visits with one of each of three items per visit, plus a two-cycle rerun after the lighting changes. Cases included failure to load a GLB, lost settlement reply, pause with reload and resumption. The isolated authority returned to stage 2 with 31 unsecured flight shards and a bank of 106. A separate guest test entered the actual Abyss-to-planet bridge in Chromium and WebKit with 104 carried shards and restored that same cargo and armor after departure. Several automated tests seed a cleared encounter or stage 4 for access. Browser tests run on loopback and omit live login. The ten-cycle fixture uses a synthetic parent and a real database and server simulation. It is separate from the guest bridge capture.

Quantum tests covered 15 chassis/paint combinations, all eight AI courses and 240 simulated finishes. Two- and six-client loopback WebSocket rooms exercised duplicate and invalid entries, cancellation, rejoin, delayed/missing inputs and one settlement callback per human with a forced finish. A busy host exposed a test that assumed handshake completion in 140 ms. It now checks actual events and steering eligibility with a deadline. A separate packaged race revealed an invalid texture binding as an opponent reentered view. The 64 × 256 exhaust texture was released with temporary geometry. Reusing a single map and retiring each scene resource once fixed it. The repeat six-ship guest races in Chromium WebGL 2 on desktop and emulated mobile both paused, resumed, finished fourth, earned zero SP and returned to hangar without reported script errors. Race harness auto-throttle was on. Mobile held gas, boost and steering together, then released the touch points. The final return screenshot is in `evidence/mobile-race/return.jpg`.

Use Node with npm, Python with Playwright and installed Chromium and WebKit. The actual test host used Node 24.24.0. Use a disposable clean checkout for SheeT because its existing repository includes vendored dependencies. Set SHEET_SRC to the absolute path of a fetched SheeT preview checkout with P0 history and CHROMIUM_BIN to a browser binary if needed. The following commands run from the Ondapulse- preview root.

```bash
npm ci --ignore-scripts
npm ci --ignore-scripts --prefix quantum
npm ci --ignore-scripts --prefix orbit
npm run build --prefix orbit
npm test --prefix orbit
npm test --prefix quantum
node --test test/*.test.js
node test/abyss-transport.bench.mjs
(cd nexus && python3 portal-test.py)
(cd deploy/universe && python3 -m unittest test_release)
cmp "$SHEET_SRC/src/abyss-simulation.js" server/abyss-simulation.js
export SHEETY_ORBIT_DIST="$PWD/orbit/dist"
pilot=$(mktemp -d)
git -C "$SHEET_SRC" archive HEAD -- . ':(exclude)node_modules' | tar -xf - -C "$pilot"
(cd "$pilot" && npm ci --ignore-scripts && npm test && VITE_ABYSS_ENCOUNTERS=1 VITE_ABYSS_PLANET=1 npm run build)
bash orbit/test/paired.sh "$SHEET_SRC"
QA_SECONDS=1202 bash orbit/test/combat.sh "$SHEET_SRC"
```

Run browser tests in isolated shells. For example, the following loopback-only test build drives the planetary scenes and repeated settlements. Never serve a test build to public players.

```bash
cd orbit
npx vite build --mode test --outDir dist-test
web=$(mktemp -d)
ln -s "$PWD/dist-test" "$web/orbit"
python3 -m http.server 8044 -b 127.0.0.1 -d "$web" &
static=$!
node test/visit-host.mjs &
fixture=$!
trap 'kill "$static" "$fixture" 2>/dev/null || true' EXIT
python3 test/touch.py
python3 test/expedition.py --software --cycles 1 --out /tmp/k9-low
python3 test/expedition.py --software --desktop --webgpu --high --cycles 1 --out /tmp/k9-high
VISIT_COUNT=10 python3 test/visits.py
QA_SECONDS=600 python3 test/practice.py
python3 test/expedition.py --software --cycles 1 --seconds 1200 --out /tmp/k9-soak
```

The forced WebGPU check needs a working adapter and a compatible Chromium build. Use the Vulkan ICD for the selected software browser or remove `--software` to check a real adapter. For the packaged race tests start the preview portal with its modular files served at /orbit/assets and /quantum on loopback port 8057. The last two commands check startup, controls, race and boost only.

```bash
python3 orbit/test/race.py --port 8057 --software --out /tmp/desktop-race
python3 orbit/test/race.py --port 8057 --software --mobile --out /tmp/mobile-race
python3 orbit/test/race.py --port 8057 --software --backend webgpu --mobile --short
python3 orbit/test/race.py --port 8057 --webkit --mobile --short
```

## Deployment and rollback

The final 740 × 380 short checks passed with forced WebGPU in Chromium 158 and WebGL 2 in Linux WebKit 26.5. Only the Chromium path injected three simultaneous touches. Browser captures use local builds. The final public GET checks found /quantum and /nexus serving HTML, Abyss /healthz at 200 and Onda /api/health at 200 with database true and live v12 rules. The public Abyss script was SheeTyGame-CmxMD1ga.js. The P0 build in this environment produced SheeTyGame-BO0W8PKv.js. Onda /api/auth/sheet/status returned 200. /quantum-api/me and /nexus-api/me returned 404 on both www and onda. A live signed-in race, live paired flight or a real payment was not exercised. Follow [the existing host instructions](deploy/universe/ci/README.md) for the room units, service permissions, Nginx TLS routes and health checks. Do not infer the state of the room databases from these 404s.

No authenticated EC2 or Systems Manager execution was available in the workspace. GitHub Actions deployment is gated by SHEETY_DEPLOY_ENABLED and the repository environment settings. No credentials or settings were changed. The last known public generation must be recorded from the host before activation. Incremental provisioned spend is $0. Actual AWS bills, CPU, memory, disk, egress, headroom against the $100 ceiling and player RTT are unknown.

### Performance-only rollout on the existing host

Use the existing non-root deployment account on a clean production main checkout. Confirm the host is healthy, record the current release IDs and backups and drain active matches before switching. The release runner normally self-updates. Keep this rollout pinned to the verified performance-only revision. A different main or a dirty checkout must stop this sequence for review.

```bash
set -e
test "$(git branch --show-current)" = main
test -z "$(git status --porcelain --untracked-files=no)"
git pull --ff-only origin main
test "$(git rev-parse HEAD)" = f2df875d6d37cd74f826668ab67c88545f53f52d
./deploy-all.sh --production --status
./deploy-all.sh --production --abyss-live --dry-run
SHEETY_SKIP_SELF_UPDATE=1 ./deploy-all.sh --production --abyss-live --approve-production
./deploy-all.sh --production --status
curl -fsS https://abyss.sheethole.net/healthz
curl -fsS https://onda.sheethole.net/api/health
```

On failed health or paired-flight verification, restore the previous whole generation. The runner can also revert an activation after failed health checks. Confirm the previous revision is not already active before manually rolling back.

```bash
./deploy-all.sh --production --rollback --approve-production
./deploy-all.sh --production --status
```

### Isolated preview build

Use the preview manifest and an existing configured staging checkout. Commands below prepare a build only. The staging dry run and isolated component builds passed here. The EC2 release build was not run.

```bash
npm ci --ignore-scripts --prefix orbit
npm run build --prefix orbit
export SHEETY_ORBIT_DIST="$PWD/orbit/dist"
export VITE_ABYSS_PLANET=1 VITE_ABYSS_ENCOUNTERS=1 SHEETY_QUANTUM_V3=1
./deploy-all.sh --staging --all --dry-run
./deploy-all.sh --staging --all --build-only
```

Set ABYSS_ENCOUNTERS_V2=1 and ABYSS_PLANET_V1=1 only for an isolated test server using this matching client. Keep boosted rolls off until ledger preparation. For an existing ledger, back up both the profile and points databases, verify restore on an isolated copy, stop new rolls and reconcile existing orders and receipts. Review `universe/migrations/012-abyss-boosted-roll.sql` and the matching restricted role grant in `deploy/universe/activate-abyss-sp.py`. The production helper is privileged, applies all ledger migrations and enables rewards. Do not run it for a staging test. Version two has a distinct SQL entry point with a shared receipt key. Validate the configured ledger role, a fresh test-account 50 SP debit, retry and an insufficient balance before enabling ABYSS_SP_EARNING and ABYSS_RESPINS_ENABLED for any public rollout. Drain old client sessions and verify the displayed price and both server revisions match. On rollback pause rolls, settle pending receipts, retain ledger rows and restore the paired generation. Never drop or overwrite balances to undo an application deployment.

### Remaining acceptance work

1. Verify the performance-only release under real traffic and collect client frame intervals, server tick latency, reconnect rates and network traces on two distinct devices. Measure any sustained GC or GPU growth and correct the poor p99. Repeat the endurance and cold-cache runs after fixes.
2. Use physical iPhone Safari and Android Chrome across viewport rotation, address-bar changes, safe areas, interruptions, weak network, tilt permission, touch cancellation and heat. Include desktop silicon, a real controller, remapping and disconnect. The present work cannot certify platform compatibility or premium visual quality.
3. Complete shared-account proxy provisioning and test signed-in rooms using staging identities before touching public progression. Confirm balance reconciliation, legacy checkpoint continuity, graviton difficulty and the provisional rarity probabilities. Keep preview-only economy and permanent wrecks gated.
4. Refine authored character detail, animation, transitions and later track environments. Retest the highest tier and fallback under sustained mobile conditions. Ground co-op, independent extraction, revival, more planets and the separate Unreal flagship remain outside this tested solo slice. Expansion waits on the first planet's performance and acceptance gates.

## Files changed since the previous main revisions

### Levelupsheet/Ondapulse- · 82 paths

- `.gitignore`
- `UNIVERSE_V2_CHECKPOINT.md`
- `deploy/deployment-manifest.json`
- `deploy/universe/activate-abyss-sp.py`
- `deploy/universe/portal.mjs`
- `deploy/universe/release.py`
- `ecosystem/rewards-template.html`
- `ecosystem/rewards.js`
- `ecosystem/universe.css`
- `orbit/.gitignore`
- `orbit/art/interceptors.py`
- `orbit/assets/hull-1-0.glb`
- `orbit/assets/hull-1-1.glb`
- `orbit/assets/hull-2-0.glb`
- `orbit/assets/hull-2-1.glb`
- `orbit/assets/hull-3-0.glb`
- `orbit/assets/hull-3-1.glb`
- `orbit/assets/planet-refinery.webp`
- `orbit/package-lock.json`
- `orbit/package.json`
- `orbit/planet.html`
- `orbit/quantum.html`
- `orbit/src/finish.ts`
- `orbit/src/flux.ts`
- `orbit/src/forge.ts`
- `orbit/src/input.ts`
- `orbit/src/outpost.ts`
- `orbit/src/planet.css`
- `orbit/src/planet.ts`
- `orbit/src/racing.ts`
- `orbit/src/renderer.ts`
- `orbit/test/combat.py`
- `orbit/test/combat.sh`
- `orbit/test/database.test.mjs`
- `orbit/test/expedition.py`
- `orbit/test/pacing.py`
- `orbit/test/paired.mjs`
- `orbit/test/paired.py`
- `orbit/test/paired.sh`
- `orbit/test/practice.py`
- `orbit/test/race.py`
- `orbit/test/rolls.test.mjs`
- `orbit/test/touch.py`
- `orbit/test/visit-host.mjs`
- `orbit/test/visits.py`
- `orbit/tsconfig.json`
- `orbit/vite.config.mjs`
- `quantum/build.mjs`
- `quantum/input-test.cjs`
- `quantum/runtime.py`
- `quantum/src/art.js`
- `quantum/src/base.html`
- `quantum/src/detail.js`
- `quantum/src/drive.js`
- `quantum/src/gateway.js`
- `quantum/src/state.js`
- `quantum/src/ui.js`
- `quantum/test.mjs`
- `quantum/visual-test.py`
- `server/abyss-authority-store.js`
- `server/abyss-authority.js`
- `server/abyss-lifecycle.js`
- `server/abyss-match.js`
- `server/abyss-practice.js`
- `server/abyss-progress.js`
- `server/abyss-respin.js`
- `server/abyss-simulation.js`
- `server/community.js`
- `server/expedition-sim.js`
- `server/expedition.js`
- `server/portal-rewards.js`
- `server/sheet-id.js`
- `test/abyss-activity.test.js`
- `test/abyss-chrono.test.js`
- `test/abyss-encounters.test.js`
- `test/abyss-respin.test.js`
- `test/abyss-transport.bench.mjs`
- `test/planet.test.js`
- `test/portal.test.js`
- `test/prelaunch.test.js`
- `test/sheet-id.test.js`
- `universe/migrations/012-abyss-boosted-roll.sql`

### Levelupsheet/SheeT · 27 paths

- `SheeTyGame.html`
- `server.js`
- `sheet-auth.js`
- `src/abyss-simulation.js`
- `src/authority-client.js`
- `src/engine.js`
- `src/flight.js`
- `src/hangar3d.js`
- `src/hud.js`
- `src/intro.js`
- `src/landing.js`
- `src/levels.js`
- `src/local-session.js`
- `src/pilot-dialog.js`
- `src/pilot.worker.js`
- `src/practice-run.js`
- `src/render2d.js`
- `src/render3d.js`
- `src/sentinel-art.js`
- `src/shipSelector.js`
- `style.css`
- `tests/customer-experience.test.mjs`
- `tests/encounters.test.mjs`
- `tests/phone-hangar.py`
- `tests/respins-claim.test.mjs`
- `tests/transport.test.mjs`
- `vite.guest.config.js`
