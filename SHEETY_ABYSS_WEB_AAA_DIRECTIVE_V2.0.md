# SheeTy Abyss Web · AAA directive V2.0

**One loop, built to the standard of a shipped game, on phone and on desktop**

24 December 2026 · for Claude Code (lead developer and only integrator), with Codex CLI on presentation · SheeTy Studio

The owner played two full loops of the live game on an iPhone on 24 December (screen recordings of 11:33 and 11:40), wrote down what is wrong, and asked for a maximum-effort pass to bring every part of the game to AAA quality, plus a desktop edition that looks and plays clearly better than the phone. This file is that brief. It merges three things:

1. the owner's list, word for word ([section 1](#1-the-owners-requests-in-the-owners-words));
2. a frame-by-frame review of both recordings with frame-time measurements ([section 3](#3-what-the-recordings-show));
3. a read of the code as it stands at Ondapulse- `9d974c8` and SheeT `16b6144`, so each request points at the files that implement it today.

**How this relates to V1.9.** [SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md](SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md) still governs who does what, the website, gates, records and release. Its own first page says the owner's latest explicit decisions take priority, and these are newer. Where the two differ, this file wins. The differences are listed in [section 2.6](#26-what-this-file-changes-in-v19) so nobody has to find them by accident.

**How to read it.** Sections 1 to 5 are context you need once. Section 6 is the work, one package per part of the game, each with the owner's words, what the recordings show, where it lives in code today, what to build, and how to tell it is done. Section 7 is the order. Sections 8 to 11 are verification, records, open decisions and limits.

| Start here | |
|---|---|
| Context | [1. Owner's requests](#1-the-owners-requests-in-the-owners-words) · [2. Authority, budget, limits](#2-authority-budget-and-limits) · [3. Recordings](#3-what-the-recordings-show) · [4. What AAA means here](#4-what-aaa-means-here) · [5. Foundations](#5-foundations-shared-by-every-package) |
| The work | [A. Entry](#a--entry-universe--wormhole--station-hub) · [B. Station hub](#b--station-hub-the-main-game-screen) · [C. Pilots](#c--pilots-four-kits) · [D. Space combat](#d--space-combat) · [E. Landing](#e--landing-and-leaving) · [F. Ground combat](#f--ground-combat) · [G. Wormhole race](#g--wormhole-racing) · [H. Extraction and report](#h--extraction-and-the-flight-report) · [I. Guests and factions](#i--guests-and-factions) · [J. Desktop edition](#j--the-desktop-edition) · [K. Audio](#k--audio) · [L. Performance and loading](#l--performance-and-loading) |
| Running it | [7. Order of work](#7-order-of-work) · [8. Verification](#8-verification-and-evidence) · [9. Records](#9-records) · [10. Decisions for the owner](#10-decisions-waiting-for-the-owner) · [11. Limits](#11-what-not-to-do) · [Appendices](#appendix-a--the-two-recordings-minute-by-minute) |

---

## 0. The goal in one paragraph

A player who opens the Abyss from the Universe should believe within ten seconds that this is a real game: they are pulled through a wormhole into a living station, pick a side, pick a pilot with a weapon and powers of their own, and watch a ship arrive that they want to fly. From there every minute is either play or a short directed shot that hides loading: a guardian that arrives like a threat and has to be out-thought, a dive through the clouds with no cut and no loading card, a ground fight with bodies, weapons and powers instead of circles on the floor, a race with a start, hazards worth fearing and a finish you see, and a results screen that feels like a reward. Nothing freezes, nothing flashes a placeholder, nothing shows developer text. On a desktop the same game, under the same rules, uses the bigger screen and the stronger GPU to look like a 3D game.

**Done** means the owner replays the loop on the phone and on a desktop and cannot find any item from section 1, and the numbers in [package L](#l--performance-and-loading) hold.

---

## 1. The owner's requests, in the owner's words

These are the requirements. Everything else in this file is there to help you meet them. IDs are used throughout.

> "the videos attached is played via iPhone. Desktop gameplay, screen size, visuals, etc should be alot better than mobile."

**Updates for mobile**

| ID | Owner, 24 December 2026 |
|---|---|
| O-01 | "keep top down view the way it is for space combat and ground combat." |
| O-02 | "starting out, the main game screen needs a face lift. This should immediately give gamer vibes and needs more VFX, three.js, WebGL." |
| O-03 | "Loading SheeTy Abyss should have an intro cinematic pulling the user into a wormhole from the universe screen. Coming out of the wormhole, load the space station hub assets during wormhole cinematics before opening to the hub screen." |
| O-04 | "I can select a pilot and roll for a ship but i cant select a faction. It should be Choose faction, choose pilot, then roll for a ship." |
| O-05 | "'Stage 1 banked sign in here within 30 days to keep progress' should be removed since theres already a 'sign in to save progress'" |
| O-06 | "flight manual and mission briefing needs to be cleaned up" |
| O-07 | "Rolling for a ship should look more professional and remove the percentages." |
| O-08 | "Each pilot should have different abilities, spells, and weapon." |
| O-09 | "remove landing suit from settings." |
| O-10 | "mobile does not play ultra settings properly and should be removed." |

**Space shooter gameplay**

| ID | Owner |
|---|---|
| O-11 | "too much time provided to the user." |
| O-12 | "UI need a full upgrade and remove PWR, and the LV1 with lightning bolt icon." |
| O-13 | "space shooter boss doesn't give enough emphasis or threat when spawned. All the player has to do is spam the fire button and dodge the boss bullets to kill it making it way too easy." |
| O-14 | "If a player has a shield powerup stored, the shield should automatically proc mid way of the players health with a cooldown between." |
| O-15 | "boss abilities need polishing." |
| O-16 | "When boss is defeated, theres a slight lag or FPS drop between the boss death and the planet spawning." |
| O-17 | "If a user does not cancel the planet landing, cinematic should display the transition into the planet landing instead of flying up to the top of the screen and cutting to the planet landing cinematic." |
| O-18 | "Remove preparing the landing zone screen, loading the assets of the planet should take place during the cinematic landing." |
| O-19 | "atmospheric entry shows the ship flying backwards then down instead of flight down into the planet like an actual spaceship landing (at an angle with nose pointed slightly up). remove atmospheric entry titling and landing vector titling." |
| O-20 | "Landing vector lands realistically and doesn't need to be changed." |

**Ground combat**

| ID | Owner |
|---|---|
| O-21 | "This still needs a major visual upgrade to the player models, enemies, bosses, overall gameplay, VFX, enemy abilities, the list goes on. The ONLY thing well polished is the planet maps and environments. the ONLY abilities the enemies have is an AOE attack under the player. This feels like a cheap game." |
| O-22 | "I hate the only weapon i have is a little gun and no sword or a spell caster. The Diablo 4 look for the environments are nice but the abilities, visuals, VFX, models, all look cheap and poor. ground combat STILL needs a major upgrade and update." |
| O-23 | "expedition paused screen needs webGPU info removed. Flux mesh and prism coil? I have no idea what those are as a player. Pause screen needs cleaning up and needs to feel like a real game pause screen." |

**Wormhole racing, extraction, factions**

| ID | Owner |
|---|---|
| O-24 | "entering the circuit should be the loading screen for all racing assets and the wormhole racing game. Entering the circuit should be changed to whichever level the wormhole was spawned on (add a name to each level's wormhole). Remove quantum Sheet titling. Wormhole cinematic can be displayed until all race assets are loaded." |
| O-25 | "blackholes that spawn on the race track should be placed in different areas of the track. Some areas where a blackhole spawns should have a jump and if the player isn't boosting through the jump, they fall into the blackhole and their ship resets, causing them to possibly lose their position." |
| O-26 | "wormhole powerups still need polishing and more VFX. Race track and background visuals are beautiful but the track walls and overhead pillars look cheap and clunky." |
| O-27 | "exiting a wormhole race should have a cinematic exiting the wormhole on the other side of it and back onto the space combat screen with the overhead view in a smooth transition." |
| O-28 | "extraction complete screen needs a full make over and should feel more like a game screen with more visuals and VFX. It also needs a Return to universe button." |
| O-29 | "I do not want guest users to be able to contribute to faction XP." |

**Scope and means**

| ID | Owner |
|---|---|
| O-30 | "create and upload an .md for claude cli to begin developing with maximum effort for AAA gameplay." |
| O-31 | "The desktop version will need to be polished, optimized, and have more of a 3d look and feel using the same rules for cross platform coop play." |
| O-32 | "EXTREME detail is needed for claude cli to polish and improve each and every aspect of the game using as much time and credits needed. using tripo and blender, unreal assets, or ANYTHING available to bring the best AAA quality game. niagara effects, whatever it takes." |

What the owner singled out as good, so do not rework it: the planet maps and environments (O-21, O-22), the landing-vector shot (O-20), the race track surface and backgrounds (O-26), and the top-down view on a phone (O-01).

---

## 2. Authority, budget and limits

### 2.1 Time and credits

O-32 is the owner's authorization to spend whatever time this takes and the credits on the generation accounts the owner has connected (Tripo, and any other asset tool your session lists). For this pass it replaces V1.9 Part I rule 6's "no spending" and the Tripo register's "no speculative batch": you may iterate on an asset until it is good.

Three things it does not cover, because they change the owner's bills or accounts rather than use them:

- adding a payment method, buying a plan or credit pack, or switching on overage billing. If a balance runs out, stop that job, write the balance and what is blocked in the handoff, and carry on with work that needs no credits;
- new paid cloud resources (`MASTER_DIRECTIVE_V2.0.md`: new paid AWS resources require approval);
- new third-party scripts, trackers or monetisation in the game.

Keep the register honest: one owner per asset, claim the row before submitting, look at a timed-out job before retrying it, and record what each accepted asset cost in credits. "As much as needed" is easier to keep if the owner can see where it went.

### 2.2 Tools you may use

Check what your own session actually has before planning around any of these; do not assume the other agent's session shares task history or quota.

| Tool | Use it for |
|---|---|
| **Tripo MCP** | Base meshes for characters, enemies, bosses, ships, props and track kit pieces from original written briefs; its rigging and animation where the schema offers them. V1.9 Part II §4 steps 1, 2, 5, 6 and 7 still describe how to get a usable result. |
| **Blender** (MCP or `blender -b -P`) | Everything between a generated mesh and a shippable one: retopology, UVs, baking high to low, rigging and skinning, animation, LODs, sockets, export to GLB. The repository already builds art this way (`orbit/art/keeper.py`, `exosuits.py`, `interceptors.py`, `flight_foundry.py`, `kestrel.py`, `drift.py`, `strata.py`). |
| **Unreal Engine** (editor MCP, if connected) | A workbench, not a runtime: author or open an effect, render it to a flipbook, bake a vertex animation, light and render a turntable. See 2.4 for what may leave it. |
| **Other generators the owner has connected** | Image, texture, audio or model generation. The asset register already lists first-party generated GLBs in the owner's `Art/Higgsfield` folder (boss_warden, carrier, ships, drones, gate, capsule, loot, terminal); they are held only because their generation records are missing. Get the record and they are usable. |
| **Your own code** | Procedural geometry, shaders, TSL materials, GPU particles. Often the best answer for effects, and always first-party. |

### 2.3 Where an asset may come from

`docs/web-polish/ASSET_PROVENANCE.md` already records the owner's statement of 23 December ("assets are license approved and can be used for the web app") and two limits the owner's approval cannot move. O-32 repeats the approval; the limits stand. Sort every asset into one of four classes before you use it.

| Class | What | May it ship in the web game? | May the file be committed here? |
|---|---|---|---|
| **1. First-party** | Made for this game: your code, Blender work, Tripo or other generator output under the owner's account, the owner's own generated GLBs once their record is attached | Yes | Yes |
| **2. Owner-purchased, not Epic** | Fab or Marketplace packs from third-party sellers that the owner bought and approved (the "Unknown" rows in the register) | Yes, on the owner's approval. Convert in Blender, record the row | **No, while these repositories are public.** See 2.5 |
| **3. Epic-published** | Paragon, Lyra art, Mannequins, templates, Niagara Examples, Soul samples, anything marked for use with Unreal Engine only | **No.** Not the mesh, not the texture, not the animation, not a flipbook rendered from it. Epic's content licence ties it to Unreal products whoever approves | No |
| **4. In the repo with no recorded source** | The files listed under "Files already in the web game's repository with no recorded source" | They are live today. Replace them with class 1 as each area is rebuilt, and record the replacement | n/a |

When you cannot tell which class something is, treat it as class 3 until the owner tells you the listing's licence. This is an engineering rule, not legal advice; the register says the same.

### 2.4 "Niagara effects"

Niagara is Unreal's effect system. It does not run in a browser and its systems do not export, so the request is met by its look, not its runtime. Two routes, in order of preference:

1. **Rebuild the effect natively** in the game's own effect kit ([foundation 5.3](#53-one-effect-kit)): GPU-instanced particles, flipbooks, ribbons, decals, distortion, lights. This is class 1, has no licence question, scales with the quality tier, and is what most shipped web games do. Use Niagara effects the owner likes as the reference for timing, layering and colour, and build to that bar.
2. **Bake it.** For an effect from a class 2 pack, or one you author yourself in Unreal: render it in a scratch project to a flipbook sheet (sub-UV, 8×8 or 6×6, with a motion-vector sheet if you want smooth slow playback) and, for mesh effects, a vertex-animation texture. Play the result through the same kit. A bake of class 3 content is still class 3.

Do not open or change the **SheeTy Abyss: Ascension** project for this (V1.9 Part I rule 8). Use a scratch project, copy in only what 2.3 allows, and keep the scratch project out of Git.

### 2.5 Where class 2 files live

Both repositories are public, and a file in a public repository is handed to anyone as a raw asset. Until the owner chooses between making the repositories private and a private store ([question Q-1](#10-decisions-waiting-for-the-owner)), build it so the choice does not block you:

- the build reads optional licensed derivatives from a folder outside Git, named by an environment variable (suggested `ABYSS_PRIVATE_ASSETS`, pointing at something like `F:\SheeTyWeb\private-assets`), and copies them into the package under hashed names;
- every asset loaded from there has a committed first-party fallback, so a clean checkout builds and plays;
- the provenance register gets a row per converted file (pack, source path, what changed, output name, hash), without the file;
- nothing from that folder is ever staged. Add the patterns to `.gitignore` and a test that fails if a known private hash appears in the tree.

Prefer class 1 wherever the result is as good. It has none of this overhead.

### 2.6 What this file changes in V1.9

| V1.9 said | Now |
|---|---|
| Part I rule 6: no spending | Credits on connected generation accounts may be spent (2.1). The rest of rule 6 stands |
| Tripo register: Codex submits by default; no speculative batch | You may submit too; claim the row first. Iteration on an asset is expected |
| Part II §3, race: "Avoid … compulsory jumps" | Jump-wells are wanted (O-25). Still no blind ones: see [G-2](#g--wormhole-racing) |
| Part II §5: "Preserve the existing cinematic quality", "Keep the approved planetary extraction cinematic intact" | The landing-vector shot stays (O-20). The hand-off into it and the atmospheric-entry shot are rebuilt, and the act titles go (O-17 to O-19) |
| Part II §5: "Avoid a blocking results screen" after the race | Still true, and stricter: the exit is one continuous shot back to the flight camera (O-27) |
| 24 December batch W-30: the roll reel shows real odds | Percentages come off the roll (O-07). See [B-5](#b--station-hub-the-main-game-screen) for where they may still be read |
| 24 December batch W-31: four pilots as liveries on two suits | Four distinct kits, models and weapons (O-08, O-22) |
| Part I §2: one "Return to Universe" control | The hub keeps one. The results screen gets its own button to the same place (O-28) |
| Part I §1: `ecosystem/**` belongs to Astra | Unchanged. [Package A](#a--entry-universe--wormhole--station-hub) needs a small hook there: claim it in the handoff or hand Astra the contract; do not let it block the game side |
| Part I §1: Codex owns renderer, HUD, effects, art pipeline | Unchanged as a default split. The owner has asked for you by name on this pass. Hand Codex presentation tasks through the handoff where that is faster; where a presentation file is unclaimed or idle, claim it and go. One writer per file still holds |

### 2.7 Rules that do not bend

They exist because breaking them costs the owner real things: saved progress, money, the ability to deploy, or a co-op session.

1. `src/abyss-simulation.js` (SheeT) and `server/abyss-simulation.js` (Ondapulse-) stay byte-identical. Any change to flight rules bumps `RULES_VERSION` (today `abyss-fixed-step-v12`) in both.
2. The server is the authority for flight, ground and race outcomes. Presentation never decides damage, loot or placement. An effect that needs a number gets it from the simulation's state or events.
3. One ruleset for every platform (O-31). Desktop and phone differ in camera, rendering, layout and input mapping, never in field size, speeds, hitboxes, damage, spawn tables or timers. See [package J](#j--the-desktop-edition).
4. `server/schema.sql` is append-only. The SP ledger migrations are applied by the owner's activation script, not by a deploy.
5. Guests never add to faction XP (O-29).
6. A push does not deploy. Production commands, environment flags and the ledger are the owner's. Never say something is live without looking at the live site.
7. No secrets, credentials, signed links, account responses or reference recordings in Git. The owner's two recordings are reference recordings in this sense: keep them in a local folder outside the repositories (`F:\SheeTyWeb\references` is the place the register names).
8. The hub's CSP forbids inline script and style; keep it that way.
9. Reduced motion and photosensitivity are respected everywhere: no more than three large flashes in a second, a cap on full-screen luminance jumps, and a calmer path for every shake, zoom and strobe.
10. Gates pass before anything reaches `main`, and each claim in a handoff says whether it was read in source, built, run locally, or seen live.


---

## 3. What the recordings show

Two recordings from the owner's iPhone on abyss.sheethole.net in Safari, both guest flights on the build pushed on 24 December (the "STAGE 1 CLEARED" strip, the wormhole label with a countdown and the race finish card are visible, and the hangar reads "LIVE · V15"). The phone was not in Low Power Mode this time, so the display ran at 60 Hz. The ring switch was on silent (bell-slash in the status bar; Safari shows the tab's audio icon), so both files are silent and sound could not be judged.

- **A** (`ScreenRecording_12-24-2026_11-33-47`, 3:20): starts mid-flight in stage 1, guardian, Kestrel IX with the Relay Keeper, wormhole race, stage 2, extraction, guest report. Red hull, pilot Wraith.
- **B** (`ScreenRecording_12-24-2026_11-40-10`, 2:35): guest hangar, pilot chooser, ship roll, Mission briefing, Flight manual, Settings, launch, stage 1, guardian, Kestrel IX, pause on the Keeper, "Return to space", stage 2. Hull 03, pilot Ember.

A minute-by-minute index of both is in [Appendix A](#appendix-a--the-two-recordings-minute-by-minute). You cannot see the files from the repository; ask the owner to drop them in the local references folder if you want to look at a moment yourself. Each finding has an ID (H hangar, F flight, P planet, R race, E extraction, X across the loop) and is listed inside the package that fixes it.

### 3.1 Frame times

Measured by comparing every captured frame with the one before it (60 fps capture, downscaled to 134×292 greyscale; a frame counts as repeated when its mean absolute change is under 0.02 of 255). [Appendix E](#appendix-e--how-the-frame-times-were-measured) has the method so you can run it on your own captures.

| Part of the loop | Recording A | Recording B |
|---|---|---|
| Flight: waves and guardian | 59.9 fps, worst gap 33 ms | 59.8 fps, worst gap 66 ms (at the guardian's death, 1:54) |
| Landing prompt | 60 | 60 |
| **Flight to planet hand-off** | **1.9 s at 31 fps, freezes of 166, 116, 350 and 116 ms (0:24.05 to 0:25.15), worst gap 366 ms, then the loading card for 0.27 s** | **1.7 s at 29 fps, worst gap 200 ms (1:58.8 to 2:00.3)** |
| Descent film | 59.5 | 60 |
| Film to ground control | 55.7 fps for 1.4 s, two 66 ms gaps | 56 fps, two 66 ms gaps |
| Ground fight, including the Relay Keeper | 59.9, worst 33 ms | 60 |
| Relay Keeper death | 58.6, worst 33 ms | not reached |
| **Exit film back to flight** | **one 333 ms freeze (1:32.52)** | "Return to space" is an instant cut |
| Tunnel into the race | 60, no freeze | not entered |
| Race, 80 s | 60.0 fps, no repeated frame | not entered |
| Finish card and return tunnel | 59 | |
| Report screen background | about 20 fps (a new frame every third) | |
| **Ship in the hangar bay** | | **30 fps (redrawn every other frame)** |
| **Ship reveal after the roll** | | **30 fps** |
| Roll reel | | 60 |

Earlier recordings (24 December, 00:33 to 00:39) were made in Low Power Mode, which caps Safari at 30 Hz. There the Relay Keeper's death ran at 10 to 15 fps for 1 to 2.5 s and the race's entry tunnel at about 3 fps for 2 s. The tunnel is fixed; the Keeper's death has not been re-measured under the cap.

Read the table as: the three games themselves hold their frame rate on this phone. What stutters is every seam between them and the two menu scenes that draw a 3D ship at half rate. The owner felt the first seam as O-16.

### 3.2 What held up from the 24 December push

Keep these: the tunnel into the race no longer freezes; the race is a flat 60; one hull number in flight; "Stage n cleared"; the cargo counter wording; the thin shockwave ring; the finish card carries the place the server awarded.

Four things from that push did not land well and are picked up below: the "Boost empty" notice fires five times in one race and runs into the minimap (R3, R4); the hazard-callout pill is not showing on the live race (R5); the finish card sits over a frozen frame with the race HUD still drawn (R9); the wormhole label is a wide block that is not attached to the portal (F8).

### 3.3 Not exercised

Flight pause and resume, the signed-in hangar, factions, repairs, the boosted roll, co-op and the hub were not in these recordings. Nothing here says they are fine.

---

## 4. What AAA means here

"AAA" is a budget most studios cannot match and a browser cannot hold. What players actually read as AAA is a short list of habits, and all of them are within reach. Use these as the test for every screen and every second of play.

1. **Every action has a beginning, a hit and an aftermath.** An attack is an anticipation pose, a release, an impact with light, sound, particles, a camera response and a reaction on whatever was hit, then a recovery. Today most actions in the game have only the middle. O-21's "the only abilities the enemies have is an AOE attack under the player" is this: the rules already contain charges, aimed bolts, mortars, leaps and sweeps, but all of them are drawn as a flat shape on the floor and the attacker barely moves.
2. **Readable before pretty.** At phone size, in motion, a player can always tell where they are, what is about to hurt them, and where it is safe. Effects that hide the pilot's feet or the next safe lane are cut back, not added to. V1.9 already says this; it is still the first rule.
3. **No dead time and no seams.** A transition is either playable or a directed shot under five seconds that hides the loading behind it. Never a frozen frame, a blank white or black screen, a text card, a one-frame flash of a placeholder, or a hard cut between two cameras.
4. **One voice.** One display typeface, one UI typeface, one icon family, one colour system, one way a panel opens, across hub, flight, planet, race and report. Today there are three title faces (bold sans in the hangar, serif on the launch title, landing prompt, report and finish card, italic sans in the race) and pause menus that do not look like parts of one game.
5. **Things have names and weight.** "Hull 03", "PWR 2", "LV1", "Flux mesh" and "Quantum Sheet" mean nothing to a player. Ships, wormholes, items and bosses get names, a line of fiction and a consistent look. A boss arrives; it does not appear.
6. **The frame rate is part of the art.** 60 on the phone, 60 or better on desktop, with bounded frame gaps. A beautiful effect that drops frames is a bug.
7. **It sounds like a game.** Music that follows the action and a sound for everything that moves. Neither recording has sound to judge, which is its own finding ([package K](#k--audio)).
8. **Depth you can discover.** Four pilots that play differently, bosses with mechanics to learn, enemies that need different answers, a race with risk. O-13 and O-22 are requests for this.

Other games are the bar, not the source. The owner names Diablo IV for the look of the ground environments. Match that level of finish with original designs; do not copy a character, interface, icon, effect or name from any shipped game, and do not feed third-party footage or frames to a generator.

---

## 5. Foundations shared by every package

Build these first, small, and use them everywhere. Each one removes a class of problem the recordings show.

### 5.1 A frame-time gate you can run

You cannot fix seams you cannot see. Add to each of the three runtimes (flight in SheeT, planet and race in `orbit/`) a recorder that keeps the last 30 s of frame times and marks every transition (`mark('handoff:start')`, `mark('handoff:end')`). `orbit/src/frame-meter.js` already keeps percentiles for the planet; extend it and bring the same module to flight. Expose it behind a debug flag only (O-23: it must never be on a player's screen), and write a headless check that plays a seeded loop and fails when any gap between two marks exceeds the budget in [package L](#l--performance-and-loading). Software rendering in CI will not match a phone's numbers, so the CI check asserts on the things that cause gaps (no synchronous shader compile, no texture upload, no layout thrash between the marks) and the real numbers come from device captures.

### 5.2 A loader that finishes before the cut

Every measured freeze sits at a moment when one runtime starts and the previous one stops. The cause is the same each time: fetch, decode, GPU upload and shader compilation happen on the main thread after the picture has already changed. Build one small stage loader and route every transition through it.

- **Fetch early.** Warm the network while the player is still busy. `warmRace()` in SheeT `src/wormhole.js` already does this for the race (module preload for scripts, preload for styles); do the same for the planet when the guardian spawns, and for the hub during the entry tunnel.
- **Decode off the main thread.** `createImageBitmap` for images, the meshopt and KTX2 decoders in workers, audio decode before the cut.
- **Upload and compile before showing.** `renderer.compileAsync(scene, camera)` (three r158 and later; both runtimes qualify) for every material the next scene uses, at full resolution, including the effects that only appear later (boss death, item hits, the exit film). The race already compiles at a reduced pixel ratio behind its tunnel; check whether the planet's exit film and the Keeper's death effects are compiled before they are first shown; a first-use compile is the likely source of the 333 ms freeze and of the slowdown under Low Power Mode.
- **Cover the gap with something that cannot stall.** While the main thread is busy, the screen must be driven by the compositor (CSS or Web Animations on transform and opacity) or by a worker-owned canvas. The race tunnel was frozen at 3 fps until its motion moved to the compositor on 24 December; now it holds 60 through the load. Every covering shot in this file is built that way.
- **Report readiness, not time.** The next scene posts one `ready` when it can draw its first real frame at full quality. The covering shot has a minimum length so it reads as a shot, extends itself in a loop while waiting, and never falls back to a text card.

### 5.3 One effect kit

The game needs several hundred effects ([Appendix C](#appendix-c--effect-catalogue) lists them). Hand-writing each is how it ended up with circles on the floor. Build one data-driven kit and describe effects as data.

**What an effect is made of.** A named effect is a list of layers on a timeline:

| Layer | What it is | Notes |
|---|---|---|
| Sprite particles | GPU-instanced billboards with per-particle life, velocity, drag, gravity, size and colour over life, rotation | Soft-particle depth fade on desktop |
| Flipbook | A sub-UV sheet played over the particle's life | 6×6 or 8×8; where baked effects land (2.4) |
| Mesh particles | Instanced small meshes: debris, shell casings, shards, sparks with length | Capped hard on phones |
| Ribbon | A trail that follows a moving socket: blade arcs, missile smoke, engine trails, dash streaks | Fixed segment count |
| Beam | A stretched quad or tube between two points with scrolling noise: lasers, tethers, lightning (jittered polyline) | |
| Decal | A projected ground mark: telegraphs, scorch, craters, burning ground | Telegraphs are outline-first, low fill (see F-2) |
| Shockwave | A screen-space or ground ring with refraction | Thin edge; the wide flat band was removed on 24 December |
| Distortion | Heat haze, gravity lensing, warp | Desktop and high tier on phone |
| Light | A short-lived point light: muzzle flash, explosion, spell glow | Count capped per tier |
| Camera | Trauma-based shake, a zoom kick, a brief hit-stop of the *presentation* of the actor that was hit | Never pauses the simulation |
| Screen | Flash (luminance-capped), vignette pulse, chromatic fringe, speed lines | Reduced-motion variants |
| Sound and haptic cue | Names a sound and, on Android, a vibration pattern | iOS has no web vibration |

**How it is driven.** The simulation already emits events (`event(s,'pulse',x,z,r,ticks)` in `server/expedition-sim.js`; `clear`, pickup and hit events in flight). Presentation maps event names to effect names in one table per runtime. Timing comes from simulation ticks (an attack's `lead` is the length of its anticipation), never from a frame-rate-dependent timer, and no effect ever deals damage.

**Two renderers.** Flight is three 0.160.1 on WebGL; planet and race are three 0.180 on `three/webgpu` with TSL. Write the effect definitions once and give the kit a back end for each, or move flight to the newer stack first if you judge the migration cheaper than maintaining two back ends. Decide early, record the decision in `docs/abyss/DECISIONS.md`, and do not let a renderer migration hold up content: the owner is waiting on what the game looks like, not what it runs on.

**Budgets.** Every effect declares its worst-case particle count and overdraw. Per-tier caps live in one table (5.5). An effect that would exceed the cap drops layers in a declared order (mesh particles, then lights, then distortion, then secondary sprites) and keeps the layer that carries the gameplay meaning.

### 5.4 One UI kit

Rebuild the interface from a kit, not screen by screen.

- **Type.** One display face for titles, numbers and boss names and one UI face for everything else, self-hosted (the CSP forbids remote fonts) under a licence that allows it, with a row in the provenance register. Tabular figures for every number that changes. Minimum 12 px on a phone for any text a player must read in play, 11 px for labels.
- **Colour.** Take the site tokens (`docs/web-polish/SITE_TOKENS.md`: midnight navy, cyan, ultraviolet) and add game roles on top: player (cyan), hostile (red), telegraph (amber outline to red at release), loot and rarity (white, green, blue, purple, gold), faction (Concord and Dominion each get a hue used everywhere that faction appears), heal, shield, warning. Never rely on colour alone: rarity and danger also carry a shape or an icon.
- **Icons.** One family, drawn as SVG, for every power-up, ability, item, stat and control. Today's icon-only chips ("LV1", "LV2", "A LV1", "×2") go; an icon with a radial timer and level pips replaces them.
- **Panels and motion.** One panel style (frame, glass fill, header), one set of durations and easings (120 ms for feedback, 240 ms for panels, 400 to 600 ms for screen changes), one way a sheet opens and closes, one focus treatment that appears for keyboard and controller only.
- **Layout.** Safe areas on every edge, a left-handed option that mirrors the action cluster, nothing a thumb must reach in the top third during play, and no page scroll on any in-game screen at 390×660 visible points.
- **Numbers and names.** Every number on screen has a label or an icon the player has been taught. Every item has a name, a type line and a use.

### 5.5 Quality tiers

O-10 removes Ultra on phones. Make the tiers explicit so "optimized" means something.

| | Phone and tablet (touch-primary) | Desktop (fine pointer) |
|---|---|---|
| Tiers offered | Auto, High, Balanced, Battery saver | Auto, Ultra, High, Balanced, Low |
| Stored `ultra` on a touch device | Read as High; the option is not shown | n/a |
| Render scale | Dynamic, floor 1× CSS pixels, ceiling 2.6 megapixels (today's cap in `src/flight-budget.js`) | Dynamic, up to native at 1440p, capped megapixels at 4K |
| Shadows | Blob or one cascaded low-res map for the hero | Cascaded maps, soft |
| Ambient occlusion, volumetrics | Off | High and Ultra |
| Effect budget | 100% at High, 60% Balanced, 35% Battery saver | 200% Ultra, 150% High, 100% Balanced, 60% Low |
| Post | Bloom, tone map, grade, vignette | Plus AO, depth of field in cinematics, optional motion blur |
| Frame target | 60; hold 30 cleanly when the OS caps it | 60 minimum, uncapped with interpolation above |

Auto measures and steps down before the player notices, never up and down in a visible loop. `src/flight-budget.js`, `src/flight-optics.js` and `src/render3d.js` already branch on `quality`; the planet and race read the same setting. Keep one source of truth for the tier in `src/settings.js` and pass it to the embedded runtimes.

### 5.6 Asset pipeline and budgets

One pipeline, scripted, so the fiftieth asset is as cheap as the first.

**Flow.** Written brief (role, scale, silhouette, materials, sockets, clips, budget) → generate or model → Blender: clean, retopologise, UV, bake, rig, animate, LOD, name sockets → export GLB with meshopt geometry and KTX2 textures → validate → register → load through the existing loaders with a committed fallback.

**Conventions.**

- Planet units are metres, Y up; a pilot is 1.8 m; the simulation's body radii (`bodyRadius` in `server/expedition-sim.js`: 1.09 m hostile, 1.52 m elite, 3.47 m keeper) are the truth and the mesh fits inside them. No part of a mesh may cover a telegraph or sit outside its hit volume in a way that misleads.
- Flight units are the 720×1280 logical field. A ship or boss mesh is scaled to its simulation rectangle; the rectangle never changes to fit art.
- Sockets are empties with fixed names: `muzzle`, `hand_r`, `hand_l`, `back`, `chest`, `head`, `engine_l`, `engine_r`, `weak_point`, `fx_root`, `ground`.
- Clip names are fixed per archetype ([Appendix D](#appendix-d--animation-sets)), so the state machine is shared.
- LODs are `name_lod0`, `_lod1`, `_lod2`; phones never load lod0 of anything but the hero on screen.

**Budgets** (starting points; measure and adjust, and write the final numbers into `docs/abyss/PERFORMANCE_BENCHMARKS.md`).

| Asset | Phone | Desktop | Bones | Textures (phone / desktop) |
|---|---|---|---|---|
| Pilot | 7k tris | 18k | 50 | 1024 / 2048, one set |
| Regular hostile | 4k | 8k | 35 | 512 / 1024 |
| Elite | 7k | 14k | 45 | 1024 / 2048 |
| Ground boss | 15k | 40k | 70 | 2048 / 2× 2048 |
| Player ship, hub and cinematics | 20k | 45k | n/a | 2048 / 4096 |
| Player ship, flight | 3k | 8k | n/a | 512 / 1024 |
| Flight enemy | 1.5k | 4k | n/a | 256 atlas / 512 |
| Flight boss | 12k | 30k | parts, not bones | 1024 / 2048 |
| Track kit piece | 1.5k, instanced | 4k | n/a | shared trim sheet 1024 / 2048 |

Whole-scene targets on a phone: under 150 draw calls and 350k triangles in view, under 350 MB of GPU memory, first playable frame of any mode under 2 s on a warm cache.

**Checks, automated.** A script that fails the build when a GLB breaks its budget, lacks a required socket or clip, ships an uncompressed texture, or has no row in the register. A second script that renders every asset on a neutral turntable to an evidence sheet, so art review does not need a playthrough.

**A model enters the game only after a side-by-side capture against what it replaces** (V1.9 Part II §4 step 7). Keep the old asset as the fallback until the new one has shipped and survived a device test.

### 5.7 Feature switches and fallbacks

This is months of work landing on a live game. Keep `main` shippable.

- New presentation ships behind a build switch (existing pattern `VITE_ABYSS_*`) or a server switch (`ABYSS_*_V1`), on by default once its package passes, off by one variable.
- Every 3D scene has a lighter path: if WebGPU or a WebGL extension is missing, a context is lost, or the hub's assets are not ready in time, the game falls back to the simpler screen and keeps loading. It never shows a spinner forever.
- Rules changes cannot hide behind a switch in a byte-identical file. They land as a version bump with tests, one package at a time, and the handoff says what changes for a flight that is in the air when the owner deploys. Follow the way earlier bumps were made (see the log for `abyss-fixed-step-v11` to `v12`).
- The race simulation (`quantum/src/sim.mjs`) has no version tag today, while the server re-simulates every race from the client's inputs (`server/wormhole.js`). Add one before changing race rules (G-3), and have the server refuse a finish from a client on another version with a clear message, so a cached client cannot disagree with a new server.


---

## 6. The work

Each package says who asked for it (O-), what the recordings show (H, F, P, R, E, X, with recording and time), where it lives today, what to build, whether it touches rules, and how to tell it is done. Numbers in a design (damage, seconds, metres) are starting points to tune from recorded runs; sentences in the owner's words are requirements. Where a design goes beyond what the owner asked, it is marked **proposal**: build it if it serves the request it sits under, and say so in the handoff.

## A · Entry: Universe → wormhole → station hub

**Owner.** O-03, and O-02 for what the player arrives at.

**Today.** The hub (`ecosystem/`) opens the game with an ordinary link. `ecosystem/community.js` points the Abyss links at the game's origin for guests and through `/api/sheet/login` for signed-in members; `ecosystem/experience.js` has the click handler for `.launch`. The game page (`SheeTyGame.html`) paints the hangar's HTML at once and fills it in: the bay shows a flat image until the 3D hull has loaded (`src/hangar3d.js`). There is no arrival.

**Build.**

- **A-1 · The pull, on the Universe side.** On a tap of any Abyss launch control, the hub holds the navigation for 700 to 900 ms and plays the pull: the station scene's camera (`ecosystem/station-flight.js`, with `deep-field.js` behind it) accelerates toward a wormhole mouth that opens at the centre of the screen, stars stretch into radial streaks, the page's panels fall away, a low rising tone plays if sound is unlocked. Then it navigates. Start a `preconnect` to the game's origin on `pointerdown` so the hold is not wasted. Carry one flag across so the game knows to continue the shot, as a fragment (`#via=wormhole`), never anything personal in the URL; for the signed-in route the login redirect must pass that fragment or an allow-listed equivalent through. With reduced motion: a 250 ms cross-fade and the same flag. `ecosystem/**` is Astra's: claim the two files in the handoff or give Astra this paragraph as the contract. The game side below works without it.
- **A-2 · The tunnel is the loader.** The first thing the game page paints is the inside of the wormhole, not the hangar's chrome: inline critical CSS and one small canvas or CSS scene, under 30 KB before anything else is requested, driven by the compositor or a worker so that decoding and compiling on the main thread cannot stall it (foundation 5.2). Behind it the stage loader fetches, decodes, uploads and compiles the whole station hub ([package B](#b--station-hub-the-main-game-screen)): hub scene, the player's ship or the roll stage, the four pilots' hub models, fonts, the profile request, the first sounds. Progress is shown by the tunnel itself (speed, brightness, a thin ring), not a bar with a percentage and not a line of text.
- **A-3 · Timing.** Arriving with `via=wormhole`: at least 1.2 s so it reads as a shot. Arriving any other way (bookmark, refresh, home-screen app): no minimum, the tunnel lasts only as long as loading does. If the hub is not ready at 6 s, a quiet "Docking…" line appears. At 15 s, open the light hub (5.7) and keep loading behind it.
- **A-4 · The exit.** When the hub posts `ready`, the tunnel opens: a brief bloom (luminance-capped, under 250 ms, not a white frame) onto the outside of the station with the stage's planet behind it for about one second, then one continuous camera move in through the bay doors to the hub's resting camera, and the interface arrives in sequence (identity chips, ship plate, the launch control last). A tap skips to the resting camera once the hub is ready.
- **A-5 · Returning.** Coming back to the hub from a report in the same session is a 300 ms transition, not the wormhole. "Return to Universe" plays the pull in reverse in 400 ms and navigates.
- **A-6 · The launch into a flight** (B 1:02 to 1:05.5, H15) takes 3.5 s today: the ship lifts across the sign-in row, the screen goes black, a serif "SheeTy Abyss" is typed out, a stage title, a burn-through. Keep the idea, rebuild it in the hub's 3D scene and the game's type: bay doors open, the ship lifts and accelerates out along the camera's axis, the stage's name and number land as a title over the star field, and the flight's field resolves under it with the HUD arriving in sequence. Two seconds on a repeat launch, tap to skip, no black frame.

**Rules.** None. One allow-listed flag through the login redirect is a server change with a test.

**Done when.** From tap on the Universe to an interactive hub is one unbroken shot. On the owner's phone, warm cache, first paint to interactive hub is under 3.5 s; cold on mobile data under 6 s. A 60 fps capture shows no gap over 50 ms anywhere in it, and no frame that is blank, white, or showing unstyled hub HTML.

## B · Station hub: the main game screen

**Owner.** O-02 (face lift, gamer feel, more VFX, three.js, WebGL), O-04 (faction, then pilot, then ship), O-05, O-06, O-07, O-09, O-10.

**Seen in the recordings** (all B unless noted).

| ID | Time | What |
|---|---|---|
| H1 | 0:00 | After flight A banked +40 and reached stage 2, the next hangar reads "Stage 1 · 0 ◆ banked", has no ship and offers "Roll a guest ship · 3 left"; the pilot choice was remembered. If this was one browser session, guest progress is being dropped while the screen promises it is kept for 30 days and the briefing says "Guests can retry with their last ship". Reproduce it before assuming either way |
| H2 | 0:02 to 0:08 | Pilot chooser: four names, two suits. Vanguard and Wraith are the same scout (120 HP, fast, strike 11); Bulwark and Ember the same warden (155 HP, slower, strike 9). Each card states its numbers twice. Picking closes the sheet at once. No pilot is ever seen, only a two-colour disc |
| H3 | 0:49 | Settings has "Landing suit: Scout / Warden", the same choice as the pilot row |
| H4 | 0:49 | "Vibration is unavailable in this browser…" in amber on every iPhone. No word that the silent switch mutes the game. One sound control |
| H5 | 0:11.4 to 0:11.8 | Tap Roll → "Rolling…" → a "SCANNING HULL" silhouette screen for about 0.15 s → the reel. A flash, not a beat |
| H6 | 0:12 to 0:16 | The odds table reads 48 + 29 + 14 + 4.8 + 4.8, which is 100.6. Reel cards are flat pictures in mixed styles. The marker line cuts through the rarity label |
| H7 | 0:15.8 to 0:16.6 | Reel stops, 0.8 s of nothing, then a black silhouette of a different hull for one frame (16.59) before the real ship spins in. SKIP stays on screen through the reveal |
| H8 | 0:17 to 0:20 | The revealed ship is a small picture scaled up: soft, with a ragged edge, turning at 30 fps. Its only name is "HULL 03" |
| H9 | 0:20.24 | Hard cut from reveal to hangar; for exactly one frame the large reveal ship is drawn over the hangar's button and text |
| H10 | 0:20 to 0:30 | In the bay the ship is about a fifth of the bay's width and redraws at 30 fps. "Roll again · 2 left" is the largest, brightest control and sits on the pad; the play button is lower and smaller in the eye. "UNCOMMON" and "HULL #3" each appear twice. The Armor 16 and Ammo 400 bars are the same length |
| H11 | 0:00 vs 0:20 | The title block jumps up about 70 points once a ship exists |
| H12 | 0:30 | With Mission briefing open, the fixed "Return to Universe" pill covers "PLAY AS GUEST" as the page scrolls |
| H13 | 0:30 | An empty highlighted bar sits above item 1 of the briefing; item 8 has no bold label; eleven unlabeled icons wrap and leave one alone on a second row; eight dense paragraphs |
| H14 | 0:35 to 0:44 | Flight manual: one long scroll whose only Close is at the bottom. It says "tap Fire when ready" for race items (the race has no Fire; the item bay is tapped), describes three item colours (there are five items), and lists bosses at stages 4, 7, 10, 12 and 14 while the briefing says every fourth stage |
| H15 | 1:02 to 1:05.5 | The launch (see A-6) |

**Today.** `SheeTyGame.html` (`#startScreen`, `#holo-bay`, `#slot`, `#loadout-row`, settings at lines 202 to 204), `src/shipSelector.js` (the hangar's logic; the guest line is at 447), `src/hangar3d.js` and `stage3d.showcase` in `src/render3d.js` (the small 3D hull over a flat bay image, `public/Levels/dispatch.jpg`), `src/hull.js` (the flight and hangar ship is not a model: `sculptHull` inflates a top-down sprite into a rounded relief, which is why it is soft when enlarged), the catalogue in `src/shipSelector.js` (three hull frames in five rarities: Common, Uncommon, Rare, Epic and SHEET, drawn from `public/Sprites/playerShip{1,2,3}_{colour}`), `src/ship-reveal.js` and `.css` (reel, odds at lines 32 to 42 and 87), `src/loadout-row.js`, `src/pilots.js`, `src/faction.js` (drawn only when a signed-in profile carries `factions`), `src/menus.js`, `src/settings.js`, `src/intro.js`.

**Build.**

- **B-1 · A real place.** The hub is a full-bleed three.js scene of a hangar bay, and the interface floats over it. This is the "face lift" of O-02 and it is the first thing a player judges the game by.
  - *The ship* is a real model. The planet and the race already load one GLB per hull frame (`orbit/assets/hull-{1,2,3}-{0,1}.glb`); the hub and the flight use an inflated sprite. Make one source model per frame, with a material and attachment set per rarity so a SHEET-rarity hull is visibly a grander ship than a Common one, and use it in the hub, the roll, the flight (at its flight budget), the films, the planet and the race. It stands on a lit pad at the centre and fills at least 45% of the screen's width on a phone in portrait. It turns slowly, follows a drag, and redraws at the display's rate (today it is halved to 30; find what halves it and remove that for this scene). Engines idle with a glow and heat shimmer; running lights blink; the hull catches the bay's lights.
  - *The bay* is alive: light shafts through haze, steam from deck vents, arms and gantries that move, a drone or two crossing, deck markings, warning strobes kept under the flash limit, and a window or open bay door onto space with the current stage's planet, slow traffic and the faction's fleet colours. A rarity ring glows under the ship in the ship's rarity colour. The camera breathes and shifts a little with drag (no gyroscope on iOS: it needs a permission prompt).
  - *Faction dressing.* Once a side is chosen, banners, deck lights and the holo ring take that faction's hue, and its emblem is on the bay wall and the ship's plate.
  - *The pilot* stands beside the ship at human scale: the chosen pilot's model with an idle and an occasional gesture. This also fixes H2's "no pilot is ever seen".
  - *Layout on a phone in portrait, no scrolling at 390×660 visible:* top 8% a status row (game mark small, account chip, Return to Universe); the middle 55% the ship and pilot; the bottom 37% one glass panel holding the ship's name, rarity and two honest stat bars, three identity chips in the owner's order (Faction, Pilot, Ship), and the launch control, which is the largest and brightest thing on the screen. Station services (inventory, repairs, faction deposits for members) open as sheets from a second row. Manual and Settings are icons in the status row. Nothing here is a web page any more: no stacked full-width rows, no `<details>` panels.
- **B-2 · First flight: faction, pilot, ship (O-04).** A new player, guest or member, is taken through three full-screen steps in the hub scene, in this order, and cannot launch until all three are done. A returning player lands in the hub and changes any of them from the chips.
  1. **Choose a faction.** The Concord and The Dominion (ids and creeds from `FACTIONS` in `server/abyss-faction.js`; ids are stored and never renamed). Two banners and emblems face each other across the bay, each lit in its hue, with its creed, a line on what the choice changes (your colours and emblem, which side your crystals feed, the standings on the Universe), and the live front line for members. Guests see: "Guests fly under a faction's colours. Faction XP needs an account." (O-29, [package I](#i--guests-and-factions)).
  2. **Choose a pilot.** The four pilots stand in a line-up as 3D models. Selecting one brings them forward and shows their weapon, their abilities with icons, and a three-second looping preview of each power ([package C](#c--pilots-four-kits)). A confirm button, so comparing does not close the sheet (H2).
  3. **Roll a ship.** B-5.
  - A member's pledge is permanent (existing rule; `joinFaction` in `server/abyss-faction-store.js`) and keeps its confirm. A guest's choice is cosmetic and changeable; store it with the guest record, validated against the two ids, and send it only for dressing. At sign-in the hub offers that side as the pledge with the same permanent-choice confirm; it does not pledge for them.
- **B-3 · Remove the guest "banked" line (O-05).** Delete the "Stage n · m ◆ banked · Sign in here within 30 days to keep your progress." text (`src/shipSelector.js:447`). The sign-in chip is the one prompt. A guest's shards, if they have any, show as an ordinary balance. Then settle H1: play a guest flight to extraction, return to the hub, reload, and check the ship and the shards are still there as `server/abyss-guest.js` intends; check what "Restart game" on the guest report does (it is labelled that only for server-tracked guests, `src/flight.js:431`). If a guest's progress really is dropped, that is a top-priority bug of its own; if the owner simply opened a fresh session, the label on the report still needs to say what it does (H-3).
- **B-4 · One field guide (O-06).** Replace Mission briefing and the Flight manual with a single guide opened from the status row, plus a three-card first-flight briefing shown once before the first launch and skippable.
  - Tabs: Basics, Pilots, Planets, Wormholes, Factions, Co-op, Power-ups. Each tab is a handful of cards; each card is a small looping clip or diagram with a title and at most two short lines. No tab over 120 words. A close control pinned at the top and swipe-down to close.
  - Power-ups and items are an icon grid; tapping one shows its name and one line.
  - Facts come from the rules, not from memory: generate the boss cadence, item list, timings and percentages from the same tables the simulation uses, or add a test that fails when the guide and the rules disagree. Today the two documents disagree with each other and with the game (H14).
  - Teach in play as well: the first time a mechanic appears (first pickup, first guardian, first landing prompt, first wormhole, first stored shield) a one-line tip shows once and never again.
- **B-5 · The roll (O-07): "more professional and remove the percentages".**
  - *Staging.* The ship arrives in the bay; it is not dealt from a strip of cards. Tap Roll: the bay lights drop and a klaxon sounds; a jump gate (or fabrication frame) over the pad spins up; hull silhouettes flicker through it as holograms, drawn from the real 3D hulls at the display's rate; the pad ring climbs through rarity colours and locks on the result's colour, with a longer build, an extra camera push and a brighter arrival for rarer results; the hologram resolves into the ship with a dissolve and an impact; the nameplate lands with the ship's name, rarity and stats counting up. Then two controls: keep it, or roll again with the count left.
  - *No percentages anywhere in the sequence:* remove the odds list and its highlighting (`.reveal-odds` in `src/ship-reveal.js`) and the "29% CHANCE" line on the reveal.
  - *Names.* Give each of the three hull frames a class name and each rarity a mark or variant name, in a cosmetic table beside the catalogue ("Hull 03" is a part number). The owner may rename them.
  - *Timing.* 2.0 to 2.8 s for a common result, up to 4.5 s for the rarest, any tap after 0.5 s skips to the reveal. The server's result is in hand before the build-up ends (it already is).
  - *Seams.* No "SCANNING HULL" flash (H5), no wrong-hull silhouette (H7), no dead 0.8 s, no leftover control on the reveal, no one-frame overlap on the way out (H9): the revealed ship is the same object that is then standing on the pad, so there is no cut to hide.
  - *Rolling again* replaces the ship in hand, so it asks ("Replace Aurora-class Hull 03?") and it is never the brightest control on the hub (H10).
  - *Drop rates.* Take them off the roll as asked. **Proposal:** keep one "Drop rates" card in the field guide for the paid Boosted roll, because random items bought with anything that costs money commonly have to publish their odds; if the owner wants that gone too, it goes ([question Q-2](#10-decisions-waiting-for-the-owner)).
- **B-6 · Settings (O-09, O-10).**
  - Remove "Landing suit" (`SheeTyGame.html:202`; the sync in `src/loadout-row.js`; `suit` in `src/settings.js`). The pilot decides the kit. Read an old stored value once to pick a matching pilot, then stop using it.
  - Graphics on a touch-primary device offers Auto, High, Balanced, Battery saver. No Ultra; a stored `ultra` reads as High (5.5). Say why it failed before removing it: capture the owner's phone on Ultra if you can and record what broke, so desktop Ultra does not inherit it.
  - Hide the vibration row where the browser has no vibration (every iPhone) instead of printing a warning (H4).
  - Add separate Music and Effects levels, a Reduce motion switch that follows the system by default, a Screen shake slider, a left-handed layout switch, and on iOS the silent-switch line and setting from K-6 ([questions Q-3 and Q-13](#10-decisions-waiting-for-the-owner)).
- **B-7 · Small truths.** Stat bars are scaled against the best hull in the catalogue, so Armor 16 and Ammo 400 are not the same length (H10). Each fact appears once (H10). The title does not move when a ship arrives (H11). Nothing fixed overlaps a control (H12, and the no-scroll layout removes the cause).

**Rules.** Presentation, plus: storing a guest's cosmetic faction (server, validated enum, never used in a ledger).

**Done when.** A first-time player reaches their first launch in five taps (faction, pilot, roll, keep, launch) without reading a paragraph. The hub holds the display's frame rate on the owner's phone with no gap over 33 ms. The ship fills at least 45% of the width. No percentage appears in the roll. The guest "banked" line, the Landing suit row and the Ultra option on a phone are gone. The guide and the rules agree under test. Captures: first-run flow, a common and a rare roll, the hub idle for ten seconds, each at 60 fps.

## C · Pilots: four kits

**Owner.** O-08 ("different abilities, spells, and weapon"), O-22 ("no sword or a spell caster").

**Today.** `PILOTS` in SheeT `src/pilots.js` and Ondapulse- `orbit/src/pilots.js` (the two lists must match) holds four names that are liveries on one suit model, each mapped to one of two loadouts. The server accepts `loadout: 'scout' | 'warden'` on `land` (`server/expedition.js:14`) and `expedition(loadout, stage, upgrades)` sets health and speed (`server/expedition-sim.js:80`). Every pilot has the same four buttons (input bits 1 strike, 2 dodge, 4 pulse, 8 surge). Strike is already two weapons in the rules, a three-step blade chain inside 1.7 m and a rail shot on every fifth round at range (`PILOT` in `expedition-sim.js`), but on screen it is a small gun and a label that says "Blade 1/3".

**Build.** Four pilots who look, move, fight and sound different. A default design follows. The requirement is the owner's sentence: each has their own weapon, abilities and powers, one of them fights with a sword and one casts. Change names and numbers freely; keep the four roles distinct enough that a player can tell which pilot a friend is using from across the arena.

| | **Vanguard** · marksman | **Bulwark** · juggernaut | **Wraith** · blade | **Ember** · caster |
|---|---|---|---|---|
| Look | Lean recon armour, visor, long carbine | Wide plated armour, tower shield on one arm, cannon on the other | Light dark suit, hood, a glowing energy blade | Armoured robes, a gauntlet that burns, embers circling |
| Health, pace | 120, fast | 155, slow | 110, fastest | 120, medium |
| Weapon (Strike) | Carbine, steady aimed fire. Hold to charge a rail shot that pierces a line (today's rail rule) | Arm cannon, slow heavy slugs with a small splash. Inside 1.8 m it is a shield bash that staggers | Three-hit blade chain, third hit a wide cleave that staggers (today's blade rule), with a short lunge toward the target. Throws a knife when nothing is in reach, so there is always an answer at range | Cinder bolts that bend slightly toward the target. Hold to channel a short cone of flame that leaves burning |
| Skill 1 | **Frag arc.** Lobbed grenade on a visible arc: small circle, heavy stagger | **Bastion.** A deployed energy wall that stops bolts and shells for five seconds; friends fire through it | **Blink strike.** Teleport to the target and strike from behind; two charges | **Meteor.** A marked circle at the aim point; after a short fall, heavy damage and burning ground |
| Skill 2 | **Recon drone.** Follows for eight seconds, fires on the nearest enemy and marks it to take more damage | **Seismic slam.** A long wind-up, then a frontal cone that knocks enemies down | **Veil.** Two seconds unseen: enemies lose their lock, and the next hit is doubled | **Flame wall.** A burning line that damages and slows whatever crosses it |
| Ultimate | **Orbital lance.** Paint a line; the pilot's own ship strafes it | **Siege protocol.** Five seconds of rapid piercing fire while taking far less damage and moving slowly | **Thousand cuts.** A chain of dashes through up to six nearby enemies, untouchable while it lasts | **Inferno nova.** A ring of fire that expands from the pilot |
| Dodge | Roll, brief invulnerability | Shoulder charge that knocks light enemies back; takes half damage instead of none | Blink, the longest invulnerability, shortest cooldown | Cinder step: a dash that leaves a burning trail |
| Plays like | Keep distance, pick targets, set up the big line | Hold ground, protect a partner, punish what comes close | In and out, backstabs, never stand still | Area control, burn groups, keep the floor dangerous |

**Starting numbers** in the simulation's own units (30 ticks a second, metres, today's damage scale where a guard has 58 health and the Keeper about 990):

| | Vanguard | Bulwark | Wraith | Ember |
|---|---|---|---|---|
| Strike | 11 a shot at today's rate; charged rail 2× through 13 m after a 15-tick hold | 16 a slug at 2.2 a second, 1 m splash; bash 14 and a 20-tick stagger | 10, 12, 22 with a 2.6 m cleave and a 24-tick stagger; knife 6 | 9 a bolt at 3 a second; flame cone 30 a second over 5 m, overheats after 90 ticks |
| Skill 1 | 38 in 2.2 m, 20-tick stagger, 18-tick flight, 150-tick cooldown | 4 m wall for 150 ticks, 360-tick cooldown | 34 from behind, up to 8 m, two charges of 120 ticks | 70 in 2.6 m after 24 ticks, then 12 a second for 90 ticks, 210-tick cooldown |
| Skill 2 | 240 ticks; 4 a hit three times a second; marked targets take 15% more; 420-tick cooldown | 26-tick wind-up, 4.5 m cone, 48 and a 30-tick knockdown, 210-tick cooldown | 60 ticks unseen, next hit doubled, 300-tick cooldown | 7 m line for 150 ticks, 16 a second, 30% slow, 300-tick cooldown |
| Ultimate | 30-tick paint, 14 × 2.4 m, 140 | 150 ticks, 12 a round at 6 a second piercing one, 40% less damage taken, half speed | 45 ticks, six dashes of 28 within 7 m, 60% on a repeat target | Ring to 8 m over 30 ticks, 110 and burning |
| Dodge | 4.5 m, 8 ticks untouchable, 45-tick cooldown | 3.5 m, 12 damage and knock-back, 60-tick cooldown | 5 m, 10 ticks untouchable, 36-tick cooldown | 4.5 m, 6 ticks untouchable, trail 10 a second for 60 ticks, 54-tick cooldown |

The ultimate charges from damage dealt and taken and should be ready about once in a regular planet visit and once in the boss fight.

**Contract and rules.** This is a rules change to the ground simulation.

- `land` takes `pilot` (one of the four ids). Keep accepting `loadout` from an older client and map it (scout to Vanguard, warden to Bulwark) until the old client is gone.
- Kits are frozen tables in `server/expedition-sim.js`, written like `KEEPER`, `HOSTILE` and `PILOT` are today: every action has a lead, an active window and a recovery in ticks; nothing depends on frame rate; every action emits an event for presentation.
- Input grows to five buttons (add bit 16 for the ultimate) and an aim direction. Today `controls()` insists on exactly `{x, z, buttons}`; add a quantised aim angle. On a phone the client fills it from auto-targeting or from a press-drag-release on the skill button (a circle shows where a Meteor or grenade will land); on desktop from the mouse. The rules read the same field from every platform, which is what O-31 requires.
- Upgrades a member has already bought at the Inventory station (`upgrades.suit`, `upgrades.rifle`, `upgrades.pulse`) keep their worth for every kit: map them to health, weapon damage and skill 1's rank. Nobody loses something they paid for.
- Co-op: any two kits together; no damage to friends; Bastion and Veil act on both pilots as described. Balance two-pilot health scaling for the strongest pair, not the average.
- Balance by test, not by feel: a scripted fight per kit against a fixed encounter, asserting that sustained single-target damage is within 10% across kits, that each kit can finish Kestrel IX solo without taking a hit when played perfectly, and that none can finish it by holding one button.
- Both pilot lists and the server's table are checked against each other by a test.

**Models and animation.** Four characters, not four paint jobs: distinct silhouettes at phone size, a shared humanoid skeleton so clips retarget, weapons as separate meshes on sockets, budgets from 5.6, clip set from [Appendix D](#appendix-d--animation-sets). The same models stand in the hub and the line-up. `orbit/src/forge.ts`, `foundry.ts` and `plating.ts` build today's suit from per-joint painted buffers, which is why it reads as low-detail; replace that path for pilots with skinned GLBs and keep the old suit as the fallback.

**Each ability, on screen.** For every row in the table: an anticipation pose, a release with a muzzle or cast effect and a light, a travelling projectile or a swing with a ribbon, an impact on the target with a hit reaction, something left behind where it makes sense (scorch, burning ground, a cooling barrel), and a sound for each beat. [Appendix C](#appendix-c--effect-catalogue) lists them.

**In the hub and HUD.** The line-up preview (B-2), the pilot's portrait and ability icons on the ground HUD with cooldown sweeps and an ultimate meter (F-7), and the pilot's name on the report.

**Not in this pass** unless the owner asks: pilot bonuses in space combat. That would be a flight-rules change with its own balance work.

**Done when.** A player can say what each pilot is for after one visit. The owner's two named gaps are closed: a pilot fights with a sword and one casts. The balance tests pass. The old client still lands. Captures: each pilot's full kit against a guard, a sentry and an elite, phone and desktop.

## D · Space combat

**Owner.** O-01 (the top-down view stays as it is), O-11 (too much time), O-12 (the UI needs a full upgrade; remove PWR and the LV1 with the lightning bolt), O-13 (the boss has no threat; firing and dodging is enough), O-14 (a stored shield fires on its own at half health, with a cooldown), O-15 (boss abilities need polish), O-16 (a hitch between the boss's death and the planet).

**Seen in the recordings.**

| ID | Time | What |
|---|---|---|
| F1 | A 0:11 to 0:18, B 1:50 to 1:54 | The stage 1 guardian (Violet Interceptor) dies in 7 s and in 4 s, with the pilot at full health both times |
| F2 | A 0:19, B 1:54.6 | The dead guardian becomes a dark lump like a rock with a flat orange flare |
| F3 | B 1:28, 1:53 | Two toasts for one pickup ("PULSE LASER LV2", "PULSE LASER"); three stacked with the boss's name twice |
| F4 | throughout | Unlabeled HUD parts: an orange ring with a number in it (the stage clock), "PWR 2", icon-only chips reading "LV1", "LV2", "A LV1", "×2" |
| F5 | throughout | Ships are small: Hull 03 is about 7% of the screen's width |
| F6 | A 0:23.9, 1:31; B 1:59.3 | When the HUD and dock hide (landing hand-off, extraction warp) the bottom eighth of the screen is an empty dark band |
| F7 | A 3:11 | A "CHRONO CORE" toast and +25 s on the clock arrive during the warp out |
| F8 | A 1:33, B 2:27 | On return from the planet three things land at once: an "ORBIT RESTORED" toast, a large ring across the screen, and the wormhole label already counting down from 6. The portal itself appears at the top under the HUD and is not clearly visible for about two seconds, so the real window is about four. The label is a wide three-line block on the right, not attached to the portal |
| P10 | | The flight guardian is cleared at full health in seconds; the Relay Keeper on the ground takes 26 s and 41 health. The two halves of one stage are far apart in difficulty |

**Today.** Rules: SheeT `src/abyss-simulation.js`, byte-identical to Ondapulse- `server/abyss-simulation.js`, `RULES_VERSION = 'abyss-fixed-step-v12'`, 60 ticks a second, a 720×1280 field. The encounter loop (wave, guardian, landing choice, wormhole) is switched on by the server with `ABYSS_ENCOUNTERS_V2=1` (`server/abyss-authority.js:63`). Presentation: `src/render3d.js`, `src/flight.js`, `src/hud.js`, `src/flight-optics.js`, HUD markup in `SheeTyGame.html` lines 97 to 123.

- *Clock.* A flight starts with 150 s (`remaining: 150*S`). Every new stage tops it back up to at least 150 s (line 656). A guardian's arrival guarantees at least 65 s, a major boss 95 s (444). Clearing a boss adds 30 s (652); clearing a stage without the encounter loop adds 15 s (981); a Chrono Core adds 25 s (858). The cap is 999 s. The clock is frozen during the boss intro, recovery and the landing choice (920).
- *Bosses.* `SENTINELS` (line 337): four guardians in rotation by stage (Violet Interceptor 34 health with a fan, Drone Foundry 44 with a swarm, Cinder Guardian 52 with a ring, Veil Hunter 45 with a lance) and four major bosses every fourth stage (Graviton Warden 152 with a gravity well, Rift Leviathan 243, Solar Architect 358, Null Sovereign 440). `encounterAt` (347) sets phase thresholds at 67% and 34%, a warning of 44 ticks (50 for majors) before each attack and an "exposed" window of 36 (42) after it in which the boss takes 35% more damage (635). It can be damaged at any time. The intro phase is 60 ticks, one second (599).
- *Shield.* A shield pickup is 12 s or two hits (856, 226). A stored charge (`chargers`) is spent only when the player sends `use: 'charger'` (934).
- *Wormhole.* After the landing choice the gate is open for `GATE_DURATION`, 6 s (375, 407), on the side away from the player.
- *HUD.* `#hud-power` prints "PWR n" and "Aim n" (`src/hud.js:99`); `#hud-level` prints "LVn" with a bolt (`hud.js:93`); effect chips print "LV2", "×2", "−20%" (`hud.js:40`).

**Build.**

- **D-1 · The HUD, rebuilt (O-12).** One layout from the UI kit (5.4), the same on a phone and scaled up on desktop.
  - *Remove:* "PWR n", "Aim n", the bolt and "LVn", the score cell if it has no use to the player (shards are the score that matters; keep score in the report), every chip that is only text.
  - *Top left: the ship.* A hull bar with its number, shaped rather than a plain rectangle, that flashes on a hit, shows recent damage as a trailing ghost, and pulses under 25%. Under it a thin ammo bar. Beside it shield pips for stored charges, and a ring that fills while the auto-shield is on cooldown (D-5).
  - *Top centre: the objective.* The stage's name and a progress bar toward the guardian. When a boss is on the field this is replaced by the boss bar: name, a segmented bar with ticks at 67% and 34%, a marker when the boss is exposed.
  - *Top right: clock, shards, pause.* The clock is a labelled time (a small clock icon and "1:05"), not a bare number in a ring. It turns amber at 20 s and red with a tick sound at 10 s. Pause has a 44-point target.
  - *Power-up tray,* just above the dock: one icon per active effect with a radial timer and level pips; a new pickup animates into its slot. No words.
  - *Toasts:* one queue, one line at a time, same-kind messages merged ("Pulse laser · level 2" once, F3), nothing while a warp or a cinematic is running (F7), never the same name twice in a stack.
  - *Damage direction and screen edge:* a soft red edge on the side a hit came from; a low-health vignette that is still readable in a screenshot.
  - *Dock:* fire stays where the thumb is. The stored-shield button becomes an indicator, since the shield now fires itself.
  - *When the HUD leaves* (landing, warp, cinematics) the picture takes the whole screen or cinematic bars cover the gap; never an empty dark band (F6).
- **D-2 · The clock means something (O-11).** Rules change. Starting values to tune by recorded play:

  | | Today | Start with |
  |---|---|---|
  | Flight starts with | 150 s | 80 s |
  | A new stage tops the clock up to at least | 150 s | 70 s |
  | Guardian arrival guarantees | 65 s | 45 s |
  | Major boss arrival guarantees | 95 s | 75 s |
  | Boss cleared | +30 s | +15 s |
  | Stage cleared without the encounter loop | +15 s | +10 s |
  | Chrono Core | +25 s, up to three a stage | +12 s, up to two a stage |
  | Cap | 999 s | 180 s |

  The aim: a player who clears a stage at an ordinary pace arrives at the next with 20 to 40 s in hand and has to keep moving; a strong player banks a little; nobody has two minutes spare. Running out still ends the flight the way it does today (shards kept, boss cargo lost). Time spent in the boss intro, the landing choice, planets and races stays frozen. Test with the scripted pilots in D-4 so the change is a number, not a feeling.
- **D-3 · A boss arrives (O-13).** The one-second intro becomes an entrance. Rules change only for its length (2.4 s; the clock is already frozen).
  1. *0.0 s.* Regular enemies and bullets clear (already the rule). Music ducks. The HUD's objective bar empties.
  2. *0.2 s.* A klaxon, amber warning chevrons sweep in from both edges, the screen's edges darken. "WARNING" then the boss's name and a class line ("Violet Interceptor · Guardian of the Asteroid Run").
  3. *0.8 s.* The background reacts to this boss: the star field bends for the Graviton Warden, drones swarm past for the Foundry, embers for the Cinder Guardian.
  4. *1.2 s.* The boss comes in on its own path, at full size, with its own engine sound, and the camera gives a short downward kick as it settles.
  5. *1.8 s.* Its bar slams into the top of the screen with segment ticks. Boss music starts on the hit.
  6. *2.4 s.* Control returns. Major bosses get a longer version with one signature move performed at the player before the fight starts.
- **D-4 · Bosses that have to be fought (O-13, O-15).** Rules change. Today's fight is solved by holding fire and drifting. Give each boss a reason to move, a reason to stop firing or change target, and a punish for ignoring it. Shared rules first, then a sheet for each.
  - *Armour and openings.* Outside its exposed window a boss takes 40% damage; inside, 150%. A fight is paced by its attacks, and reading them is what makes the damage.
  - *Phases.* At 67% and 34% the boss staggers for a second (a scripted beat with an effect and a sound), drops a small supply, and adds a move. Under 34% attacks come faster.
  - *Parts.* Where a sheet lists parts (turrets, drone bays, a shield emitter), each has its own health and visibly breaks; breaking one removes an attack or opens a longer exposed window. The Solar Architect's two nodes already work like this (lines 442, 575 and 636: damage is roughly halved while a node lives, and destroying one opens the boss for 105 ticks).
  - *A fight clock.* If a guardian is still alive 60 s after its intro (90 s for a major), it enrages: attacks 25% faster. It never becomes impossible.
  - *Health.* Raise it to fit the armour rule so that a new player's first guardian takes 25 to 35 s and a major boss 60 to 90 s with a starting hull. The 34 health of the first guardian is where the 4-second fight comes from.
  - *Fairness.* Every attack has a warning the player can read at phone size, a gap that a ship of the slowest hull can reach in time, and a pattern that is the same for both pilots in a wing.

  | Boss | Phase 1 | Adds at 67% | Adds at 34% | Parts and openings | How it looks |
  |---|---|---|---|---|---|
  | **Violet Interceptor** (guardian) | Strafing passes that end in a five-bolt fan aimed at the player | A feint: it starts a pass, cuts back and fires the fan from the other side | Afterburner dashes across the lower field with a contrail that burns for a second | Exposed while its engines cool after each dash: vents glow white | A fast, sharp fighter three times the player's size; violet engines; banking rolls; afterburner trails |
  | **Drone Foundry** (guardian) | Launches waves of four drones from two bays | Drones arrive in a V that closes on the player | Suicide drones with a red blink, and a repair beam to one bay | The two bay doors are parts: destroy a door and that bay stops. Exposed while a bay is open | A slow factory ship; bay doors that open; a conveyor glow; drones with their own small explosions |
  | **Cinder Guardian** (guardian) | Expanding rings of rock shards with one gap | Two rings with offset gaps | Molten trails that rotate, forcing the player to circle | Rock plates crack off as health falls; the molten core is exposed after each ring | A living asteroid: dark rock over lava; plates break away as debris; heat haze |
  | **Veil Hunter** (guardian) | Cloaks, then fires a lance down a marked lane | Two lanes in sequence | Decoys: three shimmers appear, only one is real and only that one fires | Exposed for a moment after each lance. Shots at a decoy pass through | A stealth ship with a refraction cloak; a thin charging beam; a de-cloak ripple |
  | **Graviton Warden** (major) | A gravity well that pulls ship and bullets; pulses that push out | Orbiting debris caught in the well becomes a moving shield | A collapse: the well pulls hard for two seconds, then releases a ring | Three stabiliser nodes around it are parts: each one destroyed weakens the pull. Exposed after each pulse | A ringed engine around a small black hole; lensing behind it; an accretion glow; bullets visibly curve |
  | **Rift Leviathan** (major) | Blinks across the field and fires a volley; an echo of the volley repeats a beat later | Tail sweep across a marked half | Opens two rifts that link: shots and the boss pass through | Exposed after each volley (already the rule). The tail tip is a part that ends the sweep when broken | A long segmented creature that swims; rifts as torn light; segments flash down its length when hit |
  | **Solar Architect** (major) | Rotating beams with safe gaps, behind two shield nodes (already the rule) | The nodes return once, and mirror drones redirect a beam: destroy them to open a gap | A flare: the whole field brightens toward the cap while safe pockets are marked, then burning ground | Nodes and mirror drones are parts. Its heat sinks open after a flare: exposed | A gold machine of panels and lenses; beams with heat distortion; panels that fold and unfold |
  | **Null Sovereign** (major) | Guarded on alternate attacks (already the rule); void zones that erase bullets | Void anchors appear at the field's edges: destroy them to end the guard early | Darkness closes to a circle around the ship for a few seconds with every attack still warned inside it, then a final barrage | Anchors are parts. Exposed whenever the guard drops | A black crown with a red core; space goes dark around it; the HUD glitches slightly when it acts |

  Write each as a frozen table next to `SENTINELS`, with a test per boss: (a) a scripted pilot that dodges perfectly and fires only in exposed windows wins in the target time; (b) one that holds fire and never moves loses before the boss reaches 50%; (c) one that holds fire and only dodges takes more than twice the target time. Balance later stages by the existing tier scaling. Flights that began before the encounter loop keep the classic campaign and its stage-table bosses (The Warden, Hive Carrier, The Dreadnought, The Prism, Eclipse Engine): give those the same entrance and death treatment in presentation, and leave their rules alone unless a test shows the same hold-fire weakness.
- **D-5 · The shield fires itself (O-14).** Rules change.
  - A stored shield charge is spent automatically at the moment the hull is at or below half of its maximum, the ship has no shield running, and the cooldown is clear. The shield is today's: 12 s or two hits.
  - The cooldown is 20 s, counted from when a shield ends, and it also applies after a shield from a pickup.
  - If the ship is already under half when a charge is picked up, it fires at once if the cooldown is clear.
  - The hit that takes the hull to half lands in full; the shield covers what follows.
  - In a wing each ship has its own charges and cooldown.
  - Keep accepting `use: 'charger'` so an old client does not break, as an early manual trigger under the same cooldown; the phone dock no longer needs a button for it.
  - On screen: the pips, the cooldown ring, a distinct "shield up" burst around the ship, a one-time tip the first time it happens ("Stored shields fire on their own at half hull").
  - Tests: fires exactly once at the threshold; never during the cooldown; does not fire with no charge; fires on pickup when already low; identical on both simulation copies.
- **D-6 · The boss dies, the planet arrives (O-16, F2).** Two fixes for one complaint.
  - *The death.* A sequence, 1.4 s: the last hit freezes the boss's presentation for 80 ms; cracks of light spread over the hull; a chain of small explosions walks along it; a capped flash and a thin shockwave ring; the hull breaks into pieces that tumble away, burning; shards and the boss's cargo burst out and are drawn to the ship; the music resolves. No rock, no flat flare. The effects for this are compiled when the boss spawns, not when it dies: B shows a 66 ms gap on the killing frame.
  - *The hand-off.* The 1.7 to 1.9 s of 30 fps with freezes up to 366 ms is the planet runtime being fetched, parsed and compiled while the flight is still on screen. Move every part of that out of sight: begin the network fetch when the boss spawns (the player will be busy for half a minute); do the parsing and compilation in time-sliced steps during the landing prompt, when nothing is moving fast, with a per-frame budget so the prompt itself stays smooth; and let the dive shot in [package E](#e--landing-and-leaving) cover whatever remains. Safari has no `requestIdleCallback`; slice by time with a message channel or `scheduler.postTask` where present.
- **D-7 · The wormhole offer (F8).** After a planet or a declined landing, stagger the return: the "Orbit restored" beat first, then the portal opens in clear view with its own effect, then its label, which is attached to the portal as a ring that drains with the seconds left, with an arrow at the screen edge if the portal is off to one side. The six seconds start when the portal can be seen. Today the gate is placed at the top where the HUD covers it; placing it in the open middle band and starting the count after a short opening delay is a rules change, so bundle it with this package.
- **D-8 · Everything on the field.**
  - *Scale.* Draw the player's ship and enemies larger (the hero at 10 to 11% of the field's width) without changing any hit rectangle. A player's visual may extend past its rectangle; an enemy's must not be smaller than its rectangle.
  - *Ships as 3D objects.* The view stays top-down (O-01), but ships bank into turns, pitch on acceleration, cast a soft shadow on the layer below, and light up from their own weapons and nearby explosions.
  - *Weapons.* Each of the weapon kinds (blaster, spread, laser, plasma, missiles) has its own muzzle flash, projectile, trail, impact and sound, and each level looks stronger than the last, so "LV2" never needs to be written.
  - *Enemies.* Each class has its own death: small pop, medium break-up, large chain. Hit flashes are per enemy. Debris is brief and capped.
  - *The field.* Each of the nine stage settings (Asteroid Run, Ice Field, Gravity Well, Solar Flare, Rogue Storm, Nebula Abyss, Inferno, Aurora Drift, Cinder Rift) gets three or four parallax layers with depth, its own hazard dressing and a colour grade. The planet of the stage is in the background from the start and grows as the guardian nears, so the landing has somewhere to go.
  - *Pickups* have a beam or a glow that reads at a glance, are drawn to the ship with a trail, and land with a burst in their colour.
- **D-9 · The two halves match (P10).** After D-4, a stage's guardian in space and its fight on the ground should cost a new player a similar share of their health. Record both in the balance test output.

**Rules.** D-2, D-3 (intro length), D-4, D-5 and D-7 change the flight rules. Land them as one version bump if you can (`abyss-fixed-step-v13`), in both copies in the same change, with the byte-identical check, new golden runs, and a note in the handoff about flights in the air when the owner deploys. The encounter loop is behind `ABYSS_ENCOUNTERS_V2`; make sure the classic path still passes its tests.

**Done when.** No "PWR", no bolt and "LV" on the HUD; every HUD element has an icon or a label. A stage leaves 20 to 40 s on the clock at an ordinary pace. A first guardian takes 25 to 35 s and cannot be beaten by holding fire and standing still. A stored shield fires at half hull with a visible cooldown. A 60 fps capture from the killing shot to the first frame of the descent shows no gap over 50 ms. Captures: every boss's entrance, each phase, and its death, on phone and desktop.

## E · Landing and leaving

**Owner.** O-17 (show the transition into the planet instead of the ship flying to the top of the screen and a cut), O-18 (remove the "Preparing the landing zone" screen; load during the cinematic), O-19 (atmospheric entry shows the ship flying backwards and then down; it should come in like a real landing, at an angle with the nose slightly up; remove the "Atmospheric entry" and "Landing vector" titles), O-20 (the landing itself is right; leave it).

**Seen in the recordings.**

| ID | Time | What |
|---|---|---|
| P1 | A 0:23.9 to 0:25.3, B 1:59.3 to 2:00.3 | The hand-off. HUD and dock vanish, the planet's disc disappears instead of growing, the flight view stutters for one to two seconds, A flashes the loading card for 0.27 s, then a hard cut to the film |
| P2 | A 0:28, 1:29; B 2:04 | The descent film is 6.2 s and the exit film 6.3 s, neither can be skipped, and both white out to a blank grey frame for about a second. The exit film ends on 0.8 s of a tiny ship on near-black |
| P3 | A 0:31.0 to 0:32.4 | The pilot pops in beside the ship during the film, the letterbox bars snap off so the view jumps, and the HUD appears with three enemies already on the pilot, with two 66 ms hitches |
| P7 | A 1:17 to 1:26 | After the boss, a six-second walk to the ship and a 2.2 s boarding count with nothing to do |
| P9 | B 2:26.9 | "Return to space" from the pause menu is an instant cut to the next stage: no exit, no fade |

**Today.** Flight side: SheeT `src/landing.js`, `src/approach.js`, `src/destination.js`, `src/kestrel.js`. Planet side: Ondapulse- `orbit/src/planet.ts` (film captions `'01 / ATMOSPHERIC ENTRY'`, `'02 / LANDING VECTOR'`, `'03 / ATMOSPHERIC EXIT'` at line 305; the caption element at 336; `'Preparing the landing zone…'` at 438), `orbit/src/descent.ts`, `chase.ts`, `apron.ts`, `downwash.ts`, `outpost.ts`.

**Build.** One continuous shot from the top-down field to boots on the ground, and one back. The top-down view in play does not change (O-01); these are cinematics between play.

- **E-1 · The dive, flight side (O-17).** When the landing is accepted or its count runs out:
  1. *0.0 to 0.4 s.* The HUD and dock slide away; cinematic bars ease in (never an empty band, F6). Enemy fire is already cleared.
  2. *0.4 to 1.6 s.* The camera leaves the top-down view: it tilts forward and drops behind the ship as the ship rolls and noses down toward the planet, which has been in the background all stage (D-8) and now swings up to fill the frame. The ship does not fly to the top of the screen and it does not disappear.
  3. *1.6 to 2.4 s.* The ship dives at the planet's limb; the atmosphere's glow spreads across the frame; the first plasma streaks start on the hull. This held, looping moment is where the shot waits if the planet is not ready (5.2), with the glow driven by the compositor.
  4. *The join.* Cut to the planet runtime on a matched frame: same ship position on screen, same heading, same glow colour, bars already on. A match cut on the glow, not a fade through white or black.
- **E-2 · No loading card (O-18).** Delete the "Preparing the landing zone…" card. The planet's assets load behind E-1 as described in D-6 and 5.2. If the planet runtime fails to load at all, the flight continues with the landing refused and a one-line notice; it never strands the player on a card.
- **E-3 · Atmospheric entry, nose first (O-19).** Re-stage the first part of the descent film.
  - The ship enters nose-first along its direction of travel, on a shallow glide of about 12 degrees below the horizon, with the nose held 10 to 15 degrees above the flight path, belly to the airflow, like a spaceplane. It never travels tail-first and never drops vertically.
  - Plasma sheathes the belly and nose and streams back over the hull; the camera is close on a three-quarter front view and shakes with the buffeting; sparks and ablation flecks pass the lens; the sound is a roar that thins out.
  - The ship breaks through the cloud deck into clear air: one bank to line up, the landing zone visible ahead and below, contrails from the wingtips.
  - No white-out to a blank frame (P2): the brightest moment stays under the flash cap and always has the ship's shape in it.
  - Remove the "01 / ATMOSPHERIC ENTRY" and "02 / LANDING VECTOR" captions and the caption element with them. For consistency remove "03 / ATMOSPHERIC EXIT" too.
- **E-4 · The landing itself stays (O-20).** Do not change the final approach and touchdown: the flare, the descent on thrusters, the dust and downwash, the gear and the settle are the part the owner likes. Only its hand-over into play changes (E-5).
- **E-5 · Into play without a jolt (P3).** The canopy opens and the pilot climbs out (the chosen pilot's model and animation, [package C](#c--pilots-four-kits)); the camera cranes from the landing shot up into the top-down play camera in one move as the bars ease off; the HUD arrives in sequence; enemies do not engage until control has been in the player's hands for a second (a short rules-side grace, or spawn them at a distance, whichever is simpler to prove). The ground's first frames are compiled before the film ends, so the two 66 ms hitches go.
- **E-6 · Timing and skipping.** The whole dive and descent is under 8 s the first time on a planet. After the first time it can be skipped with a tap once the planet is ready, and it shortens itself to about 4 s on later visits in the same flight. In co-op the film runs for both and a skip needs both, or it plays in full; the simulation's timing is the server's either way.
- **E-7 · Leaving.**
  - *After the boss.* Cut the dead time (P7). The walk back is six seconds with nothing in it, and boarding is a count: the server holds the pilot on the pad for `extraction.hold`, 90 ticks (`server/expedition-sim.js`, world table and line 546). Present the hold as the boarding itself (ramp down, the pilot runs up it, canopy closes, engines spool) so it is an animation and not a number. **Proposal, rules:** after a boss, bring the pad to the pilot (the ship lifts and sets down near where the fight ended; the rules already allow a per-visit pad, `s.pad`), and shorten the hold to 45 ticks.
  - *The exit shot.* Lift on thrusters, nose up, climb through the cloud into a darkening sky, then one continuous pull back and rotate into the top-down field, where the ship arrives in its flight position with the stars streaking to a stop and the HUD returning. No blank frame and no tiny ship on black (P2). The flight's effects are compiled before the join (the 333 ms freeze in A at 1:32.5).
  - *From the pause menu* (P9): after the confirm in F-9, the same exit shot in a short form.
- **E-8 · Each planet is a place.** The entry shows this planet: its colour of sky, its weather, its surface. Stage settings give the look; the Kestrel IX outpost is the model for the others.

**Rules.** Presentation, except the short engagement grace in E-5 if done in the ground rules, and the pad and hold changes proposed in E-7.

**Done when.** From the landing prompt to control on the ground there is no cut that is not a match cut, no text card, no caption, and no frame that is blank or frozen; a 60 fps capture shows no gap over 50 ms. The ship enters nose-first with its nose above the flight path. The touchdown is unchanged in a side-by-side with today's. The return to flight has no freeze. Captures of both directions, phone and desktop.

## F · Ground combat

**Owner.** O-21 ("a major visual upgrade to the player models, enemies, bosses, overall gameplay, VFX, enemy abilities… The ONLY thing well polished is the planet maps and environments. The ONLY abilities the enemies have is an AOE attack under the player. This feels like a cheap game."), O-22 (a sword, a spell caster; "the abilities, visuals, VFX, models, all look cheap and poor"), O-23 (the pause screen), O-01 (the top-down view stays).

This is the largest package and the one the owner feels most strongly about. Treat the environments as the fixed standard and bring everything that stands on them up to it.

**Seen in the recordings.**

| ID | Time | What |
|---|---|---|
| P4 | A 0:33 onward | Attack warnings are large flat opaque orange slabs that hide the floor and the pilot's feet; in the boss's second phase many red discs overlap. Damage numbers float by the boss's bar, not by the boss |
| P5 | A 1:04 | The joystick sits on top of the landing-pad art; the boss can cover the action buttons |
| P6 | A 1:13.6 to 1:15.3 | The boss's death is a zoom and a jump cut back; afterwards the parked ship fills the foreground and hides the lower third |
| P8 | B 2:25 | The pause menu shows a debug line to players ("WebGPU · 60.0 FPS over 10.0 s · 783x1392 · 2 · p50/p95/p99 17.0/21.0/22.0 ms"), says "RECONNECT WITHIN 90 SECONDS" for a pause, and looks unlike the flight's pause |
| P9 | B 2:26.9 | "Return to space" sits beside Resume, has no confirm, and drops "Unsecured cargo 2/4" in the middle of the boss fight |
| O-23 | | "Flux mesh and prism coil? I have no idea what those are as a player." |

**Today.** Rules: `server/expedition-sim.js`, 30 ticks a second. Enemies `guard` (58 health), `sentry` (46), `elite` (146), `keeper` (550 base). `HOSTILE` already defines five attacks: a guard's **charge** along a line, a sentry's aimed **burst** of bolts, an elite's **mortar**, **leap** and **sweep**. `KEEPER` cycles slam, slam, lance, vent, with a 31-tick lead and a 1.5 s exposed window. Presentation: `orbit/src/skirmish.ts` draws these almost entirely as shapes on the floor (its own header calls it a first-version presentation), and the pilot and the regular hostiles are built per joint from vertex-painted buffers (`orbit/src/forge.ts`, `foundry.ts`, `plating.ts`; `createSuit` in `outpost.ts` dresses guards, elites and one boss from the same suit). The Relay Keeper is the exception: a model (`orbit/src/keeper-relay.glb` and a lite version) posed in code by `keeper-pose.js`. So the rules have more variety than the owner can see: the first job is to make every existing attack look like what it is, and the second is to add the roster and mechanics below.

**Build.**

- **F-1 · Characters (O-21).** Replace the procedural bodies with skinned, textured, animated models built through the pipeline in 5.6: the four pilots (package C), every enemy in F-3, the Relay Keeper and the other bosses in F-5. Each has a readable silhouette from the top-down camera at phone size (shape first: shoulders, weapon, head; then colour), emissive accents in its faction or threat colour, a ground shadow, and the clip set in Appendix D. Enemies face what they attack, turn with weight, flinch when hit and fall in a way that fits how they died. Keep the old bodies as the fallback until each replacement has passed a device test.
- **F-2 · Every attack is performed, not painted (O-21).** For each attack: the attacker plays an anticipation pose for the length of the rule's lead time, with a sound and a glow on the weapon; a ground warning marks where it will land; the release is an animation with a projectile, beam, swing or impact you can see travel; the hit has light, particles, a decal and a reaction on the target. The ground warning becomes a thin bright outline with a low fill that drains or fills toward the moment of impact, in the telegraph colour, drawn under characters so feet stay visible (P4). Applied to what exists today:

  | Attack in the rules | Today on screen | Build |
  |---|---|---|
  | Guard **charge** | A strip on the floor | The guard plants, lowers its blade or shield, scrapes sparks, then sprints with a dust trail and a streak; on a hit, a knock-back and a spark burst; on a miss it skids and is open for a moment |
  | Sentry **burst** | A strip, then points | The sentry kneels and shoulders a rifle; a thin aiming laser tracks then locks; three visible bolts with tracers and muzzle flashes; impact sparks where they land |
  | Elite **mortar** | A disc | The elite braces and fires upward with a thump and smoke; shells arc visibly with a whistle; a shadow grows inside the outlined circle; explosion, crater decal, smoke |
  | Elite **leap** | A disc | Crouch, jump with a dust kick, a shadow travelling to the landing ring, a landing with a cracked-ground decal and a shock ring |
  | Elite **sweep** | A wedge | A wide wind-up with the weapon trailing light, a sweep with a ribbon arc, sparks along the ground |
  | Keeper **slam** | A disc | Both arms raised with a rising tone, a strike that cracks the floor and sends a visible wave outward |
  | Keeper **lance** | A strip | The core opens and charges with gathering particles, a thick beam with heat haze that scorches a line |
  | Keeper **vent** | Discs | Hatches open and flames or coolant spray in the marked sectors while the core glows: the exposed window, shown as an opening, not a label |

- **F-3 · A roster that needs different answers (O-21).** Rules change. Add enemy types so that a planet is not three recolours. Each has one clear job, a warning the player can read, and a weakness. Introduce them over the first six stages, one new idea at a time, and mix them by a per-planet table.

  | Type | Job | Attacks | Answer |
  |---|---|---|---|
  | **Guard** (exists) | Rushes | Charge; a quick melee swipe at contact | Sidestep the charge, punish the skid |
  | **Sentry** (exists) | Shoots from range | Aimed burst; relocates after firing | Close the distance or break line of sight |
  | **Shieldbearer** | Blocks | A front shield that stops shots; a shield bash | Flank, stagger, or break the shield with a heavy hit |
  | **Lobber** | Area denial | Slow arcing canisters that leave burning or caustic ground for a few seconds | Keep moving; kill it first |
  | **Stalker** | Flanks | Cloaks, circles behind, pounces with a short warning | Watch for the shimmer; dodge on the tell; area attacks reveal it |
  | **Swarmlings** | Numbers | Packs of six small fast biters with a short lunge | Cleaves and area skills; weak alone |
  | **Sapper drone** | Pressure | Flies to the pilot, blinks faster, explodes | Shoot it down or dodge late so it catches its friends |
  | **Warder** | Support | A tether that shields or heals another enemy; a slow orb | Break the tether by killing or staggering it first |
  | **Elite** (exists) | Mini-boss | Mortar, leap, sweep; add a grab that must be dodged | Learn the three tells |

  Each is a table entry beside `HOSTILE` with ticks for lead, active and recovery, a body radius, and events for presentation. Spawns come in waves from doors, drop pods and burrows that are part of the map, with a warning, never by popping in next to the pilot.
- **F-4 · It feels good to hit and to be hit.**
  - *Hits.* A flash on the target, a spark or splash in the weapon's colour, a short freeze of the target's animation on heavy hits, a small camera kick, a sound with weight. Kills have a larger version, and overkill sends pieces flying.
  - *Stagger and reactions.* Enemies flinch, stumble back, are knocked down by the moves that say so, and get up. A staggered enemy is visibly open.
  - *Damage numbers* sit on the thing that was hit, small for chip damage, large and coloured for a critical or a doubled hit, merged when many land at once (P4).
  - *The pilot.* Movement has acceleration and a lean; the dodge has a streak and a ghost; taking a hit has a flinch, a red edge on the screen from the side of the hit, and a brief invulnerable blink that can be seen.
  - *Targeting on a phone.* Auto-aim picks the nearest threat in the direction the pilot is moving or facing, shows a clear bracket on it, and holds it until it dies or leaves range; a tap on an enemy picks it. Press, drag and release on a skill button aims ground-targeted skills.
  - *Health and pickups.* Enemies drop small health or energy orbs now and then so a fight has ebb and flow. Rules change if added; keep it modest.
- **F-5 · Bosses on the ground (O-21).** The Relay Keeper becomes a fight with a shape, and each planet line gets its own boss on the same frame.
  - *Entrance.* The arena doors seal; the Keeper powers up or drops in; name and bar arrive as in D-3.
  - *Phase 1.* Slam, slam, lance, vent as today, performed as in F-2.
  - *At 67%.* It summons two adds through the arena's doors and gains a spinning beam that the pilot has to walk with.
  - *At 34%.* The floor itself becomes a hazard: panels electrify in a pattern that is shown a beat ahead; the Keeper's attacks chain without the long pause.
  - *Exposed windows* are an animation (the core opens) and the moment for ultimates.
  - *Death* (P6). Hold on the killing blow for a few frames, then a staged failure: sparks, a collapse to its knees, a core breach with a capped flash, and wreckage that remains in the arena. The camera eases in and eases back out to the play view in one move, no jump cut; the loot bursts out as physical drops with a beam on each. Compile these effects at the arena's start; this is the moment that ran at 10 to 15 fps under Low Power Mode on 24 December.
  - *More bosses.* **Proposal:** at least two further ground bosses on the same rules frame so that later planets are not the Keeper again, for example a fast duelist that mirrors the pilot's dodge and a burrowing beast that surfaces under marked ground. Give each a sheet like the table in D-4.
- **F-6 · Loot a player can understand (O-23).** "Flux mesh" and "Prism coil" are names without meaning. Every item gets an icon, a plain type line, a rarity colour and frame, and one sentence on what it is for ("Crafting part · used to upgrade your suit at the station"). Pickups show that card for a moment the first time each item is found. Where an item's fiction name stays, the type line carries the meaning. The names come from each world's `loot` list in `server/expedition-sim.js` (Kestrel IX: Flux mesh, Prism coil, Keeper core, Sealed cache, each with a rarity and a value). Write a description for every entry in every world; do not leave the two the owner named as the only ones fixed. Names are data the vault may already hold, so add the description and type beside the name instead of renaming it.
- **F-7 · The ground HUD.** From the UI kit: the pilot's portrait and health at the top left with shield and ultimate meters; the objective and cargo count ("Cargo 2 / 4") at the top; the boss bar when there is one; skill buttons at the lower right as icons with cooldown sweeps and a charge count, sized for thumbs, with the strike largest; the joystick appears where the thumb lands in the lower-left third and is drawn lightly so the map shows through (P5). Nothing in the world may cover the controls: the camera or the fade of tall objects sees to that (P5, P6).
- **F-8 · The world reacts.** Barrels that explode, cover that breaks, sparks from damaged machinery, grass and dust that move when something passes, scorch and impact marks that stay for a while, light from every muzzle flash and explosion on the surroundings, weather that fits the planet. The environments are the game's best asset; make the fight leave marks on them.
- **F-9 · A real pause screen (O-23).**
  - Remove the renderer line completely from anything a player can see. It moves behind a debug flag (for example `?debug=1`). `orbit/src/frame-meter.js` is where the text is built.
  - One pause design for flight, planet and race, from the UI kit: the scene blurred and dimmed behind; a title ("Paused"); Resume as the largest control; Settings (sound, controls, graphics); How to play; Return to ship, set apart from Resume, in a warning style, with a confirm that states what is lost ("Leave Kestrel IX? Cargo not yet secured: 2 of 4 will be left behind.").
  - Beside the menu: the mission card (planet, objective, cargo secured and unsecured with their icons and the plain descriptions from F-6), and the pilot's abilities with their icons and one line each, so the pause screen is also where a player checks what their buttons do.
  - The 90-second limit is a rule of the server's pause. Say it in a player's words and only when it matters: a quiet "Paused · 1:30" that counts down, turning amber in the last 20 s; "Reconnect within 90 seconds" is for a lost connection, not for a pause.
  - No focus ring after a touch; rings are for keyboard and controller.
- **F-10 · Two pilots.** Everything above works for two: effects tinted per pilot where it helps tell them apart, revive presented as a channel with a ring, shared boss bar, and the camera framing both without shrinking them to dots (on a phone it zooms out to a limit, then shows an edge arrow for the partner).

**Rules.** F-3, parts of F-4 and F-5 change the ground simulation. It runs on the server (`server/expedition.js` drives it), and the client only presents, so there is no byte-identical copy to keep in step, but there is a contract: extend the snapshot and events with new fields, never rename old ones, and keep an older client able to finish a visit. Golden-run tests for every new enemy and each boss phase.

**Done when.** The owner's own test: it no longer looks or feels cheap next to its environments. Checkable parts: every character is a skinned model with the full clip set; no attack is shown only as a floor shape; at least six enemy types with distinct jobs appear by stage 6; the Keeper has three distinct phases and a staged death with no jump cut; the pause screen has no renderer text and every item has a plain description; 60 fps holds on the owner's phone with the full roster on screen, and the Keeper's death holds 30 without a gap over 50 ms under Low Power Mode. Captures: each enemy's full attack set, each boss phase, each pilot against each enemy, the pause screen, phone and desktop.

## G · Wormhole racing

**Owner.** O-24 ("Entering the circuit" is the loading screen for the whole race; its title becomes the name of the wormhole for the level it spawned on; remove the "Quantum Sheet" title; the cinematic runs until every race asset is loaded), O-25 (black holes in different places on the track; some with a jump, where a player who is not boosting falls in and is reset, possibly losing position), O-26 (power-ups need polish and more VFX; the track and background are beautiful, but the walls and overhead pillars look cheap and clunky), O-27 (a cinematic out of the far side of the wormhole and back onto the space combat screen, overhead view, smoothly).

**Seen in the recordings** (all A).

| ID | Time | What |
|---|---|---|
| R1 | 1:37 to 3:01 | The race lasts 1:17 over 22.3 km. The stage before it took about 55 s and the planet about 65 s. For a shortcut it is the longest part of the loop |
| R2 | | Speed reads exactly 1004 km/h for most of the race (a hard cap) and 1547 in overdrive |
| R3 | 1:47, 1:59, 2:00, 2:39, 2:40 | Boost sits at 1 to 15% for almost the whole race: it refills at about 3% a second and drains in three to four seconds. "Boost empty · it refills while you cruise" fired five times |
| R4 | 1:47, 1:54, 2:00 | Notices ("Boost empty…", "Mine ready · tap it to use") run into the minimap |
| R5 | 1:54, 2:00 | Hazard and item callouts ("METEOR · 220 m RIGHT ›", "BLACK HOLE · 50 m") are small gold italics under the Boost panel. A dark pill for them was added on 24 December (`.riftRace #nextTurn:not(:empty)`, the last rule in the style block of `quantum/src/base.html`); it applies in a local Chromium build of `orbit/dist/quantum.html` but is not showing on the live race on the phone, while script changes from the same commit are. Look at the source of the live `/orbit/quantum.html` first: either the page was built without the rule or Safari is dropping it |
| R6 | 2:17 | The item bay's text wraps ("HYPERDRIVE 2.9 / S") |
| R7 | | Unlabeled: the camera button, the progress bar along the bottom, the dots on the minimap |
| R8 | 1:39 | A rolling start in fifth of six at 605 km/h while 3-2-1 counts |
| R9 | 2:59.4 to 3:01.6 | No finish line or gate is ever seen. The HUD stops at "11 M LEFT · 1:17.62" and the card says 1:17.65. The finish card sits over a dimmed frozen frame in which the ship has vanished and the whole race HUD is still drawn. "2nd" is in a serif face unlike the race HUD. The tunnel that follows repeats the same two lines |
| R10 | 2:55 to 2:56 | Finished 0.10 s behind first after a Seeker hit four seconds from the line while leading |

**Today.** Host: SheeT `src/wormhole.js` (the tunnel's markup with `<small>QUANTUM SHEET</small>` at line 134, `tunnel('Entering the circuit')` at 179, `warmRace()`, the finish card, the return lines at 198 to 199), `src/race-result.js` (`SKIP`, the share of the wave skipped per place). Race: `quantum/src/sim.mjs` (rules, re-run by `server/wormhole.js`), `quantum/src/art.js`, `detail.js`, `drive.js`, `ui.js`, `base.html`; the embedded build's display in `orbit/src/race-display.ts`, `racing.ts`, `circuit-hardware.ts` (walls and gantries); `orbit/vite.config.mjs` builds `quantum.html` from `quantum/src/base.html`.

- *Zones.* A wormhole route has 20 zones at fixed places. On the extended route the hazards are at fixed indices (`sim.mjs:142`): jumps at 1 and 11, meteors at 3 and 14, wells at 4, 13 and 19, beams at 8 and 17. A well pulls sideways from 330 m out (line 303) and deals 52 if its gate is crossed inside its width (348). A jump only sets an airborne time of 0.94 s (346). The two are unrelated and nothing makes a racer fall or reset; the reset that exists (306) is switched off in wormhole races.
- *Boost.* Refills at 3 a second while not boosting; drains at the ship's `cost` (310).
- *Items.* Five (`POWERS`, line 217): Hyperdrive, Aegis, EMP, Seeker, Mine. A racer who has been struck cannot be struck again for three seconds.

**Build.**

- **G-1 · The tunnel is the loader, and it has a name (O-24).**
  - Remove "QUANTUM SHEET" from the tunnel and from every place a player can see it in the embedded race (title, HUD, pause, finish). The standalone Quantum SheeT page keeps its own name; this is about the game's wormhole.
  - The title is the stage and the wormhole's name: "STAGE 3" over "THE EVENT LINE". Names live in one table keyed by the stage's setting, next to the stage names, and appear again on the flight's portal label, the race HUD, the finish card and the report. Defaults, for the owner to rename:

    | Stage setting | Wormhole |
    |---|---|
    | Asteroid Run | The Shatter Run |
    | Ice Field | Glacier Vein |
    | Gravity Well | The Event Line |
    | The Warden | Warden's Gate |
    | Solar Flare | Corona Slipstream |
    | Rogue Storm | Stormglass Circuit |
    | Hive Carrier | Hive Artery |
    | Nebula Abyss | Veilwater Run |
    | Inferno | Ember Throat |
    | The Dreadnought | Ironwake Passage |
    | Aurora Drift | Aurora Ribbon |
    | The Prism | Prism Halo |
    | Cinder Rift | Cinder Flume |
    | Eclipse Engine | Umbral Loop |

  - The tunnel shot runs until the race posts that every asset is loaded, uploaded and compiled at full quality: track, walls, ships, items, effects, sounds, the finish and exit shots. It has a 1.5 s minimum, loops without a visible seam while it waits, and shows progress in its own motion (5.2). No second loading state inside the race page, no low-resolution first seconds.
  - The entry is a shot, not a card: from the top-down field the ship turns into the portal, the camera follows it in, the tunnel's walls take the colours of that wormhole, the title lands, and the tunnel opens onto the track with the camera already in its chase position. The count runs as the field forms up; the player starts with control, in a fair grid position for a rolling start (R8).
- **G-2 · Black holes that move, and jumps over them (O-25).** Rules change.
  - *Placement.* Hazards are no longer at fixed indices. Each race places them from its seed (the server already owns the seed) under constraints: none in the first 12% or the last 8% of the route; at least 8% of the route between two hazards; no well on a curve tighter than a set limit; a jump-well only on a straight with a clear approach. Three to five black holes a race, of which one to three are jump-wells, more as stages rise.
  - *An ordinary black hole* pulls as today but is drawn as what it is (G-5), sits to one side of the lane, and is survivable by steering.
  - *A jump-well.* A ramp across the full width, then a gap with the black hole beneath it. A racer who is boosting (or in Hyperdrive or pad turbo) at the lip, or who crosses it above a set speed, clears the gap in a long arc and lands with a small speed bonus. A racer who is not falls short and into the hole.
  - *The fall and reset.* A short spiral into the hole with the screen pulled toward it, then the racer is set back on the track at the far lip, at rest in the centre, with one second of immunity and then a normal launch: about 2.5 to 3 s lost in total, which is what can cost a position. Aegis does not save a fall; it does shorten the reset. Fairness: the same for rivals, who judge the jump from their boost and sometimes get it wrong at lower levels.
  - *Warning.* A jump-well is announced 400 m out with its own callout and icon ("JUMP · BOOST TO CLEAR"), a line of boost chevrons on the approach, and one boost pad or refill before it so that no racer arrives without the means to clear it.
  - *Boost economy* (R3) has to support this: refill faster (start with 6 a second), give a refill for clean driving (a near miss, a clean jump, a slipstream behind a rival), and keep the pad before each jump-well. The "Boost empty" notice then becomes rare; cap it at once a race in any case and keep notices clear of the minimap (R4).
  - *Tests.* Determinism for a seed; placement constraints; a racer boosting clears every jump-well on every route; a racer who never boosts falls into every one; the server's re-simulation agrees with the client; rivals finish every race.
- **G-3 · A version on the race rules.** Before G-2, give `quantum/src/sim.mjs` a rules version, send it with the result, and have `server/wormhole.js` refuse a mismatch with a clear message (5.7).
- **G-4 · Length and pace (R1, R2, R10).** **Proposal.** A shortcut should not be the longest part of a stage: aim for 50 to 60 s. Let top speed build with clean driving instead of sitting on a cap for a minute, so the speedometer moves. Leave the three-second strike guard, and add a short immunity inside the last 300 m so a race is not decided by an unanswerable hit at the line; or keep it brutal if the owner prefers that ([question Q-6](#10-decisions-waiting-for-the-owner)).
- **G-5 · Power-ups and hazards that look like something (O-26).**
  - *Pods* on the track: a rotating container with a holographic icon of what it holds, a light beam, and a pickup burst in the item's colour.
  - *Hyperdrive:* a charge-up whine, a launch flash, a speed tunnel around the ship (stretched stars, radial streaks, a field-of-view kick), long engine plumes with heat haze, and a ripple on the track surface behind.
  - *Aegis:* a hexagonal shield that forms panel by panel, flares where it is hit, and breaks into fading shards when it ends.
  - *EMP:* an expanding blue-white sphere with arcs that jump to nearby ships; jammed ships crackle, their engines stutter, and the victim's HUD glitches for the length of the jam.
  - *Seeker:* a launch flash, a missile with a smoke ribbon that visibly weaves toward its target, a lock-on warning for the target with a direction marker and a rising tone, and an explosion with debris. Give the target a way to respond that the rules already allow (Aegis, a late swerve if that is a rule; do not invent a counter without adding it to the rules).
  - *Mine:* a deployed device that unfolds, arms with a blink and a rising pitch, glows in the dropper's colour, and detonates with a shockwave ring.
  - *Black hole:* a dark sphere with an accretion disc, light bending around it, debris spiralling in, track panels flexing toward it; the pull is visible on the ship's trail before it is felt.
  - *Meteor, beam, ice:* a falling body with a shadow and an impact, a beam with a visible emitter and a cycle the player can read, frost that spreads over the track with a change in the ship's handling sound.
  - *HUD.* The item bay shows a large icon, the item's name on one line (R6), and a pulse when it is ready. Callouts get the pill and an icon (R5). Camera, progress and minimap get a label or a legend the first time (R7).
- **G-6 · Track hardware (O-26: "the track walls and overhead pillars look cheap and clunky").** Replace the walls and gantries with a modular kit built in Blender (`orbit/art/` already holds the scripts for other kits):
  - *Walls:* low energy barriers on sculpted emitter posts, with a translucent field between them that ripples and sparks when a ship scrapes it, light strips that pulse in the direction of travel, and broken or flickering sections near hazards.
  - *Overhead:* slender arches and ring gates with holographic banners (sector number, the wormhole's name), running lights that chase toward the next turn, cables and trusses with real silhouettes, not blocks.
  - *Rhythm:* five or six pieces instanced along the route with rules for spacing, so structure frames the view without hiding the next corner; nothing overhead on the approach to a jump.
  - *Surface:* a trim sheet with panel lines, wear and emissive lane guides; boost pads and gates as built objects with their own light.
  - One trim sheet and instancing keep it cheap (budgets in 5.6). Compare side by side with today's at race speed, not in a still.
- **G-7 · The finish and the way out (O-27, R9).**
  - *A finish that can be seen:* a gate at the end of the route with the wormhole's exit behind it, visible from 300 m, with the last distance counted down.
  - *Crossing:* a flash of light through the gate, slow motion for half a second, the place in large type in the game's display face, then time, gap and reward. The race HUD leaves before the card arrives; the card sits over the moving exit shot, not a frozen frame. The timer on the HUD and the card show the same number.
  - *The exit shot:* the ship bursts out of the far mouth of the wormhole into open space; the camera, still behind it, rises and rotates in one move up into the top-down view while the ship rolls level and settles into its flight position; the mouth collapses behind; stars streak and stop; the flight HUD returns in sequence and the wave resumes at the point the place earned. Under three seconds, no cut, no second tunnel repeating the card's text. The flight's field is compiled and warm before the join.
  - *Not finishing:* the same shot in a short form with a line that says the wave resumes where it was left.

**Rules.** G-2, G-3 and G-4 change the race rules and the server's re-simulation together. G-1, G-5, G-6 and G-7 are presentation.

**Done when.** "Quantum Sheet" appears nowhere in the game's race. The tunnel shows the stage's wormhole name and ends only when the race is fully ready, with no gap over 50 ms and no reduced-quality first seconds. Black holes are in different places in different races; a jump-well resets a racer who does not boost and is cleared by one who does, under test. Walls and gantries are the new kit. From the finish gate to control in the top-down field is one shot with no frozen frame. Captures: entry, each item, each hazard, a cleared jump-well and a fall, the finish and exit, phone and desktop.

## H · Extraction and the flight report

**Owner.** O-28 ("a full make over… more like a game screen with more visuals and VFX. It also needs a Return to universe button").

**Seen in the recordings** (A 3:08 to 3:20).

| ID | What |
|---|---|
| E1 | The report says "BOSSES 1" after two were beaten (the guardian in space and the Relay Keeper on the ground) |
| E2 | "Banked when you boarded: +1 ◆ on top of the shards above" is hard to parse. The HUD said ◆ 40 and the report says +40 |
| E3 | A guest's buttons are "Sign in & save" and "Restart game", which wraps to two lines; a member's says "Fly again" |
| E4 | The background animates at about 20 fps |
| F7 | A Chrono Core toast and +25 s land during the warp out |

**Today.** SheeT `src/practice-run.js` (the report; line 56 picks "Restart game" or "Fly again", line 59 "Sign in & save"), `src/flight.js` (line 431 relabels the button for server-tracked guests), `tests/practice-history.test.mjs`. The page already has a link back to the hub (`#universe-return`, `SheeTyGame.html:23`, to `https://www.sheethole.net/#return`).

**Build.**

- **H-1 · The extraction itself.** A shot: the warp charge builds around the ship, the field's enemies fall away, the ship jumps with a streak and a capped flash, and it arrives in the station's approach with the hub's bay ahead. No pickups or toasts during it (F7). The report is laid over that arrival scene.
- **H-2 · The report as a debrief screen.** Full-bleed, in the hub's 3D scene (the ship that flew, showing the damage it took, on the pad or on approach; the pilot beside it), with the result built up in beats that a tap can skip:
  1. *The headline:* "Extraction complete" (or "Hull lost", "Out of time") in the display face, with a stinger and a burst in the outcome's colour.
  2. *The run:* stages cleared, time, the route taken as a small strip of icons (stage, guardian, planet, wormhole and place), bosses beaten counted across space and ground (E1).
  3. *The haul:* shards count up with a stream of shards flying into the counter; each item of loot flips in as a card with its rarity frame, icon and plain description (F-6); crystals and artifacts in the same style. One sentence per source at most, in plain words: "Shards banked: 40", "Kestrel IX cargo: 1 crystal" (E2).
  4. *Progress:* hull XP as a bar that fills, with a level-up burst if it crosses; for members, faction XP that this run made available and a control to deposit it; hull wear and the repair cost if any.
  5. *A medal or grade* for the run (**proposal**): a small set of criteria the player can see (no hull lost, time left, bosses, race place).
- **H-3 · The buttons.** Three, always in the same places: **Fly again** (primary), **Hangar**, **Return to Universe**. Guests get a fourth, set apart: **Sign in to keep this**. "Return to Universe" goes to the hub with the short transition from A-5.
  - "Restart game" goes. If a guest's next flight really does start from stage 1 with a new roll, the button says what it does ("New run"), and the report says what was kept and what was not. Settle this with H1 in package B first.
- **H-4 · The other outcomes.** The same screen, in its own colour and tone, for a lost hull, a timeout, a pause that ran out, and a lost connection, each with what was kept, what was lost and why in one line. The pause and connection reports added on 24 December keep their wording.
- **H-5 · Frame rate.** The background holds the display's rate (E4): the scene is the hub's, already loaded, with a lighter effect budget while the counters run.

**Rules.** Presentation. Counting ground bosses in the report needs the flight's summary to carry them; check what the server sends before adding a field.

**Done when.** The report reads as a game's debrief: the ship and pilot are on screen, rewards arrive as animated beats, every number has a label, bosses are counted correctly, "Return to Universe" is present on every outcome, and the screen holds the display's frame rate on the owner's phone. `tests/practice-history.test.mjs` and the report tests are updated to the new wording. Captures of each outcome for a guest and a member, phone and desktop.

## I · Guests and factions

**Owner.** O-29 ("I do not want guest users to be able to contribute to faction XP").

**Today.** As far as the code shows, a guest cannot contribute now: pledging and depositing are actions on the signed-in route only (`joinFaction` and `depositLoot` in `server/sheet-id.js` around lines 254 to 262), ground crystals are stowed to a vault only for accounts (`server/expedition.js`), the guest record holds rolls, shards and hull progress (`server/abyss-guest.js`), and its `transfer()` at sign-in moves shards, artifacts and hull progress but no crystals. Faction XP comes from ground-boss crystals and from guardian and major-boss shards credited to the pilot's vault on extraction (`FACTION_RULES` in `server/abyss-faction.js`).

**Build.** Make the owner's rule a tested guarantee instead of a side effect.

- **I-1 · Tests that state the rule.** (a) No request made as a guest can change any faction total or any member's faction XP, whatever its body: cover `joinFaction`, `depositLoot`, landing, extraction, the race result and the co-op paths. (b) A guest's flight that beats a guardian, a major boss and a ground boss leaves every faction total unchanged. (c) Signing in after guest play moves nothing that can become faction XP: no crystals, no boss shards, no vault lines. (d) In a wing of a member and a guest, the member's share is credited and the guest's is not, and the guest's presence neither raises nor lowers the member's.
- **I-2 · One guard in one place.** Put a single check at the point where faction XP is written (the store function that settles a deposit), refusing any subject that is not a signed-in member with a pledge, so a future route cannot bypass it by accident.
- **I-3 · Say it once, kindly.** The faction step in onboarding (B-2) tells a guest they fly under the colours and that faction XP needs an account. The report shows a guest what a member would have earned for their side ("Sign in to fight for The Concord"), as an invitation, not a penalty. The hub's standings never count guests.
- **I-4 · Nothing else is taken away.** Guests keep everything they can do today. This package removes no guest feature.

**Rules.** Server guard and tests; no balance change.

**Done when.** The four tests pass and the guard exists. A guest sees their faction's colours and a clear line about XP, and no screen suggests a guest's play counted.

## J · The desktop edition

**Owner.** O-31: "Desktop gameplay, screen size, visuals, etc should be a lot better than mobile." "The desktop version will need to be polished, optimized, and have more of a 3d look and feel using the same rules for cross platform coop play."

**Today.** At 1920×1080 the hangar puts the bay on the left and the menu on the right. In flight the 720×1280 field is a portrait column in the centre of a wide backdrop, with two corner panels ("FLIGHT SYSTEMS", "LOCAL SCAN") and keyboard hints. It is the phone game with margins. Keyboard and gamepad input exist (`src/controls.js`, `gamepad-fire.js`, `controller-menu.js`; `orbit/src/input.ts`; `quantum/src/drive.js`).

**The contract: one game, two presentations.** A phone pilot and a desktop pilot fly the same flight together. Everything in this list is identical on every device, and a test holds it there:

- The simulations, their tick rates (60 flight, 30 ground, the race's own step), their field sizes, speeds, hit volumes, damage, cooldowns, spawn tables and random streams.
- The inputs the rules read: the same fields, the same quantisation, the same rate. A mouse gives a finer aim angle than a thumb only up to the shared quantisation; auto-aim assistance is a property of the input device's client, tuned so that neither device is the better one to play on, and it is the only thing that differs.
- What can be seen that matters: any enemy, bullet, warning or pickup that can affect a player is visible to that player on both devices at the moment it matters. A wider desktop view may show more scenery; it must not reveal threats earlier in a way that changes outcomes in co-op. Where the wide view would, frame it (below).
- Rewards, progression, accounts, factions.

Everything else may differ, and on desktop it should.

**Build.**

- **J-1 · Flight with depth (the "3D look and feel").** The rules stay on their flat 720×1280 field. The desktop camera is a perspective camera pitched back 15 to 20 degrees from straight down, so the field recedes toward the top of the screen and everything on it has height: ships bank and cast shadows on layers below, bullets and beams are lit volumes, explosions have depth, asteroids tumble past above and below the play plane, the stage's planet turns far beneath.
  - Keep the pitch small enough that the far edge of the field is drawn at no less than 80% of the near edge's scale and aiming stays honest; ease the pitch flatter during dense bullet patterns if testing shows it hurts reading.
  - The play field is a framed lane in the middle of a wide scene. The space to either side is world, not black bars: fleet traffic, debris fields, the stage's set pieces, enemies visibly flying in from outside before they enter the field. A subtle edge treatment shows where the field ends.
  - The HUD uses the side space as instrument clusters from the UI kit, angled slightly toward the centre like a cockpit, never over the field.
  - The camera moves a little with the ship, kicks on heavy hits, and pulls back for bosses, whose entrances (D-3) use the full width.
  - **Proposal:** a "Classic top-down" option in desktop settings that uses the phone's flat camera, for players who prefer it.
- **J-2 · Ground on desktop.** A wider view from a lower, more cinematic camera angle than the phone's, with longer sight lines across the map, depth of field at the far edge, full-resolution shadows and ambient occlusion on the environments the owner already likes. Enemies still become dangerous at the same ranges; if the wide view shows spawns the phone would not, bring the spawn warning forward on the phone instead of hiding the world on desktop.
  - Mouse and keyboard: WASD to move, the mouse aims, left button strikes, right button or Space dodges, Q and E are the two skills, R or F the ultimate, Esc pauses. All rebindable.
  - A cursor reticle that shows range and, for ground-targeted skills, the landing circle.
- **J-3 · Race on desktop.** A wider field of view, a cockpit and a far chase camera, more track-side detail and traffic in the tunnel, motion blur as an option, wheel or stick steering with analogue throttle if a controller is present.
- **J-4 · Hub and menus on desktop.** The hub scene fills the window in 16:9 and wider; the ship and pilot sit off-centre with panels on the other side; hover states, tooltips with the plain item descriptions, keyboard navigation, a visible focus ring for keyboard and controller. The first-run flow and the roll use the full width. Menus are never a phone column stretched or centred in a void.
- **J-5 · Controllers.** Full play with a gamepad on every screen, with button glyphs that match the pad that is connected, rumble where the browser supports it, and a controls page that shows the layout.
- **J-6 · Windows of every shape.** Fullscreen from a button and from F11; 16:10, 16:9, 21:9 and 32:9 without stretching (the field stays its shape, the world fills the rest); 1080p to 4K with dynamic resolution; 120 and 144 Hz displays, with rendering interpolated between simulation ticks so motion is smooth above the tick rate; a resize never restarts or blanks the game.
- **J-7 · The desktop visual tier.** From 5.5: cascaded soft shadows, ambient occlusion, volumetric light in the hub and on planets, screen-space reflections on the bay floor and wet ground, depth of field in cinematics, higher-resolution textures (2K and 4K sets), double the effect budget, better anti-aliasing. Use WebGPU where the browser has it and fall back cleanly where it does not. Auto picks a tier from a short measurement on first run; integrated graphics get a tier that holds 60.
- **J-8 · Cross-play, tested.** A scripted co-op session with one desktop client (wide window, mouse and keyboard) and one phone client (390 wide, touch) in the same wing and on the same planet: both stay in step with the server for a full loop, both see every warning for every attack that can hit them, both get the same result. Run it in CI with two browser contexts.

**Rules.** None. If any desktop feature seems to need a rules difference, it is the wrong feature.

**Done when.** At 1920×1080 and 2560×1440 the game fills the window with a scene that has depth, on every screen; nothing looks like a phone layout with margins. A desktop player and a phone player complete a co-op loop together under test. 60 fps or better holds on a mid-range desktop GPU at High, and integrated graphics hold 60 at the tier Auto chooses. Every action is reachable by mouse and keyboard and by controller. Captures at both resolutions of every mode, and a side-by-side with the phone for each.

## K · Audio

Neither recording has sound: the phone's ring switch was on silent, and Web Audio in Safari follows that switch unless the page asks for a playback audio session (`navigator.audioSession.type = 'playback'`, where the browser has it). Whether the game should play through the switch has been an open owner question since W-41; see [question Q-13](#10-decisions-waiting-for-the-owner). This package is a **proposal** in the sense that the owner did not list it, but "AAA" (O-30) is not reachable without it, so build it unless the owner says otherwise.

**Today.** Flight plays four short samples and synthesises the rest with Web Audio (`src/audio.js`; files in `public/Sounds/`). The race synthesises tones and a simple score (`quantum/src/state.js`). Check what the planet runtime plays; the pause menu has one sound control.

**Build.**

- **K-1 · One audio layer** shared by the three runtimes: a mixer with buses (music, effects, interface, voice or stingers), a limiter, ducking of music under large effects and callouts, voice limits per category, spatial panning by screen position, and the settings from B-6. It unlocks on the first gesture, suspends when the page is hidden and resumes cleanly.
- **K-2 · Music that follows play.** A theme for the hub; per-stage flight music in layers (calm, combat, boss) that cross-fade on the bar when the state changes; a ground set per planet with the same three layers; a driving race track that lifts on the final stretch; stingers for boss entrances and deaths, level-ups, the roll's reveal by rarity, extraction and failure. Transitions between modes carry the music through the tunnel shots so there is never silence at a seam.
- **K-3 · A sound for everything that moves.** Every weapon and level, every hit by material, every enemy's anticipation, attack and death, every ability of every pilot, every pickup, every boss move, every item in the race, engines that follow speed, footsteps by surface, ambience for each place, and every interface action (hover, press, confirm, back, error, panel open and close). Anticipation sounds matter most: they are a second warning channel for attacks.
- **K-4 · Sources.** First-party sound made for the game, generation tools connected to your session with each generation recorded in the provenance register, or packs the owner has bought that allow redistribution in a web game (asset class 2: files stay in the private store, 2.5). Never audio ripped from another game or from Epic-published samples.
- **K-5 · Delivery.** Short effects in one or two sprite files per mode, music streamed, everything decoded before it is first needed (5.2). Budget: under 3 MB for a mode's effects, music streamed at a sensible bitrate.
- **K-6 · The silent switch on iOS.** By default the game respects it, and says so once under the sound controls: "Sound follows your phone's silent switch." Beside it, a setting "Play sound in silent mode", off by default, that requests the playback audio session. Flip the default if the owner answers Q-13 that way.

**Done when.** With the ring switch on, a full loop has music throughout that changes with the action, no silent seam, and no action without a sound. A recording with sound is attached to the handoff.

## L · Performance and loading

**Owner.** O-16 by name, and "optimized" in O-31. The measurements are in 3.1.

**Budgets** (owner's iPhone class, Safari, 60 Hz; hold the same shape at 30 Hz under Low Power Mode).

| | Budget |
|---|---|
| In play (flight, ground, race, hub, report) | 60 fps; 99th-percentile frame under 20 ms; no gap over 33 ms |
| Any transition between modes | No gap over 50 ms; no visible frame that is blank, frozen or a placeholder |
| Under Low Power Mode | 30 fps with no gap over 66 ms in play and none over 100 ms in a transition |
| First interactive hub, warm cache | Under 3.5 s from navigation |
| First interactive hub, cold on mobile data | Under 6 s |
| Tunnel into the race or dive into a planet | Under 4 s typical; never a text card |
| GPU memory on a phone | Under 350 MB with one mode live and the next warming |
| Desktop, High tier, mid-range GPU | 60 fps minimum at 1440p; no gap over 25 ms |

**Build.**

- **L-1 · The gate from 5.1,** with marks around every transition in this file, a device-capture procedure (Appendix E), and a table in `docs/abyss/PERFORMANCE_BENCHMARKS.md` updated at each milestone with before and after.
- **L-2 · The seams measured on 24 December,** each closed and re-measured:

  | Seam | Measured | Fix lives in |
  |---|---|---|
  | Flight to planet | 1.7 to 1.9 s at about 30 fps, freezes to 366 ms, loading card | D-6, E-1, E-2 |
  | Guardian's death | 66 ms gap on the killing frame | D-6 |
  | Descent film to ground control | Two 66 ms gaps, bars snap | E-5 |
  | Relay Keeper's death under Low Power Mode | 10 to 15 fps for one to 2.5 s (earlier recordings) | F-5 |
  | Exit film to flight | One 333 ms freeze | E-7 |
  | Hub ship and roll reveal | 30 fps | B-1, B-5 |
  | Report background | About 20 fps | H-5 |
  | Reveal to hub | One-frame overlap | B-5 |

- **L-3 · Memory and lifetime.** Three runtimes in one session is where phones run out. Dispose of a mode's GPU resources when it is two transitions away; keep the next one warm and the last one cold. Handle a lost context by rebuilding the scene, not by reloading the page. Play ten loops in a row on a phone and confirm memory returns to its starting level.
- **L-4 · Payload.** Per-mode bundles, compressed textures and geometry, fonts subset to the characters used, nothing loaded for a mode the player has not approached. Record the transfer size of first load and of each mode in the benchmarks file and do not let them grow without a line saying why.
- **L-5 · Heat and battery.** A phone that throttles after ten minutes is not at 60. Measure a 15-minute session; if the frame rate falls, Auto steps the tier down before the player sees it.

---

## 7. Order of work

Ship in slices that each leave `main` playable and each give the owner something to see. Do not build all the foundations and show nothing for a month; do not ship the big rebuilds without the foundations under them. Within a milestone, do the items the owner named before the proposals.

| Milestone | What lands | Why here |
|---|---|---|
| **M0 · Quick truths** (days) | Remove: the guest "banked" line (B-3), Landing suit (B-6), Ultra on touch devices (B-6), the percentages on the roll (B-5, text only for now), "PWR" and the bolt-LV chip (D-1, removal only), the act titles and the loading card where the card can already be dropped safely (E-2, E-3), the renderer line on the pause screen (F-9), "QUANTUM SHEET" (G-1). Add: "Return to Universe" on the report (H-3), plain item descriptions (F-6), the guest faction-XP tests and guard (I). Fix: the live race callout pill (R5), the one-frame reveal flashes (H5, H7, H9), duplicate toasts (F3), the report's boss count (E1). Settle H1 (is guest progress being dropped?) | Every one is a sentence from the owner that can be true this week, and none needs new art |
| **M1 · Foundations** | Frame-time gate (5.1), stage loader (5.2), effect kit with its first twenty effects (5.3), UI kit with type, icons and panels (5.4), tiers (5.5), asset pipeline with validation and turntables (5.6), audio layer (K-1). The race-rules version (G-3) | Everything after this is built from these |
| **M2 · Seams** | Flight to planet with the dive and no card (D-6, E-1 to E-5), planet to flight (E-7), tunnel as the race's loader with wormhole names (G-1), finish gate and exit shot (G-7), extraction shot (H-1). All measured against package L | O-16 to O-19, O-24, O-27: the owner listed more seams than anything else |
| **M3 · Space combat** | HUD rebuild (D-1), rules v13: clock, shield, boss intro, boss mechanics, wormhole placement (D-2 to D-5, D-7), boss deaths, field and weapon effects (D-6, D-8) | O-11 to O-15 |
| **M4 · Ground combat** | Pilot models and kits (C), enemy models and performed attacks (F-1, F-2), the roster (F-3), feel (F-4), the Keeper and one more boss (F-5), ground HUD (F-7), pause screen (F-9), co-op (F-10) | O-08, O-21 to O-23. The largest block; start its asset production during M1 so models are arriving while M2 and M3 are built |
| **M5 · Hub and entry** | The wormhole arrival (A), the 3D hub (B-1), onboarding in the owner's order (B-2), the roll as a staged arrival (B-5), field guide (B-4), settings (B-6), the report as a debrief (H-2 to H-5) | O-02 to O-07, O-28. Needs the pilot and ship models from M4 |
| **M6 · Race** | Seeded wells and jump-wells with the boost economy (G-2), length and pace (G-4), item and hazard effects (G-5), track kit (G-6) | O-25, O-26 |
| **M7 · Desktop edition** | Depth camera and wide scene in flight (J-1), ground, race, hub and menus (J-2 to J-4), controllers and windows (J-5, J-6), the desktop tier (J-7), cross-play test (J-8) | O-31. Each earlier milestone must already work on desktop; this is where it becomes better than the phone, not merely working |
| **M8 · Sound and hardening** | Music and the full sound set (K-2, K-3), memory and heat (L-3, L-5), accessibility pass, a full owner-style playthrough recorded on a phone and a desktop, the benchmarks table final | The last 10% that makes it feel finished |

Asset production runs alongside from M1: pilots first, then the guardian and major bosses, then the ground roster, then the hub and the track kit. The register (9) says who is making what.

At the end of each milestone: gates pass, evidence is captured, the handoff has an entry, and the owner is told in plain words what can be seen and what must be deployed to see it.

---

## 8. Verification and evidence

**Gates, unchanged from V1.9 and the release notes:** SheeT `npm test`, `tsc --noEmit`, the guest build, `tests/phone-hangar.py`; Ondapulse- `node --test test/*.test.js`, `orbit` `npm test` and `tsc`, `quantum` `npm test` and `quantum/runtime.py`, `nexus` tests and `nexus/portal-test.py`, `deploy/universe` `test_release`, and `cmp` on the two flight-rules files. After code lands in both repositories, the pin in `deploy/deployment-manifest.json` is updated in its own commit. Documentation-only commits need no new pin.

**New gates this pass adds.**

| Gate | Fails when |
|---|---|
| Frame-time (5.1) | A synchronous compile, texture upload or long task falls between two transition marks |
| Asset validation (5.6) | A model breaks its budget, lacks a socket or clip, ships uncompressed, or has no register row |
| Private-asset guard (2.5) | A known private hash or an ignored path is staged |
| Rules goldens | A seeded flight, ground visit or race no longer reproduces its recorded result without a version bump |
| Balance (C, D-4) | A pilot kit or boss falls outside its target range under the scripted pilots |
| Guest faction XP (I-1) | Any guest path changes a faction total |
| Cross-play (J-8) | A phone and a desktop client diverge in one co-op loop |
| Guide matches rules (B-4) | The field guide states a number the rules do not |
| Accessibility | A flash exceeds the cap; a control has no label; reduced motion still shakes or zooms; text falls under the minimum size |

**What only a device can show.** Software rendering in a container cannot measure a phone. For every transition and every heavy scene, capture on a real phone at 60 fps and run Appendix E on it; ask the owner for a recording when you have no device. Say in the handoff which numbers are from a device and which are not.

**Evidence** goes in `docs/web-polish/evidence/v23/` (and on): before and after captures from local builds against the mock (`tools/mock-api.mjs`), at 390×844 and 1920×1080, plus turntable sheets for each asset. Captures come from your own builds. Frames from the owner's recordings, account responses and anything from the live site with a signed link stay out of Git (2.7 rule 7).

**How to phrase a claim.** Each line in a handoff says how you know: read in source, built, run locally in which browser, seen on a device, or seen live. "Live" only after looking at the live site following an owner deploy.

---

## 9. Records

Keep the existing files; add nothing new unless one of these cannot hold it.

| File | Write |
|---|---|
| `docs/web-polish/HANDOFF.md` | An entry per session, newest first: what changed, contracts published, what the other agent needs, what was verified and how, what is open. Claims on files |
| `docs/web-polish/ISSUES.md` | One row per package item as it is taken up (the O-, H-, F-, P-, R-, E- IDs map to W- rows), with status |
| `docs/abyss/DECISIONS.md` | Every design default you changed from this file and why; the renderer decision in 5.3; each rules bump with what it means for flights in the air |
| `docs/abyss/PERFORMANCE_BENCHMARKS.md` | The table from 3.1 and package L, re-measured at each milestone |
| `docs/web-polish/ASSET_PROVENANCE.md` | A row for every asset that enters the game: class, source, tool and account, prompt or script, licence, output name and hash |
| `docs/web-polish/TRIPO_ASSET_REGISTER.md` | Claims, task ids, attempts, credits spent, accepted or rejected and why |
| `ENVIRONMENT_VARIABLES.md` | Every new switch, its default, and what the owner must set for it to take effect |
| SheeT `HANDOFF.md` | The game-side half of each entry, pointing at the Ondapulse- entry |

---

## 10. Decisions waiting for the owner

None of these blocks you. Each has a default; build to the default, record it, and change course when the owner answers. They are numbered Q- so they are not confused with the items of package D.

| ID | Question | Default until answered |
|---|---|---|
| Q-1 | Licensed (class 2) pack files cannot sit in a public repository. Make the repositories private, or keep them public with a private asset store? | Private store outside Git with first-party fallbacks (2.5) |
| Q-2 | Percentages come off the roll (O-07). Should a "Drop rates" card remain in the field guide for the paid Boosted roll? Published odds are commonly required for paid random items | Keep the one card in the guide; nothing on the roll itself |
| Q-3 | Add music and effects levels, reduce motion, screen shake and left-handed options to Settings? | Yes |
| Q-4 | Pilot names, kit names and hull names in this file are placeholders. Keep, or rename? | Keep until renamed; all are cosmetic tables |
| Q-5 | Wormhole names per stage (G-1) | The table in G-1 |
| Q-6 | Race length 50 to 60 s and a short immunity on the final 300 m (G-4)? | Yes to the length; yes to the immunity |
| Q-7 | A member's upgrades bought for the old two suits map to every new kit (package C). Agreed? | Yes: nobody loses a purchase |
| Q-8 | A guest picks a faction for colours only; at sign-in it is offered as the pledge, not made for them. Agreed? | Yes |
| Q-9 | Is guest progress meant to survive between visits (H1)? The recordings suggest it did not | Treat a reset as a bug until told otherwise |
| Q-10 | "Classic top-down" as an option on desktop beside the new depth camera (J-1)? | Offer it |
| Q-11 | Which of the owner's purchased packs are from sellers other than Epic and may be converted (class 2), by listing? | Treat every unlisted pack as class 3 and use first-party assets |
| Q-12 | Should a stored shield still be triggerable by hand before half hull (D-5)? | Yes on keyboard and controller; no button on the phone dock |
| Q-13 | Should the game play sound when the iPhone's ring switch is on silent (open since W-41)? | Respect the switch; offer "Play sound in silent mode" in Settings, off by default (K-6) |

---

## 11. What not to do

- Do not change the top-down view in play on the phone (O-01), the landing-vector touchdown (O-20), or the planet environments the owner called well polished.
- Do not give any platform its own rules, and do not let presentation decide an outcome.
- Do not edit one copy of the flight rules without the other, and do not change rules without a version, goldens and a handoff note.
- Do not put Epic-published content, anything rendered from it, or any file from a licensed pack into these public repositories. Do not open the Ascension project.
- Do not copy a character, creature, interface, icon, effect, sound or name from another game, and do not feed third-party footage to a generator.
- Do not commit the owner's recordings or frames from them, secrets, account data or signed links.
- Do not run production commands, change production environment variables, touch the SP ledger, or say that something is live without seeing it live.
- Do not buy plans, credit packs or overage, add a payment method, or start new paid cloud resources.
- Do not add a loading card, a spinner, a blank frame, a hard cut or a text screen where this file asks for a shot.
- Do not add visual noise that hides the pilot, a warning or a safe path; do not exceed the flash limits; do not ignore reduced motion.
- Do not replace a working asset with a new one that has not been compared side by side and tested on a device, and do not delete the fallback until it has.
- Do not take anything away from guests beyond what the owner asked (the "banked" line and faction XP).
- Do not leave a screen half-migrated to the new kit at the end of a milestone.
- Do not report done from a container alone. The owner judges this on a phone and a desktop; so must the evidence.

---

## Appendix A · The two recordings, minute by minute

Times are minutes and seconds into each file. Frame-accurate moments were checked on consecutive 60 fps frames.

**Recording A · 3:20 · red hull, pilot Wraith, guest**

| Time | What is on screen | Findings |
|---|---|---|
| 0:00 to 0:11 | Stage 1, Asteroid Run, waves | F4, F5 |
| 0:11 to 0:18 | Violet Interceptor, killed in 7 s at full hull | F1 |
| 0:19 | Dead guardian as a dark lump | F2 |
| 0:20 to 0:23.9 | Landing prompt for Kestrel IX, 4 s count | |
| 0:23.9 to 0:25.3 | Hand-off: HUD gone, planet disc gone, stutter, loading card for 0.27 s | P1, F6, table 3.1 |
| 0:25.3 to 0:31.5 | Descent film; blank bright frame near 0:28 | P2 |
| 0:31.0 to 0:32.4 | Pilot pops in, bars snap off, HUD on, enemies already on the pilot | P3 |
| 0:33 to about 0:47 | Ground fight, regular enemies | P4, P5 |
| about 0:47 to 1:13 | Relay Keeper, 26 s, 41 health lost; boss over the buttons at 1:04 | P4, P5, P10 |
| 1:13.6 to 1:15.3 | Keeper's death: zoom and jump cut | P6 |
| 1:17 to 1:26 | Walk to the ship, boarding count | P7 |
| 1:26 to 1:32.5 | Exit film; blank frame near 1:29; freeze at 1:32.52 | P2, table 3.1 |
| 1:33 to 1:37 | Back in flight: toast, ring and wormhole label together | F8 |
| 1:37 to 1:39 | Tunnel into the race, smooth | |
| 1:39 | Rolling start, fifth of six | R8 |
| 1:39 to 2:59 | Race, 1:17.65. Boost-empty notices at 1:47, 1:59, 2:00, 2:39, 2:40; callouts at 1:54 and 2:00; item bay wraps at 2:17; Seeker hit at 2:55 | R1 to R7, R10 |
| 2:59.4 to 3:01.6 | Finish card over a frozen frame, then the tunnel | R9 |
| 3:02 to 3:08 | Stage 2 | |
| 3:08 to 3:11 | Extraction; Chrono Core toast during the warp | F7 |
| 3:11 to 3:20 | Guest report | E1 to E4 |

**Recording B · 2:35 · Hull 03, pilot Ember, guest**

| Time | What is on screen | Findings |
|---|---|---|
| 0:00 | Guest hangar: "Stage 1 · 0 ◆ banked", no ship, three rolls | H1 |
| 0:02 to 0:08 | Pilot chooser | H2 |
| 0:11.4 to 0:11.8 | Roll: "Rolling…", a flash of "SCANNING HULL" | H5 |
| 0:12 to 0:16 | Reel with the odds list | H6 |
| 0:15.8 to 0:16.6 | Hold, then a wrong silhouette for one frame at 0:16.59 | H7 |
| 0:17 to 0:20 | Reveal of Hull 03 at 30 fps | H8 |
| 0:20.24 | One frame of the reveal ship over the hangar | H9 |
| 0:20 to 0:30 | Hangar with the ship | H10, H11 |
| 0:30 to 0:35 | Mission briefing | H12, H13 |
| 0:35 to 0:44 | Flight manual | H14 |
| 0:49 | Settings | H3, H4 |
| 1:02 to 1:05.5 | Launch | H15 |
| 1:06 to 1:50 | Stage 1; double toast at 1:28 | F3, F4 |
| 1:50 to 1:54 | Violet Interceptor, killed in 4 s; stacked toasts at 1:53; 66 ms gap on the kill | F1, F3 |
| 1:54.6 | Dead guardian as a lump | F2 |
| 1:56 to 1:59.3 | Landing prompt | |
| 1:59.3 to 2:00.3 | Hand-off stutter | P1 |
| 2:00.3 to 2:06 | Descent film; blank frame near 2:04 | P2 |
| 2:06 to 2:25 | Ground fight | P4 |
| 2:25 | Pause menu with the renderer line | P8 |
| 2:26.9 | "Return to space": instant cut | P9 |
| 2:27 to 2:35 | Stage 2, wormhole offer | F8 |

Across both: about 28 s of one loop is watching, not playing (launch 3.5, landing count 4, hand-offs 2.5, films 12.5, race count 3, finish 2.3). Three title typefaces appear. No magnifier or double-tap zoom appeared anywhere.

---

## Appendix B · File map

As of Ondapulse- `9d974c8` and SheeT `16b6144`. Line numbers drift; search for the quoted text.

| Area | SheeT (game page, flight) | Ondapulse- (server, planet, race, hub) |
|---|---|---|
| Entry and hub | `SheeTyGame.html`, `src/shipSelector.js`, `src/hangar3d.js`, `src/render3d.js` (showcase), `src/intro.js`, `src/menus.js`, `src/deck.js`, `src/deck-kit.css` | `ecosystem/community.js`, `experience.js`, `station-flight.js`, `deep-field.js`, `template.html`, `build.mjs` |
| Roll | `src/ship-reveal.js`, `ship-reveal.css` | `server/abyss-respin.js`, `server/sheet-id.js` |
| Pilots | `src/pilots.js`, `src/loadout-row.js`, `src/pilot-dialog.js` | `orbit/src/pilots.js`, `server/expedition.js`, `server/expedition-sim.js` (`PILOT`, `expedition()`) |
| Settings and tiers | `src/settings.js`, `src/flight-budget.js`, `src/flight-optics.js` | `orbit/src/frame-meter.js` |
| Flight rules | `src/abyss-simulation.js` | `server/abyss-simulation.js` (identical), `server/abyss-authority.js`, `abyss-lifecycle.js`, `abyss-guest.js` |
| Flight presentation | `src/flight.js`, `src/render3d.js`, `src/hud.js`, `src/wing.js`, `src/audio.js`, `src/controls.js`, `src/gamepad-fire.js`, `src/controller-menu.js` | |
| Landing | `src/landing.js`, `src/approach.js`, `src/destination.js`, `src/kestrel.js` | `orbit/src/planet.ts`, `descent.ts`, `chase.ts`, `apron.ts`, `downwash.ts` |
| Ground | | `server/expedition-sim.js` (`HOSTILE`, `KEEPER`, worlds and loot), `orbit/src/outpost.ts`, `skirmish.ts`, `forge.ts`, `foundry.ts`, `plating.ts`, `keeper*.ts`, `flux.ts`, `input.ts`, `planet.css` |
| Race | `src/wormhole.js`, `src/race-result.js` | `quantum/src/sim.mjs`, `art.js`, `detail.js`, `drive.js`, `ui.js`, `state.js`, `base.html`; `orbit/src/racing.ts`, `race-display.ts`, `circuit-hardware.ts`; `server/wormhole.js`; `orbit/vite.config.mjs` |
| Report | `src/practice-run.js`, `src/flight.js`, `tests/practice-history.test.mjs` | |
| Factions | `src/faction.js` | `server/abyss-faction.js`, `abyss-faction-store.js`, `server/sheet-id.js` |
| Art scripts | | `orbit/art/*.py`, `pack-keeper.mjs` |
| Rules and standards | `LICENSING.md`, `HANDOFF.md` | `SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md`, `docs/abyss/*.md`, `docs/web-polish/*.md`, `deploy/deployment-manifest.json` |
| Local test tooling | `tools/mock-api.mjs`, `tests/phone-hangar.py` | `quantum/runtime.py`, `nexus/portal-test.py`, `deploy/universe` |

---

## Appendix C · Effect catalogue

A checklist of what must exist by the end. Each entry is at least an anticipation, a release and an aftermath with sound, built from the layers in 5.3. Add to it as you find gaps.

**Hub and entry.** Universe pull (star stretch, mouth opening). Tunnel interior, loopable. Tunnel exit bloom. Station exterior with traffic. Bay haze and light shafts, deck steam, strobes, drone trails. Ship idle (engine glow, heat shimmer, running lights). Rarity ring. Faction banners and holo ring. Roll: light drop, gate spin-up, hologram flicker, rarity climb, materialise (five rarities), nameplate landing. Button press, panel open and close, chip select. Launch: bay doors, lift, burn, title.

**Flight.** Per weapon and level: muzzle, projectile, trail, impact (blaster, spread, laser, plasma, missiles). Overdrive aura. Shield up, shield hit, shield break, auto-shield trigger, cooldown ring. Magnet field. Nova. Chrono Core time ripple. Ammo and repair pickups. Shard pickup and stream to the counter. Player hit, low-hull state, player death. Enemy deaths by size (three), enemy hit flashes, enemy muzzle flashes, enemy projectiles by type. Asteroid break-up. Stage hazards: gravity core lensing, solar burn sweep with warning, storm. Boss: warning chevrons, entrance per boss (eight), each attack per boss with its warning, phase stagger, part destruction, exposed state, enrage, death per boss. Landing prompt planet glow. Wormhole portal open, idle, countdown ring, entry. Extraction charge, jump, arrival. Stage clear sweep. Parallax field layers per stage (nine).

**Landing.** Camera tilt and dive, atmosphere glow, plasma sheath, ablation sparks, cloud break, contrails, bank, the existing landing-vector effects (unchanged), canopy, crane to play, bars. Exit: thrusters, dust, climb, cloud, sky to stars, rotate to top-down, star streak stop.

**Ground: pilots.** For each of the four: weapon fire or swing with trail, alternate fire, both skills, ultimate, dodge, hit taken, low health, down, revive, ultimate ready. (Vanguard: carbine, rail, frag arc, drone, orbital lance. Bulwark: cannon, bash, Bastion wall, seismic slam, siege. Wraith: blade chain and cleave, knife, blink strike, Veil, thousand cuts. Ember: bolts, flame cone, Meteor, flame wall, nova, burning ground.)

**Ground: enemies and world.** For each enemy type: spawn (door, pod, burrow), anticipation glow, attack, projectile, impact, hit taken, stagger, death, overkill. Telegraph decals: line, cone, circle, ring, moving. Shieldbearer shield and break. Lobber pools. Stalker cloak and reveal. Swarm lunge. Sapper blink and blast. Warder tether. Elite mortar, leap, sweep, grab. Keeper: power-up, slam wave, lance charge and beam, vent, add summon, spinning beam, floor panels, exposed core, stagger, death and wreckage. Loot: drop, beam by rarity, pickup, cargo secured. Health and energy orbs. Destructibles, scorch, craters, footsteps by surface, weather per planet.

**Race.** Tunnel entry and exit. Start count. Engine plumes by speed. Boost, slipstream, speed lines. Wall scrape and field ripple. Pad, gate, heal, warp, ice. Pod idle and pickup. Hyperdrive, Aegis (form, hit, break), EMP (burst, arcs, jam), Seeker (launch, trail, lock warning, hit), Mine (deploy, arm, blast). Black hole (disc, lensing, pull), jump ramp and chevrons, clean jump landing, fall and reset. Meteor, beam. Damage states on the ship. Finish gate, crossing flash, exit burst, mouth collapse.

**Report.** Headline burst by outcome. Shard stream and count-up. Loot card flip by rarity. XP bar fill and level-up. Faction XP. Medal.

**Interface, everywhere.** Hover, press, confirm, back, error, toggle, slider, tab change, sheet open and close, toast in and out, tooltip, focus.

---

## Appendix D · Animation sets

Clip names are fixed so one state machine serves every character of a type. Loops are marked (L). Lengths are targets at 30 frames a second; attack clips are cut to the rule's ticks so the anticipation ends on the frame the rule fires.

**Pilots (all four, shared skeleton).** `idle` (L), `idle_hub` (L, relaxed), `gesture_a`, `gesture_b` (hub), `run` (L), `run_aim` (L, upper body aims while legs run), `strafe_l`, `strafe_r` (L), `dodge`, `hit_light`, `hit_heavy`, `down`, `down_idle` (L), `revive`, `get_up`, `board`, `disembark`, `victory`, `pickup`.
Plus per pilot: `attack_1` to `attack_3` (or `fire` (L) and `fire_charged`), `alt_attack`, `skill_1_start`, `skill_1_release`, `skill_2_start`, `skill_2_release`, `ult_start`, `ult_loop` (L), `ult_end`.

**Regular enemies.** `spawn`, `idle` (L), `move` (L), `anticipate` (one per attack, length equals the rule's lead), `attack` (one per attack), `recover`, `hit`, `stagger`, `knockdown`, `get_up`, `death`, `death_overkill`.
Type extras: Shieldbearer `block` (L), `shield_break`; Stalker `cloak`, `pounce`; Lobber `lob`; Warder `channel` (L); Swarmling `lunge`; Sapper `arm` (L).

**Elite.** The regular set plus `mortar`, `leap_start`, `leap_air` (L), `leap_land`, `sweep`, `grab`, `roar`.

**Ground bosses.** `intro`, `idle` (L), `move` (L), `slam_anticipate`, `slam`, `lance_charge`, `lance_fire` (L), `vent_open`, `vent_loop` (L), `vent_close`, `summon`, `spin_start`, `spin_loop` (L), `phase_stagger`, `exposed` (L), `enrage`, `death`.

**Ships** (no skeleton; animated parts and shader states). Gear down and up, canopy open and close, engine spool, bank and pitch driven by code, damage states (three), boarding ramp.

**Flight bosses** (parts, not bones). Entrance path, idle motion, each attack's wind-up and release, part destruction, phase stagger, exposed state, death break-up.

---

## Appendix E · How the frame times were measured

A phone's own screen recording is a 60 fps capture of what was displayed, so a frame identical to the one before it means the game did not draw. This script decodes a recording at a small size, measures how much each frame differs from the last, and reports frames per second and the gaps. It needs `ffmpeg` and `numpy`.

```python
# frames.py · usage: python frames.py recording.mp4
import sys, subprocess, numpy as np
W, H, THRESHOLD = 134, 292, 0.02          # mean absolute change, out of 255
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf',
     f'scale={W}:{H},format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'],
     stdout=subprocess.PIPE)
prev, change = None, []
while True:
    raw = p.stdout.read(W * H)
    if len(raw) < W * H: break
    frame = np.frombuffer(raw, np.uint8).reshape(H, W).astype(np.int16)
    change.append(0.0 if prev is None else float(np.abs(frame - prev).mean()))
    prev = frame
new = np.array(change) >= THRESHOLD        # True where the game drew a new frame
t = np.arange(len(new)) / 60.0
fps = np.bincount(np.floor(t).astype(int), weights=new.astype(float))
print('new frames each second:', ' '.join(f'{int(s)//60}:{int(s)%60:02d}={int(n)}' for s, n in enumerate(fps)))
drawn = np.where(new)[0]
for i, gap in zip(drawn[1:], np.diff(drawn) * 1000 / 60):
    if gap > 50: print(f'gap of {gap:.0f} ms ending at {t[i]//60:.0f}:{t[i]%60:05.2f}')
```

Reading it:

- A steady 60 (or 30 under Low Power Mode) is a held frame rate. A second that reads 30 on a 60 Hz phone is a scene drawing every other frame.
- A gap is the time between two drawn frames. Compare gaps with the budgets in package L.
- Still scenes read as zero on purpose: a countdown card, a paused menu, a held title. Look at the frames before calling one a freeze. Every stall in table 3.1 was checked by eye on consecutive frames.
- Check the capture itself first: Low Power Mode caps Safari at 30 Hz, and a recording made with the ring switch on silent has no sound to judge.
- For exact moments, export consecutive frames around the time (`ffmpeg -ss 20.1 -i recording.mp4 -frames:v 12 f_%02d.png`) and look at them one by one. That is how the one-frame flashes in H7 and H9 were found.

---

## Appendix F · Asset production list

What has to be made, in the order it is needed. Budgets are in 5.6; clip sets in Appendix D; classes in 2.3. Claim each row in the register before starting it. Counts are a floor, not a ceiling.

| # | Asset | Count | Used in | Notes |
|---|---|---|---|---|
| 1 | Pilots: Vanguard, Bulwark, Wraith, Ember | 4 bodies on one skeleton | Hub line-up, ground, films, report | Distinct silhouettes from above. Hub-quality and play-quality LODs |
| 2 | Pilot weapons: carbine, arm cannon and tower shield, energy blade and throwing knife, caster gauntlet | 6 | Ground, hub | Separate meshes on sockets; each with an emissive state for charged and ultimate |
| 3 | Player hulls | 3 frames × 5 rarity sets | Hub, roll, flight, films, planet, race | One source model per frame; rarity as materials and attachments. Damage states. Replaces the inflated sprite and supersedes `orbit/assets/hull-*` |
| 4 | Flight guardians: Violet Interceptor, Drone Foundry, Cinder Guardian, Veil Hunter | 4, with breakable parts | Flight | Top-down readability first; parts named for the rules' part ids |
| 5 | Flight major bosses: Graviton Warden, Rift Leviathan, Solar Architect, Null Sovereign | 4, with parts | Flight | The Leviathan is segmented; the Warden needs its lensing effect more than polygons |
| 6 | Classic bosses: The Warden, Hive Carrier, The Dreadnought, The Prism, Eclipse Engine | 5 | Flight (classic campaign) | Lower priority; the owner's `Art/Higgsfield` folder already holds generated models for some (boss_warden, carrier) once their records are attached |
| 7 | Flight enemies: scout, shooter, diver, interceptor, gunship, drone, suicide drone | 7, in two or three colour sets | Flight | Instanced; tiny budgets; each needs a distinct outline at 40 px |
| 8 | Rocks and debris | 8 to 10 shapes, break-apart pieces | Flight, hub window, race | Replace the sprite rocks; tumble in 3D |
| 9 | Ground enemies: guard, sentry, shieldbearer, lobber, stalker, swarmling, sapper drone, warder, elite | 9 | Ground | Three faction skins later (The Hollow first) |
| 10 | Ground bosses: Relay Keeper upgrade, duelist, burrower | 3 | Ground | The Keeper keeps its design; give it a full clip set, an opening core and a wreck |
| 11 | Hub kit: bay shell, pad, gantries, arms, bay doors, jump gate for the roll, drones, crates, banners, window frame, station exterior | 1 set | Hub, entry, report | Modular; faction-tintable materials |
| 12 | Landing kit: nothing new for the touchdown (O-20). Cloud deck and plasma are effects | 0 | | |
| 13 | Track kit: wall post, field panel, arch, ring gate, gantry, boost pad, jump ramp, finish gate, pod | 9 pieces | Race | One trim sheet; instanced |
| 14 | Race items and hazards: Seeker missile, mine, black hole rig, meteor, beam emitter | 5 | Race | Mostly effects on a small mesh |
| 15 | Loot and pickups: shard, crystal, cache, each named loot item, flight power-up capsules | About 20 | All modes, report cards | Also rendered to icons |
| 16 | Destructibles and props for planets: barrels, cover, doors, drop pod, burrow, machinery | 10 to 12 | Ground | Must not change the environments the owner approved; add to them |
| 17 | Icons: power-ups, abilities (4 pilots × 5), items, stats, controls, factions | About 90 | Interface | One SVG family, 5.4 |
| 18 | Typefaces: display and UI | 2 | Interface | Self-hosted, licensed, subset |
| 19 | Flipbooks and noise textures for the effect kit: smoke, fire, sparks, energy, shock, lightning, distortion normals | 15 to 20 sheets | All modes | First-party renders or bakes from allowed sources (2.4) |
| 20 | Music and sound | Package K | All modes | |

**A brief, before any model is generated or built.** Fill this in and keep it with the register row. A generator given a vague prompt returns a vague model.

```text
Name and id:            wraith (pilot)
Role in play:           fast melee pilot; seen from above at about 60 px tall on a phone
Silhouette from above:  narrow shoulders, hood, long blade held low on the right; reads as a slash shape
Silhouette from front:  lean, asymmetrical; cloak panel on the left hip only
Materials:              matte dark composite, thin cyan emissive seams, one worn metal pauldron
Colour and faction:     base neutral; accent slots for faction hue and for rarity
Scale:                  1.8 m tall; fits the rules' pilot radius
Sockets:                hand_r, hand_l, back, chest, head, fx_root, ground
Clips:                  pilot set (Appendix D) plus blade chain, blink strike, Veil, thousand cuts
Budget:                 7k / 18k triangles, 50 bones, 1024 / 2048 textures
Must avoid:             resemblance to any existing character; capes that hide the feet; thin parts that vanish at 60 px
Reference:              original sketches or written description only
Fallback:               the current suit with the Wraith livery
Acceptance:             side-by-side with the fallback in the hub and in a fight, on a phone, at play scale
```

**From generator to game**, every time: generate → inspect the mesh and reject early (bad topology at joints, fused fingers, baked-in lighting, asymmetry where the design is symmetrical) → Blender: scale and orient, retopologise to budget, UV, bake normal and ambient occlusion from the high mesh, clean the base colour, author roughness and emissive, rig to the shared skeleton, weight, add sockets, animate or retarget the clip set, build LODs → export → validate (5.6) → turntable sheet → in-game capture beside the fallback → register row → ship behind its switch.

---

*End of directive V2.0. The owner's words in section 1 are the requirement; where anything in this file turns out to be wrong about the code, trust the code, fix the file, and say so in the handoff.*
