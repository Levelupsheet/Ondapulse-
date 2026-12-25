# Performance record

## A03–A07 and E03 · 16 December 2026

The [original record](refinement/EVIDENCE/PERFORMANCE.md) includes full duration baselines and traces. These new figures cover a short first wave only. No physical GPU is exposed. The desktop target remains sustained 60 FPS, with at least 30 on supported midrange phones and 60 on capable phones. Both physical gates remain open.

One machine ran Chromium 141.0.7390.0 headless on Linux with SwiftShader, software Canvas, precise JS allocation counts and a shared CPU. Desktop uses 1366 × 768. Touch emulation uses 390 × 800. Both use DPR 1 for pacing. Replay seed 501, stage 1, blue level 8, fire held, same encounter rules. Allow 2.3 seconds after the introduction and measure 11 seconds of animation frame callbacks. The spread variant starts with level 3 spread. Timing includes the browser compositor. Draw count is the peak observed WebGL2 calls per frame. Capture timing and browser scheduling vary. These data cannot establish causality or predict the owner's GPU.

| Auto quality | Baseline FPS | Candidate FPS | Baseline p50 / p95 / p99 ms | Candidate p50 / p95 / p99 ms | Candidate peak draws | Candidate long tasks |
|---|---:|---:|---|---|---:|---:|
| Desktop 3D | 43.18 | 52.03 | 16.7 / 50 / 83.3 | 16.7 / 33.4 / 50 | 36 | 0 |
| Desktop spread | 46.37 | 49.15 | 16.7 / 33.4 / 50 | 16.7 / 33.4 / 50 | 61 | 0 |
| Desktop Canvas | 44.41 | 48.09 | 16.7 / 50 / 83.3 | 16.7 / 50 / 66.7 | 0 | 0 |
| Touch 3D | 46.00 | 43.77 | 16.7 / 50 / 83.4 | 16.7 / 66.6 / 100 | 38 | 0 |
| Touch Canvas | 59.55 | 59.64 | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 | 0 | 0 |

[Raw samples](evidence/flight.json) include allocation estimates, transferred bytes, active simulation tick, CSS and buffer sizes. Baseline SheeT 99a04329, candidate be9b586d. The intermediate floor-only run fell to 28.91 FPS on touch, with p99 of 149.9 ms. Concurrent work affected at least part of that run. Protecting hull resolution increased fill cost. In response, the lower tier shades visible warp streaks and omits the last dust layer under severe strain. Normal quality retains procedural effects. The revised mobile tail still exceeds baseline. Keep testing and compare multiple same-host traces in alternating order. Briefly hiding the HUD in a diagnostic sample improved cadence a little. Removing layer hints made it worse. Keep instruments visible.

## Returning to flight

The separate return fixture uses Auto, touch DPR 3, 390 × 790 viewport, 390 × 702 play area. The old active 3D buffer could remain 243 × 438. Resetting once produced 487 × 877 but rapidly degraded to the previous size. The second fix protects a 1× floor on small touch screens while limiting the area of the floor on tablets. Suspended time no longer enters frame pacing.

[Ten consecutive visits](evidence/returns.log) at the intermediate 22ea9ae4 flight and 80dd4846 Orbit checkpoint used one guest page, seeded eligible boundaries, playable surface missions and automatic boarding. Each pair of arrays records initial then 4.5-second buffer width and height, CSS width and height, flight canvas count, WebGL active and approximate JS heap. The first visit included a deliberate hidden interval. Nine uninterrupted countdowns reached zero in 4002–4031 ms. Each returned at 487 × 877, then 390 × 702 with the same WebGL canvas, exactly one prepare and an active next wave. The JS heap stayed in the same coarse 33.1 MB reporting bucket. This does not rule out a native or GPU leak.

[Comparison](evidence/sharpness.jpg) shows baseline, first and tenth returns. Images have been reduced for review. Use the numeric buffers and original viewport captures for sampling decisions. Repeat with the packaged selected ship on real devices, preserving cold and warm traces, GPU memory and power observations for 20–30 minutes.

## C03 selected-model repetition

