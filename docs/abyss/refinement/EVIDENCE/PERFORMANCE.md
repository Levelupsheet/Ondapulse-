# Performance evidence · SA-31

15 December 2026. Gate **FAIL** on the available test configuration. Neither desktop GPU nor device-floor certification can be inferred from software rendering. The client has no resident network or GPU profiler outside local pause diagnostics.

## Matched first-wave flight

Linux sandbox reporting AMD EPYC 9V74, Node 24.24.0, Chromium 141.0.7390.0 with ANGLE SwiftShader, accelerated 2D Canvas disabled, software Vulkan for GPU tests. The two flight checkouts ran sequentially after the endurance runs ended. Each used the same simulated blue hull, seed 501, level eight, gear one, stage one, continuous fire, Auto, 2.3 seconds of settling and an 11-second sample. Viewports 1366 × 768 and 390 × 800, DPR 1. The extra desktop scene starts with spread level three. All inputs and fixtures run outside production. One sample per scene is directional evidence only.

Use `QA_SOFTWARE=1 bash orbit/test/flight-pacing.sh ../flight e2b3307e9d343760f08b62c951ee1875b4219d5b cc4ed2e7fabe0a0a041eade4e384c689ce6b732c` with the branch commits fetched. For GPU hardware omit QA_SOFTWARE and confirm the selected adapter from the browser before interpreting results.

| Revision | Scene | Frames | FPS | 1% low | Frame ms p50 / p95 / p99 | Peak GL draws | Long tasks / max ms | Heap MB | Final buffer |
|---|---|---|---|---|---|---|---|---|---|
| original | deskauto | 326 | 29.91 | 7.74 | 16.7 / 100.0 / 116.7 | 36 | 1 / 63 | 13.32 | 683 × 384 |
| original | desk2d | 407 | 37.11 | 6.12 | 16.7 / 83.3 / 116.8 | Canvas | 3 / 118 | 5.65 | 1366 × 768 |
| original | touchauto | 475 | 43.25 | 8.33 | 16.7 / 66.7 / 100.0 | 37 | 0 / 0 | 12.67 | 234 × 427 |
| original | touch2d | 654 | 59.55 | 34.97 | 16.7 / 16.8 / 16.8 | Canvas | 0 / 0 | 6.99 | 390 × 712 |
| original | deskauto&spread | 272 | 24.88 | 6.92 | 33.4 / 83.3 / 133.3 | 164 | 1 / 86 | 13.89 | 683 × 384 |
| candidate | deskauto | 447 | 40.70 | 7.69 | 16.7 / 66.6 / 116.6 | 38 | 0 / 0 | 13.15 | 683 × 384 |
| candidate | desk2d | 426 | 38.73 | 6.25 | 16.7 / 66.8 / 133.4 | Canvas | 0 / 0 | 6.11 | 1007 × 566 |
| candidate | touchauto | 495 | 45.07 | 10.00 | 16.7 / 66.6 / 83.4 | 36 | 2 / 82 | 13.00 | 234 × 427 |
| candidate | touch2d | 651 | 59.01 | 26.25 | 16.7 / 16.8 / 33.3 | Canvas | 0 / 0 | 6.23 | 390 × 712 |
| candidate | deskauto&spread | 348 | 31.69 | 12.00 | 33.3 / 50.0 / 66.7 | 56 | 0 / 0 | 15.75 | 683 × 384 |

The first revision is SheeT e2b3307e. The second is cc4ed2e7. Each browser frame records its animation timestamp, not a server tick. The low is 1,000 divided by the mean of the slowest one percent of intervals. Instrumented GL draws do not count browser composition. Memory is JS heap at sample end. Images and UI may use separate graphics allocations.

## Sustained tests

- **Flight** used `QA_SECONDS=1202 bash orbit/test/combat.sh ../flight` on the earlier flight checkpoint 095ce628, emulated 390 × 752 touch, Canvas, reduced motion and automatic steering. Logged 59,332 intervals, 49.33 FPS, p50 / p95 / p99 of 16.7 / 49.9 / 83.4 ms. Peak 117 combined objects and 5,957 boss ticks. Saw three HP bands on each of Lancer, Foundry, Veil, Mantle and Graviton. 156 long tasks with a 392 ms peak. JS heap grew from 6.72 MB at minute one to 11.45 MB at the end, including retained QA arrays and multiple scenes.
- **Ground** used `python3 orbit/test/expedition.py --software --webgpu --cycles 10 --seconds 1200` on the V3 outpost before adding draw-counter instrumentation. Emulated 740 × 360 touch. Three.js actually reported WebGPU. 54 complete successful visits, 1,218.67 active seconds, 30,858 intervals and zero browser errors. FPS 25.32 with 33.3 / 83.4 / 133.4 ms. Peak three enemies. 177 long tasks. The old WebGL counters cannot count WebGPU submissions. Film and menu time was excluded. The first film played, later films were skipped.
- Both long samples shared CPU with other work. No interpretation of thermal safety, VRAM or absence of leaks is justified. The memory trace includes the test sampler. Repeat the soaks on an isolated hardware host before closing the gate.

