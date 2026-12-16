# Next task · A06 and A07, then M01

Start from [the handoff](SESSION_HANDOFF.md) and compare the current GitHub trees with the source pair recorded there. Preserve new work. The immediate issue is the Auto frame-time tail under sustained desktop and touch load. First instrument the 3D flight layer before and after the switch to reduced detail. Compare the e1756025 and e0e31f9b flight revisions with the same 2-blue art and check whether first-use shader upload explains the slow frames. Repeat against the V3 main control. Match the rendered hull, stage, seed and graphics mode across control and candidate. Run sequentially on an idle machine. Record startup separately from the first wave, spread, video sector and post-planet transition. Do not attribute frame changes on a shared CPU to a single shader without evidence.

## Current candidate

Use main and the [updated defaults](KESTREL_FOLLOW.md). Reproduce the 390 × 760 three-input turn at the southern pad, rotate to 844 × 390, and sweep the camera behind both vent approaches. Compare Auto frame times against overhead using identical inputs on hardware. Verify the four-second return in Safari and check the current production asset hashes before calling this shipped.

## Rebuild the two isolated checkouts

Use disposable sibling copies of Levelupsheet/Ondapulse- and Levelupsheet/SheeT named web and flight, both on main. Use Node 24 and a Python environment with Playwright and Chromium. Install dependencies only in these disposable copies because SheeT tracks historical build products. Run these commands from their parent directory.

```bash
set -e
ROOT="$PWD"
(cd web && npm ci --ignore-scripts && node --test test/*.test.js && npm run build)
(cd web/orbit && npm ci --ignore-scripts && npm test && npm run build && npx --no-install vite build --mode test --outDir dist-test)
(cd flight && npm ci --ignore-scripts && npm test)
cmp flight/src/abyss-simulation.js web/server/abyss-simulation.js
export VITE_ABYSS_PLANET=1 VITE_ABYSS_ENCOUNTERS=1 VITE_ABYSS_HULL_V4=1 VITE_ABYSS_RETURN_V4=1 VITE_ABYSS_PWA=1
(cd flight && SHEETY_ORBIT_DIST="$ROOT/web/orbit/dist-test" npm run build)
(cd web/deploy/universe && python3 -m unittest test_release)
node web/orbit/test/account-flow.mjs
```

## Repeat and refine

1. The prior paired control and candidate appear in [the profile](PERFORMANCE_BENCHMARKS.md). Run the matching pacing experiment with `bash web/orbit/test/flight-pacing.sh flight 99a04329195a7f4e96eefa5ba995b1244674e52c HEAD`. Repeat with revisions reversed. Set QA_AUTO_ONLY=1 to reproduce the 3D control and QA_TOUCH_ONLY=1 to isolate the smaller buffer. Set QA_SOFTWARE=1 for the software control only. Capture WebGL frame cost, long tasks and buffer changes at the switch to reduced layers. Avoid concurrent GL tests. Use QA_PROFILE=1 for the desktop trace. Compare medians and the worst percentile. Keep high-tier appearance and the current touch floor.
2. Test one measured change in the most expensive stage. Include shader warmup in the test. Discard an apparent gain if the normal desktop and capable-phone render loses its current material, contrast or clarity. Replay `python3 web/orbit/test/approach.py flight --cycles 10 --out /tmp/abyss-visits`. Run again with `--mission --stage 4`, `--mission --stage 8`, no mode, then `--recovery` into separate output folders. Use CHROMIUM_BIN if Chromium is outside the Playwright cache.
3. Run `python3 web/orbit/test/ship-identity.py flight`, `python3 web/orbit/test/ship-retry.py flight`, `python3 flight/tests/home-screen.py` and `QA_BOSS=1 bash web/orbit/test/broker-pair.sh flight`. Run the combined delay and gap replay from the parent directory with `QA_3D=1 bash web/orbit/test/refinement.sh "$ROOT/flight" latency`. Keep staging-only accounts isolated. Check the first input after a dropped return, replay, two real pilot networks, shield and spectator HUD. If staging remains unavailable, continue the isolated packet-loss and cross-device input work. Keep M01 open.
4. For production-mode verification rebuild the client with `(cd flight && SHEETY_ORBIT_DIST="$ROOT/web/orbit/dist" npm run build)`. Check the artifact contains no test hooks and compare the manifest pins. Complete the real hardware, accessibility, staging and rollback gates before main or EC2. Continue with P04, P06 and a single flagged G01 camera slice when the loop is stable. Do not change pending repair prices or live progression to speed up tests.
