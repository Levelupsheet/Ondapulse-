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
