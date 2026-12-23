# Kestrel IX · Relay Keeper

23 December 2026 · Codex · Web V1.6 §7A · First in-game pass, review pending

Use the [V1.6 directive](../../SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE_V1.6.md) and
[asset register](ASSET_PROVENANCE.md). Integration base is Ondapulse a7c32d6 with SheeT 4b62c9f.
This pass targets Kestrel IX only. No change to attack selection, damage, rewards, save logic or networking.

## Art direction and implementation

The refinery's optical relay walks on two alternating tripods. Blue ceramic bearings and a dark enamel shell
frame a hot iris. The iris closes into the windup, stabilizers fold in, jaws spread at release and dorsal
fins open in phase two. The 18-joint Blender skin uses rigid plate weights with two PBR material groups.
The shader responds to existing lighting. One baked tangent normal tile adds machining grooves. Full and
light skins use the same pivots. A coarse pointer or low tier selects the light rig at load. The regular
pixel and terrain budget continues to adapt. No new dynamic lights.

- The mandatory gameplay source is the current enemy and actual events from the existing expedition simulation.
  Pose blending uses distance traveled and elapsed time. Attacks follow remaining simulation ticks. A 31-tick
  warning contracts toward its centre. The toothed edge stays on the true hazard radius. A thin targeting
  line appears for the last eight ticks. Release requires the matching event time, centre and radius.
  The damage badge sums observed boss HP lost across nearby snapshots, including allied damage.
  It never predicts damage or grants credit. Simulation pausing for visual hit-stop remains out of scope.
- The standing vent edge now matches the 1.6 m hazard. Heat lies along the deck. Smaller chips sit below
  the crosshair. At most eight bursts of twelve chips share one instanced draw. This cosmetic limit leaves
  simulation hits and warning fields intact. Reduced motion omits tracking rays, sweeps, gait, recoil, debris
  and impact camera roll. The timer, warning edge, phase and HP remain available.
- The worker fetches same-origin GLBs and decodes EXT_meshopt_compression in JavaScript. This preserves
  the guest CSP. Embedded PNG normals use TextureLoader. The compressed models carry the decoder notice,
  as does the emitted worker. Large texture sets still need a KTX2 path and device memory review.
- A failed or late optional load leaves the existing Keeper in play for the visit. Late assets are disposed.
  Never swap the rig mid-attack. The fallback is for recovery and cannot satisfy art acceptance.
  The hidden ground preparation pass submits the real materials before accepting input.
  The existing multi-visit transition timing gate W-01 remains open.

## Regeneration and checks

From orbit with locked dependencies installed, Blender 5.3.1 and a Node build with node:zlib.crc32.
Choose a private writable output directory outside both projects.

```sh
blender -b --factory-startup --python-exit-code 1 -P art/keeper.py -- /private/keeper
node art/pack-keeper.mjs /private/keeper
node node_modules/typescript/bin/tsc --noEmit
npm test
node node_modules/vite/bin/vite.js build --mode test --outDir dist-test --configLoader native
```

The packer validates exact attribute bytes and triangle winding. The unit suite independently reconstructs the
worker output for both models, checks the joint set and bounds and exercises interruption and health loss.
Build the SheeT guest with SHEETY_ORBIT_DIST pointing at dist-test and VITE_ABYSS_PLANET and
VITE_ABYSS_ENCOUNTERS set to 1. Serve its server.js on loopback. In orbit, for a loopback port of 49128,
run the following with Playwright Python and Chromium installed. Omit --d3d11 outside Windows.

```sh
python test/expedition.py --url http://127.0.0.1:49128/orbit/planet.html?backend=webgl --cycles 1 --d3d11 --desktop --keeper full --record --out /private/desktop
python test/expedition.py --url http://127.0.0.1:49128/orbit/planet.html?backend=webgl --cycles 1 --d3d11 --keeper light --record --out /private/touch
```

Use --no-captures for timing, --webgpu for a required WebGPU backend, --calm for reduced motion and
--keeper fault to return an invalid GLB and assert logged recovery. Use fresh browser contexts.
Rebuild both production bundles without test mode before packaging. Never ship test globals.

## What the runs show

Playwright Chromium on the Windows RTX 5060 Ti host via ANGLE D3D11, DPR 1. Both guest-served practice
runs used normal gamepad input in test mode through two phases, the shard pickup and extraction.
The frame counter samples requestAnimationFrame while in play. Boss measurements span only frames with a
live Keeper. A WebM includes recording overhead. Metrics describe this single host and route.

| Recorded WebGL2 run | Active time | Mean fps | Boss frames | Boss median / p95 / p99 / max ms | Boss peak draws |
|---|---:|---:|---:|---:|---:|
| Desktop 1366 × 768 full | 26.89 s | 117.31 | 1296 | 8.3 / 8.4 / 8.5 / 83.3 | 96 |
| Touch emulation 390 × 800 light | 26.89 s | 118.17 | 1301 | 8.3 / 8.4 / 8.5 / 83.3 | 91 |

[Prior touch](evidence/keeper/touch-before.jpg) · [Telegraph](evidence/keeper/touch-target.jpg) ·
[Contact](evidence/keeper/touch-strike.jpg) · [Desktop phase two](evidence/keeper/desktop-keeper2.jpg).
The first full-rig recordings peaked at 325.5 / 308.7 ms. The revised loading pass, vector sights, HUD
compositing changes and a shared debris draw brought peak frames down in these runs. A diagnostic run
with the boss HUD suppressed isolated the early pauses. The WebGL trace caught repeated links of
the instanced debris program. Recheck the remaining warning onset spike on lower-end hardware.
Never hide HUD elements as the solution. At point-blank range the pilot can overlap the iris and the
lower warning edge sits behind controls. The edge and countdown are readable in this run.
The phase-two attack pattern, returning aircraft and some world assets predate this work.

The owner videos are unavailable locally. No frame-by-frame comparison has been made. Review the actual
player silhouette, pose transitions, energy trails, impact weight, cooldown hierarchy and defensive ability
against the supplied reference once available. Also outstanding are physical phones and thermal soak,
two-client agreement, extended 1440p pacing, independent gameplay review, the player animation pass,
spatial combat mix, ultimate presentation, and final creative and licence review. Claude owns any required
new attack, ability, armor break, time-control or synchronized audio/visual events. Do not infer these in the UI.
