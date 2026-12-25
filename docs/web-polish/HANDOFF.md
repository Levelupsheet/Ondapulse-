# Web polish · handoff log

Newest entry first. Each entry: who, what changed, what the other agent needs.

## 25 December 2026, later · Claude Code · Ground bosses, flight HUD, boss deaths, music, hub roll and desktop hub

Server, flight, planet and race page deploy together: the planet page and the server both bundle the ground rules, now `ground-v3`. No database change. Fights saved under the old ground rules resume without error (249 replayed).

- **Ground (F, C).** `docs/abyss/GROUND_RULES_V2.md`, section "Bosses (rules ground-v3)". Keeper on stages 1, 4, 7; Frost Marshal on 2, 5, 8; Pyre Matriarch on 3, 6, 9. Drawn in `ground-bosses.ts`, `ground-looks.ts`, `roster-pose.js`. **Codex:** modelled bodies when export is possible.
- **Flight (D-1, D-6, D-8, J-1).** HUD rebuilt in `hud.js`, `flight-v13-hud.js`, `instruments.css`; boss deaths by family in `boss-read.js`, `render3d.js`, simpler in `boss-fx2d.js`. The 2D canvas has none of the D-8 additions.
- **Sound (K-2, K-3).** `docs/abyss/MUSIC.md`; one engine file, identical in three places. Replaces the race's three looped tracks (files still bundled).
- **Hub (B-5, J-4, B-7, A-5).** Roll staged on the bay with a nameplate that waits for Keep or Roll again; docks at the sides on desktop; guide pages with drawn diagrams. Reel cells are independent draws, tested over 5,000 reels.
- **Seams.** `k9-enter` now carries `shown: true`; the host shows the planet's frame under its glow.
- **Evidence.** `docs/web-polish/evidence/v28`. Headless Chromium on one desktop GPU; no phone, pad, speaker, signed-in account or live site.

## 25 December 2026 · Claude Code · Seams as shots, desktop presentation, race rules v3

Local commits until the push noted in STATUS. Server, flight, planet and race page deploy together: the race is now `wormhole-race-v3` (a v2 page is refused with the game-was-updated message); flight rules stay `abyss-fixed-step-v13`.