## Independent short planetary runs

| Build | Renderer | Size | Active s | FPS | Frame ms p50 / p95 / p99 | 1% low | Peak draws | Long tasks | JS heap MB |
|---|---|---|---|---|---|---|---|---|---|
| Original | WebGL2 | 980 × 600 | 27.13 | 7.85 | 100.0 / 316.6 / 533.4 | n/a | 90 | 11 | 25.36 |
| Candidate | WebGL2 | 980 × 600 | 25.42 | 9.25 | 99.9 / 233.3 / 516.6 | 1.15 | 91 | 13 | 29.33 |
| Candidate | WebGPU | 740 × 360 | 22.73 | 34.44 | 33.3 / 50.0 / 66.7 | 6.49 | 91 | 3 | 24.80 |

In the independent 980 × 600 software WebGL2 case the new build moved from 7.85 to 9.25 FPS. The 95th percentile improved from 316.6 to 233.3 ms, but the run still failed the frame-time target. The WebGPU sample uses a different viewport and input profile. Comparing these two rows does not measure the relative speed of the APIs.

## Co-op, network and memory

Paired Canvas contexts over a loopback session proxy. Injected delay each way was 30 ms plus a deterministic −7 to +7 ms offset before database and scheduling overhead. The gap case also injected a lost acknowledgement at sequence 12 and a 2.25-second first-pilot failure at sequence 22. Both stayed active at stage two and tick 584. Inter-reply p95 was 112 / 102 ms, maximum 2,502 / 128 ms for desktop / touch. These include the input cadence. They are not measured Internet RTT. Pilot zero observed 58.71 FPS and 16.7 / 16.8 / 33.3 ms during this gap trial. A separate shared boss run recorded 58.49 / 58.60 FPS for the two contexts. No planetary multiplayer session was exposed.

The final transport microbenchmark (`node test/abyss-transport.bench.mjs`) advanced both pilots to tick 3,600. It measured step plus serialization p50 / p95 / p99 of 0.142 / 0.664 / 4.244 ms, peak 87 entities, 12,760,822 raw JSON bytes and 3,554,160 compressed bytes over 1,600 observations. A previous run peaked at 121. Compression time, HTTP overhead, DB, event-loop queueing and AWS traffic are separate. No production cost projection uses these samples.

## Ground heap trend

| Visit | Seconds | Cumulative FPS | Heap MB | Cumulative long tasks |
|---|---|---|---|---|
| 1 | 23.8 | 12.80 | 22.79 | 15 |
| 5 | 114.0 | 17.30 | 23.93 | 26 |
| 10 | 226.6 | 17.31 | 24.01 | 28 |
| 15 | 339.1 | 19.41 | 25.99 | 40 |
| 20 | 451.4 | 23.18 | 25.15 | 57 |
| 25 | 564.1 | 24.85 | 29.85 | 67 |
| 30 | 677.0 | 25.46 | 28.80 | 94 |
| 35 | 789.4 | 26.15 | 30.26 | 112 |
| 40 | 903.4 | 24.85 | 25.73 | 129 |
| 45 | 1016.6 | 23.55 | 25.26 | 143 |
| 50 | 1128.9 | 24.01 | 27.20 | 167 |
| 54 | 1218.7 | 25.32 | 26.10 | 177 |

## Interpretation and visual check

Desktop Auto went from 29.91 to 40.70 FPS with the same final backing resolution. The 95th percentile fell from 100.0 to 66.6 ms. P99 was nearly unchanged. In the spread-fire stress case, peak GL calls fell from 164 to 56, the worst one percent improved from 6.92 to 12.00 FPS and average throughput rose from 24.88 to 31.69 FPS. The touch Auto sample rose from 43.25 to 45.07 FPS. The touch Canvas average fell from 59.55 to 59.01 and p99 rose to 33.3 ms. Desktop Canvas p99 also worsened. Recheck those tails in repeated isolated samples.

The captures show a lighter warp field under sustained load while preserving the hull, projectile fan, HUD and hazards. On the left is the original. On the right is the candidate. The top row uses spread. The bottom row uses regular fire. These are equal wall-time samples. They can differ in simulation tick and first ship appearance.

![Flight rendering comparison](captures/flight-comparison.jpg)

No hardware conclusions follow from these values. The remaining task is to isolate presentation stalls with a hardware GPU, then recheck signed wing play and physical mobile pacing.

## Second-cycle results

Use the same pacing procedure as above on flight 53c76452. No gameplay state was changed during measurement. Each scene had its own tab. The two earlier builds on the same runner are the comparison and each has one sample per scene. The samples are directional. They cannot certify performance on a real desktop or phone.