The [second full ten-visit run](evidence/selected-returns.log) used the e1756025 and a5916499 source pair with the selected 2-orange ship, world binding and rotation prompts on. Each stage boundary was seeded on one ongoing guest session. Actual descent, gamepad-driven combat, shard collection, boarding and the next wave ran each time. The full film played on the first visit. Reduced motion was enabled on subsequent visits. Half the summaries included landscape and portrait changes. There were no recorded browser errors. The first sample with visibility interruption took 7521 ms including hidden time and screenshot overhead. The visible-only samples took 3973–4034 ms from observed T-minus 4 to 0. The observer timestamps include message delivery jitter.

The initial WebGL2 world reported 128 geometries and 14 textures. Each later visit reported 113 and 10, one planetary canvas per visit. The flight buffer again started at 487 × 877 and settled at 390 × 702, with one original canvas and the same 35.1 MB JS heap bucket in all ten samples. No progressively shrinking buffer was observed. These figures measure live resources within each frame and are insufficient to rule out driver memory growth after disposal.

## Matched hull control · A06

The earlier benchmark fixed the simulation color but still let the hangar choose the visible ship. Flight pacing now also fixes the art to 2-blue in a disposable checkout. This control takes precedence over the single samples above. The full [matched runs](evidence/matched-flight.json) used QA_AUTO_ONLY=1 and QA_SOFTWARE=1, first baseline then candidate, followed by candidate then baseline. Each entry is 11 s after a 2.3 s warm-up. The package used encounter rules with the planet disabled for the first-wave measurement. The new timer, PWA and ground scene were inactive.

| Mode | Baseline FPS, forward / reverse | e1756025 FPS, forward / reverse | Baseline mean | e1756025 mean | p99 range in candidate |
|---|---|---|---:|---:|---|
| Desktop | 48.82 / 48.99 | 48.18 / 51.20 | 48.90 | 49.69 | 50.1 ms |
| Desktop spread | 46.91 / 43.30 | 43.82 / 48.46 | 45.11 | 46.14 | 50.0–66.7 ms |
| Touch | 43.25 / 45.82 | 45.27 / 41.00 | 44.53 | 43.14 | 100–116.6 ms |

All p50 samples were 16.7 ms. Desktop at the adaptive floor used 683 × 384 in both versions. The touch backing buffer increased from 234 × 427 to 390 × 712, a factor of 2.78 in shaded pixels. The small desktop difference is within same-host variation. A06 remains open and the touch tail warrants investigation. Collect on-device timings before selecting a default. The V4 high-tier procedural warp field remains available.

## Follow-up on e0e31f9b

The [low-tier art pass](evidence/warp.json) replaces the solid floor of the streak field with an interpolated warm center. It uses the same background draw, no additional texture and a precomputed grid of 825 vertices. Higher tiers retain the procedural sky. The same 2-blue single run recorded desktop 47.55 FPS at 16.7 / 33.4 / 66.8 ms, desktop spread 47.46 at 16.7 / 33.4 / 50.1 ms, touch 41.57 at 16.7 / 66.6 / 100 ms. The art improvement is visible in [matched captures](evidence/warp.jpg). No steady frame-rate gain is established. Check upload cost and shader compilation at the tier boundary and compare longer controlled runs before enabling a release.

## Frame-time gate baseline · directive V2.0 M1 · 24 December 2026

Source: SheeT `tests/frame-gate.py --gpu --timed`, test builds of `b15e49d`-era code plus the recorder, one seeded loop (stage 1, scripted pilot, Balanced tier) at 390x844 in headless Chromium on the development PC's GPU (D3D11). **Not a phone.** Use it to compare builds with each other, and for causes; device numbers come from captures (Appendix E of the directive).

