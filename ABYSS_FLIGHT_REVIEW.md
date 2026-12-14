# SheeTy Abyss flight and surface review

December 14, 2026 · Development preview

## What to try

In Settings, select a landing suit before departure. Scout is the default with 120 HP. Warden starts with 155 HP. The first descent inherits High or Battery saver from the flight preference. A saved ground preference takes precedence.

After at least a second of combat, pause to see recent FPS and the active renderer. The meter averages animation-frame intervals over the most recent ten seconds or 600 intervals, whichever comes first. It runs locally, resets on resume and omits cinematics on the surface. It measures client frame delivery, not server simulation speed.

In an eligible solo run, clear a stage. Kestrel IX appears with a six-second countdown. Tap the pulsing **Cancel landing** button, press C or use gamepad B to continue in orbit. Let it count down to descend. Pausing a guest run freezes the countdown. An active verified run keeps its server clock, so a late or interrupted window with too little safe time skips automatic descent. A deliberate extraction hold takes precedence. Co-op and queued pilots stay in orbit. Extraction still uses its normal shard and time requirements. Resume flight after a visit to return to the same ship. The same cleared stage cannot trigger a second automatic descent.

The mobile dock still provides Fire and Extract. The wide keyboard and mouse layout uses a live contact display, wing status, shot and elimination counts, and a separate stage meter. The ground map shows the pilot, contacts, cache, vents and pad. Cargo slots and the health orb use the authoritative values. The new art is runtime geometry, gradients, materials and cached sprites on top of the existing game assets. No external asset pack was added.

## Preview revisions

| Repository | Code revision | What changed |
|---|---|---|
| Levelupsheet/SheeT | 3a26fdd2714fc11541ceabd2e1a01d471deac356 | Flight instruments, basic fire, background layers, Canvas fallback, countdown and suit preference |
| Levelupsheet/SheeT | 507a6a5da930ea7ba9ebf85f3865c59e0ae3757e | Synchronize the first HUD frame with descent |
| Levelupsheet/Ondapulse- | e2dd2783c1ce5a238c63c7ef4dafa3f59a9efe80 | Ground HUD, adaptive rendering, material and model cost, browser regression harness |
| Levelupsheet/SheeT | 379fbf032b51fa3c8248f0ef16f6777c477356ea | Warp field, WebGL recovery, six visible seconds and recent FPS |
| Levelupsheet/Ondapulse- | 3b540d74dc60f0362fd7ec6bd84e9df5dea87220 | Ground pause readout, independent control settings and additional tests |

The paired manifest pins the latest code revision of each repository. Main and AWS are unchanged in this pass. No migration or live player transaction ran. Incremental infrastructure cost was $0. The preview flags remain separate from the live deployment. Roll back this pairing by using the preceding preview manifest from f02c5719c9c1da9545f260506affda203b728385. No rollback was run.

## Flight timing

The first column of each timing pair is the December 14 starting preview 76e6f216. The second is the cockpit pass before the final HUD timing and cosmetic corrections. The solo fixture used Chromium 141.0.7390.0 on Linux, SwiftShader for WebGL, local loopback, a blue level 8 ship, seed 501 and continuous Space. These were individual ten-second windows after 3.2 seconds of warmup and a screenshot. The elapsed real time and simulated distance can diverge when the renderer stalls. Desktop also renders more of the viewport after moving the dock. The comparison is useful for identifying work to investigate. It cannot establish a hardware frame rate or statistical significance.

| View and initial renderer | Mean FPS before → after | Before frame ms, median / p95 / p99 | After frame ms, median / p95 / p99 | Peak GL draws before → after |
|---|---:|---:|---:|---:|
| 390 × 744 Canvas | 37.89 → 44.43 | 16.7 / 83.4 / 116.7 | 16.7 / 50.0 / 133.2 | N/A |
| 390 × 744 automatic 3D | 12.37 → 14.64 | 66.7 / 166.6 / 183.3 | 33.4 / 200.0 / 266.7 | 51 → 25 |
| 390 × 744 High 3D | 7.76 → 7.26 | 116.7 / 266.6 / 316.6 | 116.7 / 366.6 / 466.6 | 68 → 30 |
| 1240 × 740 Canvas | 12.47 → 11.26 | 66.7 / 166.7 / 300.0 | 83.4 / 166.6 / 183.3 | N/A |
| 1240 × 740 automatic 3D | 5.23 → 4.36 | 200.0 / 383.3 / 666.6 | 233.3 / 716.6 / 716.7 | 50 → 21 |

On this CPU-only host the later desktop automatic run switched to Canvas during the sample. This row mixes renderers. A smaller number of draw calls did not guarantee faster rendering. The automatic phone 3D sample used 4.23 MB of resource transfers and a 14.19 MB ending JS heap, versus 4.28 MB and 14.43 MB. These are point samples. The flight renderer now combines basic shots into one instanced draw with the glow baked in. Its adaptive path drops background layers before handing off to Canvas. Laser, spread and plasma keep their individual effects. Simulation, damage, fire rate and hitboxes were left intact.