| Scenario | FPS | 1% low | Median / p95 / p99 ms | Peak calls | Long tasks / max ms | Heap MB |
|---|---:|---:|---|---:|---:|---:|
| deskauto | 50.91 | 15.00 | 16.7 / 33.4 / 50.1 | 37 | 1 / 79 | 14.62 |
| desk2d | 46.64 | 14.40 | 16.7 / 50.0 / 66.7 | Canvas | 0 / 0 | 7.10 |
| touchauto | 43.00 | 6.82 | 16.7 / 66.6 / 133.3 | 37 | 0 / 0 | 12.64 |
| touch2d | 59.73 | 41.87 | 16.7 / 16.7 / 16.8 | Canvas | 0 / 0 | 6.61 |
| deskauto&spread | 46.60 | 13.33 | 16.7 / 33.4 / 50.1 | 64 | 0 / 0 | 18.77 |

### Desktop investigation

In a diagnostic pass the old candidate drew 40.91 FPS normally and 60.00 FPS with the complete instrument display temporarily hidden. A compositor inspection showed a 1366 × 768 backing layer repainting repeatedly. The transformed root also contained the bottom keyboard legends. The new layout positions desktop cards independently, updates the scanner separately, makes the flight clear opaque and stops animating ammo width between shots. All instruments remain visible. Desktop Auto moved from 29.91 on the original build to 40.70 in the first V3 candidate to 50.91 in this pass. Desktop spread fire moved from 31.69 to 46.60 since the first V3 build. Mobile Auto was 43.00 versus 45.07 in the previous candidate and 43.25 in the original. Mobile Canvas remained near 60. A separate repeat during development measured 46.44 for mobile Auto. Variance and the p99 tail require device checks.

![Desktop instruments under continuous fire](captures/desktop-instruments.jpg)

### Planet and wing

The 980 × 600 desktop WebGL2 pass on the paired build measured 12.51 FPS, up from 9.25. Median, p95 and p99 were 66.6, 200 and 400 ms. The 1% low was 1.73. It reached 88 draws, 16 long tasks and 24.92 MB sampled JS heap. A separate material-only trial measured 14.72 FPS. The 740 × 360 software WebGPU pass measured 34.97 FPS versus 34.44, with 33.3 / 50 / 66.7 ms, 6.58 low, 91 draws, five long tasks and 33.54 MB sampled JS heap. Both reached extraction. The WebGL2 pass overlapped the short hangar UI check. Timings include screenshots, unrelated load can skew the distribution and the sampled heap is not retained GPU memory.

| Two-client WebGL scenario | Desktop FPS | Touch FPS | Desktop p95 / p99 ms | Touch p95 / p99 ms | Server result |
|---|---:|---:|---|---|---|
| Automatic join and shared boss | 14.97 | 15.32 | 200 / 350 | 200 / 283.3 | Both collected after tick 422 |
| Automatic join and forced disruption | 13.91 | 13.90 | 133.3 / 266.7 | 133.4 / 300 | Active at 624 and 625 |

The two 3D clients used the same CPU rasterizer. A prior stress run with additional browser sessions switched to Canvas, which failed the retained-3D assertion. Single-host emulation cannot establish the public two-network result. Canvas matchmaking, a duplicate request, queue cancellation, requeue, solo recovery and both spectator directions passed. See [the validation record](REPLAY.md).

### Trace procedure

Use a local build on port 4173, with the browser binary in CHROMIUM_BIN. Run `QA_OUT=/tmp/flight-trace python3 orbit/test/flight-trace.py`. Software reproduction also sets QA_SOFTWARE=1. This diagnostic exports aggregate event counts and percentiles without raw arguments or URLs. Its event classes overlap. It must run separately from the FPS comparison. The first capture on software WebGL2 caught a 97.9 ms program query. Animation callbacks reached 106.8 ms despite a 1.87 ms p95. A separate shader investigation linked this class of waits to first use of new program variants. The measured timer extension was available, but no claim about physical GPU time is inferred from Chromium event durations.

The original endurance results remain historical. See the paired endurance rerun below. Ten new signed round trips, including one pause and reload, passed after a missing-hull abort. Record physical mobile, hardware-backed solo, the sustained desktop co-op trace and isolated hardware endurance results before certifying SA-31.

## First-use desktop shader pass · 99a04329

The 53c76452 implementation submitted shaders ahead of combat. Three r160 still resolved some uniforms and attributes at first use. In two 15-second seed-501 launches the worst WebGL program queries during flight were 176.4 ms and 206.3 ms. The second one occurred at tick 49. An experiment limited to drivers exposing parallel compilation failed to help the CPU renderer. The final version adds the adaptive background and instanced sprite variants to desktop warmup and resolves ready programs in idle callbacks. The work expires after 3.5 seconds and stops on entry to play or a hidden document. Synchronous drivers process one program per callback. There is no new lifecycle on coarse-pointer devices.

