# Active gate · SA-31 desktop pacing

15 December 2026 · `codex/abyss-refinement-v3` in both repositories. Release sources [fabe06bb](https://github.com/Levelupsheet/Ondapulse-/commit/fabe06bbf0f6add01966037f81f7367b32042dce) and [99a04329](https://github.com/Levelupsheet/SheeT/commit/99a04329195a7f4e96eefa5ba995b1244674e52c). Web manifest [9c758244](https://github.com/Levelupsheet/Ondapulse-/commit/9c75824428e20a096dfdf7425dcabb27c131f988). See [paired revisions and rollback](RELEASE_GATE.md).

The matched stage-one 1366 × 768 software Auto sample moved from 29.91 FPS on main to 49.26 on the new client. Frame p95 moved from 100.0 to 33.4 ms. Heavy spread fire moved from 24.88 to 46.73 FPS. Two instrumented 15-second launches avoided measured shader waits in combat. Synchronous driver work in the hangar remains a risk. Desktop target 60 FPS remains open. The last 3D reconnect run was near 16 FPS per pilot on the shared CPU renderer.

A 20-minute shared CPU run dropped desktop Auto to Canvas after about 136 seconds and averaged 23.29 FPS. Ground completed 51 extractions but averaged 18.06 FPS. Find out whether sustained load triggers this fallback on a physical desktop. Compare the timing around the first two boss sequences and around the change in renderer. The first external request to the two configured staging health addresses returned 503 from this network.

## Exact next hardware test

Use adjacent checkouts of the two remote refinement branches named web and flight. Work from web with installed dependencies as in [RUNS](EVIDENCE/RUNS.md). Use a hardware-backed Chromium runner and set CHROMIUM_BIN to its binary. Verify the adapter returned by the trace and reject software emulation as hardware evidence. Fetch the source commits if missing. Run sequentially, without other game processes on port 4173.

```sh
git status --short --branch
git -C ../flight status --short --branch
cmp server/abyss-simulation.js ../flight/src/abyss-simulation.js
unset QA_SOFTWARE
base=e2b3307e9d343760f08b62c951ee1875b4219d5b
next=99a04329195a7f4e96eefa5ba995b1244674e52c
QA_DESKTOP=1 QA_TRACE_MS=11000 bash orbit/test/flight-pacing.sh ../flight "$base" "$next"
QA_PROFILE=1 bash orbit/test/flight-pacing.sh ../flight "$base" "$next"
QA_PROBE=1 bash orbit/test/flight-pacing.sh ../flight 53c764525eac896427f0578acfd1130489cc936b "$next"
QA_DESKTOP=1 QA_SECONDS=1202 bash orbit/test/combat.sh ../flight
```

Collect three cold and warm captures including an immediate launch. Measure spin and launch input latency, first projectile, first rock, first backdrop quality transition, gravity lens and the 1% slowest frames. Check synchronous program waits, animation work, compositor costs, display refresh and hardware GPU timing. Attribute the worst frames before retuning. Keep the simulation clock and visual quality intact. Record the actual adapter, resolution, DPR, refresh rate, tier, temperatures where available and the [performance counters](EVIDENCE/PERFORMANCE.md).

Repeat sustained ground and two-client workloads on isolated hardware. Check physical controller, iOS Safari and Android Chrome input, safe areas and thermal pacing. Desktop must sustain the 60 FPS target. Minimum mobile tier must remain stable at 30 FPS or better. Check shader lifetime through ten transitions with no retained world or repeated rewards. The remote runner exposes software rendering and synthetic input only.

Next independent gates are two real networks with staging accounts (SA-26), verified staging identity, purchases and scores (SA-28), and package activation, host health and rollback (SA-32). See the [continuation](HANDOFF.md) and [all 32 statuses](FEATURE_REGISTER.md).