| Span | Length | Worst gap | p99 | Stall causes inside | Verdict |
|---|---|---|---|---|---|
| play:flight (wave and guardian) | 57.8 s | 183 ms | 17 ms | textures and geometries created in play | debt · D-6, D-8 |
| cut:flight-planet | 2.4 s | 783 ms | | three long tasks (209, 377, 107 ms) | debt · E-1, E-2 |
| load:planet (hidden) | 1.8 s | | | long tasks 377, 107 ms | not judged |
| play:descent | 6.4 s | 783 ms (first frames) | 17 ms | none | debt · E-1 |
| cut:film-ground | 1.5 s | 50 ms | | 38 geometries created | debt · E-5 |
| play:ground (Relay Keeper) | 30.0 s | 17 ms | 17 ms | geometries created on attacks | debt · effect kit pooling, F-2 |
| play:ascent | 6.4 s | 17 ms | 17 ms | none | pass |
| cut:planet-flight | 0.7 s | 184 ms | | long task 176 ms; a program, textures, geometries | debt · E-7 |
| cover:flight-race (tunnel) | 1.7 s | | | compile and upload behind the tunnel, as designed | not judged |
| cut:flight-race | 0.5 s | 17 ms | | none | pass |
| play:race | 148.6 s | 83 ms | 17 ms | geometries created in play | debt · G-5 |
| cover:race-flight (tunnel) | 1.7 s | | | none | not judged |
| cut:race-flight | 0.5 s | 17 ms | | none | pass |

The shape matches the owner's phone recordings (directive 3.1): the three games hold their rate, the race's two seams are clean, and the landing, the film-to-control hand-over and the return from the planet are where frames are lost. The gate's allowed-debt list is exactly the rows marked debt; a row leaves the list when its package closes it.


## Landing seam after the warm planet and the glow join · 24 December 2026

Same machine and method as the baseline above (headless Chromium, desktop GPU, 390 × 844, `tests/frame-gate.py --gpu --timed`). Not a phone.

| Span | Before | After | What changed |
|---|---|---|---|
| `cut:flight-planet` | 2.4 s, worst gap 783 ms, long tasks of 209, 377 and 107 ms | 1.07 s, worst gap 50 to 67 ms over three runs, nothing created | The planet builds during the approach; it takes the landing under the glow |
| `cover:flight-planet` | (did not exist; a loading card) | about 0.2 s, one 166 ms gap, hidden by the compositor-driven glow | The flight draws the stage it will return to here |
| `cut:planet-reveal` | (part of the freeze) | 0.7 s, worst gap 17 ms | The film holds its first frame until shown |
| `play:descent` | first frames 783 ms | worst gap 33 ms | |
| `play:approach` | (did not exist) | 4.0 s, worst gap 250 to 330 ms, long tasks about 280, 75 and 80 ms | The warm-up's cost, moved to where only the planet grows. A debt: scene construction is not sliced yet |
| `cut:planet-flight` | worst gap 184 ms, a program, textures and geometries | worst gap 100 to 117 ms; one 128 × 128 texture | The return stage is drawn under the landing glow. Still over budget |

Open debts, unchanged: `cut:film-ground` (about 35 geometries created at the hand-over, worst gap 67 to 83 ms), `play:flight`, `play:ground`, `play:race` (objects created on first use; the effect kit's pools are the fix).

## 24 December 2026, after flight rules v13, ground rules v2 and race rules v2

`tests/frame-gate.py --gpu --timed`, 390 × 844, headless Chromium on a desktop GPU (ANGLE D3D11), one seeded loop through the real host: flight, guardian, landing, ground fight, return, race, return. No page errors, no missing spans. These are desktop-GPU numbers; they say where frames are lost, not what a phone does.

| Span | Worst gap | p99 | Causes | State |
|---|---|---|---|---|
| play:descent | 17 ms | 17 ms | none | passes (was 783 ms) |
| cut:film-ground | 33 ms | | none | passes (was 50 to 83 ms, 38 geometries) |
| play:ground | 33 ms | 17 ms | none | passes (was geometries on attacks) |
| cut:flight-race, play:race, cut:race-flight | 17 ms | 17 ms | none | pass (play:race was 83 ms with geometries) |
| cut:flight-planet | 83 ms | | none | debt (was 783 ms) |
| cut:planet-reveal | 183 ms | | none | debt: the HUD is primed here when hosted |
| play:approach | over budget | | long tasks | debt, unchanged: scene construction is not sliced |
| play:ascent | 83 ms | 17 ms | none | debt: one frame where the exit film crosses to orbit |
| cut:planet-flight | 100 ms | | a program, textures, geometries | debt · E-7 |
| play:flight | over budget | | created in play | debt · W-63 |

Behind the tunnel the race now draws every object once before it reports ready: one long task of about 3.4 s under the cover, inside the 4 s the tunnel may take.
