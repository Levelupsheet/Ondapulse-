# Web polish · validation

Every row says what was run and on what. A row that was not run stays open.

## Frame pacing, first real-GPU measurements

Machine: owner's desktop, NVIDIA GeForce RTX 5060 Ti, 3440 × 1440 at 120 Hz, Windows 11.
Browser: Playwright Chromium, headless, ANGLE Direct3D 11 on the RTX card (renderer string checked in page).
Build: SheeT 8f2302f with the Orbit test package, guest flight, loopback. DPR 1.
Frame times are `requestAnimationFrame` intervals in the active document. Raw samples are in `evidence/`.
Headless Chromium is not the owner's own browser: a headed Chrome or Edge run on the same machine is still open.

| Scene | Viewport, quality | FPS | p50 / p95 / p99 ms | Worst frame | 3D buffer |
|---|---|---:|---|---:|---|
| Hangar | 2560 × 1440 | 119.8 | 8.3 / 8.4 / 8.5 | 8.5 ms | none |
| Stage 1 wave, 30 s | 2560 × 1440 Auto | 116 to 120 | 8.3 / 8.4 / 8.5 | 175 ms once at start | 1517 × 853 |
| Stage 4 wave and boss | 3440 × 1440 High | 118 to 120 | 8.3 / 8.4 / 8.5 | 142 ms at start, 125 ms at boss entry | 2492 × 1043 |
| Boss down to planet arrival | 3440 × 1440 Ultra | 75 to 85 over 10 s | 8.3 / 8.5 / 8.6 | **2270 ms and 3046 ms** | 2492 × 1043 |
| Boss down to planet arrival | 1920 × 1080 High | 82 over 10 s | 8.3 / 8.4 / 66.7 | **1519 ms** | 1651 × 928 then 1920 × 1080 |
| Planet combat, 30 s | 1920 × 1080 and 3440 × 1440 High | 118 to 120 | 8.3 / 8.4 / 8.5 | 125 ms once | full |
| Return to flight | 1920 × 1080 High | 113 over 10 s | 8.3 / 8.4 / 8.5 | **1519 ms** | 1920 × 1080 |

What this shows:
- Steady play is at the display rate in every scene measured. The reported desktop lag was not reproduced as a low
  sustained frame rate on this GPU in headless Chromium.
- Each scene change freezes the picture for 0.9 to 3.0 s. A CPU profile of the planet arrival (1920 × 1080) shows
  long tasks of 152, 119, 440, 165, 376 and 108 ms in the planet frame: 530 ms in `getImageData`, the rest in shader
  build, binding setup and texture upload in the renderer bundle.
- Auto on a desktop caps the flight buffer at 1.3 megapixels, so a 2560 × 1440 screen is drawn at 59% scale
  and stretched. That is a sharpness loss on capable hardware, not a speed problem.

## After the first batch (same machine, same method)

| Scene | Viewport, quality | Before | After |
|---|---|---|---|
| Flight buffer | 3440 × 1440 Auto | 1759 × 736 | 2492 × 1043, 119.8 fps |
| Flight buffer | 3440 × 1440 High | 2492 × 1043 | 3147 × 1317, 119.8 fps |
| Flight buffer | 3440 × 1440 Ultra | 2492 × 1043 | 3456 × 1446, 119.8 fps |
| Flight buffer | 2560 × 1440 Auto | 1517 × 853 | 2149 × 1209, 119.8 fps |
| Flight buffer | 390 × 844 touch emulation, DPR 3, Auto | 487 × 945 | 487 × 945 (unchanged) |
| Worst frame, boss down to planet arrival | 1920 × 1080 High | 1519 ms | 851 ms |
| Long tasks during descent | 1920 × 1080 High | 165, 376 and 108 ms | 60, 75 and 95 ms |
| Worst frames, boss down to surface | 3440 × 1440 Ultra | 2270 and 3046 ms | 1744 and 2270 ms |

The Ultra freezes at 3440 × 1440 are not main-thread work (no long task is recorded in the second one): the page
waits on the graphics process while the surface scene's shader variants build. W-01 stays open for that.

## Gameplay loops run in a browser (loopback, headless Chromium, guest unless stated)

| Loop | Result | Evidence |
|---|---|---|
| Stage 4 wave, mini-boss, major boss, T−04 landing, ground mission lost, "Return to flight", hold E | Extracted at stage 5 with all 93 shards kept | evidence/loop-planet-extract.log |
| Same, then fly into the wormhole and leave the race undriven | Returned to flight after 122 s (was about 590 s), then extracted | evidence/loop-race-idle.log |
| Two signed-in pilots (separate browser processes, real broker and authority code, synthetic identities): solo clears, queue, offer, accept, shared extraction, paired fire | PASS | evidence/pair-short.log |
| Same with the shared boss: equal impact credit, shards banked to each account | PASS | evidence/pair-boss.log |

| Stage 4 to 7 in one session: three landings, three ground missions won (boss, shard, pad), three automatic returns, then hold E | Extracted at stage 7 with all 881 shards kept, no page errors | evidence/loop-three-visits.log |

The three-visit run covers the win path. Each automatic return put the ship back in a live wave within 7 s of boarding.
The two-pilot runs are on one
machine over loopback: two real networks, real accounts and the deployed service are still open.

## Not yet run

Two authenticated clients, real phones, Safari, Firefox, a physical controller, a headed desktop browser, the race.