Two Chromium contexts also ran verified flight code on a loopback relay with fixed pilot identities, a simulated 60 ms round trip and approximately ±14 ms of deterministic jitter. Over the first nine seconds the p95 intervals between inputs at the server were 115 ms desktop and 121 ms phone. After deliberately blocking the desktop main thread for 2.6 seconds both pilots were active on the same tick, with zero retries. The largest input gaps for the complete run were 174 and 208 ms. Rendering still stalled, including p95 frame times above a second during the first nine seconds. This test checks that the network pump survives a blocked UI. On the final paired build the two clients remained active at tick 1097 after the same induced stall. The p95 input intervals for that run were 124 and 106 ms and the widest gaps were 165 and 153 ms with no retries. This rerun shared the host with the long test. Internet latency and behavior on the live EC2 host remain open.

The transport microbenchmark ran 1,600 snapshots with up to 96 tracked objects. Both simulations reached tick 3600. The simulation, view and JSON work took 0.38 / 8.33 / 18.42 ms at median / p95 / p99 under concurrent browser load. Level-one gzip reduced the ASCII payload total from 13,226,815 to 3,801,310 bytes. Compression time, real network and database were outside those timings.

### Checking the desktop slowdown

Stage one had zero displacement but still shaded the vertices of a full terrain mesh. Using two triangles with the same warp shader removes 12,798 triangles in a desktop frame and 4,606 on touch. Other stages retain the relief mesh. Slow frames now count up to 250 ms toward lowering the automatic graphics setting. Six seconds of sustained spare time at less than 20 ms per frame allows a small resolution increase. The High setting stays fixed. An unrelated settings change, such as volume or touch opacity, no longer resets the graphics budget.

With the long combat check running in the background, the optimized desktop sample averaged 5.40 and 4.58 FPS on two passes versus 3.52 and 2.50 for the first cockpit. Both optimized desktop samples switched to Canvas. At phone size the corresponding means were 11.00 versus 7.88. This was a contention test and included the renderer transition. See warp-performance.log for each sample.

For a separate visual check, the Chromium diagnostic explicitly lost the WebGL 2 context during High flight. Before the fix, Canvas kept the last fallback picture on top after the 3D engine recovered. The HUD was still updating. After the fix, the 3D camera, engine trails and ship were visible again and the active input layer still received steering taps. The pause panel identified WebGL after recovery. The fallback was forced in the earlier diagnostic clip. This test separately confirms an additional way the fallback could persist on screen.

### Final comparison

With the long flight and capture jobs stopped, I reran the seeded stage-one fixture in Chromium using SwiftShader on the same host. These are single ten-second windows, so frame tails are noisy. Automatic starts with 3D and may hand off to Canvas. A renderer at the end of a row describes the last observed frame. A mixed row cannot measure sustained 3D performance.

| Viewport | Build | Mean FPS | Frame ms, median / p95 / p99 | Peak GL draws | Last renderer |
|---|---|---:|---:|---:|---|
| Phone Auto | Starting preview | 10.63 | 83.3 / 216.7 / 250.1 | 47 | 3D |
| Phone Auto | Final preview | 10.37 | 83.3 / 233.3 / 266.6 | 25 | 3D |
| Desktop Auto | Final preview | 5.00 | 166.7 / 566.7 / 666.6 | 21 | Canvas |
| Desktop Auto | Starting preview | 4.91 | 200.0 / 416.7 / 533.4 | 49 | Canvas |
| Phone Canvas | Final preview | 37.36 | 16.7 / 83.3 / 166.6 | 0 | Canvas |
| Phone Canvas | Starting preview | 37.76 | 16.7 / 66.8 / 116.6 | 0 | Canvas |

These measurements do not establish parity. In the phone 3D sample, the peak draw count fell from 47 to 25 but the mean fell slightly and p95 rose. Both desktop Auto runs switched to Canvas. Both saw long stalls and the final desktop p95 was higher. The forced phone Canvas sample reached the nominal average target while missing its frame-time budget in the tail. The browser's internal workloads, including asset transfers, vary across runs. All graphics were software-rendered. The next comparison should lock the renderer for each device and measure multiple full sessions.

### Sustained flight

A second 20-minute run used Chromium with a 390 × 752 emulated touch viewport, reduced motion, seeded stage four, automatic steering and forced Canvas. It used flight 507a6a5d before the final warp-field and meter changes, with the planetary handoff disabled. Other software-rendered tests shared this host, so this checks continuity under load. The run averaged 22.02 FPS with median / p95 / p99 frame intervals of 16.7 / 133.4 / 266.6 ms. It recorded 702 long tasks and a peak of 163 tracked objects. The last JS heap observation was 7.38 MB, including the measurement arrays. See endurance.log for periodic heap samples, new guest hulls and boss phases. These observations cannot establish a leak or predict hardware performance.

