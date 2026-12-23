# Web polish · validation

Every row says what was run and on what. A row that was not run stays open.

## 23 December 2026 · Astra · S-13 · b1330e7

**Built** · [Build and 51 passing tests](evidence/site/s13/suite.txt) in the local combined checkout. Ran `npm run build` and `node --test test/portal*.test.js test/community*.test.js test/abyss-faction*.test.js test/universe-participation.test.js test/prelaunch.test.js test/creator.test.js`. [Packaged browser test](evidence/site/s13/packcheck.txt) used Chromium and SwiftShader on desktop and phone. The video request was blocked deliberately to test poster recovery, followed by destination and Quantum warp checks. [Local router](evidence/site/s13/routes.txt) returned 200 on 24 linked paths, resolved 28 fragment references including the two JS routes, passed 40 retired GET and HEAD checks and handled two media ranges.

**Run locally** · [First-screen interactions](evidence/site/s13/verify.txt) from `/#universe` in Chromium with software WebGL. The mouse and touch checks exercised rotation, dock selection, pause, Escape focus return, loss and restoration of WebGL, quality changes and draw suspension offscreen. [Ten fallback cases](evidence/site/s13/static.txt) kept the station still and Play available under reduced motion, data saving, low quality, blocked module or unavailable WebGL.

| Run locally · single navigation | Play hit test | Station active class | Longest observed main-thread task |
|---|---:|---:|---:|
| 390 × 844 | 160 ms | 700 ms | 191 ms |
| 1440 × 960 | 236 ms | 803 ms | 205 ms |

**Run locally** · These samples use local assets and emulated input. Time starts at navigation. The active class is a readiness signal. The motion preview samples 192 browser frames on a controlled clock at 24 fps. Device frame rate and Safari memory use remain unmeasured. Check startup long tasks and scrolling on physical devices before release.

**Run locally** · [162 responsive checks](evidence/site/s13/finalgrid.txt) on nine views in two account states at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px. No overflow or target failures. The 36 automated accessibility scans, two live canvas scans and [12 dialog scans](evidence/site/s13/dialogs.txt) found no violations. Some contrast required separate review. [Rendered contrast sampling](evidence/site/s13/contrast.txt) over 1,295 text runs in eight signed-in views at 390 and 1440 px found a minimum of 4.77 to 1. This covers the sampled positions only.

**Run locally** · [34 fixture flows](evidence/site/s13/finalflow.txt) exercised account, standings and giveaway states without real credentials or submissions. [Compared against the prior package](evidence/site/s13/frozen.txt) for unchanged entrance and reveal code, media, forms, rules and submission logic. Reduced-motion entrance captures at 390 and 1440 px had zero differing pixels. Full account authorization, real awards, physical devices, game motion and the complete integration suite remain outside these checks.

**Seen live** · [Public snapshot](evidence/site/s13/public.txt) still had the earlier collapsed map. [Handoff](HANDOFF.md) records the host gap and game changes for Claude.

## 23 December 2026 · Astra · S-10 · portal acceptance

**Read in source** · Review bases and files appear in [the change list](SITE_CHANGES.md). Claude integrated the website in `284ffe1` and `c79ee9f`, then the Onda preview and paper-host fixes in `691c371`. The portal tree in `a3f32d0` and `ca0b7df` is identical. The only site difference in the follow-up `9ed9037` is one waitlist count message in `ecosystem/community.js`. No change to the campaign, eligibility or submission path.

**Run locally** · Unless marked otherwise, URLs below are paths on an intercepted https://www.sheethole.net origin in Chromium. Use 390 × 844 touch and 1440 × 960 desktop with reduced motion. All account, leaderboard, faction, badge and drawing responses are fixtures. No signed-in production sessions, real submissions, purchases or live campaign changes. [Before, phone](evidence/site/v19/before-390.jpg) · [After, phone](evidence/site/v19/after-390.jpg) · [Before, desktop](evidence/site/v19/before-1440.jpg) · [After, desktop](evidence/site/v19/after-1440.jpg). These hub comparisons are `084dce7` to `8c41be5`. The owner gallery also includes `a3f32d0` with Claude's corrections.

