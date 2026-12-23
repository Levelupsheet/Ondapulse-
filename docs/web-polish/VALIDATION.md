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

## Not yet run

Two authenticated clients, real phones, Safari, Firefox, a physical controller, a headed desktop browser, the race.