## Planetary extraction

The first table covers the cockpit revision before adding the recent FPS readout. The runs were serialized without concurrent browser captures. Chromium 141 used the WebGL 2 backend and Automatic. Three enemies were active at peak. Both scenarios returned an extraction receipt without browser exceptions.

| Scene | Prior mean FPS | New mean FPS | Prior frame ms, median / p95 / p99 | New frame ms, median / p95 / p99 | New peak draws | New active time |
|---|---:|---:|---:|---:|---:|---:|
| 740 × 360 touch | 10.87 | 11.18 | 66.7 / 183.4 / 383.3 | 66.7 / 199.9 / 333.3 | 88 | 24.50 s |
| 980 × 600 desktop | 2.19 | 3.12 | 416.6 / 1083.3 / 1383.3 | 266.8 / 816.7 / 2083.3 | 87 | 43.53 s |

The prior samples are the earlier short preview runs on this host. The phone p95 and desktop p99 were worse despite improved means. The new runs logged 12 long tasks each and ending JS heaps of 20.75 MB and 24.61 MB respectively. Other runs that competed with builds and capture were even slower, at 8.30 and 1.53 FPS. Results remain below the 30 FPS touch and 60 FPS desktop targets. The 20-minute endurance data in UNIVERSE_V2_CHECKPOINT.md applies to an earlier build only.

The rendering budget can lower the internal resolution on sustained slow frames and recover after sustained headroom. It leaves the controls and simulation step alone. The reduced tier uses cheaper static rock lighting and smaller NPC meshes. The pilot and full Keeper retain their detail. Desktop High adds vent sparks at the simulated flare locations and uses the existing shadow pass. Automatic planetary rendering spends its pixel budget on adaptive resolution. Explicit desktop Balanced and High at renderer startup retain multisampling.

I also tested more aggressive scenery culling in a separate build. Splitting the ridge, rocks and towers saved geometry. Mean submitted triangles per frame went from 66,525 to 50,909 on touch and from 124,958 to 91,635 on desktop. Peak draw calls rose from 88 to 103 and 87 to 99 respectively. Desktop p95 worsened from 883 to 967 ms, and touch p95 from 483 to 533 ms. These runs shared the host with other checks. The preview keeps the original batches. The rejected experiment is included in mesh-measurements.log.

For the final preview, a separate WebGL 2 timing pass followed the flight measurements. I verified the served HTML and JavaScript against the test bundle first, excluding an earlier timing run that still targeted the discarded scenery experiment. Each scene used Automatic and ran to extraction. Geometry counts use the WebGL triangle draw arguments and include instancing.

| Viewport | Mean FPS | Frame ms, median / p95 / p99 | Peak draws | Peak triangles | Active time |
|---|---:|---:|---:|---:|---:|
| 740 × 360 touch | 7.39 | 100.0 / 333.3 / 450.1 | 88 | 79,527 | 26.4 s |
| 980 × 600 desktop | 2.96 | 266.7 / 666.6 / 1833.2 | 87 | 140,075 | 45.9 s |

The final ground runs missed both targets and were slower than the earlier cockpit samples, especially on the touch viewport. Differences between individual runs and the host load limit attribution. The lower draw count in flight does not solve the ground bottleneck.

### Checks that ran

- 73 flight tests, 145 server tests, two Orbit suites and eight release checks passed. Both production builds completed, the shared space simulation matched byte for byte, and the Nexus portal and gzip checks passed. Vite still warns about large Three.js chunks. The flight asset step supplies the stage JPG at runtime.
- Chromium and Linux WebKit 26.5 each displayed T−06 through T−01, entered the Warden expedition, extracted and returned to stage two with 104 carried shards. The post-fix instrument checks observed approximately 6.32 and 6.36 seconds respectively from the first DOM observation to iframe creation. One earlier loaded run exposed only 5.88 seconds of cancellation time. The corrected timer waits for the first presentation and then counts six seconds. The unit test covers a delayed first draw and the exact six-second boundary. The browser exercise checks that the stage meter agrees immediately, a six-second pause cannot land, tap, C and a simulated B button cancel, holding E starts extraction when eligible, and the same visit cannot relaunch. The gamepad driver simulated movement and abilities. No physical controller was available.
- Chromium touch emulation at 844 × 390 held three actions while steering and completed extraction with 98 HP. The high desktop WebGL 2 and forced Vulkan software WebGPU runs reached the extraction receipt. The High capture was slow on software graphics, approximately 0.98 FPS during a concurrent functional check. The WebGPU touch-sized functional pass averaged 7.24 FPS. Neither is evidence of real-device readiness.
- An ephemeral PostgreSQL-compatible database with a test pilot safely returned from an intentionally missing ship asset, then completed ten consecutive expeditions. The test dropped one settlement response and exercised pause, reload and resume. Each successful trip returned to stage two with 31 carried shards, held the banked balance at 106, and added exactly one of each of three artifact types. The aborted trip awarded nothing. This used the first cockpit revision before adding the local FPS display. No live account participated.

