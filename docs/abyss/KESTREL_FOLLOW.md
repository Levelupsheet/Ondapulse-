# Kestrel IX · four-second transitions and ground camera

16 December 2026 · Web only · Release candidate for staging

[Flight source](https://github.com/Levelupsheet/SheeT/commit/a6519e15884d08cf8bdd3095624a25a311dd7d47) · [Orbit and authority source](https://github.com/Levelupsheet/Ondapulse-/commit/3a24c464d3537114d2cb910f93613171d78fe3dc) · [Paired candidate pins](evidence/kestrel-candidate.json) · [Production build hashes](evidence/kestrel-follow.sha256)

## What changed

The previous build required opt-in flags absent from the production build command. Packaging the paired sources now selects the flight hull and automatic return by default. The cancellation window, approach motion, labels and flyby interpolation share a four-second duration. The server's existing longer route window still allows for network delay. A successful hosted extraction prepares the parent and shows a four-second foreground countdown. Signed cargo still needs its receipt. A failed expedition or failed preparation retains explicit recovery controls.

![Approach, boarding and automatic return](evidence/kestrel-route.jpg)

The third-person camera widens and rises near melee attacks, pulls up at boundary ridges and blends into the extraction overview. Swipe, right drag or use the right stick to look around. J and L rotate and R resets north. Movement follows the camera. Change Camera in Controls & graphics to restore overhead. Red edge markers indicate nearby off-screen opponents.

![Third person in portrait and landscape](evidence/kestrel-follow.jpg)

## Observations

Chromium 141.0.7390.0, Linux software WebGL2, Node 24. Runs used isolated data and browser input. The guest boundary fixture seeds the route. The stage-four fixture starts at the wave with fixed equipment and deterministic input. No production accounts were used.

| Check | Observation |
|---|---|
| Landing | T−04, 03, 02, 01. Final sample 4050 ms. Touch, keys and simulated controller cancellation, pause and extraction passed. Returned once to stage 2 with 104 guest shards. |
| Full stage 4 | Veil and Graviton defeated, one landing, space paused, Keeper defeated, shard collected, boarded and spawned enemies in stage 5. |
| Repeated return | Two visits on one flight. Rotation during the second countdown yielded 4004 ms. A simulated hidden document froze the first countdown. The 390 × 702 flight viewport resumed at 487 × 877 then settled to 390 × 702 with one flight canvas. |
| Recovery | First loopback run missed the short queue control while under load. Retry restored the signed offer after reload and reached stage 5 with one land and one space operation. |
| Controls | Touch movement, strike and camera rotation together, landscape rotation, right drag, recenter and saved overhead passed. Fixed a setting that only applied after reload. |
| Ship | A .45 alpha cutoff discarded the faded hull at .21 opacity. Scaled the cutoff and restored full opacity during boarding. Replayed the trip and inspected the new boarding image. |
| Two clients | Desktop and touch paired, sent and received shots and recovered the retried input. A loaded run fell back to Canvas and failed the 3D assertion. Repeat retained WebGL on both with 120 and 116 state samples. Roughly 10.6 FPS per client on shared software graphics leaves hardware pacing open. |
| Build | 86 flight, 12 Orbit, 156 server and 9 release tests passed. Two isolated SQL stores passed. Shared simulation matched byte for byte. Production build passed validate_planet and contained the airframe metadata without the test state hook. |

## Reproduction and release

Use disposable checkouts and the dependency setup in [next task](NEXT_TASK.md). Build Orbit twice, once normally and once with Vite test mode into dist-test. For production validation set VITE_ABYSS_PLANET=1 and VITE_ABYSS_ENCOUNTERS=1 with SHEETY_ORBIT_DIST pointing to Orbit dist. Leave the other feature variables unset. For browser tests use dist-test in the disposable guest build. Run orbit/test/approach.py with the guest directory, then repeat with --mission --stage 4 and --cycles 2. Serve the test guest on port 4228 and run orbit/test/chase.py. The orientation exercise also enables the PWA flag in its temporary copy.

The candidate JSON contains only the two product entries. Preserve every unrelated pin. The kestrel-v3 marker selects the existing compatible paired build path. Staging health returned 503 during this pass. Keep the deployed pair until staging, physical-device and pacing gates pass. Then merge the two reviewed entries into the current manifest, record the prior generation and use the existing workflow. Check flight and broker health, compare served files against the build, then repeat the trip. Restore the previous paired generation if those checks fail. For isolated fallback builds set VITE_ABYSS_CHASE, VITE_ABYSS_RETURN_V4 or VITE_ABYSS_HULL_V4 to 0 independently.

The camera and armor pass leaves close prop collision, animation blending, lock-on and physical mobile testing open. Next reproduce the three-input turn against the southern pad and both vents on hardware, comparing frame times against overhead before promoting.