| Gate | Verdict and scope | Expected behavior, observation and evidence |
|---|---|---|
| W-1 | Built · verified on the portal, unverified on the pinned game | Inspect generated HTML, JS and CSS. No retired visitor-facing terms. Legacy hashes in experience.js route old bookmarks. The case-insensitive Quantum hit NExUs is inside encoded artwork. Server-only retired routes remain intentionally. |
| W-2 | Run locally · verified on the package, unverified on staging | Start the integrated portal server on loopback. Crawl the seven generated pages and aliases. [25 paths returned 200, 28 fragment targets resolved, 40 retired GET/HEAD cases passed and both videos returned ranges](evidence/site/v19/routes.txt). Obsolete scripts return 204. No outbound staging links. External results and missing captures are explicit in [the audit](SITE_AUDIT.md). |
| W-3 | Run locally · verified | Compare / with the same motion setting. Lossless poster frames at 390 and 1440 produced zero different pixels in ImageMagick AE from base to integrated. [Markup, title JS, entrance functions and media](evidence/site/v19/invariants.txt) match. Normal and blocked autoplay were exercised separately. No claim of identical moving frames. |
| W-4 | Run locally · unverified on staging | Open Log in, exercise signed-out and synthetic signed-in responses, then remove the session. Account shows private name and SheeT Points. A missing balance stays unavailable. Confirm Google return, retained game save and sign-out with an allowed test account on staging. |
| W-5 | Run locally · verified with fixtures | [Entry, waitlist, preferences, rules, state selectors and POST handlers match](evidence/site/v19/invariants.txt). Claim wording alone drops the retired term. Winner fixture opens claim and posts once without shipping. Both state lists contain the prompt plus 50 states. See W-13 for the full entry route. |
| W-6 | Run locally · verified in emulation | [162 checks](evidence/site/v19/merged-grid.txt) on hub, Creator, Rewards, entries, giveaway, rules, token, paper and privacy. Signed out and in at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920. No horizontal overflow, duplicate IDs, header overlap or visible controls below 44 px in that matrix. Checkboxes measured by label. Physical iPhone Safari remains unverified. |
| W-7 | Run locally · verified for tested paths | Enter, Tab and Escape through Account, preview focus return, keyboard tabs and rules. 36 page scans plus [12 dialog scans](evidence/site/v19/more-merged.txt) with axe WCAG A/AA tags found zero violations. Some gradients require manual review. [1,307 sampled text runs](evidence/site/v19/contrast.txt) on eight signed-in views gave a sampled minimum of 6.99 to 1. Screen readers, arbitrary video frames and every zoom setting remain unverified. |
| W-8 | Built · verified for the targeted set | In an isolated tree run npm run build, ecosystem/build.mjs with production launch origins and node --test test/portal*.test.js test/community*.test.js test/abyss-faction*.test.js test/universe-participation.test.js test/prelaunch.test.js test/creator.test.js. [50 passed at a3f32d0](evidence/site/v19/updated-tests.txt) and [51 passed on ca0b7df with 9ed9037](evidence/site/v19/pin-tests.txt). Root package has no lint script. Full paired game regression belongs to Claude. |
| W-9 | Seen live · unverified for this release | [Public GETs at 13:45 ET](evidence/site/v19/latest-live.txt) still showed Pay, a 200 for Nexus and Abyss V15 with SheeTyGame-gWu-Wseo.js. Portal staging gave 503. Retest after owner deployment including the whitepaper host script and retired URLs. |
| W-10 | Run locally · verified guest path, unverified returning save | From /#universe on 8c41be5 open Play Abyss without waiting for the station. Public V15 assets only, isolated browser with API calls and sockets blocked. Roll, play as guest, reach Stage 1 and send touch or keyboard input. [Phone](evidence/site/v19/guest-v15-flight-390.jpg) · [desktop](evidence/site/v19/guest-v15-flight-1440.jpg) · [log](evidence/site/v19/guest-v15.txt). The hangar has one return anchor targeting /#return. The test allows reloading the hangar when hidden, then [returns to the local hub](evidence/site/v19/guest-v15-return-390.jpg). A direct in-flight return and the pending game build are unverified. |
| W-11 | Run locally · verified with fixtures | Open /#standings. [Separate boards](evidence/site/v19/standing-390.jpg), shared ranks, anonymous labels, private rank 14, ties, zero, loading and offline responses. [Integrated checks](evidence/site/v19/s12.txt) include disabled or unreachable factions and missing counts. No placeholders published as real players. |
| W-12 | Run locally · verified presentation, unverified storage | Open /rewards.html#badges. Verify 1, 3 and 7 day awards, zero score and repeated page loads with [two distinct UTC responses across midnight](evidence/site/v19/journey.txt). One then two earned badges, unchanged 350 SP. [Rewards](evidence/site/v19/rewards-390-account.jpg). Server deduplication across devices and a real loss still need paired verification. |
| W-13 | Run locally · verified with fixtures | At /sweepstakes.html simulate Google cancellation, then return signed in. No entry on sign-in. Accept required fields with optional choices off, submit twice, observe one intercepted request. Check the same DEMO ID in [confirmation](evidence/site/v19/free-confirmed-390.jpg) and [private entries](evidence/site/v19/free-history-390.jpg). [34 cases](evidence/site/v19/merged-flow.txt) cover ineligibility before a corrected choice, returning and already-entered users, claim, availability and privacy. [Repeat on the wording fix](evidence/site/v19/waitflow.txt). [Pauses and missing counts](evidence/site/v19/waitfix.txt) retain server-permitted forms. [Before](evidence/site/v19/s12-paused-wait-390.jpg) · [after](evidence/site/v19/waitfix-paused-wait-390.jpg). |

