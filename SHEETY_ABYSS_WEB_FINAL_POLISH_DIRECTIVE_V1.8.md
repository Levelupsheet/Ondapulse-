# SheeTy Abyss Web · Master directive V1.8

**Boss fights, Quantum SheeT racing and the shared Tripo workflow**  
December 23, 2026 · Claude Code and Codex CLI · SheeTy Studio

Continue the existing browser game at [abyss.sheethole.net](https://abyss.sheethole.net) and the previously requested parts of [sheethole.net](https://sheethole.net). Preserve each agent’s work. Bring the current Relay Keeper fight, one existing space boss and one existing wormhole course up to a standard the owner can evaluate in uninterrupted gameplay. Fix critical failures as soon as they are reproducible.

V1.8 consolidates the web program and replaces the V1.7 reference instructions. It corrects where the videos live, identifies specific moments to study, and assigns who can submit a Tripo job. The owner’s latest explicit decisions take precedence. Existing detailed acceptance requirements continue where compatible. The [archived V1.6 requirements](https://github.com/Levelupsheet/Ondapulse-/blob/cecaf880869e3217fbbc51c09a2ac498806c6cca/SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE_V1.6.md) are available for historical detail. Both agents can start from this document alone.

## 1. Start here in both CLIs

Give both agents this file. Each agent uses its own existing worktree. Claude integrates. Codex owns new art generation unless another owner is recorded for an individual asset.

> Read V1.8 in full and continue development now. Fetch the pinned reference pack without changing my working branch. Verify the media and open the four primary clips or their timestamped sheets. Read the current handoff, compare the playable build with the references, claim your part and implement the highest-priority unblocked correction. Use the existing Tripo MCP connections under the single-owner rules. Preserve both agents’ work. Keep testing and refining through this authorized session. Before stopping, save evidence, remaining issues and the next exact action.

### Get the shared footage

| Item | Value |
|---|---|
| Repository | [Levelupsheet/Ondapulse-](https://github.com/Levelupsheet/Ondapulse-) |
| Dedicated reference branch | `abyss-web-references-v1.8` |
| Pinned commit | [`5cf29fe7e1e902f8841e43af8cb45b008232aa6c`](https://github.com/Levelupsheet/Ondapulse-/commit/5cf29fe7e1e902f8841e43af8cb45b008232aa6c) |
| Review folder | [references/web-polish/](https://github.com/Levelupsheet/Ondapulse-/tree/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish) |
| Contents | Four primary MP4s, two opening excerpts, six JPEG sheets with 40 timestamps, a [manifest](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/manifest.json), a [checker](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/verify_references.py) and a [review guide](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/README.md) |
| Intended use | Local art, animation and gameplay comparisons. Keep the pack separate from production. |

From the **Ondapulse-** checkout, confirm that `origin` resolves to the project above. If the remote uses another name, substitute the matching remote. If you are in the paired SheeT checkout, locate Ondapulse- first. No stash, reset, pull, checkout, merge or deployment is needed.

```sh
git status --short --branch
git remote get-url origin
git fetch --no-tags --no-write-fetch-head origin refs/heads/abyss-web-references-v1.8:refs/remotes/origin/abyss-web-references-v1.8
git rev-parse refs/remotes/origin/abyss-web-references-v1.8
git show 5cf29fe7e1e902f8841e43af8cb45b008232aa6c:references/web-polish/README.md
```

Use the pinned commit for reproducibility. If the branch advances, check that the pinned object is present and keep using it for this comparison. Never assume the current game branch includes these files. Keep remote credentials out of logs.

The command below exports only the review folder to a new temporary directory, prints its path and verifies the SHA-256 and byte count of every MP4 and JPEG. It works with Python 3.8 or newer. On Windows use `py -3` in place of `python` if needed. Reuse a verified folder for the same commit.

```sh
python -c "import io, pathlib, subprocess, sys, tempfile, zipfile; d=pathlib.Path(tempfile.mkdtemp(prefix='abyss-v18-')); b=subprocess.check_output(['git','archive','--format=zip','5cf29fe7e1e902f8841e43af8cb45b008232aa6c','references/web-polish']); zipfile.ZipFile(io.BytesIO(b)).extractall(d); p=d/'references/web-polish'; print(p,flush=True); subprocess.check_call([sys.executable,str(p/'verify_references.py')])"
```

Read `README.md` and `manifest.json` in the printed directory. The manifest paths resolve from that directory. If Python is unavailable, use `git archive --format=zip` with the same commit and path, extract outside the game, and compare each file against the manifest using available SHA-256 tools. If Git is unavailable, use the pinned folder links above. Only a missing remote, blocked download or failed check should be reported as a pack access issue. Report the exact failed step and continue other safe work.

### Reconcile the active build

- Read applicable repository instructions, `docs/web-polish/HANDOFF.md`, `STATUS.md`, `ISSUES.md`, `KEEPER_V16.md`, `ASSET_PROVENANCE.md`, validation and release notes where present, and `deploy/deployment-manifest.json`. Check both working trees, recent commits and open changes before assigning files.
- The deployment manifest pairs **Levelupsheet/Ondapulse-** with **Levelupsheet/SheeT** for the web game. Record the actual pair under test. The reference commit pins media only. Never use its older game snapshot as the integration target.
- The repo already records a Kestrel IX Relay Keeper pass with an original skinned model, two detail levels, attack cues and evidence. Hub and checkpoint work also exists. Verify recent merges and the loaded build before reapplying patches or replacing anything. An old “recordings missing” entry can be closed after local inspection. Physical-device review stays open until performed.
- Keep the existing browser architecture and working authentication, saves, economy, co-op, desktop controls and mobile layout. Leave the live **SheeTy Abyss: Ascension** Unreal project, its original assets, unrelated products and unrelated app deployments untouched.

## 2. Review the actual moments

Times use each exported clip’s own clock. The two opening excerpts are separate because the recordings were interrupted. The files have been trimmed, cropped, reoriented where needed and muted. The capture rate is 30 fps. Benchmark the game separately. No sound judgment can be made from this pack.

| Reference and files | Inspect these seconds | Apply to the browser build |
|---|---|---|
| R01 · Volcanic boss · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-volcanic-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R01.jpg) | 1.40–2.60 and 3.90–4.50 | The warm floor sweep, cool player arc and lifting silhouette stay distinct. Check whether the Keeper’s warning, weapon trail and player can be read together. Apply the same separation to a space boss’s weak point and projectile field. |
| R02 · Scenic race · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/racing-scenic-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R02.jpg) | 0.90–2.30, 3.70–5.00, 6.60–9.10 and 11.80 | The crest reveals a distant route. Watch which lane is open around the barriers and how the road climbs back into view. Test the same choices at racing speed with a thumb on the screen. |
| R03 · Dragon arena · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-dragon-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R03.jpg) | 2.00, 5.60–7.50 and 11.10–12.80 | Watch the body turn before the directed attack and the space available near the floor hazards. Make the next dangerous area and a safe route evident from the live third-person camera. |
| R04 · Arena duel · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-arena-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R04.jpg) | 0.40–1.10, 4.90, 11.40, 24.40 and 30.90–34.00 | Compare strike arcs, contact, dash trails, spacing and recovery. Confirm that a missed attack has different feedback from an actual hit. |
| R02a · [Race opening](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/racing-scenic-opening.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R02a.jpg) | 0.10–2.60 | Follow the rising bend, the track edge, distant supports and the horizon. Check the approach to a banked curve. |
| R04a · [Arena opening](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-arena-opening.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R04a.jpg) | 0.30, 4.30 and 8.50–10.20 | Study distance closing, recovery and repositioning. Test the same decisions with the player’s real abilities. |

**If video playback is unavailable**, open the JPEG sheets with the CLI’s image viewer. Read left to right, top to bottom. For a motion question, extract adjacent frames locally. From the review directory, this example samples R03 every 100 ms starting at 5.5 seconds.

```sh
ffmpeg -n -ss 5.5 -i videos/boss-dragon-reference.mp4 -t 2.5 -vf fps=10 R03-motion-%03d.png
```

Record exactly which media and time ranges you inspected. A file hash proves file integrity. Visual assessment requires viewing the media. Identify unobserved timing, input response and device behavior explicitly. Study timing, framing, legibility and visual density. Build original SheeTy designs. Keep the recordings and sheets out of Tripo inputs, player downloads, public runtime assets, service-worker caches, production bundles and deployment manifests.

## 3. Split the first playable pass

Do a quick baseline review, then implement. Keep each change small enough to verify independently. Resolve P0 failures first. A separate art worktree can continue while gameplay defects are being fixed.

| Work | Claude Code | Codex CLI |
|---|---|---|
| Shared build | Own simulation, backend, save integrity, tests, integration and release coordination. Publish the state and event contract. | Own renderer, camera, animation, HUD, controls, art pipeline, performance captures and the asset queue. Check transitions against the contract. |
| First ground fight | Reproduce one Keeper warning, dodge, hit, miss, phase transition, kill, loot and extraction in solo and two-client play. Log authoritative timing and positions. | Capture the same events on the current high and light rigs. Compare R01, R03 and R04 against real frames. Correct the worst readability issue in the existing rig or effects first. |
| Space encounter | Choose an existing boss where pattern selection, safe lanes or recovery need work. Reproduce it under normal flight rules. | Capture the whole fight and improve silhouette, attack lead-in, projectile contrast, vulnerable window and final destruction. |
| Flagship race | Select one existing course and record its seed, route length, times, placements, opponent behavior and exit state. Improve fairness, route and return logic. | Use those same seeds to improve horizon stability, visible apexes, scenery depth, vehicle trails, the held-item display and the race-to-space handoff. |

Assign one writer per shared file. Use separate worktrees and a shared handoff in the established project records. A note on an unpublished local branch is invisible to the other agent. Share the current task, intended file changes, dependency and revision through the existing coordination channel. Do not touch the other agent’s local edits. Claude is the default integrator unless the latest recorded assignment says otherwise.

### First comparison on Kestrel IX

1. Start from the live expedition simulation. Find the warning, release and damage events for a repeatable attack. Capture the simulation tick, attack identity, phase, target area, actual active interval and recovery. Reuse the existing event format.
2. The previous Keeper notes describe an 18-joint rig, a 31-tick warning and a targeting line over the final eight ticks. Verify these against current code. Keep the ring boundary on the true danger radius. Tie windup, iris motion, release and recoil to the simulation. No damage from decorative particles, predicted hits or frame-rate-dependent timers.
3. Record a successful sidestep, a hit and a two-player exchange. At the same simulation moment on each client, check whether the danger area, boss pose, vulnerable point and safe floor are clear. Verify the collision boundary just inside and outside the attack. Check the view when close to walls and under reduced motion.
4. Review the fight at normal playback speed, then compare stills at windup, contact and recovery. Test a low-detail device profile. If large effects obscure control feedback, reduce their coverage and lifetime before adding more particles. Prioritize a readable decision over decoration.
5. Finish the scene with the actual selected character, damage, death, Sheet Shard drop, eligible boss crystal, reachable extraction transport, automatic return to flight and the next opportunity to extract. Record one uninterrupted walkthrough. Propagate only reviewed improvements to the next encounter.

### The race must feel better to drive

- Keep the existing roadway art and the selected ship. Extend one existing course with a rolling start, readable opening, banked S-curves, changing grade, a fast scenic reveal, a more technical section and a visible wormhole exit. Record the before/after distance, time and turn variety. Avoid adding repetitive straightaways to meet an arbitrary length.
- Use R02 to test three player decisions. Can the driver see the road beyond a crest? Can they change lanes in time to avoid a barrier? Can they anticipate the next turn while boosting? Record the first visible frame and time to reach each obstacle at normal and boosted speed. Retest on touch and controller. Adjust sight lines and approach speeds before increasing difficulty.
- Derive track mesh, collision, banking, camera targets, checkpoint boundaries and AI lines from compatible track data. Avoid invisible ledges, camera flips, blind corners, compulsory jumps and scenery that hides a safe path. Build near, middle and distant scenery with coherent planetary color, layered rock, water or atmosphere and distinct landmarks. Use affordable distant meshes, instancing and LODs.
- Make the current overcompetitive opponents easier to race. Tune acceleration, braking, corner entry, overtakes, reaction, mistakes, recovery and item use. Check novice, ordinary, skilled and inactive drivers on multiple repeatable seeds. A novice should finish, ordinary drivers should contend and be able to win, and good driving should improve placement. Show results and gaps rather than relying on a single AI replay. Do not grant opponents impossible grip or speed.
- Preserve three simultaneous mobile actions — steer, accelerate and use the held power-up. Remove air-left/right controls. Support keyboard and controller. Show a matching icon for the held item, require deliberate activation, and preserve existing boost behavior. Respect reduced motion. Keep the open lane, ship, speed, placement and progress legible under all effects.
- Offer the race after planet departure or a canceled landing. Distinguish its portal clearly from the dangerous singularity. Preload flight resources, carry forward the ship’s orientation and motion, and visibly exit through the wormhole into space. Keep the approved planetary extraction cinematic intact. Restore controls, camera, audio, HUD, asteroid progress, next-boss eligibility and space extraction. Avoid a blocking results screen.
- Test wins, losses, decline, interruption and retries. Bound the advancement by placement. A better finish moves the player closer to the next encounter without bypassing mandatory bosses. A last-place finish or declined race still leaves a valid progression path. Apply progress once at the authoritative boundary.

## 4. Use Tripo MCP deliberately

Both agents have been signed in by the owner. Each CLI must inspect its own available tools and schemas. Check account or task access with a read-only operation when available. Preserve the existing connection. Confirm support for the intended input, export and rig type before relying on a capability. Git supplies the visual reference. Tripo handles supported asset work. The browser simulation owns gameplay.

**One generation owner per asset.** Codex is the default submitter. Claude supplies gameplay constraints and reviews acceptance. If a transfer is necessary, record the owner change and existing task status before the next submission. Do not assume the two sessions share task history or quota visibility.

1. Inspect the current asset, its editable source, the asset register and existing provider jobs. If tuning a shader, pose, camera or material will solve the problem, make that change first. Keep the approved Keeper source and both LODs until a replacement demonstrably improves the encounter.
2. Write an original brief with the role, scale, silhouette, materials, articulation, clearance, weak points, sockets, animation needs, screen coverage and runtime budget. Use text or owned original concepts in a format supported by the configured tools. Avoid passing the third-party footage or extracted frames to the provider. Never assume a video import will generate an animated encounter or a drivable course.
3. Claim the job in the shared register before submission. Reuse existing authorized allowance only. Check cost and quota where available. Never purchase credits, change billing, enable overages or launch speculative batches. If authorization or capacity is unclear, continue local modeling, optimization and testing.
4. Record the recoverable task identifier privately when necessary. After a timeout, inspect that job before any retry. Save accepted outputs promptly to approved durable storage. Keep credentials, signed links, private billing and account responses out of public Git and diagnostic logs.
5. Inspect silhouette from all relevant angles, scale, normals, UVs, seams, PBR channels, pivots, collision, intersections, skin weights, retargeting and deformation. Reject an unsuitable base before refining it. Clean up and animate locally where needed. Preserve editable source separately.
6. Deliver optimized GLB/glTF assets through the existing loader. Verify textures, LOD transitions, shader behavior, decode time, draw calls, triangles, memory and frame impact. Reuse existing mesh and texture compression where the loader supports it and measurements justify it. Keep a tested fallback when an asset fails to load.
7. A model enters the game only after a playable before/after comparison. Track source provenance and applicable rights. Follow the existing asset register for purchased packs. Use isolated staging copies for permitted conversion. Keep restricted content and raw Unreal packages out of public Git. Never open or modify the active Ascension project for this work.

### Candidate briefs if the comparison reveals a real gap

| Candidate | Original design and acceptance test |
|---|---|
| Keeper iris guard | A heat-stained ceramic guard with an asymmetric vent cutout and a single bearing pivot. Fit it to the current attachment and keep the vulnerable iris readable in both LODs. Prefer editing the original mesh when possible. |
| Space boss detail | A segmented radiator collar around an existing emitter. Keep the approach vector, vulnerable area and collision outline clear. Test its silhouette at the normal flight-camera distance. |
| Scenic route kit | One reusable set of basalt shelf forms, cut-water pylons and weathered turbine supports. Maintain road clearance, coherent scale and low-cost distant variants. The track centerline, collision and AI stay procedural or authored in the game. |

These are conditional briefs, never a batch order. Maintain the existing shared asset register or an equivalent to `docs/web-polish/TRIPO_ASSET_REGISTER.md`. For each asset track the owner, state, brief, reference IDs, existing candidate, task recovery record, settings, source rights, authorized usage, durable output, technical review, evidence, commit and next action. Keep sensitive details in private storage.

## 5. Protect the playable loop

### P0 regressions

- **Desktop slowdown.** Reproduce the reported lag with frame-time traces before changing quality. Check CPU and GPU work, compositing, pixel ratio, duplicated loops, overdraw, texture uploads, shader compilation, input listeners and resource leaks. Preserve the mobile experience. Document the measured cause and fix.
- **Two-player co-op.** Use two independent authorized clients. Queue while playing solo, find a match, show a concise ship and level summary, then verify simultaneous movement, damage, buffs, shields, teammate and spectator HUDs, death, reconnect, extraction, rewards and repeated transitions. Verify any existing queued auto-extraction countdown and cancellation. Bots and mocked messages are useful test fixtures. Actual two-client acceptance requires live clients.
- **Extraction after landing.** Reproduce a planet visit, automatic flight return and another space extraction. Test the same sequence after landing cancellation and both race choices. Clear stale timers, HUD locks, listeners, pending transition state and camera targets. Check that the ship remains controllable and the scene regains full sharpness.
- **First entry.** Fix the intermittent universe-selection background, guest ship roll, broken reward claims, stuck loading overlays and accidental mobile scrolling or zoom. Keep sign-in, resume, restart and New Game clear. Repair the root site’s first-load behavior in parallel under separate file ownership.

### Flight, planets and bosses

Preserve the existing space combat perspective and control scheme. Keep short taps and hold-to-charge reliable on supported inputs. Improve projectile contrast, aim cues, shields, loot, phase transitions, final blows and impacts. Balance ammunition, damage, healing frequency and repair availability from recorded runs. HP returns to full after the configured damage-free interval and fresh damage interrupts regeneration.

Verify the existing mini-boss cadence and major bosses every four levels. Add readable attack choices, counterplay, stagger or recovery windows and meaningful late phases. Keep room to dodge. Preserve the black hole’s gravity, time pressure, proximity damage, suppression of other spawns and earned slow-time effect until ship destruction. Under the latest web decision, singularity capture loses the ship and its unbanked haul. The pilot rolls a replacement and continues at the level where the ship was lost. Keep this recovery distinct from successful extraction. Never fabricate a deposit or erase previously banked rewards.

Every eligible completed encounter presents its actual planet, title, compact **T-04** landing countdown and cancel action. Cancellation flies past smoothly. Preserve the existing cinematic quality, use the selected ship and destination in approach, landing, ground staging and departure, and return cleanly to the play camera. Keep the original browser game’s third-person ground combat, responsive attacks, movement, dodge, loot approach, inventory and targeting. Tapping or clicking eligible loot guides the player into pickup range under existing rules.

On a confirmed boss defeat, synchronize the final hit, reaction, death, actual Sheet Shard drop and eligible crystal feedback. Spawn the extraction transport on reachable terrain near the defeated boss. Preserve the smooth departure and automatic **T-04** return without a Resume Flight button. Use transport or teleport effects for a successful space extraction. Reserve ship destruction for actual loss. Verify solo and co-op outcomes through repeated cycles.

### Saves, economy and endgame

- **Continue expedition — Level N** restores the last successfully extracted level and a valid space checkpoint. Persist the verified encounter, ship condition and loadout. Avoid stale enemies, timers, rewards and invalid references. A successful in-run planetary extraction can save progress while flight resumes automatically.
- **New Game — Level 1** confirms replacement before resetting active expedition state. Cancel leaves the save intact. Preserve accounts, owned ships, permanent progress, faction, banked shards, SheeT Points, earned rewards, repair history and purchases. Support guest retention and safe account linking under current rules.
- Only durable authorized settlement banks eligible rewards or advances an extraction checkpoint. Tie retries to stable player, run, encounter and settlement identities. Test concurrent claims, duplicate callbacks, refresh, failed extraction, lost connection, stale clients, invalid values, death and relogin. Validate linked and guest data separately.
- Preserve ship level, rarity, damage and degradation. Respect the repair kit cap of three, shard-funded repair and extraction resources, and existing reroll entitlement. Fix unclaimable respins and protect against double spending. Use nonproduction test accounts. Preserve real balances and existing product rules.
- Map the actual route from level 1 to the highest intended encounter. Exercise each gate with deterministic fixtures and representative normal play across sessions. Confirm checkpoints, planet eligibility, co-op and optional races never dead-end or skip required rewards. Tune the difficulty curve so the endgame is reachable.

## 6. Preserve the wider web program

### Onboarding and hangar

Use the existing midnight navy, cyan and ultraviolet identity. Present sign-in or guest play, faction choice when available, one of three mechanically distinct characters, ship roll or selection, the hangar and launch. Explain character strengths and abilities. Give the ship roll anticipation, lighting, camera motion, reveal, rarity and class feedback tied to the actual outcome. Preserve returning-player and guest paths.

Respect current server preconditions. If a pilot must own a ship before joining a faction, let them preview a choice early, then complete the eligible server-confirmed step after ship selection. Clearly disclose the permanent choice before committing it. Do not infer enrollment from a local selection. Preserve a working flow when the feature is disabled.

Keep the hangar readable. Show selected character, ship and condition, missions, checkpoint, stash, resources, repairs, upgrades, co-op, faction contribution and settings with a clear launch or continue action. Use live reusable UI components for all HUDs. Keep damage, boss announcements and landing prompts away from critical play areas. Use desktop space purposefully and preserve touch targets, safe areas, simultaneous controls, keyboard focus, controller navigation, readable contrast and reduced motion.

### Factions and standings

Use the current contract for **The Concord** and **The Dominion**. Respect the `ABYSS_FACTIONS_V1` rollout state and any outstanding database approval. Keep the disabled path healthy. This directive grants no new migration or production activation permission.

- Keep ordinary shards separate from faction crystals. Only successfully extracted eligible boss crystals contribute weighted faction XP (FXP). Use versioned server-side weights for actual boss tiers. Higher difficulty should yield higher appropriate weight. Check risk, duration, repeat farming and co-op eligibility. Show pending and confirmed contributions separately.
- Attribute each qualifying player’s own award exactly once in a durable ledger. Handle simultaneous extractions, replay, account linking, failed extraction, legacy data and membership timing. Carry excess FXP across multiple level-ups. Advancement costs must rise strictly at each level. Preserve cumulative contribution across New Game. Do not add automatic wipes, paid progression or invented bonuses.
- Civilization type is `floor(factionLevel / 5)`. Below level 5 show progress toward Type I. Level 5 unlocks Type I, 10 unlocks Type II, 15 unlocks Type III and so on. Test threshold crossings, several milestones in one credit, ties, overflow and replay. Show each newly confirmed milestone once. Keep the compact hub strip and public totals consistent.
- Preserve the real registered-member count. Rank factions by cumulative verified FXP. Give players independent rankings for supported metrics such as highest secured extraction level, lifetime verified FXP and extracted boss crystals. Share ranks for ties with a deterministic display order. Display approved public handles only. Preserve privacy, pagination, freshness, accessibility, read-only APIs, caching, origin controls and correct empty or unavailable states.

### SheeTy Universe website

Reproduce cold direct loads, reloads and return navigation on desktop and mobile. Restore the branded splash during real initialization and reliable first-visit black-hole playback where supported. Inspect media loading, range responses, encoding, autoplay handling, muted inline playback, readiness, visibility changes and duplicate initialization. Provide a deliberate poster and low-motion fallback. Avoid scroll jank, excessive background GPU work, blank gaps and delayed navigation.

Simplify the destination flow. Make playing Abyss direct, distinguish the separate Ascension project and preserve accurate links to the existing Quantum SheeT, SheeT Gaming, OndaSheeT, account, rewards and community destinations. Remove Nexus from public discovery and obsolete CheaTSheeT links from the game. Preserve the underlying services, data and unrelated apps. Keep standings easy to reach. Check dialog dismissal, focus return, browser history and deep links. No new monetization, tracking, subscriptions or changes to sweepstakes.

## 7. Prove that the changes work

Keep separate statuses for gameplay correctness, visual quality, performance and release readiness. Write **verified**, **failed** or **unverified** beside each gate and attach the evidence. A rendered preview cannot close a playable-build gate.

| Gate | Evidence required |
|---|---|
| Matched comparisons | Same build pair, seed, scene, viewport, camera position, input mode and quality tier before and after. Record three concrete gaps, fix the most important and review the result. |
| Bosses | Uninterrupted normal-speed gameplay from approach through warning, dodge, hit, miss, phase change, final blow and reward. Include the real HUD, near-boss extraction and subsequent working space extraction. |
| Racing | Rolling start through the extended course, item activation, an avoidance decision and wormhole exit. Include placement distributions, route measurements, supported input methods, and success, decline and interruption paths. |
| Co-op and data | Two real clients, observer HUD, disconnect and rejoin, successful settlement once, repeated actions, early/middle/late saves and correct New Game behavior. Retain traceable nonprivate test results. |
| Desktop | Target 1440p on the owner’s RTX 5060 Ti 16 GB or label substitute hardware. Aim for 60 FPS and p95 frame intervals around 20 ms or better under representative load. Report slow frames, CPU/GPU costs, memory and cold/warm loading. |
| Mobile | Real iPhone Safari and Android Chrome when available. Target stable 30 FPS with p95 around 40 ms or better at the fallback tier and 60 FPS where sustainable. Record device, browser, thermal behavior and simultaneous inputs. Label emulation clearly. |
| Endurance | Aim for 20–30 minutes and at least five complete mode transitions. Check memory growth, shader stalls, duplicated audio, timers, scene cleanup, reconnection and input focus. |
| Site and release | Exercise fresh loads, scrolling, standings, sign-in, navigation and low-motion fallback. Run actual repository build, lint and regression commands. Record outstanding risks, hosting impact, rollback and verified revisions. |

Preserve supported WebGPU and WebGL2 paths. Feature-detect, stream assets asynchronously, pool short-lived effects, bound particle work, share resources where justified and release them safely. Scale resolution, post-processing, shadows, textures and detail without changing collision or simulation timing. Test populated scenes and the fastest race segment. Use original or approved audio for attacks, propulsion, hazards, loot, portals and interface feedback. Respect volume, mute, mobile unlock, event synchronization and scene teardown.

### Handoff and continuation

Maintain the existing `docs/web-polish/` records. Keep private footage, account details and restricted assets in approved storage. Record evidence against each specific change in this form.

```text
Agent / task / files claimed
Game repository revisions / build / scene / seed / device
Reference ID / clip seconds / MP4, sheet or frame sequence actually examined
Observed player problem / likely cause / change made
Before and after captures / test commands / measurements
Tripo asset owner / recoverable job record / accepted output, if applicable
Gameplay status / visual status / performance status / release status
Remaining issue / next action / integration owner
```

Continue through authorized sessions without repeatedly returning to initial planning. If one capability, device or asset is unavailable, document the precise gap and move to independent work. Stop when genuinely blocked across all safe work, when a decision requires the owner, when usage limits intervene or when all achievable gates are verified. Leave a precise continuation record.

Only the designated integrator reconciles reviewed game changes under the existing release process. Protect dirty worktrees and uncommitted work. Run the paired build and regression tests before any authorized release. Keep tested rollback instructions and verify the deployed revision separately. **The reference upload changes no gameplay, approves no spending and triggers no instruction to merge or deploy.**
