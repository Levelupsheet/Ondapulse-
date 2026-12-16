# SheeTy Abyss Web V4 feature registry

The active program covers 63 systems. No entry is accepted for production. F denotes SheeT under src, W denotes Ondapulse- under orbit/src unless the path starts with server or test. Shared rules live in both checkouts. All local evidence is separate from release acceptance.

Each ID links to its full [acceptance criteria](ACCEPTANCE_CRITERIA.md). Cross-reference [current tests](TEST_MATRIX.md), [regressions](KNOWN_BUGS.md) and [benchmarks](PERFORMANCE_BENCHMARKS.md) by ID. A row without an evidence entry is unverified for V4. The [32 original systems](refinement/FEATURE_REGISTER.md) retain their original scope and prior results.

| ID | System | Priority | Status | Needs | Location | Baseline or current evidence | Next check |
|---|---|---|---|---|---|---|---|
| [A01](ACCEPTANCE_CRITERIA.md#a01) | Runtime inventory | P0 | testing | — | F flight.js, W planet.ts | One space simulation, separate ground scene | Verify leases in the released package |
| [A02](ACCEPTANCE_CRITERIA.md#a02) | Scene lifecycle | P0 | testing | A01 | F landing.js, W planet.ts | Suspended flight, iframe, response tickets | Race pagehide against departure |
| [A03](ACCEPTANCE_CRITERIA.md#a03) | Renderer lifecycle | P0 | refining | A02 | F render3d.js, W renderer.ts | Three r160 in flight, r180 on surface | Measure driver memory after ten visits |
| [A04](ACCEPTANCE_CRITERIA.md#a04) | Graphics budget | P0 | refining | A03 | F flight-budget.js, W outpost.ts | Adaptive layers, bounded textures | Compare overdraw on physical GPU |
| [A05](ACCEPTANCE_CRITERIA.md#a05) | Simulation cadence | P0 | testing | A01 | F local-session.js, W server/abyss-authority.js | 60 Hz flight, 30 Hz ground | Replay stalls during first input |
| [A06](ACCEPTANCE_CRITERIA.md#a06) | Sustained pacing | P0 | refining | A03 A05 | F render3d.js, W test/flight-pacing.py | Software misses desktop and phone targets | Profile same scene on hardware |
| [A07](ACCEPTANCE_CRITERIA.md#a07) | Return sharpness | P0 | refining | A06 E02 | F render3d.js, render2d.js | 243 pixels for 390 CSS pixels in V3 | Compare phone floor against sustained frame budget |
| [A08](ACCEPTANCE_CRITERIA.md#a08) | Asset delivery | P0 | testing | A01 | F landing.js, vite.guest.config.js | Hashed scenes, preload, offline cancellation | Test throttled load and missing hull |
| [P01](ACCEPTANCE_CRITERIA.md#p01) | Installation | P1 | testing | A08 | F install.js, abyss-worker.js | Prior manifest locked portrait, no worker | Install both signed and guest on hardware |
| [P02](ACCEPTANCE_CRITERIA.md#p02) | Landscape entry | P1 | testing | P01 | W orientation.ts | Optional cue, gesture-only orientation lock | Test OS refusal and interrupted entry |
| [P03](ACCEPTANCE_CRITERIA.md#p03) | Portrait return | P1 | testing | P02 E03 | W orientation.ts, F flight.js | Unlock on departure and recalculate viewport | Repeat in installed mode on device |
| [P04](ACCEPTANCE_CRITERIA.md#p04) | Input mapping | P1 | specified | P02 | F controls.js, W input.ts | Separate mappings | Map action conflicts and hotplug |
| [P05](ACCEPTANCE_CRITERIA.md#p05) | Action controls | P1 | specified | P04 G01 | W input.ts | Four-action isometric controls | Validate movement and camera simultaneously |
| [P06](ACCEPTANCE_CRITERIA.md#p06) | Interruptions | P1 | testing | A02 P02 | F landing.js, W return-clock.js | Hidden clock, context recovery | Test calls and lock screen on both platforms |
| [S01](ACCEPTANCE_CRITERIA.md#s01) | Flight presentation | P0 | refining | A06 | F render3d.js | Overhead flight preserved | Check hitboxes and camera comfort |
| [S02](ACCEPTANCE_CRITERIA.md#s02) | Charged fire | P1 | specified | S01 P04 | F controls.js, shared rules | Existing held fire | Prototype reversible alternate input and test taps |
| [S03](ACCEPTANCE_CRITERIA.md#s03) | Threat readability | P1 | specified | S01 | F flight-art.js | V3 tracer art | Compare shots on all backdrops |
| [S04](ACCEPTANCE_CRITERIA.md#s04) | Encounter cadence | P0 | testing | A05 | Shared abyss-simulation.js | Mini each stage and major every fourth | Replay fourth and eighth stages |
| [S05](ACCEPTANCE_CRITERIA.md#s05) | Planet offer | P0 | testing | S04 A08 | F approach.js, landing.js | T−04 through T−01, cancel and flyby | Test actual Safari foreground changes |
| [S06](ACCEPTANCE_CRITERIA.md#s06) | Instruments | P1 | refining | A06 | F hud.js, instruments.css | Desktop and touch layouts | Measure paint costs during sustained fire |
| [C01](ACCEPTANCE_CRITERIA.md#c01) | Ship identity | P0 | refining | A01 | F hull.js, mission.js, W selected-hull.ts | Three models substituted for 15 ship keys | Review all exit shots, damaged ships and reconnects |
| [C02](ACCEPTANCE_CRITERIA.md#c02) | Landed ship | P0 | refining | C01 | W outpost.ts, downwash.ts | Gear and engines previously hidden on landing | Review gear contact and thrust at grazing angles |
| [C03](ACCEPTANCE_CRITERIA.md#c03) | Planet identity | P0 | refining | S05 | W destination.js, environment.ts, F destination.js | One versioned Kestrel IX environment | Review the packaged camera and verify failure recovery |
| [C04](ACCEPTANCE_CRITERIA.md#c04) | Shot continuity | P1 | refining | C01 C03 E03 | W descent.ts, F finale.js | Existing entry and exit retained | Review skipped and reduced motion cuts |
| [C05](ACCEPTANCE_CRITERIA.md#c05) | Assisted touchdown | P2 | specified | C04 P04 | W planet.ts | Skip available | Test optional accessible interaction without penalty |
| [C06](ACCEPTANCE_CRITERIA.md#c06) | External production | P2 | discovered | C04 | ASSET_MANIFEST.md | No external generation needed for dynamic hull | Brief only when a reusable plate solves a documented gap |
| [G01](ACCEPTANCE_CRITERIA.md#g01) | Third-person camera | P1 | refining | A06 E03 | W chase.ts, input.ts, outpost.ts | Follow, flank signals, touch and mouse look, saved overhead option | Sweep props and wall corners on real devices, tune framing and lock-on |
| [G02](ACCEPTANCE_CRITERIA.md#g02) | Traversal | P1 | refining | G01 P05 | W input.ts | Camera-relative controls, simultaneous touch actions | Review turns and contacts on device |
| [G03](ACCEPTANCE_CRITERIA.md#g03) | Pilot animation | P1 | refining | G02 | W forge.ts | Beveled suit, segmented reactor and joint batches | Review gait and close combat poses |
| [G04](ACCEPTANCE_CRITERIA.md#g04) | Combat states | P1 | specified | G02 P05 | W server/expedition-sim.js | Basic strike, dodge, pulse, surge | Implement stamina and cancel windows in isolation |
| [G05](ACCEPTANCE_CRITERIA.md#g05) | Equipment | P1 | specified | G04 L04 | W forge.ts | No interchangeable combat styles | Tune two complementary actions |
| [G06](ACCEPTANCE_CRITERIA.md#g06) | Tactics | P1 | specified | G02 G04 | W server/expedition-sim.js | Guards, sentries and elites | Trace spacing and cover choices |
| [G07](ACCEPTANCE_CRITERIA.md#g07) | Ground environment | P1 | specified | G01 | W outpost.ts | Basalt refinery | Test low camera sightlines and traversal |
| [G08](ACCEPTANCE_CRITERIA.md#g08) | Action interface | P1 | specified | G04 L01 | W planet.html, planet.css | Existing portrait controls | Test readability at both orientations |
| [L01](ACCEPTANCE_CRITERIA.md#l01) | Loot presentation | P1 | specified | G01 | W outpost.ts | Shard marker and inventory rows | Test nameplates and high contrast silhouettes |
| [L02](ACCEPTANCE_CRITERIA.md#l02) | Tap to collect | P1 | specified | L01 L04 | W input.ts, server/expedition-sim.js | Walking guidance only | Navigate around existing obstacles with manual cancellation |
| [L03](ACCEPTANCE_CRITERIA.md#l03) | Persistent stash | P1 | specified | L04 | W server/abyss-progress.js | Artifact counts only | Define capacity and safe legacy conversion |
| [L04](ACCEPTANCE_CRITERIA.md#l04) | Collection authority | P1 | testing | A05 | W server/expedition.js | Transactional cargo receipts | Verify new item identities and out-of-range rejection |
| [L05](ACCEPTANCE_CRITERIA.md#l05) | Boss loot | P1 | testing | S04 B05 | W server/expedition-sim.js | Existing shard and Keeper core | Test contested pickup and occlusion |
| [R01](ACCEPTANCE_CRITERIA.md#r01) | Three-kit limit | P1 | specified | M04 | W server/abyss-progress.js | Hangar repairs only | Test cap, insufficient funds and simultaneous debit |
| [R02](ACCEPTANCE_CRITERIA.md#r02) | Kit tuning | P1 | specified | R01 H04 | W test/balance.mjs | 150 is a proposal | Simulate income and cooldown before pricing |
| [R03](ACCEPTANCE_CRITERIA.md#r03) | Flight repair | P1 | specified | R01 P04 | Shared abyss-simulation.js | No carried kit | Test use during damage, death and reconnect |
| [R04](ACCEPTANCE_CRITERIA.md#r04) | Hull wear | P1 | testing | H03 | W server/abyss-progress.js | Existing condition and repair quotes | Preserve disabled and veteran hulls |
| [B01](ACCEPTANCE_CRITERIA.md#b01) | Encounter audit | P1 | testing | S04 | W test/encounter-audit.mjs | 320 solo runs plus Keeper skill comparisons | Measure paired and historical bosses |
| [B02](ACCEPTANCE_CRITERIA.md#b02) | Boss archetypes | P1 | specified | G04 | W forge.ts | Relay Keeper | Design second silhouette and counterplay |
| [B03](ACCEPTANCE_CRITERIA.md#b03) | Attack variety | P1 | specified | B02 G06 | W server/expedition-sim.js | Area warnings | Check fair escapes at minimum movement |
| [B04](ACCEPTANCE_CRITERIA.md#b04) | Scaling | P1 | specified | H04 B01 | Shared rules | Stage-based scaling | Test novice, veteran and pair extremes |
| [B05](ACCEPTANCE_CRITERIA.md#b05) | Finishes | P1 | refining | S04 | F finale.js, W outpost.ts | V3 final hit, fall and recovery | Review final damage frame and shard continuity |
| [E01](ACCEPTANCE_CRITERIA.md#e01) | Extraction summary | P0 | testing | L04 A02 | W planet.ts, planet.css | Packaged return after successful extraction has no manual button | Check long cargo names and small screens |
| [E02](ACCEPTANCE_CRITERIA.md#e02) | Return timing | P0 | testing | E01 | W return-clock.js, server/expedition.js | Automatic 4 s after ready, hidden tab pause, reload and repeat visit | Test device background and failed acknowledgment |
| [E03](ACCEPTANCE_CRITERIA.md#e03) | Control transfer | P0 | refining | E02 A07 C01 | F flight.js, W planet.ts | Restored scene and first-input grace | Cross-check sound, controls and repeated rotations |
| [H01](ACCEPTANCE_CRITERIA.md#h01) | Station hub | P2 | specified | L03 R01 | F shipSelector.js | Existing hangar | Measure navigation to repair and stash |
| [H02](ACCEPTANCE_CRITERIA.md#h02) | Roll integrity | P1 | testing | M04 | W server/abyss-respin.js | Free and boosted transaction coverage | Check cross-device ownership with test users |
| [H03](ACCEPTANCE_CRITERIA.md#h03) | Progression | P1 | testing | M04 | W server/abyss-progress.js | Saved hull state | Test resume versus fresh and failure paths |
| [H04](ACCEPTANCE_CRITERIA.md#h04) | Economy | P1 | refining | H03 | W test/balance.mjs | V3 yield samples | Compare actual player and bot yield |
| [M01](ACCEPTANCE_CRITERIA.md#m01) | Co-op recovery | P0 | testing | A05 | F wing.js, W server/abyss-match.js | Two isolated authenticated pilots | Verify distinct networks via staging |
| [M02](ACCEPTANCE_CRITERIA.md#m02) | Synchronization | P0 | testing | M01 | F authority-client.js, W server/abyss-live.js | Server snapshots and local motion | Profile partner catch-up with loss |
| [M03](ACCEPTANCE_CRITERIA.md#m03) | Ground co-op | P2 | blocked | G01 G04 E03 M02 | W server/expedition.js | Solo-only by design | Pass solo mission gate before synchronization |
| [M04](ACCEPTANCE_CRITERIA.md#m04) | Trust boundaries | P0 | testing | A01 | F sheet-auth.js, W server/abyss-authority-store.js | Session and SQL isolation | Retest staging SSO and origin policy |
| [V01](ACCEPTANCE_CRITERIA.md#v01) | Art direction | P2 | refining | C01 | VISUAL_QUALITY_STANDARDS.md | Existing cinematic benchmark | Review backgrounds at full brightness |
| [V02](ACCEPTANCE_CRITERIA.md#v02) | Effects | P2 | refining | G04 | W flux.ts, F warp-lanes.js | Vertex-colored adaptive sky and pooled impacts | Profile depth, shader switch and peak density |
| [V03](ACCEPTANCE_CRITERIA.md#v03) | Sound | P2 | specified | A02 | F audio.js | Existing cues | Measure overlaps at exit and interruption |
| [V04](ACCEPTANCE_CRITERIA.md#v04) | Accessibility | P1 | refining | P04 E01 | W planet.css, F instruments.css | Adaptive UI and reduced motion | Check contrast, screen readers and safe areas |