**Run locally** · [Loopback measurements](evidence/site/v19/isolated.txt) on the site delivery before S-12, three fresh contexts per condition, Chromium, reduced motion. At 390 and 1440 respectively, median guest load for /#universe was 410 and 304 ms. The Play link passed a center hit test at 393 and 288 ms. At / the entrance was actionable at 269 and 405 ms. Scripted scrolling gave median p95 frame intervals of 16.8 and 50 ms over 44 intervals per run. Desktop timing varied substantially. Neither a network budget nor device performance is established. Optional [station pause, resume, targets and focus](evidence/site/v19/final-maps.txt) were tested separately with software WebGL.

**Read in source** · Next for Claude is to review the count wording in [PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7), then run W-2 and W-4 on working staging. Preserve manual release control. The owner can review the proposed navigation on phone and desktop without activating a drawing.

## 23 December · Codex V1.6 Kestrel and checkpoint UI

[Reproduction and limits](KEEPER_V16.md) · [Raw measurements and stills](evidence/keeper/).
Checked in isolated web worktrees. No account or production writes.

- TypeScript noEmit, Orbit tests 30/30, integrated SheeT tests 94/94. Both production Vite builds succeeded.
  Checked both hashed LOD assets and worker notice, and no __k9 or window.boundary in guest scripts.
- Test build practice input through extraction with no page errors, 1366 × 768 WebGL2, 390 × 800 emulated
  touch WebGL2 and desktop WebGPU. Recorded WebGL2 runs include screenshot overhead. Desktop WebGPU
  without capture averaged 117.50 fps in play and peaked at 83.5 ms during the boss.
- Production 1920 × 1080, test hook absent, local guest practice on WebGL2. A fixed input tape timed
  out with the steering camera. The classic camera returned cargo, then a diagnostic print in the harness
  failed. Corrected the logger and retested the default camera with a gamepad controller reading only the
  visible north-up plot. [Fight](evidence/keeper/production.jpg) and [result](evidence/keeper/receipt.jpg)
  reached Cargo secured with three components and one Sheet Shard. No console or page errors. This is
  local practice and cannot establish authenticated settlement.
- A corrupt GLB triggered the previous model with a logged warning and successful extraction. A reduced-motion
  run exposed 333.9 ms at first appearance. A ground-only preparation pass with a bounded 350 ms wait for
  the optional skin reduced the measured peak to 91.7 ms in the repeat. Recheck under network delay.
- Flight UI 70eb7a3. Local Playwright intercepted the profile on loopback with a saved Level 7, a pending
  Level 8 offer, a fresh hull and a guest for 1440 × 900 and 390 × 800. Saved state and the unbanked
  offer were distinguished. Escape, New game and cancellation preserved the checkpoint and made zero writes.
  No live logins, confirmed account resets, guest linking or backend persistence checks in this UI pass.
- One route on a desktop GPU cannot close W-01, W-19, W-20 or W-21. The owner's reference comparison,
  real network and physical device checks, creative sign-off and independent review remain required.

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

## 23 December · Codex integrated candidate