## Reproduction

Use clean disposable copies at the pinned revisions. Set FLIGHT to the absolute path of the SheeT copy and run the following from Ondapulse-. Use installed Playwright browsers or set CHROMIUM_BIN and WEBKIT_BIN to their executables.

~~~bash
(cd "$FLIGHT" && npm ci --ignore-scripts --no-audit --no-fund)
(cd orbit && npm ci --ignore-scripts --no-audit --no-fund && npm test && npm run build)
node --test test/*.test.js
(cd deploy/universe && python3 -m unittest test_release)
export SHEETY_ORBIT_DIST="$PWD/orbit/dist"
(cd "$FLIGHT" && VITE_ABYSS_PLANET=1 VITE_ABYSS_ENCOUNTERS=1 npm run build && npm test)
(cd orbit && npx vite build --mode test --outDir dist-test)
python3 orbit/test/approach.py "$FLIGHT" --out /tmp/flight-chromium
python3 orbit/test/approach.py "$FLIGHT" --recovery --out /tmp/flight-recovery
python3 orbit/test/approach.py "$FLIGHT" --webkit --out /tmp/flight-webkit
~~~

The approach test seeds only a disposable local guest entry at a route boundary. The simulation runs normally after that entry. Its temporary build is isolated from production. For standalone surface timing, serve the test bundle at /orbit on loopback.

~~~bash
root=$(mktemp -d)
ln -s "$PWD/orbit/dist-test" "$root/orbit"
python3 -m http.server 8044 -b 127.0.0.1 -d "$root" &
host=$!
python3 orbit/test/expedition.py --software --cycles 1 --out /tmp/ground-mobile
python3 orbit/test/expedition.py --software --desktop --cycles 1 --out /tmp/ground-desk
python3 orbit/test/touch.py
kill "$host"
node test/abyss-transport.bench.mjs
cmp orbit/src/frame-meter.js "$FLIGHT/src/frame-meter.js"
cmp server/abyss-simulation.js "$FLIGHT/src/abyss-simulation.js"
bash orbit/test/combat.sh "$FLIGHT"
~~~

## Captures and next gate

In Abyss_Flight_Playtest.zip, compare 01-before and 02-flight-preview, then inspect 03-3D for High flight, 04-ground-trip for arrival and departure and 05-desktop-high/keeper2.jpg for desktop combat. Abyss_3D_Flight shows High WebGL flight on a 412 × 790 emulated touch viewport. The harness jumps to a boss and an approach for inspection. The Abyss_Kestrel_Autoland recording uses emulated touch dimensions, Canvas flight and a WebGL 2 surface. It includes real software stalls. The High flight video contains 181 captured frames over 62.5 seconds during concurrent software rendering. This is a diagnostic clip and is visibly choppy. The 24 FPS video containers repeat captured frames and cannot be used as live FPS measurements.

Do not promote the preview on this evidence. The next acceptance run needs a real iPhone Safari, Android Chrome and desktop GPU with matched before and after settings. Replay the sustained flight and surface tests for at least 20 minutes, including frame tails, control latency, thermal throttling, memory and recovery. Investigate the desktop frame-time regression and the cost of the expanded viewport under real GPU load. Production network latency, live deployment, planetary co-op and physical hardware are outside the verified results of this pass.

## Files in this change

### SheeT

- `SheeTyGame.html`
- `src/approach.js`
- `src/controls.js`
- `src/flight-art.js`
- `src/flight.js`
- `src/frame-meter.js`
- `src/hud.js`
- `src/instruments.css`
- `src/landing.js`
- `src/levels.js`
- `src/menus.js`
- `src/render2d.js`
- `src/render3d.js`
- `src/scanner.js`
- `src/settings.js`
- `style.css`
- `tests/approach.test.mjs`
- `tests/frame-meter.test.mjs`

### Ondapulse-

- `orbit/planet.html`
- `orbit/src/forge.ts`
- `orbit/src/frame-meter.js`
- `orbit/src/outpost.ts`
- `orbit/src/planet.css`
- `orbit/src/planet.ts`
- `orbit/src/renderer.ts`
- `orbit/src/survey.ts`
- `orbit/test/approach.py`
- `ABYSS_FLIGHT_REVIEW.md`
- `deploy/deployment-manifest.json`