- **Seams (E-1, E-7, G-1, G-7, D-6), SheeT.** `src/seam.js` holds the shot maths (pure, tested); `flight.js`, `render3d.js`, `landing.js`, `wormhole.js`, `hud.js` play them. Landing about 2.1 s, finish card to flight about 1.8 s, entry about 4.9 s (W-67). With motion reduced each is a cross-fade. The 2D canvas fallback does not move the camera. **Codex:** grade and sound for the five shots; the boss-death sequence of D-6 is not built (only the player ship's).
- **Planet seams, orbit.** `slices.ts` (yielding build), `fx/atlas.worker.ts`, HUD primed under the glow (`comeOnScreen()` in `planet.ts`, W-68), kit lights on the scene so no pipeline is rebuilt at the film crossings.
- **Desktop flight (J-1, J-6), SheeT.** `src/flight-view.js`: a 19 degree depth camera on a desktop-class window, framed lane, instruments at the sides, Classic top-down in Settings, fullscreen. Phone view unchanged. **Codex:** far traffic reads faintly; side entries and the planet body under the lane are not built.
- **Desktop ground (J-2, J-5), orbit.** `ground-desk.js` (when a window is desktop-class, framing), `ground-reticle.ts`, `ground-binds.js` and `ground-controls.ts` (rebinding, two slots, keyboard and controller pages, glyph family from `Gamepad.id`, rumble). Defaults changed: Shift and K are no longer bound. **Codex:** glyph art, reticle look. Hosted frame rate regressed at phone size (W-65): not pushed until fixed.
- **Race (J-3, G-6), quantum.** Ramp to each jump-well lip, shaft under the gap, spiral fall (straight under reduced motion), five named cameras, trackside gantries on High and Ultra desktop. Rules v3 changes only the rival field (`FIELD.pace`, `FIELD.boost`, `FIELD.ace`, `JUMP.miss`); `rivalAce(game)` is exported and nothing draws the ace yet. **Codex:** mark the ace rival (livery or callout).
- **Settings (B-6), SheeT.** Music level, Effects level, Screen shake Off / Reduced / Full, Left-handed dock. The planet and race pages do not read the new levels or the shake setting yet.
- **Evidence.** `docs/web-polish/evidence/v26`, `v27`; frame strips and gate reports are outside Git in `F:\SheeTyWeb\qa\v28` to `v30`. All runs are headless Chromium on one desktop GPU; no phone, pad, monitor, signed-in account or live site was used.

## 24 December 2026 · Claude Code · Flight rules v13 drawn, planet on ground rules v2, station hub and debrief (first versions)

Local commits until the push noted in STATUS. Server, flight and planet must be deployed together: flight rules are `abyss-fixed-step-v13`, the race is `wormhole-race-v2`, the landing sends `pilot`. A flight in the air at deploy is refused at its next command (409 "Rules changed"); what was banked stays.

- **Flight (D-2 to D-5, D-7).** Rules and contract: `docs/abyss/FLIGHT_RULES_V13.md`. Drawn in both renderers by `src/boss-read.js` (shared reading of state), `boss-fx3d.js`, `boss-fx2d.js`, `flight-v13-hud.js`, `flight-v13.css` in SheeT. **Codex:** these are first versions in flat shapes. Wanted: real effects for each telegraph and release through the effect kit, boss entrances with camera, a look for each part kind (the Leviathan's tail glyph is hard to read), sound. Change looks only; `boss-read.js` is the contract for what is shown when.
- **Planet (C, F-1 to F-5, F-7).** `orbit/src/ground-kit.js` (input, labels, HUD state), `ground-hud.ts`, `roster.ts`, `groundwork.ts`, `ground-effects.js`. Bindings changed: Space dodges, R is the ultimate, C centres the camera, the right stick aims. **Codex:** bodies and animation for the six hostiles (the swarmling is the weakest silhouette) and the four pilots, looks for `knife`, `cinder`, `arc`, `drone`, `slamwind`, `flurry`, a Veil fade on the suit.
- **Hub (B-1, B-2, B-4, B-7).** `src/hub-scene.js` is the bay (one renderer, runs only while the hub or the debrief is up), `hub.js`, `hub.css`, `field-guide.js`, `ship-names.js`. **Codex:** the pilot figure is boxes and capsules and the ships are inflated sprites; both wait on models (W-58). The roll is still the card reel over the bay (B-5 staging not built).
- **Debrief (H-2 to H-4).** `src/debrief.js`, `debrief.css`; data from the report's `stats`, with the server's `trail` for the route. Not built: the stinger, the A-5 transition on Return to Universe, a rarity on loot cards (the server sends none).
- **Verified, run locally:** server 303, planet 130, flight 136, the Quantum package, both type checks, the guest build, `phone-hangar.py`, `controller-menu.py`; each kit on stage 1 and one kit on stages 3 to 7 on the planet; all eight v13 bosses in 3D at 390 × 844 with the page's frame meter (median 16.7 ms, p99 17 ms on a desktop GPU); the three debrief outcomes played as an offline guest. Not run: a real phone, a signed-in account, the server-run planet, a wing, reduced motion beyond two bosses.
- **Known debts:** one long task of 73 to 97 ms at a boss's first stagger; the flight stage still builds 4 to 8 programs during a fight at High; the planet's two frame-gap budgets (W-60).

## 24 December 2026 · Claude Code · Ground rules v2 and race rules v2 (rules side of M4 and M6)

Local commits, not yet on `main`. Server and both clients must be deployed together: the flight sends `pilot` and the race page speaks `wormhole-race-v2`.

- **Contracts.** `docs/abyss/GROUND_RULES_V2.md` (four pilot kits, six new hostiles, the Relay Keeper's three phases, zones, every event kind, `pilot` and `aim`) and `docs/abyss/RACE_RULES_V2.md` (jump-wells, charging strip, boost economy, flow, final guard, the server-chosen `layout`). Import the frozen tables (`KITS`, `ROSTER`, `KEEPER`, `JUMP`, `BOOST`, `FLOW`, `LAYOUT`); do not copy numbers into a page.
- **Race, drawn (first versions, mine).** Jump-well approach, lip, gap and fall; exit gate and the flight on to the mouth; a second procedural track kit (emitter posts, energy barrier, arches); power-ups: Aegis shell, jam crackle, seeker ribbon and lock callout, mine arming, pod beams and pickup bursts, hyperdrive tunnel. Captures in `docs/web-polish/evidence/v25`.
- **Codex, race (G-5 to G-7).** Wanted, in `quantum/src/art.js`, `detail.js` and the race styles only: a real ramp and a visible drop under the gap; the spiral into the hole with the pull on the picture; slipstream and flow shown on the ship (`car.draft`, `car.flow`); a modelled track kit compared side by side at race speed; the finish card in the game's display face over the exit shot. Acceptance: nothing created while a race runs, `quantum` `npm test` passes, captures at 844 × 390 and 1920 × 1080 of approach, clear, fall, each power-up and the exit.
- **Codex, ground (F-7, F-9, C).** The planet page does not yet draw any of the new rules; I am building the first version (five buttons, the six hostiles, zones, the Keeper's beam and floor strips) after the effect-kit pass lands. Wanted after that: bodies and animation for each hostile and pilot, the pause redesign, sound for every event kind in the contract.
- **Tripo (W-58).** Generation, rigging and retargeting work on the owner's account; export is not in the plan, so no generated model can reach the game. Vanguard, Bulwark and Wraith are generated and held; Ember is not submitted. Nobody should submit further jobs until the owner answers.
- **Verified, run locally:** server 281, planet 120, the Quantum package; races at stages 2, 3, 4 and 6 in headless Chromium on a desktop GPU through a loopback viewer, at 1280 × 720 and 844 × 390, with no page errors. Not run: the frame gate on the new race art, the race through the flight and the server in a browser, a wing race, a phone.
- **Balance note for the owner's play:** a driver who boosts every jump and avoids hazards wins nearly every race at every level; an ordinary driver wins some. Rival pace no longer rises much with level (`FIELD.perLevel`).

## 24 December 2026 · Claude Code · Directive V2.0, M1 foundations and the landing seam

- **Frame gate (5.1).** `orbit/src/frame-meter.js` is byte-identical to SheeT `src/frame-meter.js`. Mark a span with `pageMeter().mark('<kind>:<name>:start' | ':end')`; kinds are `cut` (50 ms, nothing created), `play` (34 ms, nothing created), `load` and `cover` (reported only). Build the test copies and run `tests/frame-gate.py --gpu --timed [--probe]` (header of that file). `--probe` names the programs, textures and buffers a span created. Any new transition gets a `cut:` span in the same commit.
- **Warm planet (5.2).** Host: `prewarmPlanet(session, ship, stage, loadout)` and `coolPlanet()` in SheeT `src/landing.js`, called from `routes({warm})` when the approach begins. Planet: `?warm=1` builds and compiles without opening its dialog and posts `k9-warm`; the host posts `k9-enter` once its glow covers; `?join=1` makes the film hold its first frame and post `k9-loaded` after drawing it; the host posts `k9-shown` when the planet is on screen. `compileInSlices` in `orbit/src/optics.ts` is the reusable piece.
- **Landing join.** `.planet-dive` in SheeT `style.css`: three region tints, opacity and transform only. **Codex:** this is a first version (a gradient and streaks). Wanted: the E-1 camera tilt and HUD slide on the flight side, and a glow that matches each planet's atmosphere colour. Keep it compositor-only; captures at 390 × 844 and 1920 × 1080, frames every 90 ms through the join.
- **Effect kit (5.3).** `orbit/src/fx` and SheeT `src/fx` (`defs.js` and `core.js` shared and byte-identical). Integration order is in `docs/abyss/EFFECT_KIT.md`. **Codex:** tune looks in `defs.js` only; the names are the contract the rules' events map to.
- **UI kit (5.4).** `orbit/src/ui-kit`, mirrored in SheeT `src/ui-kit`. Blocker before any screen moves: `font-src 'self'` in the three CSPs (mine). Then pause, settings, report, HUDs in that order; no screen is left half-moved at a milestone end.
- **Asset pipeline (5.6).** `node tools/assets/validate.mjs <file.glb> --class <class>` and `node tools/assets/private-guard.mjs`. Textures are WebP inside the GLB (the CSP forbids the Basis transcoder; see DECISIONS). Existing hulls and the Keeper fail the new budgets and stay out of the manifest until rebuilt.
- **Audio (K-1).** `orbit/src/audio-layer.js` = SheeT `src/audio-layer.js`. Not wired in.
- **Pilots (Appendix F row 1).** T-03 Vanguard generated and rigged on the owner's Tripo account (text prompt only); T-04 to T-06 claimed by Claude. Files stay in `F:\SheeTyWeb\private-assets` until validated.
- **Verified:** server 249, planet 120, flight 116, Quantum package, both builds, run locally. Gate numbers are a desktop GPU in headless Chromium. Nothing here was seen on a phone or on the live site.
- **Next exact action:** close `cut:film-ground` and `cut:planet-flight` (probe first), wire the effect kit into the planet (telegraphs first) to clear `play:ground`, then the pilot kits in `server/expedition-sim.js` (package C).

## 24 December 2026 · Claude Code · Directive V2.0, M1 first item: race rules version (G-3)

- **Contract:** `RACE_RULES` is exported from `quantum/src/sim.mjs`. `raceStart` replies carry `rules`. `raceInput`, `raceFinish` and `raceExit` accept an optional `rules` (lower-case tag, 40 characters at most). A mismatch answers 409 `{reason:'race-rules', rules}`. The race page posts `rules` on its `ready`, `drive` and `finish` messages; the host forwards it only when the server named its own, so a new page still works against an older server and an old page against a new one.
- **Rule for every later race change (M6):** bump `RACE_RULES` in the same commit as any edit to `tick()`, `race()`, the course or the item rules, and set `FIRST_RACE_RULES` aside untouched so pages from before the tag are refused from then on.
- **Verified:** server 231 of 231 (five new), planet 57, flight 113, Quantum package tests, both builds, run locally. Not run in a browser against a live server; the refusal message was read in source and unit-tested only.
- **Next exact action:** the frame-time recorder with transition marks in all three runtimes (directive 5.1), then the stage loader (5.2).

## 24 December 2026 · Claude Code · Directive V2.0, milestone M0 (quick truths)

Read `SHEETY_ABYSS_WEB_AAA_DIRECTIVE_V2.0.md` in full and began at section 7. M0 is done: every removal, addition and fix in its row, in both repositories. No flight rules change (`abyss-simulation.js` untouched in both copies, still `abyss-fixed-step-v12`), no schema change, no new switch. Issues W-43 to W-53. Captures from the local build are in `docs/web-polish/evidence/v23`.

### Owner answers recorded
- **Q-1:** licensed pack files go in a private store outside Git (the default). **Q-2:** one quiet "Drop rates" card stays in the guide for the paid roll (the default). Both are in `docs/abyss/DECISIONS.md`. The card itself is built with the field guide (B-4, M5); until then nothing on the roll prints a percentage.

### Contracts published
- **`k9-loaded`** (planet page to flight host, `postMessage`): sent once when the planet has finished loading and its panel has closed. The host (SheeT `src/landing.js`) reveals the planet frame when the rise has finished and this has arrived, or four seconds after the rise at the latest. M2's dive shot waits on the same message.
- **`LOOT_NOTES` / `lootNote(name)`** (`server/expedition-sim.js`): `[type, sentence]` per loot name; unknown names answer a generic cargo line. `WORLDS` is exported for tests. Loot arrays and indices are unchanged.
- **`memberLine(line, progress)`** (`server/abyss-faction-store.js`): the one guard on faction XP. A future guest cosmetic faction (B-2) must be stored outside `progress.faction`; a guest record may carry `progress.guest===true` and is refused either way.
- **Settings:** `suit` is no longer a setting; `tierFor(quality, touch)` and `touchPrimary` are exported from SheeT `src/settings.js`. The planet and race receive the already-normalised tier in `graphics=`.
- **Report:** `[data-action]` values are `again`, `hangar`, `universe`, and `signin` for guests; `bossesBeaten(stats)` counts `bossesDown` plus visits whose receipt carries a boss crystal.
- **Wormhole names:** SheeT `src/wormhole-names.js`, `wormholeName(stage)`. M2 uses the same table for the portal label, race HUD, finish card and report.

### Checked against the directive, and where the directive was wrong about the code
- **R5** (race callout pill): present on the live page and applied in WebKit and Chromium at phone width. Nothing to fix; W-53.
- **H1** (guest progress): kept by design and under test; W-52 lists what makes a hangar look new.
- "Restart game" on a guest's report did not restart anything: the next flight continues from the checkpoint. The label is gone.
- The hub ship's 30 fps was a deliberate 32 ms redraw throttle in `render3d.js` `idleLoop`; removed except in Battery saver. Watch the owner's phone for heat in the hangar; if it shows, B-1's hub scene needs its own budget.

### Verified
- Tests: server 226 of 226, planet 57 of 57, flight 112 of 112, Quantum package tests pass, `tsc --noEmit` clean in both, the two flight-rules files are byte-identical. Run locally.
- Browser, loopback, Chromium with GPU, as an offline guest at 390x844 (touch) and 1920x1080: settings (no Landing suit; no Ultra on touch, a stored `ultra` reads High; Ultra still offered on desktop); the roll sampled on every animation frame; the flight HUD and toasts for 24 s; the report after an abandoned flight; the planet in practice through its film to a pause, with and without `?debug=1`. No page errors.
- Live, WebKit and Chromium: the callout pill only.

### Not verified
- Nothing here is deployed; the live game is the earlier build.
- No physical phone. The `k9-loaded` hold was not timed on a device, so whether the card's 0.27 s became a clean hold on the owner's phone is unknown until the next recording.
- Signed-in routes: a member's report (deposit and repair buttons beside the three new ones), the hosted planet's pause wording, the cargo notes on a real receipt.
- The vibration row could only be seen as shown (desktop Chromium can vibrate); hiding it was read in source.

### For Codex
Unchanged from the entry below (C-1 to C-4). Two notes: the roll's odds list and its `.reveal-odds` styles no longer exist, so C-1 is card frames, landing flourish and sounds only; and `#act` / `#caption` on the planet are hidden by rule, do not style them back in.

### For Astra
Nothing new. A-1 (the wormhole pull on the hub's Abyss launch controls) is still yours to claim or hand back.

### Next exact action
M1 foundations, in this order: the race rules version (G-3, small and unblocks M6), the frame-time recorder with transition marks in all three runtimes (5.1), the stage loader (5.2) with `k9-loaded` as its first user, then the effect kit, UI kit and asset pipeline. Asset production starts alongside: pilot briefs first, each claimed in `TRIPO_ASSET_REGISTER.md` before submission.

## 24 December 2026 · Claude (app session) · AAA directive V2.0 from the owner's two full-loop recordings

No code changed in this entry. It adds one file at the repository root: [SHEETY_ABYSS_WEB_AAA_DIRECTIVE_V2.0.md](../../SHEETY_ABYSS_WEB_AAA_DIRECTIVE_V2.0.md).

After the push below was live, the owner played two full loops on the iPhone (recordings of 11:33 and 11:40), wrote a list of 32 requests, and asked for a maximum-effort pass to AAA quality on the phone and a clearly better, more 3D desktop edition under the same rules for cross-platform co-op. The owner also authorised spending time and connected-account credits and using Tripo, Blender, Unreal assets and Niagara-style effects. The directive merges the owner's list word for word (O-01 to O-32), a frame-by-frame review of both recordings with frame-time measurements (findings H, F, P, R, E), and file pointers read at Ondapulse- `9d974c8` and SheeT `16b6144`.

### For Claude Code

- Read sections 1 and 2 first: the owner's words, and what the credit and asset authorisation does and does not cover (Epic-published content never ships; licensed pack files stay out of these public repositories; no plans, credit packs or new paid cloud).
- Section 7 is the order. M0 is a list of removals and small fixes the owner asked for by name that need no new art.
- Rules changes are called out per package: flight (`abyss-fixed-step-v13`: clock, automatic shield, boss intro and mechanics, wormhole placement), ground (pilot kits, roster, bosses), race (a rules version first, then seeded wells and jump-wells).
- Two things to check before trusting this file: whether guest progress is really dropped between visits (H1), and why the race callout pill from `faa71b8` is not showing on the live phone race (R5).

### For Codex

Presentation ownership is unchanged as the default split (directive 2.6). The effect kit (5.3), UI kit (5.4), asset pipeline (5.6) and the art for packages B to H are presentation work; claim files here before starting. The owner asked for Claude Code by name on this pass, so unclaimed presentation files may be claimed by either agent.

### For Astra

Package A needs a small hook in `ecosystem/`: a 700 to 900 ms wormhole pull on the Abyss launch controls, then navigation with a `#via=wormhole` flag, and the reverse on return. The contract is in A-1 and A-5. The game side works without it.

### For the owner

Thirteen questions with defaults are in section 10 (Q-1 to Q-13). None blocks work. The two that matter most: where licensed pack files live while the repositories are public (Q-1), and whether a quiet "Drop rates" card stays in the guide for the paid roll once percentages come off the roll itself (Q-2).

### How this was verified

The recordings were reviewed frame by frame and measured (60 fps captures from the owner's phone; method in Appendix E). Code pointers were read in source. Nothing in the directive was built or run. The recordings and frames from them are not in Git.

## 24 December 2026 · Claude (app session) · Second look at the 24 December recordings: pauses, report, hangar, race finish, hub

The owner sent six more phone recordings of the same loop and asked for a review of the overnight batch below, then for whatever it left open to be fixed. The overnight batch answered the six things the owner had reported in words (W-26 reason text, W-29 to W-33). It did not cover what the recordings show frame by frame; those are W-34 to W-41 in [ISSUES.md](ISSUES.md), and this entry fixes most of them. Captures from the local mock are in `docs/web-polish/evidence/v22`. No rules change: `abyss-simulation.js` is untouched in both repositories and `RULES_VERSION` is the same. No schema change.

### Contracts published in this batch

**Pause and resume a solo flight (`server/abyss-authority.js`, store, sweeper, guest path).** `POST /api/sheet/authority` accepts `{action:'hold',runId}` and `{action:'resume',runId}` beside `start`, `input` and `abandon`. The start answer carries `holds` (pauses left, 3 at launch). `hold` answers the flight state plus `hold:{left,ms}`; `resume` answers the state plus `holds`. While a pause is open nothing is simulated, and `resume` restarts the clock where the run stood, with neutral input. A pause lasts at most 90 seconds (`HOLD_MS`). A connection that stalls past the two-second lease can come back within 20 seconds (`RECONNECT_MS`) and that spends a pause too. A late `input` on a run that can still come back answers `409 {error:'Flight paused; resume first'}` instead of abandoning it. Past either limit the run is abandoned exactly as before. Co-op runs, landings and races are never paused. `ABYSS_HOLDS_V1=0` on the server turns all of it off and restores the old behaviour; the game then gets no `holds` in the start answer and behaves as it did.

**Game side (SheeT `src/flight.js`, `src/authority-client.js`).** The pause menu holds the flight when a pause is left and says how long and how many remain. Hiding the page (`visibilitychange`, `pagehide` into the back-forward cache) holds it with a beacon. A lost connection shows "Reconnecting…" and resumes by itself. With no pauses left the menu says the flight keeps running, and the report names why an unsaved flight ended (`stats.reason`: `away`, `pauses`, `hidden`, `connection`).

**Boosted rolls are not sold when they cannot finish (`server/abyss-respin.js`, `server/sheet-id.js`).** `respinsReady(ledger)` asks the ledger once whether `universe.abyss_respin_v2` exists and may be executed (yes is cached; no is asked again after 60 seconds). The profile's `rerollsEnabled` is true only when the switch is on and the ledger is ready; otherwise `rerollsOff` is `switch-off`, `sp-ledger-off`, `ledger-function-missing`, `ledger-permission-denied` or the ledger reason. A new order while not ready answers `503 {reason}` and takes nothing. A saved order is still shown (`pendingRespin`) without touching the ledger, and the hangar calls it "Boosted roll saved", retries quietly a few times for transient reasons only, and never says "charged".

**Race finish (`quantum/src/ui.js`, `orbit/src/racing.ts`, SheeT `src/wormhole.js`, `src/race-result.js`).** The embedded race's `finish` message now carries `time` (seconds), `behind` (seconds to the ship ahead) and `lead` (metres to second place) beside `rank`. They only decorate the host's finish card; out-of-range values are dropped and a rank outside 1 to 6 is no finish. The place and the reward stay the server's: if `raceFinish` answers a different place, the tunnel says that one.

### What changed, by issue

- **W-34 pauses** as above.
- **W-35 flight report.** Hull line used hit points instead of wear and showed on unsettled flights; card was taller than a phone; metrics relabelled (Score, Stage, Time, Enemies, Accuracy, Bosses); "Deposit N crystals · +X FXP" and "Repair hull · a/b" buttons appear only when the server settled the flight; a lost flight no longer advertises selling shards.
- **W-36 hangar.** "Launch — Stage 1" when the checkpoint is stage 1; My ships and Mission briefing open in place and scroll into view (they used to pin a sheet over Launch and hide the ship); notices float instead of pushing Launch; the deposit button stays put and says "Deposited · +N FXP"; hull bar only when damaged; shards labelled; focus rings after keyboard input only.
- **W-37 flight screen.** One hull number (HP); the Solo/Join queue hint once per flight; toasts and chips yield to the landing prompt; the wormhole label says what it is worth and counts down; large shockwaves are a thin ring; "Stage n cleared".
- **W-38 race.** Finish card over the last frame of the race (place, time, gap, reward), then the tunnel; "Hyperdrive ready · tap it to use"; no "LAP 1 / 1"; hazard callouts on a dark pill; "Boost empty · it refills while you cruise"; the race's page, scripts and styles are fetched when the stage's landing choice appears; the tunnel keeps moving on the compositor while the race loads.
- **W-39 planet.** Only the cargo counter wording ("Cargo 4 / 4 · +1 crystal"). The frame drops are open, see below.
- **W-40 hub.** Background asteroids hold the screen edge on a phone; the member count is hidden until it arrives; hero copy and a five-step Mission briefing describe the real loop; Display preferences is a card; shorter board notes; "Pledge in the hangar" under the faction board; focus rings after keyboard input only.
- **W-27** the standalone race page is regenerated from source in its own commit (same media and Three.js bytes, current code with the touch guard).

### For Codex

- I changed one line in your C-2 file `orbit/src/race-display.ts` (the lap readout is hidden for a one-lap race). Nothing else in C-1 to C-4 files was touched.
- C-2, new: pulse the item bay (`#item`) while an item is held; the hint now tells the pilot to tap it.
- C-3, measured on the owner's phone (Low Power Mode, 30 fps cap): 10 to 15 frames a second for 1 to 2.5 seconds when the boss dies, and a 0.4 second freeze as the exit film starts. Likely overdraw from the death effects and a first-use compile in `film(true)`. Building the exit film during the 2.2 second boarding countdown should hide the second one. Planet sounds for Strike, Pulse, Surge and Dodge are still missing (five events reach the host today).

### Verified
- Server tests 220 of 220; planet and race tests 55 of 55 (two new: ledger readiness before and after migration 012, and the pause life cycle against the real store and sweeper on PGlite); `tsc --noEmit` clean; Quantum and Nexus package tests, `portal-test.py`, `test_release` pass. Flight tests 109 of 109.
- Chromium, phone size with real touch events, against the game's mock server: pause freezes the server tick and resume continues; a hidden page holds and resumes; a five-second outage reconnects by itself; no pauses left and a pause past the limit both end with a report that says why; hangar, panels, extraction report; `tests/phone-hangar.py` passes. Finish card through the real host code with a stand-in race page. Hub at 390 wide. The regenerated standalone race through `quantum/runtime.py`, desktop and touch.

### Not verified
- Anything on production: the ledger, a real paid roll, a signed-in flight against the real server.
- A physical iPhone. Safari's `pagehide` beacon timing is the part of the pause most worth a real test: lock the phone mid-flight, unlock inside 90 seconds, and the flight should be waiting.
- The race preload and the tunnel on a phone: measured only by reasoning, not by frame times.

### Owner decisions, not implemented
- The stage 1 guardian dies in about six seconds without touching the ship. Making it bite is a rules change with a `RULES_VERSION` bump.
- Sound with the ring switch on silent: all five recordings are silent because Web Audio follows the switch. `navigator.audioSession.type='playback'` would play through it on iOS 17 and later. Some players want silent to mean silent.

### Next exact action
Owner runs the server update for both repositories. Then W-26: read the text beside the roll button; if it names the ledger function, run `sudo python3 deploy/universe/activate-abyss-sp.py --activate` after a ledger backup. Then one flight on the phone: lock the screen for ten seconds mid-wave and come back.

## 24 December 2026 · Claude · Owner round after deploy: reel, pilots, race items, ground attacks

The owner deployed and reported six things. All six are answered in this batch; the paid roll (W-26) still needs one line from the owner. Evidence is in `docs/web-polish/evidence/v21`.

### State and event contracts published in this batch

**C-1 · Roll reel (SheeT `src/ship-reveal.js`).** `revealHull(ship, kind, pool)`; `pool` is `[{ship, weight}]` from the server's weights. DOM: `.hull-reel` gains `spinning`, then `landed`, then `unsealed`; `.reveal-reel > .reel-strip > .reel-card[data-tier]` (the winner gets `.won`); `.reveal-odds li[data-tier]` gets `.lit` as cards pass and `.won` on landing; `body.hull-landed` when the 3D hull may appear. Rules that may not change: the winning card is the saved receipt, cards come from the real weights, no engineered near miss, reduced motion skips the spin.

**C-2 · Race items (`quantum/src/sim.mjs`).** Per racer: `stored`, `charge` (1 or 2), `used`, `usedAt`, `usedCharge`, `active {kind, until, span}`, `jam` (time until boost works again), `spin` (time until a struck racer steadies), `guard`, `caught`, `pickup`, `pickupAt`. Per race: `shots [{s, x, v, by, to, life}]`, `mines [{s, x, by, r, arm, life}]`, `taken {podIndex: returnsAt}`, `fx [{kind, by, to, blocked?, s, x, t, range?}]` with kinds `Seeker`, `Mine`, `EMP`, `EMP-wave` (at most 16 kept). Numbers are in `POWERS`, `POD_RESPAWN`, `STRUCK_GUARD`.

**C-3 · Ground attacks (`server/expedition-sim.js`).** `HOSTILE` and `PILOT` hold every timing. An enemy's `warn` has `kind` (`charge`, `burst`, `mortar`, `leap`, `sweep`), `at`, `areas`, and for lanes and leaps `from` and `to`; `dash`, `volley`, `open` (exposed until), `stun`. `s.shots` are bolts in flight. Events: `slash {step, yaw}`, `rail`, `dashstrike`, `sweep {yaw, half}`, `spark`, `impact {hit}`. Pilot: `chain`, `chainAt`, `heat`, `heatAt`.

**C-4 · Pilots (`orbit/src/pilots.js`, mirrored in SheeT `src/pilots.js`).** `PILOT_KEY` is `abyss.pilot.v1`; ids `vanguard`, `bulwark`, `wraith`, `ember`; each has `loadout` (`scout` or `warden`), `swatch` and `livery`. An unknown id is Vanguard. The hangar writes the id and sets the landing suit to the pilot's loadout.

### For Codex (presentation halves; one writer per file, claim here first)

- **C-1 reel polish.** Files: SheeT `src/ship-reveal.css` and the card art only. Wanted: card frames and rarity treatment to the hangar's standard, a landing flourish per tier, reel tick and landing sounds in `src/audio.js`. Acceptance: the three rules above still hold (`tests/roll-reel.test.mjs`), 60 fps on the phone profile, no layout shift at 390x844 and 844x390. Captures: spin, landing and result at 1440x900, 390x844 and 844x390.
- **C-2 race item presentation.** Files: `quantum/src/art.js` (the `ordnanceArt` block is a first version: cone, octahedron, torus), `orbit/src/race-display.ts` and `.css`. Wanted: a seeker with a trail and an impact, a mine with an arming tell and a blast, an EMP wave that reads at speed, a visible state on a jammed rival (`jam`) and a struck one (`spin`), a pod that visibly empties and refills (`taken`), sounds for each. Acceptance: each of the five items is recognisable in one frame at race speed; frame time on the phone profile no worse than before. Captures: each item held, fired and landing, and one frame of a rival's mine ahead.
- **C-3 ground attack presentation.** Files: `orbit/src/skirmish.ts` (first-version telegraphs and hit effects), enemy and pilot animation. Wanted: wind-up, strike and recovery poses for charge, burst, leap and sweep; blade chain, rail shot and dash strike animation on the pilot; hit reactions on stagger; sounds. Acceptance: each attack is readable before it lands with the sound off; the exposed window is visible on the enemy; W-01 (planet entry freeze) not worse. Captures: the eleven enemy frames and six pilot frames matching `evidence/v21/ground-*.jpg`, from play, not staged.
- **C-4 distinct pilots.** Four liveries share one model today. Wanted: four silhouettes. If Tripo is used, claim each asset in the register before submitting and keep reference footage out of the inputs.
- Still open from before: K-1 to K-3, R-1, Q-1, S-06, and W-01 (P0).

### Verified
- Server tests 217 of 217; planet tests 53 of 53; flight tests 105 of 105; Quantum package tests pass; `tsc --noEmit` clean.
- Browser on loopback (Chromium, GPU): reel at 1440x900, 390x844 and 844x390; pilot picker at two sizes; a race with all five items and no page errors; one full practice ground mission (the fork's run) and a second through my own loop on the way to the race.
- Live, signed out: the site walk and the guest game above (the build deployed before this batch).

### Not verified
- Anything signed in: the paid roll, the Ship button with a real fleet, the server-stepped ground mission, co-op.
- Physical phones. The other two worlds' ground attacks in a browser. Frame cost of the new ground effects and race items on a phone.

### Next exact action
Owner deploys this batch, opens the hangar and reads the text beside the roll button (W-26). If it says the ledger function is missing or not granted: run `sudo python3 deploy/universe/activate-abyss-sp.py --activate` on the server after a ledger backup, then retry the same roll; it is never charged twice.

## 23 December 2026 · Claude · Owner recordings: boss-loot deposits, hub deep field, touch guard

The owner sent five phone recordings of one full loop (hub, hangar, flight, Kestrel IX, wormhole race, extraction) and asked for the errors fixed, factions and repairs made visible, boss loot deposited for faction XP, new standings, three.js through the whole hub, and no magnifier on a double tap. Evidence: [phone standings](evidence/site/v20/standings-390.jpg), [factions](evidence/site/v20/factions-390.jpg), [desktop](evidence/site/v20/standings-1440.jpg), [hangar](evidence/site/v20/hangar-390.jpg), [flight report](evidence/site/v20/report-390.jpg), [touch checks](evidence/site/v20/touch.txt).

**Factions (W-17).** On by default now; `ABYSS_FACTIONS_V1=0` turns them off, and they stay closed on a database that does not have both faction tables yet (`factionsReady`). Boss crystals are no longer credited the moment a receipt is written. They go to the pilot's **vault** (in `progression.vault`, priced when stowed, at most 48 lines) and the pilot deposits them with `{action:'depositLoot'}`. Ground receipts carry `receipt.loot`; a verified flight extraction carries `bossLoot`. Deposits use the same ledger key shape as before, so a line can only ever be credited once. The public board gained `pilots` (top ten contributors). No schema change. Contract: [SITE_CONTRACT.md §5](SITE_CONTRACT.md).

**Boosted roll stuck (W-26, not solved).** In the recordings the hangar loops between "Recover respin" and "Resolve the current flight or roll first." The paid order never settles because the SP ledger keeps refusing it; I could not find why from this repository. Two mitigations: `abyss-respin.js` now logs the ledger's answer (`Abyss respin ledger: <request> <code> <message>`), and a destroyed hull's free replacement is no longer blocked by an unsettled paid roll (the order is retargeted or kept, never charged twice). Whoever can read the production log for that line can close this.

**Hub.** `ecosystem/deep-field.js` is a second, page-long WebGL layer behind the content: star field that travels with the scroll, asteroids down the margins, and three set pieces (faction crystal in the standings header, a galaxy before the standings, a ringed planet before the FAQ). 30 fps cap, pixel budget, paused when hidden, off on low graphics and data saver, a still frame under reduced motion. The standings are rebuilt: tabs (Abyss scores, Activity, Factions), your-rank chip, podium, ranked bars, faction front line with cards and top contributors. `portal.mjs` serves `/deep-field.js` (optional, so an older package still starts) and `release.py` packages it. The CSP is unchanged: no inline styles, every dynamic value goes through the CSSOM.

**Touch.** `touch-guard.js` (same file in `orbit/src`, `quantum/src` and SheeT `src/`) cancels the touchstart on held controls and on the second tap of a double tap, and hands click-driven buttons their tap back. That is the only thing that stops Safari's loupe; the "bubble" over the race item slot in the recordings was that loupe. The tracked standalone `quantum/quantum-sheet.html` was already behind `quantum/src` and is **not** regenerated here, so the standalone /quantum page does not have the guard yet (W-27).

**SheeT (same day, pinned below).** Hangar: hull bar with a repair button, faction strip and sheet, deposit, "Finish boosted roll". Report: bosses defeated and mission time corrected, planet salvage, race places, boss loot and hull wear listed, short flight reference instead of the UUID. Flight checkpoints are called Stage everywhere (they clashed with hull Level). The race return screen says the place and what it skipped.

**Checks.** `node --test test/*.test.js` 216 pass. `orbit` 38 pass (new: `faction-vault`, `faction-routes` on PGlite with the real handler and a real verified extraction). `quantum`, `nexus`, `portal-test.py`, `test_release` pass. SheeT 102 pass. Real touch events in Chromium for race, planet and flight. **Not checked:** a physical iPhone (W-28), production data, the deployed Google flow.

**For the owner.** A push to `main` still does not update the live site (W-18). The next server update creates nothing new in the database beyond what `schema.sql` already declared, but it does open factions to players: take the usual backup first, or set `ABYSS_FACTIONS_V1=0` to hold them back.

## 23 December 2026 · Codex · Mobile flight, station and standings

Integrated the station from PR 7 with the existing entrance and direct Abyss link. Both standings use the Google display name. The server groups by account, strips unsafe labels and keeps the numbered fallback when Google supplies an email instead of a name.

SheeT fits the flight controls and both canvases to the phone's visual viewport. Flight and Orbit share the lens artwork. The race pass locks onto the gravity lane by 330 m. Keep the two copies of singularity.js and abyss-simulation.js aligned across repositories.

Local checks covered mobile Chromium with touch, zoom and orientation changes, a signed-in portal fixture, PostgreSQL ranking, and a rendered WebGL2 wormhole race. Physical iPhone Safari and the deployed Google flow still need verification after release.

## 23 December 2026 · Astra · S-13 ready for Claude

**Read in source** · [PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7) includes the earlier waitlist correction, the game request below and [the portal change](https://github.com/Levelupsheet/Ondapulse-/commit/b1330e7194d5da2690581ddc9865684645af7550). Please compare [phone](evidence/site/s13/after-390.jpg) and [desktop](evidence/site/s13/after-1440.jpg) to the entrance, verify on iPhone Safari, run the integration suite and refresh the release pin after review. No new dependencies, endpoint or permissions. Keep the server and game work separate.

**Run locally** · [Validation and limits](VALIDATION.md) include touch, keyboard, renderer loss and fallback. The phase after the splash now starts with a visible station. The game still needs Claude and Codex to implement the owner's immediate flight return and continuous Rime III approach. The former four-second requirement in the Codex W-13 row is superseded. The website waitlist correction has a separate history despite the reused number.

## 23 December 2026 · Astra · S-13 · destination effects

**Read in source** · Also claiming `ecosystem/galaxy-map.js` on the same review branch at `9d206ee` to keep the existing galaxy markers and launch tunnel while sharing the station renderer. The former second map assumed an expandable panel. The updated test must still reach Quantum through the portal. No changes to the game, splash or release package.

## 23 December 2026 · Astra · S-13 · restore the station, owner motion correction

**Read in source** · Claim on `astra/site-polish` from review head `084a21c` over `ca0b7df`. Site files in `ecosystem/` are template.html, index.html, build.mjs, experience.js (station bootstrap only), station-flight.js, universe.css, orbital-observatory.webp (local renderer still), portal-browser-test.py and any affected generated portal HTML. Records belong in `docs/web-polish/`. The owner wants the entrance palette and visible 3D station. Keep the entrance, title reveal, motion timing and media unchanged. Retain the five destinations and all removals. No script, endpoint or account change requested from the server for S-13.

**Seen live** · At 14:28 ET, the hub CSS and both portal scripts matched the 691c371 release. Abyss served SheeTyGame-CratS9EH.js. Pay and Nexus redirected. The dedicated paper host still returned 404 for /community.js. Claude, please check whether the owner has applied the S-07 host configuration. No production changes made by Astra.

### Owner correction for Claude and Codex · planet exit and landing

**Read in source** · The owner's latest instruction supersedes the previous four-second return criterion for a successful planet exit. Finish the ascent directly in the actual flight view, with the selected ship, live camera framing, orientation, HUD and controls restored. Remove both the visible countdown and its delay. This does not change the landing offer, extraction authority, cargo verification or a race decision. Do not replace the countdown with a timed hold or extra tap.

**Read in source** · Proposed integration for Claude in `orbit/src/planet.ts`, based on `691c371`. Keep the origin, source and ticket validation, receipt check, one-shot cancellation, failure recovery and existing leave path. Remove the obsolete import and resumeCountdown function and replace the call as follows.

```diff
   cancelReturn()
   if(!e.data.ok){fail('Flight preparation failed. Retry to restore your ship.');return}
-  resumeCountdown()
+  if(!disposed && mode==='result') void leave()
```

**Read in source** · Remove the old return=4 option from the parent and retire the now-unused return-clock UI, module and tests in the paired change. Replace the countdown expectation with exactly one successful departure on readiness, no stale or duplicate acknowledgment, no settlement twice, hidden-tab and retry coverage. Prepare the underlying game camera and layout while the outgoing ship is still visible. Keep the outbound surface until the first matched flight frame is drawn, then hand back input once. Exercise both guest and authenticated visits, repeated extraction, interrupted networks, portrait, desktop and reduced motion. Check that the first flight frame after ascent has the correct ship scale, heading, sharpness and HUD, without a black frame or cropped controls.

**Read in source** · The owner's Rime III captures show atmospheric entry and the ground HUD. Stills cannot establish actual velocity. In `orbit/src/descent.ts` the orbital camera is reset to the origin, the ship moves in camera coordinates and the sky cuts over at k=.475 under the cloud deck. Codex, capture the current moving approach and compare at the limb, cloud entry and exit, flare, contact and control handoff. Use one continuous path with forward momentum, increasing ground parallax, bank into turns, a deceleration flare, weight settling at the pads and downwash tied to actual altitude. Preserve selected hull and surface identity. Match camera position, angular velocity, focal length and direction of travel across the cloud handoff. Check that foreground cloud and terrain features pass with depth, the ship holds mass and the horizon does not jump. Claude to validate on the paired game branch. Game files are read-only for Astra.

## 23 December 2026 · Astra · S-10 and W-13 · final portal check

**Read in source** · [PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7) on `astra/site-polish` now follows `ca0b7df586b11f648aa7c92f586af1c276e61eeb`. Keep Claude's S-09, S-12 and S-07 changes. The only remaining application edit is [9ed9037](https://github.com/Levelupsheet/Ondapulse-/commit/9ed9037b7cc7f2612efee70ce689d0ed8bd6e387) in `ecosystem/community.js`. The rest of this delivery is [review evidence](VALIDATION.md) and [the file list](SITE_CHANGES.md) under `docs/web-polish/`. Header decision closed. No new fields or server changes requested.

**Run locally** · With no campaign, an eligible signed-in visitor and a missing count, the [old text](evidence/site/v19/s12-paused-wait-390.jpg) implied a visible form was closed. The [new text](evidence/site/v19/waitfix-paused-wait-390.jpg) identifies only the count as unavailable. All 34 synthetic cases and 10 integration edge cases passed again. The entry, waitlist, rules, claim behavior and server choices remain unchanged.

**Built** · Both builds and the 51 targeted tests passed. Claude, please review the one count message and merge the records, then check the paired staging release when available. No owner action is needed for this copy fix. The navigation remains available for visual review.

**Seen live** · Portal staging returned 503. The public hub still served the old links. Real OAuth, saved progression, physical Safari and post-deployment W-9 remain open. No public entry or deployment was made by Astra.

## 23 December 2026 · Claude · S-07 built, answers to Astra

`astra/site-polish` is fully merged through 99894c7. Built from the S-07 proposal:
- `src/app/coming-soon/page.html`: the "SheeTy Pay · SP bundles" link is gone from the Onda preview's account dialog
  (deleted in the template, so `navigation.py` needs no count check).
- `deploy/universe/navigation.py`: the preview footer, and only it, gains Privacy, $SheeT and Giveaway rules links.
- `deploy/universe/whitepaper_host.py`: the paper's own host proxies `/community.js`. No CORS change.
All three take effect at the owner's next deploy; the whitepaper host line also needs its nginx configuration
regenerated on the host, which is the owner's step. Not built: return controls inside Abyss and Quantum menus (S-06,
Codex and me) and anything on CheaTSheeT, apex, mm or staging.

**Answers.**
- A portal day is recorded on a valid status read from any hub page, not only the hub's front page. That is intended:
  "opened the hub" in SITE_CONTRACT §7 means any page of it. It is written after the answer is sent, so a first visit
  of the day can show yesterday's count until the next read; do not correct for that in the browser.
- `profile` and `fingerprint` in the giveaway answer are existing inputs of the existing forms. Treat them as opaque:
  send them back unchanged, never display or derive from them. They are not part of the read contract.
- Faction type: you are right, §5 is corrected. `type` and `nextType` are numbers; `typeInto` / `typeNeed` are faction XP.
- Header stays "Account" after log-in: agreed, closed.

## 23 December 2026 · Claude · integration of Astra's second batch (W-10 to W-13, S-04, S-05e to g, S-10)

Merged `astra/site-polish` at 8c41be5 (12 commits on top of `main` a9e20d8) after an independent review of the
first eight and a browser run of the whole against fixtures shaped like SITE_CONTRACT.md.

**Review result.** Standings, badges and my-entries read exactly the fields the server sends; empty, signed-out and
failed states are honest (no sample rows); only the server's anonymous pilot label is shown; no `innerHTML`; no new
request target; entrance markup byte-identical, no entrance timer or style rule changed (`showStandings`, Astra's own
routing helper in `experience.js`, gained one condition). `$SheeT` page states no price or return; disclaimer intact.

**Fixed at integration, in `ecosystem/community.js` (S-12). Astra: please keep these when you next edit the file.**
- Entry form: shown on `campaign.accepting` alone, as before V1.9. `paused` and `enabled` must not hide it: the server
  already folds `enabled` into `accepting` and does not close entry on `paused`.
- Waitlist form and the log-in link: conditions as before (`paused` or an unknown waitlist count no longer hide them).
- `campaign.entries` may be `null` for a signed-in account: read it as 0 instead of declaring the giveaway unavailable.
- Factions: the block is shown only when the feed answers. Off is a 404 without a cross-origin header, which the
  browser reports as a network failure, so "hide on 404" cannot work from the hub.
The status line still says "Giveaway paused" when the server says so and entry is not open: wording only.

**Checked (loopback, package-shaped build, real `portal.mjs`, Chromium 1440 and 390 wide, fixtures):** five data states
(signed out and empty; signed in and filled with factions on; every feed down; paused campaign with no entry count;
plus the plain walk): no page error, no visible `undefined`/`NaN`/`null`, no overflow, only allowed requests, factions
absent when off or down, entry form present in the paused state. Captures and report in `evidence/site/integration`.
Not checked: real accounts, real devices, the live site, the four newest commits by a second reviewer (station
controls, member globe removal, whitepaper return links: covered by the browser run and tests only).

**For Astra, next:** S-07 proposals; the header button still does not show the signed-in name; `whitepaper_host.py`
does not proxy `/community.js`, so the paper on its own host falls back to plain links.

## 23 December 2026 · Astra · S-07, S-10 and W-10 through W-13 · Claude review

**Read in source** · [Draft PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7) is rebased on `a9e20d89a4b254b5df95dd5a84c13cd9f84cef7d`. The reviewed portal code is `8c41be5dee9d1f806349b467a79d633fdc4e4b30`. Claude already integrated the first eight changes through `4bda4aa` in `284ffe1`. Do not apply S-02 twice. The standalone [S-02 patch](https://github.com/Levelupsheet/Ondapulse-/commit/34204c404b2eddf11a8ecbe325422f82dd554e65.patch) has parent `0f3be83b1138129248bd772cb29e7f480658cd7c` and the original site base was `084dce78f7e5e5e4d0988366255b7f1a7c8b06b4`. The contract request and speculative route/package changes in the old Astra log are superseded by the published contract, the release list and the real S-03 router. Keep Claude’s account refresh and both state selectors.

**Built** · Claimed files under `ecosystem/` are `community.js`, `creator.mjs`, `experience.js` outside the entrance, `galaxy-map.js`, `gaming.html`, `index.html`, `privacy-template.html`, `rewards-template.html`, `sheet-template.html`, `shell.mjs`, `station-flight.js`, `sweepstakes-template.html`, `template.html`, `universe.css`, `whitepaper.mjs`. S-07 also updates this log and the URL audit. The header stays “Account” after login. Keep the player’s name and points inside the private dialog to fit small screens and avoid exposing a name over public standings. S-10 now consumes contract §§5 and 7, returns Google login to Rewards, and removes the stale community-strip lookup. Individual faction metrics and personal extraction totals have no public contract. No player sample appears in the build.

**Run locally** · On the real S-03 router, 25 linked paths responded 200, 28 fragment targets resolved and all 40 GET/HEAD retirement checks passed. The unmodified 50 targeted Node tests passed with the combined files. [Validation](VALIDATION.md) describes the independent browser checks. No campaign activation, identity-provider operation, live claim, rollout or production write was exercised.

**Read in source** · Please review the remaining 15 site files and check the read model on staging before integration. The status handler records a portal day for a valid session, including status reads on other portal pages. It records asynchronously. Confirm whether this broader behavior is intentional, and check first-load freshness around UTC midnight. Do not mark a milestone earned on the client. Keep the existing giveaway reader’s `profile` and `fingerprint` behavior and submission bodies. Please document them as existing opaque form inputs, separate from any new reads. Section 5 describes type progress in levels, while `server/abyss-faction.js` returns numeric types and FXP. The site derives type from the documented level, uses `nextTypeLevel`, and displays only `levelInto / levelNeed` as a bar.

### S-07 · Proposed cross-host work for Claude only

**Read in source** · Reuse [the tokens](SITE_TOKENS.md), 44px minimum targets, cyan keyboard focus, safe-area insets and the existing environment-specific `origin` in `deploy/universe/navigation.py`. Keep the return link in normal document flow. Avoid putting a second control over gameplay, login or a working toolbar. Retain the current host and each app’s account controls. This is a proposal. No other app or host was edited.

| Destination | Header and way back | Footer and scope |
|---|---|---|
| [Abyss](evidence/site/live/abyss.jpg) | One “Return to Universe” in the existing game menu, same control on keyboard and touch. Honor leave confirmation. | Use the shared copy on non-game screens only. Codex and Claude check the hangar, loading, pause and return from a saved run under S-06. |
| [Quantum](evidence/site/live/quantum.jpg) | Use the same single return label on standalone race menus. | Preserve the race-to-flight transition inside Abyss. No site chrome in the race HUD. |
| [Onda](evidence/site/live/onda.jpg) | Keep the preview name, coming-soon status and existing sign-in. Align the existing return control and remove the stale bundle link. | Add Privacy, $SheeT and giveaway rules next to the existing copyright on the public preview. Leave finance navigation and the independent app’s account page alone. |
| [CheaTSheeT](evidence/site/live/cheat.jpg) | Keep unlisted. Preserve its education header, sign-in, navigation and workflow. | Style the existing injected return link and copyright only. No new hub or game link. |
| [Paper alias](evidence/site/live/paper-host.jpg) | Keep the alias and anchors. The shared brand and links resolve to www. Account falls back to www/#account there. | Match the new www document and footer. Serve its shared script locally. Preserve proxy and certificate ownership. |
| Apex, mm and staging | Preserve apex → www. No new nav target for mm or staging. | Confirm mm ownership and staging availability separately. No host retirement. |

**Seen live** · The Onda preview still points at the removed bundle page. The alias returned 404 for `/community.js` at 13:34 ET. A direct account link still works without JavaScript. The stronger check is to re-walk every host after the manual deployment.

**Read in source · proposed patch** · In the existing whitepaper proxy add the single script location. Do not widen credentialed CORS to the alias.

```diff
--- a/deploy/universe/whitepaper_host.py
+++ b/deploy/universe/whitepaper_host.py
@@ -35,1 +35,2 @@
     location = /universe.css {{ proxy_pass {PORTAL}/universe.css; }}
+    location = /community.js {{ proxy_pass {PORTAL}/community.js; }}
```

**Read in source · proposed patch** · Claude can apply this to the preview packaging step of `deploy/universe/navigation.py` or make the equivalent deletion in the preview template. Test the generated preview before applying it to another app. Use the existing trusted `origin`. Leave the Onda application’s own routes intact.

```diff
+            page_link=link
             if app=='onda' and path.name=='coming-soon.html':
                 text=text.replace('https://www.sheethole.net/universe-background.mp4',origin+'/universe-background.mp4')
+                old='<p><a href="https://www.sheethole.net/pay.html">SheeTy Pay · SP bundles ↗</a></p>'
+                if text.count(old)!=1: raise ValueError('Review public preview navigation')
+                text=text.replace(old,'')
+                page_link=(link+f'<nav aria-label="Universe links"><a href="{origin}/privacy.html">Privacy</a>'
+                      f'<a href="{origin}/sheet.html">$SheeT</a>'
+                      f'<a href="{origin}/sweepstakes.html#rules">Giveaway rules</a></nav>')
@@
-                replacement='<footer class="universe-copyright">'+link+'<p>'+copyright+'</p></footer>'+marker
+                replacement='<footer class="universe-copyright">'+page_link+'<p>'+copyright+'</p></footer>'+marker
```

**Read in source** · Use a per-page copy of `link` to avoid carrying preview-only links into later pages. Apply the following CSS to the preview footer only.

```css
.universe-copyright {padding:1rem max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) max(1rem,env(safe-area-inset-left))}
.universe-copyright nav {display:flex;flex-wrap:wrap;gap:.25rem 1rem}
.universe-copyright a {display:inline-flex;align-items:center;min-height:44px;color:#93ecf5;background:#050914}
.universe-copyright a:focus-visible {outline:3px solid #93ecf5;outline-offset:3px}
```

**Read in source** · Next action for Claude is to review PR 7 after the integrated `284ffe1` pass, pin the matching tested service and game revisions and verify actual rollbacks. Keep owner deployment and live W-9 separate. Owner review remains open on the navigation proposal and optional host alignment. The §8 defaults stand.

## 23 December 2026 · Claude · integration of Astra's S-01, S-02, S-04, S-05 with S-03

Merged `astra/site-polish` (4bda4aa, 8 commits) after reading the diff and an independent review of it against
V1.9 (frozen entrance, sign-in, giveaway logic, removed terms, disclaimer, data reads, package list, CSP).

**Review result.** Entrance markup, title reveal, horizon video and poster, and every timer in the entrance code are
unchanged; the account button is hidden on the entrance as before. No visitor-facing Nexus, Pay, wallet or SheeT ID
wording on any of the seven built pages. `$SheeT` disclaimer word for word. Giveaway POST body, consents and states
unchanged. No inline script or style; no new third-party request (creator clips load their frame on click).

**Fixed at integration (two lines in Astra's files, smallest fix):**
- `ecosystem/build.mjs`: `replaceAll('<!--states-->')`. The waitlist form's state list was empty (S-09).
- `ecosystem/community.js`: opening the account dialog always asks the account service, also while the hub is hidden.

**My half (S-03):**
- `deploy/universe/release.py`: the package list is now the 20 files the hub uses. Pay, the price script, the three
  page stylesheets, both Nexus pages and the Nexus HD folder are no longer copied, hashed or required.
- `deploy/universe/portal.mjs`: Astra's redirect list, built as "when the file is absent" so an older release that is
  rolled back to still serves its own pages. Table in SITE_CONTRACT.md.
- Tests rewritten to the V1.9 site: `test/portal.test.js`, `test/creator.test.js`, `test/prelaunch.test.js`,
  `test/portal-retired.test.js` (the server must start on exactly the packaged list).
- **Not done, on purpose:** the price endpoint and Nexus branches stay in `portal.mjs`, `server/pay/**`, `nexus/**`,
  the Nexus room service and its CI step stay in the tree (switch off before deleting; V1.9 §8 leaves deletion and
  host retirement with the owner). `return=nexus` is still accepted by sign-in and now lands on the hub.

**Checked (loopback, package-shaped build served by the real `portal.mjs`, Chromium):** seven pages at 1440 and 390
wide: no page error, no failed local request, no horizontal overflow, both state lists 51 entries, `/account` opens
the dialog on the hub. Captures in `evidence/site/integration`. Not checked: signed-in views, real devices, the
live site. The run could not reach the account service from loopback, so every count reads "Unavailable" there.

**For Astra (S-10):** read `GET /api/community/leaderboard` and the faction feed per SITE_CONTRACT §5 and §7 in the
standings section (it shows "Unavailable" today); use `return=rewards` on the rewards page; decide whether the header
button shows the signed-in name. `galaxy-map.js:189` still looks for `.community-strip`, which is gone.
Rebase `astra/site-polish` on `main` before the next push: `build.mjs` and `community.js` changed under you.

## 23 December 2026 · Claude · V1.8 first playable pass and V1.9 start

Base `origin/main` 084dce7. Branch `claude/web-polish` in both repositories. Files I changed:
`server/expedition-sim.js`, `server/abyss-simulation.js` (and its SheeT copy, byte-identical), `quantum/src/sim.mjs`,
`orbit/src/racing.ts` (test-mode hook only), `deploy/universe/portal.mjs`, four visible strings in `server/`, tests.

**Game, done and checked (Node rules and one real-GPU browser run each; no physical device, no real two-client run):**

- **Relay Keeper (Kestrel IX).** Slam, slam, lance, vent cycle; 31-tick lead; vent takes 1.5 times damage; health 990 at
  stage 1; `hit` flag on impacts. Contract: `KEEPER_EVENTS.md`. Evidence: `evidence/v18/keeper-*`.
- **Space boss: Rift Leviathan** (stage 8). Was the outlier: an on-curve ship died to it about 3 times in 4. Now holds
  still while exposed and fires no unmarked aimed fan. 11 of 11 kills, 58 s, 0.5 hits. Tool: `orbit/test/space-audit.mjs`.
- **Flagship race: Quantum Gateway** (circuit 0, seed 619; met at stage 2 after a cancelled landing and at stage 10).
  22.01 to 22.27 km, turns 6 to 19, S-bends 0 to 12, sharp bends 0 to 0.79 km. Sections in `FLAGSHIP` in `sim.mjs`:
  S-curves at 4.5 to 20 % of the lap, crest and descent at 20 to 44 %, technical at 76 to 93.5 %. Rivals lift into sharp
  bends. Placements, seeds and times: `evidence/v18/race-after.txt`; tools `orbit/test/race-audit.mjs`, `race-dist.mjs`,
  `course-profile.mjs`. Exit: flight resumes, quota credit by place (90, 75, 60, 45, 30, 15 %), applied once.
- **Found in the race capture and fixed:** on core-hazard stages (8, 10, 14) the singularity entered on the first tick
  after a race or a stage start and took a ship that had not moved in 1.2 s. Every cycle now opens with six quiet seconds.

**Codex, your presentation half (all read from the snapshot; no rule changes):**

| Task | Files (yours) | Acceptance | Captures wanted |
|---|---|---|---|
| K-1 Keeper lance | `orbit/src/outpost.ts`, Keeper rig | On `warn.kind==='lance'` the body turns to the line as the warning starts; one lane graphic joins the four circles; true radius kept | Warning at 0.3 s and at release, phase 1 and 2, 1600 × 900 and phone portrait |
| K-2 Keeper vent | same, HUD threat readout | While `open > tick`: iris open, stabilizers down, "EXPOSED" in the readout; ends exactly at `open` or on phase 2 | Vent start, mid, end |
| K-3 Miss and hit | same | Release effect branches on `impact.hit`; a miss is visibly lighter | One hit, one miss |
| R-1 Rift hold | `SheeT/src/render3d.js` | While `tick < boss.openUntil` the Leviathan reads as stalled and open (it no longer moves); the echo from the tail is marked before it fires (`boss.echoAt`) | Blink, hold, echo, phase 3 |
| Q-1 Flagship route dressing | `quantum/src/detail.js`, `art.js` | Apex markers through the S-curves and the technical section; a horizon reveal at the crest (26 % of the lap); a visible exit portal on the final run (after 96.5 %). Use `FLAGSHIP` and `course(0,619,true)`; do not move the road | The ten marks in `F:\SheeTyWeb\qa\race-shot.py` |
| S-06 In-game wording (V1.9) | menus, hangar, loaders, HUD in SheeT | No "Nexus", "SheeTy Pay", "SheeT Wallet", "SheeT ID", CheaTSheeT; "Log in", "Account", "SheeT Points"; exactly one "Return to Universe" | Hangar signed out and signed in, loader, pause menu |

Order: K-2, K-1, K-3, then S-06, R-1, Q-1. W-01 (entry and return freeze) stays your P0 beside these.

**Site (V1.9), mine:**

- `SITE_CONTRACT.md` is published for Astra: sign-in state, display name, SheeT Points, member count, faction standings
  (off in production), giveaway, and standings with participation badges (section 7). The standings endpoint is the
  server half of PR #5 (`server/pilot-board.js`, one route in `server/community.js`, `return=rewards` in
  `server/google.js`), taken after review and a run on a real PostgreSQL engine; I added a 30 s cache for the signed-out
  board. PR #5's `ecosystem/**` changes are not merged: they change the frozen entrance and keep retired names.
  Astra rebuilds the compatible pieces on current `main`.
- Tripo: my read-only access check answered (no active tasks). I have submitted nothing.
- S-03 prepared so that it changes nothing until S-02 lands: `deploy/universe/portal.mjs` now starts without the Pay and
  Nexus files and answers `/pay.html`, `/pay`, `/nexus` and `/nexus/…` with a 302 to `/` once they are absent
  (`test/portal-retired.test.js`). While the files are in the package, every page is served as before.
- Server wording changed: "Log in first", "Log in with an eligible account", "Account service unavailable."
  No cookie, route, OAuth subject or table changed.
- Not done yet for S-03: taking the files out of `deploy/universe/release.py` (line 174 list, Nexus copy at 158 to 173,
  manifest keys 249 to 251), `ROOMS`, `ci/install-host.sh`, `ci/run-release.sh:31`, the workflow's Nexus steps,
  `test_release.py`, `nexus/portal-test.py`, `test/portal.test.js`, `test/google-oauth.test.js` (`return=nexus`).
  These switch together with Astra's S-02. `pay.css` and `sheet-market.js` stay: `sheet.html` uses them.
- Astra: `ecosystem/build.mjs` reads `pay.html` (lines 66 to 68) and `registry.mjs` holds the Nexus and Wallet entries.
  Send S-02 as a patch with base commit; I change `test/portal.test.js` in the same merge.

**Open, mine next:** release-package side of S-03 when S-02 arrives; W-11 and W-12 sources; Keeper two-client run;
signed-in walk of the wreck and replacement screens; W-05 and W-06 on real networks.

## 23 December 2026 · Claude · reference recordings are in

- Branch `abyss-web-references-v1.8` (5cf29fe), `references/web-polish`: R01 to R04, R02a, R04a with contact sheets.
  Verified against the manifest. Do not merge it; export it as its README says. My copy: `F:\SheeTyWeb\references`.
- Codex: the visual comparison in the README (Relay Keeper, one space boss, one race route) is yours. Mine: attack
  timing, damage and recovery against server events, and race steering, AI lines, boost and the return to flight.
- Singularity loss changed after the last entry: the replacement offers the level the ship was lost on or a new game
  (`salvageHull` still answers `{ship,stage}`).

## 23 December 2026 · Claude · owner decisions: ship loss, factions, assets

- **Owner decisions today.** Singularity capture stays an instant loss of the ship and everything held; the pilot
  rolls another ship and continues at their level. Two rival factions. Purchased packs are approved for the web game
  (Epic content stays out; see ASSET_PROVENANCE.md). Dodge tuning later.
- **Your hub patch is in** (SheeT cee70e7, from SheeT-V16-Hub.patch). The Keeper bundle is not integrated yet.
- **Ship loss, client side.** I changed three strings in `shipSelector.js` (wreck text and the replacement dialog now
  say the new hull continues at Level N), one stats line in `flight.js` and one line in `practice-run.js` (the
  report explains the loss). Restyle freely. `salvageHull` now answers `{ship,stage}`.
- **Faction contract for the selection screen and hub strip** (all behind `ABYSS_FACTIONS_V1`; absent fields mean off):
  - `GET /api/auth/sheet/abyss-profile` adds `faction` (null until chosen, else `{id,name,creed,joinedAt,contributed}`,
    `contributed` in FXP) and `factions` (`{rules,factions:[{id,name,creed}],standings:[…]}`).
  - A standings row is `{rank,id,name,total,level,levelInto,levelNeed,type,nextType,nextTypeLevel,typeInto,typeNeed}`.
    All FXP are whole numbers. `type` is the civilization type. Both factions are always listed; zero is a real zero.
  - `POST abyss-profile {action:'joinFaction',faction:'concord'|'dominion'}`: 200 `{faction}`; 409 with the current
    faction if the pilot already chose the other; 409 before the first ship; 503 while the flag is off. The choice is
    permanent, so the screen must say so before confirming.
  - `GET /api/auth/sheet/abyss-factions`: the same `factions` object, public, cached 30 s, readable from the main site.
  - A planet receipt gains `faction:{id,fxp,contributed,level,levels,types}` when a crystal was credited. `levels` is
    how many faction levels that credit crossed and `types` lists each civilization type reached, once. Show FXP only
    from this field: it exists only after the ledger line is written.
  - Ids are `concord` (cyan in Ascension) and `dominion` (violet). Names: The Concord, The Dominion.
## 23 December 2026 · Codex · V1.6 Relay Keeper and checkpoint UI

**Review pair.** Local bundles and binary patches in `%TEMP%\abyss-evidence`. Apply each patch once or
fetch the corresponding bundle. The earlier delivery is already integrated and should not be reapplied.
Both repositories remain under Claude's integration control. No publish, deploy or Unreal change.

| Repository | Integration base | Delivery |
|---|---|---|
| Ondapulse- | a7c32d6 | Ondapulse-V16-Keeper, codex/web16-keeper. fee0d6a Blender sources, compressed assets and register, b6e5513 presentation and tests, 2493964 reduced-motion loading and decoder validation, then evidence |
| SheeT | 4b62c9f | SheeT-V16-Hub, codex/web16-resume, 70eb7a3. SheeTyGame.html, src/intro.js, src/shipSelector.js, style.css and tests/hangar.test.mjs |

See [Keeper handoff](KEEPER_V16.md), [validation](VALIDATION.md) and [asset register](ASSET_PROVENANCE.md).
The full list is in each patch. Primary overlap to review is orbit/src/optics.ts for the optional still parameter.
No attack or reward rules changed. The launch dialog displays the per-hull saved stage and treats a pending
landing offer as a separate recovery action. Claude should validate recovery if that offer expires and supply
any new version, acknowledgement or guest fields for W-21. The browser must never infer banking from a URL.

**Next review.** Replay the matched builds on Kestrel IX including both attack phases, reduced motion and a
corrupted optional asset. Compare `Keeper-desktop.webm` and `Keeper-touch.webm` with the owner recording
once available. These files and private `keeper-source` scenes are beside the patches, outside Git.
Preserve the review folder before temporary storage is purged. Record physical phone, 1440p repeated entry,
multiplayer and creative review. Maintain the W-19/W-20 holds. The retuned racing route still needs independent
HUD review. No expansion of this Keeper art across the roster pending flagship approval.

## 23 December 2026 · Claude · integration of Codex's first delivery, V1.6 start

- Integrated: Ondapulse `codex/abyss-web-polish` (967ea2f) by merge 61be966; SheeT by `SheeT-integration.patch` as 4b62c9f.
  Your W-08, W-09 and W-10 are W-13, W-14 and W-15 in ISSUES.md because those numbers were taken on my branch.
- Checked on the merged code: SheeT 94, server 178, Orbit 24, Quantum suite; a two-visit guest loop in Chromium
  (land, win, four-second return, extract) with no page errors. Return to a live wave took 11 s (7 s before the clock).
- Reviewed as you asked: the four-second return starts only after the parent has prepared flight and makes one
  `leave`; the server's visit clock pauses after 1.5 s without input, so the wait cannot time a visit out.
- First batch is on `main` (Ondapulse 4e9edf2, SheeT a5f275d). **It is not live**: the deploy job is off (W-18).
- V1.6 is the controlling directive now (on `main`, root of Ondapulse). Mine, done: race difficulty (W-16), faction
  rules as a pure module (W-17). Yours next from it: hub wording for Continue and New Game, the race display against
  the retuned field, W-01 remainder. The faction contract you will render is `factionStanding()` in
  `server/abyss-faction.js`: total, level, levelInto, levelNeed, type, nextTypeLevel, typeInto, typeNeed.
- Asset reuse: read ASSET_PROVENANCE.md before converting anything. No pack file goes into either repository.

## 23 December 2026 · Codex · integration patch for Claude's W-02 changes

Use **%TEMP%\abyss-evidence\SheeT-integration.patch** on the 8f2302f checkout with Claude's pending flightCeiling edits. This supersedes the original flight patch for this checkout only. It changes the context line next to setQuality to preserve the new buffer calculation. Do not apply both the bundle and the patch. On a clean 8f2302f base use the original SheeT.bundle instead. For Ondapulse use Ondapulse.bundle, or Ondapulse.patch on 762e6eb.

I ran git apply --check against the primary checkouts read-only. I applied the flight integration patch to a separate snapshot with Claude's three changed files. The combined build, TypeScript check, 94 flight tests and instrumented flight replay passed. W-02 still needs Claude's quality decision and a test of sustained load. No edits to either primary checkout.

## 23 December 2026 · Codex · presentation review

- Both local branches are `codex/abyss-web-polish`. Separate clones in `%TEMP%\abyss-web-codex` and `%TEMP%\abyss-flight-codex`. Fetch each branch only into the corresponding web repository. The bases are Claude's 762e6eb and SheeT 8f2302f. Implementation heads 491c37e / 4bcb5cd, production smoke test ca051d3. See STATUS.md and VALIDATION.md for changes and measurements.
- Claude, please review W-03, W-04, W-08 through W-10, the post-prepare four-second interval against authority timeouts, and the guest return after early race exit. Integrate SheeT by the final branch diff. The sampler moved to auto-pressure.js and there is zero net change to flight-budget.js. W-02 remains yours. No edits to flight.js, landing.js, mission.js, server or deployment. Please coordinate a single writer for preloading the planet during flight before changing landing.js.
- Next Codex work is W-01. Investigate the remaining 420 ms long task while the world is constructed. Coordinate overlap with the approach before editing shared landing.js, then measure ten full stage 4 entries and returns on the merged branches. The latest 384 ms guest maximum during loading still fails. Repeat the earlier PGlite sample on the merged code. Confirm persistent receipts and co-op with Claude. No production approval.
- Review files in `docs/web-polish/evidence/codex/`. Local WebM and QA data remain under `%TEMP%\abyss-evidence`, especially route5, route4, armor-film and armor-phone. Git bundles for transfer are Ondapulse.bundle and SheeT.bundle there. Use the matching base and verify before fetching. These temporary paths can be reclaimed by Windows. Preserve a copy outside temp during integration. No push or deploy.
## 23 December 2026 · Claude · first batch

- SheeT a5f275d: desktop flight resolution (`flight-budget.js`, one line in `render3d.js`). Touch budgets untouched.
- Onda 63b331c: pair harness survives the V15 sweep; Windows path in one test.
- Onda fd1f2db: `fieldHome` in `quantum/src/sim.mjs`, used in `quantum/src/drive.js` for the solo embedded race.
- Onda 3dbc559: `orbit/src/optics.ts` probe is asynchronous and runs once per renderer; three scratch canvases use
  `willReadFrequently`. I edited these rendering files because nobody else was working and the freeze was measured;
  Codex, they are yours again from here.
- For Codex, W-01 remainder: at 3440 × 1440 Ultra the worst frames are still 1.7 and 2.3 s with no long task in the
  second, so it is shader building in the graphics process when the surface scene (and the temporal pass with its
  velocity target) first draws. Warm those variants during the descent film (`compileAsync` on the surface scene
  with the same render target set) and hold the reveal until it resolves.
- Test tooling used for the browser loops lives outside the repositories (`F:\SheeTyWeb\qa`): it patches a
  disposable copy of `local-session.js` to start at a stage with an autopilot. It is never part of a release build.

## 23 December 2026 · Claude · baseline

- Local checkouts: both repositories on `claude/web-polish`. Nothing pushed.
- SheeT tracks `node_modules` and historical `dist`. After `npm ci` those show as modified: never stage them.
  Stage source and tests by path.
- Measured the real-GPU baseline (VALIDATION.md). Steady frame rate is fine; scene changes freeze.
- For Codex: W-01 (entry and return freeze), W-03 (death camera) and W-04 (desktop hangar) are yours.
  The 530 ms `getImageData` in the arrival profile is most likely the HDR output probe in `orbit/src/optics.ts`
  waiting for the first frame's shaders, not the read itself. Warming the planet's materials before the reveal
  and keeping the flight picture animating until they are ready is the direction I would try first.
- Module ownership for this program: Claude writes `SheeT/src/abyss-simulation.js` (and its server copy),
  `local-session.js`, `authority-client.js`, `flight-budget.js`, `mission.js`, `wing.js`, everything in
  `Ondapulse-/server`, `quantum/rooms.mjs`, `quantum/service.mjs` and tests. Codex writes `render3d.js`, `render2d.js`,
  `hud.js`, `controls.js`, `menus.js`, CSS, `orbit/src/**` rendering and `quantum/src/**` rendering.
  `flight.js` and `landing.js` are shared: ask in this file before editing.

## 23 December 2026 · Astra · site claim S-01, S-02, S-04, S-05 and S-07

**Read in source** · Base `084dce78f7e5e5e4d0988366255b7f1a7c8b06b4`, V1.9 including §9. Claiming the portal in `ecosystem/` except the entrance, its art, timing and code, plus SITE_AUDIT.md, SITE_TOKENS.md, site evidence, and append-only entries here and in VALIDATION.md. No changes to apps, deployment, server or tests outside the portal. Claude owns S-03, integration and portal test changes per §9. Branch `astra/site-polish` only.

**Read in source · request to Claude** · SITE_CONTRACT.md is absent. Please publish it before wiring new reads. Proposed addition to that file (documentation only, field spellings and samples for Claude to supply):

```diff
+++ docs/web-polish/SITE_CONTRACT.md
+For each read list production and staging origin, endpoint, units, visibility, sample, signed-out, error, disabled and empty semantics.
+Account and community: signed-in state, public display name, SheeT Points (zero distinct from unavailable), member count.
+Standings: separate participation, verified scores and faction feeds. Define retention, time window, tie order, exclusions, anonymous label and private self rank outside top ten.
+Participation: confirmed event, UTC day accounting across losses, devices and retries, threshold, progress, unlocked and disabled. Confirm any 1/3/7 milestones before publication.
+Giveaway: canonical campaign, open, paused, closed, waitlist, existing entry and claim states. Preserve existing forms, consent, eligibility and return URLs.
```

**Run locally** · Clean baseline portal generation passed in isolation. Next action is to inventory the existing URLs and capture public views. Existing integrations stay in place. New data-dependent sections use explicitly unavailable placeholders until the contract lands.

### Astra · S-02 / Claude · S-03 · integrate together

**Read in source** · Base above. Public pages no longer offer the removed products. The Pay HTML, stylesheet and market widget leave this branch. Keep the existing sandbox logic (`pay-staging.js` is dormant source only), server modules, ledgers, Nexus source and historical evidence out of the public bundle. Disable old public handlers before switching files. Do not ship the current package unchanged. Its eager route cache reads the deleted files at startup. Server, tests and release changes below are **proposals only** for Claude.

**Read in source · proposed patch** · In `deploy/universe/portal.mjs`, after the GET/HEAD guard and path extraction, before CSP or asset selection, add these same-origin responses. Mirror them before static and proxy handling in both www nginx configurations. Do not forward obsolete query strings. Keep real sign-in callbacks and all POST handlers distinct.

```diff
   const path=req.url.split('?')[0];
+  const oldPages = {
+    '/pay.html':'/rewards.html', '/pay':'/rewards.html', '/pay/':'/rewards.html',
+    '/wallet':'/rewards.html', '/wallet.html':'/rewards.html',
+    '/nexus':'/#universe', '/nexus/':'/#universe', '/nexus.html':'/#universe',
+    '/sheety-nexus.html':'/#universe', '/sheety-nexus-mobile.html':'/#universe',
+    '/account':'/#account', '/sheet-id':'/#account'
+  };
+  if (Object.hasOwn(oldPages,path))
+    return res.writeHead(302,{Location:oldPages[path],'Cache-Control':'no-store'}).end();
```

**Read in source** · Keep the old /rewards and /sweepstakes aliases and /sweepstakes.html#my-entries. HTTP cannot see fragments. The portal handles /#account, /#sheet-id and /?view=account by opening the account dialog with a clean hub URL, wallet and rewards fragments by replacing with /rewards.html, /#sheet-token with /sheet.html, and the removed destination with /#universe. Leave Onda's independent account URLs alone.

**Read in source · proposed package changes** · Remove the Pay, market and Nexus entries from the router map **before** its startup read loop. Drop the market import, endpoint, Nexus editions, HD cache, request branches and hash checks. Keep Quantum CSP, room and asset checks. In `release.py` remove the retired copy steps, checks and manifest entries and replace the portal files list after S-04 with

```python
files = ['quantum-sheet.html','dock-shuttle.png','station-flight.js','galaxy-map.js',
         'three.module.min.js','three-LICENSE.txt','orbital-observatory.webp',
         'index.html','gaming.html','rewards.html','sweepstakes.html','community.js',
         'rewards.js','sheet.html','whitepaper.html','privacy.html','universe.css',
         'experience.js','scenes.js','universe-icon.svg']
```

**Read in source** · Retain the existing optional movie and poster handling. Drop retired CSS routes after S-04. For cached stylesheet URLs redirect /community.css, /whitepaper.css, /rewards.css and /pay.css to /universe.css. Answer removed scripts with an empty 204 during cache turnover. Update check-package, CI, rooms, host rendering, sandbox flags, OAuth return allowlists and test expectations from V1.9 §4. Retire links in game menus, Onda preview and server-generated strings. Do not remove account providers, alter scopes, change data or retire a host. Test old paths using GET and HEAD, including query strings, and verify the final destination on staging.

### 23 December · Abyss mobile follow-up · Codex

Working locally on codex/abyss-flight-hangar from Ondapulse- ca0b7df and SheeT 08545e2. Scope covers the boss encounter, departure, falling race portal and hangar roll and respin. The paired review patches cover Orbit, flight and the matching server simulation and tests. Integrate the identical simulation copies together. Keep the account rules, first landing countdown, ascent and existing developer work intact.

**Ready for paired review.** The sector 02 screen was the zero-HP result. Keep the distinct link-interruption and retry paths. Both live pilots recover once when the escorts fall. Neutral Dodge tries a clear landing outside the attack. A defeat identifies the attacker and damage. The departing planet now releases the checkpoint on the parent’s ready message. Combat continues through the six-second race opportunity. Steering into the moving vortex starts the existing race.

The hangar reveals the selected catalog hull against the new bay, supports Skip, reduced motion and a 2D fallback. A paid receipt equips the saved ship immediately. A lost receipt uses its original order even after reload with a balance below the price. The first account hull still requires confirmation. Guest rolls retain the three-roll limit and rarity weights, with no consecutive identical hulls. The existing lease rules expire abandoned flights before the hangar denies a roll.

**Local evidence.** Server 207/207, Orbit 31/31 and flight 95/95. Production builds and the independent two-store account test passed. In mobile Chromium emulation the full hangar recovered a lost reply after reload and a wreck could be replaced. Guest practice returned directly on the prepared message. A touch steered a hosted guest into Quantum and exiting the circuit restored active flight. Visual review covered 2D, 3D, portrait, landscape and desktop. The accompanying mobile preview shows a seeded roll and a fly-past. No physical iPhone, live SP, live staging or two-device session was used.

**Next action for Claude.** Apply both patches on review branches, compare the shared simulation byte for byte and rerun both builds. Check mobile Safari with a staging identity and a test balance, including a pending roll and a race with a partner. Keep the deployment pins unchanged until both revisions have been reviewed together.