Source pair 77c9e81 / 4bcb5cd, smoke test ca051d3. Captures and samples under [evidence/codex](evidence/codex/). Same desktop GPU as the baseline. Playwright Chromium 161.0.8219.4 headless, WebGL2 over ANGLE D3D11. Phone sizes are emulated, DPR 1. Local profile service returns the expected offline 503 in guest tests. No external accounts used.

### Reproduction and coverage

- In both projects ran TypeScript checks and npm test. Orbit 18/18 and SheeT 94/94 passed. Built Orbit with `node node_modules/vite/bin/vite.js build --configLoader native`. Set VITE_ABYSS_PLANET and VITE_ABYSS_ENCOUNTERS to 1, SHEETY_ORBIT_DIST to the absolute Orbit dist path. Built SheeT using the same Vite command plus `--config vite.guest.config.js`. Native loading avoids a local parent-directory access problem. Vite warned about large chunks and runtime /Levels/stage1.jpg. Confirmed that file exists in the guest output. Restored production outputs after replay builds, checked for the absence of the replay boundary and __k9 hooks.
- Quantum npm test passed in an isolated source archive with the modified art.js and drive.js, LF-normalized generated HTML and ws 8.23.2 source from upstream b83b6fd. Offline npm cache lacked this pinned package. Windows CRLF affects the generated HTML check. No vendor or generated changes staged. 240 simulated finishes, room tests, input and collision tests passed. These tests do not cover live Abyss co-op.
- With the integrated production build and local `node server.js` on loopback, ran `python orbit/test/presentation.py 49871 <output>`. Passed roll and launch at 1100×680, 1366×768, 2560×1440 and touch 390×800. Waited hands-off for Signal lost at 3440×1440, resized to 1366×768, 390×800, 844×390 and retried to visible play. The old frame put the card over the pilot. The new composition reserves a clear sightline. Compare [before](evidence/codex/lost-before-ultra-lost.jpg), [after](evidence/codex/lost-after-ultra-lost.jpg) and [portrait](evidence/codex/lost-after-ultra-390.jpg). Compare the [original hangar](evidence/codex/baseline-desktopvideo-dock.jpg) with the [new deck](evidence/codex/hangar2-desk-roll.jpg).
- Local test-only guest fixture at 1280×720 selected blue hull 2, seed 501 and the post-boss stage 1 choice with 104 shards. Three successful runs through real approach, ground fight, Keeper, shard pickup, boarding, ascent, T−04, entering the gate, driving, early race exit, resuming spawns and holding E to extract. Simulated gamepad for ground and keyboard for flight/racing. Final run at tick 943 retained 104 shards, no page errors, 4,205 ms from prepare to space. Separate simulated 1.5 s hidden interval held T−04 and extended that interval to 5,732 ms. The [first ascent](evidence/codex/route4-countdown.jpg) showed a clipped star plane. [Retest](evidence/codex/route5-countdown.jpg) covers the bank with the original star scale. See [race](evidence/codex/route5-circuit.jpg) and [result](evidence/codex/route5-receipt.jpg). This skips the initial space boss. Race finish, persistent space bank and repeated returns in one run remain open.
- Local PGlite authority with orbit/test/visit-host.mjs and a desktop adaptation of visits.py on the test bundle. Missing GLB returned safely. Two separate valid 1440p High visits passed. First settlement response dropped, second visit paused and reloaded. Inventory went from 106 to 108 shards with two of each of three components. Stage 2 and 31 carried shards restored both times. One canvas and 29 textures before each departure, iframe removed both times. No account or long-run leak sign-off inferred.

### Paired samples

| Scene | Before | Candidate | Interpretation |
|---|---|---|---|
| Flight Auto 2560×1440 | 115.2 fps, p99 8.5 ms, max 175.2 | 115.3 fps, p99 8.5 ms, max 166.9 | Both drew 1517×853, two frames over 50 ms. W-02 open. |
| Flight Auto 390×800 | 119.7 fps | 119.7 fps | p99 8.5 ms both. |
| Ground Auto 1366×768 | 112.35 fps | 112.51 fps | Armour/HUD pass before final optics changes. 122 peak draws and 13 long tasks after. |
| Ground Auto 390×800 | 113.71 fps | 113.59 fps | 114 peak draws, 11 long tasks after. |
| Race 390×800 | 110.21 fps, 272 peak draws | 110.79 fps, 268 peak draws | p99 25.1 → 25.2 ms. |
| Race 844×390 | 117.39 fps, 307 peak draws | 117.57 fps, 303 peak draws | p99 16.7 → 16.6 ms. |
| Race 1366×768 | 116.63 fps, 487 peak draws | 115.88 fps, 483 peak draws | p99 16.7 ms both, 25 ms in an earlier candidate. |

