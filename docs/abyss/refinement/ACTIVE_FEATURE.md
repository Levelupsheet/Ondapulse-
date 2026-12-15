# Active gate · SA-31 desktop pacing

15 December 2026 · `codex/abyss-refinement-v3` in both repositories. Release sources [9c603e58](https://github.com/Levelupsheet/Ondapulse-/commit/9c603e5860ed83f0c293dae31db1be2541413a7a) / [cc4ed2e7](https://github.com/Levelupsheet/SheeT/commit/cc4ed2e7fabe0a0a041eade4e384c689ce6b732c). See [paired revisions and rollback](RELEASE_GATE.md).

The current candidate improved stage-one 1366 × 768 software Auto from 29.91 to 40.70 FPS. Both ended with 683 × 384 backing buffers. Frame time p95 improved from 100.0 to 66.6 ms. The p99 result stayed near 117 ms. A higher average does not clear the 60 FPS desktop target. The terrain path, wing network and browser compositor need separate captures.

## Exact next test

On an available hardware-backed Chromium runner with the two maintained repositories side by side, start in the web checkout. Confirm the renderer in browser diagnostics before benchmarking. Fetch approved commits if they are absent locally. Use the [setup](EVIDENCE/RUNS.md) and run the following without the software flag.

```sh
git status --short --branch
git -C ../flight status --short --branch
git -C ../flight rev-parse HEAD
QA_DESKTOP=1 QA_TRACE_MS=11000 bash orbit/test/flight-pacing.sh ../flight e2b3307e9d343760f08b62c951ee1875b4219d5b cc4ed2e7fabe0a0a041eade4e384c689ce6b732c
```

Collect three cold and warm traces each. Record real adapter, resolution, DPR, screen refresh, thermal state and renderer tier. Attribute the worst frames to main-thread work, compositor, shader initialization, video upload or GPU time using the trace. Optimize the measured hotspot. Do not change time, hitboxes, drops or protections to meet a frame budget.

Then repeat the [20-minute runs](EVIDENCE/PERFORMANCE.md), the signed gap/boss cases on two networks and two representative phones. Success means verified 60 FPS desktop, a stable supported mobile tier of at least 30 FPS, no sustained regression, no growing GPU resources, secure receipts and no repeated transitions. Continue SA-26, SA-28 and SA-32 with an authenticated staging environment. There is no physical GPU or live test identity in the remote sandbox.