Both experimental warm launches moved the measured queries to the hangar. A further two instrumented launches on the pinned build reached active ticks 903 and 901 in WebGL. All logged waits were before the simulation. The largest hangar waits were 203.4 and 32.5 ms with another browser running. A synchronous query can still hold an entire input frame. Record first-click latency on hardware including immediate launch. These short runs do not prove the absence of later hitches. They log calls over 10 ms and calls over 1 ms after tick 80.

The separate clean 11-second desktop run used the same setup and instrumentation as the second cycle. The extra work addresses first-use stalls. There was no demonstrated increase in steady-state throughput from shader warmup alone.

| Scene | Frames | FPS | 1% low | p50 / p95 / p99 ms | Peak calls | Long tasks / max ms | Heap MB |
|---|---:|---:|---:|---|---:|---|---:|
| Auto | 541 | 49.26 | 13.85 | 16.7 / 33.4 / 66.6 | 37 | 2 / 95 | 14.40 |
| Canvas | 513 | 46.78 | 13.85 | 16.7 / 50.0 / 66.6 | Canvas | 0 / 0 | 6.41 |
| Auto spread | 514 | 46.73 | 13.32 | 16.7 / 33.4 / 50.1 | 60 | 1 / 50 | 18.29 |

In the latest WebGL pair, the interruption test reached 15.98 and 15.61 FPS. Both were active at tick 658 with a maximum measured response gap of 2,430 ms on the impaired link. The boss pair ran with heavy storage contention and reached 10.47 and 10.87 FPS, both still in WebGL. Both collected the drop after a single shared impact at tick 427. Do not use this sample for an isolated comparison. The hardware gate is open.

The pacing runner now accepts QA_PROBE=1 for separate shader calls and QA_PROFILE=1 for aggregate Chromium events. Use the exact two-revision invocation in [active work](../ACTIVE_FEATURE.md). Both modes archive the client to a disposable directory and use an isolated guest. Leave QA_SOFTWARE unset for the hardware comparison.

The trace consumer originally timed out during browser contention. It now allows up to a minute for trace delivery and reports that failure separately. A 5.1-second rerun on the pinned build returned 260 animation callbacks. Their median / p95 / p99 / maximum were 0.870 / 1.957 / 4.116 / 5.408 ms. No GetProgram timing appeared in that trace. These short callback durations exclude work on the other browser threads and the adapter. They are insufficient to establish 60 FPS.

## Paired endurance rerun · fabe06bb / 99a04329

These are contention tests. The desktop flight and mobile-sized planetary replay ran simultaneously on the CPU renderer and overlapped with some test and build activity. Each used a dedicated loopback server. They measure response under pressure. The isolated short measurements above are the controlled comparison. Neither establishes behavior on a graphics card or on a phone.

| Scenario | Frames | Mean FPS | 1% low | p50 / p95 / p99 ms | Peak draws | Long tasks |
|---|---:|---:|---:|---|---:|---:|
| Desktop Auto, 1366 × 768 | 27,996 | 23.29 | 3.89 | 33.3 / 116.7 / 200.0 | 84 | 152 |
| Ground WebGPU, 740 × 360 emulated | 21,784 | 18.06 | 5.40 | 50.0 / 100.0 / 133.4 | 91 | 118 |

- Flight included 1,202 wall seconds with automatic steering, five observed boss families, 5,422 boss ticks, up to 102 simulated objects in the tracked categories and three ship replacements after loss. The worst long task was 246 ms. Sampled JS heap ranged from 13.70 to 17.65 MB and ended at 16.19 MB. No page exceptions. At one-second sampling intervals, 136 in-play observations were WebGL and 1,057 were Canvas. The change occurred between minutes two and three. Reduced-motion was enabled. The 3D retention gate failed.
- Ground completed 51 successful extractions over 1206.52 active seconds, excluding loading and films. All 51 reports showed WebGPU with a single canvas, 135 geometries, 15 textures and tier 0. At most 3 enemies were visible in the state sample. Median sampled heap moved from 24.54 MB across the first ten visits to 25.51 MB over the last ten. No recorded browser or submission errors. The sampler itself retains timing data. These counters cannot rule out driver memory growth.
- Reproduce the flight case from web with `QA_SOFTWARE=1 QA_DESKTOP=1 QA_SECONDS=1202 bash orbit/test/combat.sh ../flight`. Serve the test build under /orbit/ on 127.0.0.1 port 8044 and run `python3 orbit/test/expedition.py --software --webgpu --cycles 10 --seconds 1200`. For device comparisons omit software forcing and run each job separately. Use [the active gate](../ACTIVE_FEATURE.md) for the next test.