Flight used the same seed and hull with eight seconds alternating left/right. Race used an embedded stage 2 host, sampling 5.3 seconds after 4.2 seconds of throttle. Three simultaneous touch points exercised joystick, throttle and item, with no held power at the grid. Compare [blocked grid](evidence/codex/race-before-phone-grid.jpg), [final portrait](evidence/codex/race-final-phone-grid.jpg) and [landscape](evidence/codex/race-final-land-run.jpg). Earlier race-after captures predate the lap readout. Ground runs used the expedition fixture through extraction. See [Keeper windup](evidence/codex/armor-film-warning.jpg) and [touch view](evidence/codex/armor-phone-warning.jpg).

**W-01 remains a release blocker.** One paired High 2560×1440 guest replay on the HDR change showed worst loading interval 2,128 → 693 ms, inbound film 384 → 67 ms and play 885 → 125 ms. See transition-before-profile.json and transition-after-profile.json. Entries contain timestamp, mode, outbound flag, film fraction and frame interval. The separate authority tests still reached 993 ms before first entry and 593 ms around the second reload. Parent frame gaps over 50 ms and messages are in visits-pacing*.json. Other test work overlapped parts of the authority checks. These samples do not meet the ten-visit 100 ms gate. Next profile cold CPU pipeline construction, GPU submissions, readback and parent flight restoration independently. Do not reduce the quality budget to mask stalls.

Open checks include WebGPU, real phone thermals, physical controllers, headed browsers, Safari/Firefox, two signed-in live clients, repeated complete runs and the final deployment matrix.

### Follow-up W-01 · 491c37e

Used a local WebGL2 call timer in two fresh Chromium processes. Standalone production planet, stage 1, hull 2, High 2560×1440, through two seconds of play. Summed wall time inside getImageData went from 281 to 45 ms, getProgramParameter from 1,603 to 413 ms. See [before](evidence/codex/gpu0-wide.json) and [after](evidence/codex/gpu4-wide.json). Calls include time waiting for queued GPU work. This is an instrumented diagnostic, separate from the frame interval test.

Preparing visible groups with spatial culling suspended avoids using the previous camera frustum in Three r180 compileAsync. A finally block restores all previously enabled flags. A regression test exercises both driver rejection and recovery. Using software-backed sampling canvases also reduces the cost of obtaining the selected hull pixels. No changes to the 3D buffer budget.

Repeated the [integrated High replay](evidence/codex/transition-final-profile.json) through return to stage 2 and the gate. Maximum observed intervals were 384 ms in loading, 75 ms inbound, 134 ms in combat and 75 ms outbound. First loading sample was 2,128 ms in the original profile. A 420 ms long task remains during startup. One run per revision cannot establish the distribution or pass the ten-cycle criterion. The authority, full guest race/extraction and touch race tests above predate this final shader change.

Rebuilt Orbit and the integrated guest using the production commands above, checked for test hooks and reran orbit/test/presentation.py, including hands-off death, resize and retry. All passed. Orbit TypeScript passed and npm test now passes 19/19 on Node 26.15.

### Cross-branch check with Claude's W-02 snapshot

Local SheeT at 8f2302f plus Claude's edits to src/flight-budget.js, src/render3d.js and tests/render3d.test.mjs, then SheeT-integration.patch. No change to either agent's source branch. The first fresh-checkout test run lacked dist-guest/SheeTyGame.html. Built first and reran the full suite. TypeScript, integrated Vite build and 94/94 tests passed. Same fixed seed and hull flight replay as above, followed by a production rebuild.

- [Desktop](evidence/codex/merge-replay-wide.json) Auto now draws 2149×1209 at 2560×1440, up from 1517×853, 115.8 fps with p99 8.5 ms. Two long frames remain, 117 and 175 ms. The output is still below native resolution at this size.
- [Touch emulation](evidence/codex/merge-replay-phone.json) held 390×712, 119.8 fps, p99 8.6 ms. This does not establish thermal performance on a real phone.
