# Web V4 acceptance criteria

All IDs require observed play or a directly applicable transaction or deployment test, capture review, timing, failure paths and regression evidence. A successful compilation does not grant acceptance. Apply gates in order before release.

1. Gate 0 preserves both source trees, deployment pins and inventory.
2. Gate 1 requires stable flight, multiplayer baseline, selected hull and world, sharp automatic return and no P0 regressions.
3. Gate 2 covers installation, orientation, input and recovery on real devices.
4. Gate 3 requires one complete third-person mission including boss, loot and extraction.
5. Gate 4 requires transaction safety for progression, kits and the economy.
6. Gate 5 requires authenticated multiplayer on independent networks.
7. Gate 6 requires sustained hardware profiles, accessibility, audio and art review.
8. Gate 7 requires staging, rollback, deployment and monitoring evidence.

The feature requirements below follow the owner's V4 directive. Proposed balance values remain test candidates.

## A01

Map existing rendering, simulation, input, persistence, asset loading, network and scene lifecycle. Reuse proven systems. Separate shared gameplay state from rendering and UI.

## A02

Modular space, ground, hub and cinematic scene controllers. Explicit state machine for loading, approach, landing, ground, extraction, returning, flight, death and reconnect. Guard against duplicate transitions and stale callbacks.

## A03

Evaluate Three.js WebGPU versus WebGL2 on supported devices. Retain reliable fallback. Do not require WebGPU. Avoid simultaneous full-cost renderers. Dispose GPU resources, listeners, workers and audio nodes on exit. Keep shared asset cache bounded.

## A04

Use GLB/glTF, appropriate mesh compression, KTX2/Basis textures, LODs, instancing, pooling, frustum/occlusion culling where beneficial, baked lighting, limited shadow casters, adaptive resolution and asynchronous decoding. Benchmark rather than blindly applying techniques.

## A05

Fixed-step simulation with bounded catch-up, interpolation, delta-time correctness and independent UI update cadence. Avoid allocations and DOM layout churn per frame. Profile CPU/GPU separately. Monitor long tasks, frame pacing, memory, draw calls, network and shader compilation.

## A06

Target sustained 60 FPS on representative desktop (including owner RTX 5060 Ti if available), 30 FPS minimum target on supported midrange phones and 60 FPS on capable phones. At 60 FPS frame budget is 16.7 ms. At 30 FPS 33.3 ms. Record p50/p95/p99 frame times and device/browser/settings. Verify the targets on each device. Test 20–30 minute sessions, repeated scene changes and thermal throttling. Prefer stable frame pacing over maximum effects.

## A07

Check return clarity by inspecting canvas CSS/backing buffer dimensions, devicePixelRatio, dynamic resolution, viewport, camera aspect, postprocessing render targets, texture filtering, orientation resize and stale cinematic overlays. Recompute on actual viewport changes. Restore space quality preset without forcing excessive DPR. Compare before/after screenshots at identical settings. Repeat ten landing/extraction cycles without progressive blur or resource growth.

## A08

Asset budgets measured on real devices. Load shell first, prefetch next planet during safe flight windows, prioritize playable assets, stream optional high quality assets, handle slow/offline networks with retry/cancel. Never block gameplay on optional cinematics. Cache versioned assets. Evict old packages safely. Track download and decoded memory separately.

## P01

Installable PWA with manifest, icons, standalone display, HTTPS, service worker, versioned caches, update prompt at safe checkpoint, offline shell and explicit online requirements. Never cache private authenticated API responses indiscriminately. Test guest and authenticated launches from home screen and browser.

## P02

Portrait space combat, landscape ground combat by default on phones. Desktop uses responsive wide view. Tablets choose appropriate layout. During landing, preload ground assets and show tasteful rotate-device cue. Request native orientation lock only where supported and permitted by user gesture/fullscreen. Handle rejection. iOS Safari cannot be assumed to support lock. Offer manual rotation and optional tested CSS/canvas landscape simulation with inverse touch-coordinate mapping. Avoid double rotation. Respect safe areas, accessibility and system settings. Provide portrait-compatible fallback if user cannot rotate.

## P03

On extraction, blend cinematic into space view, unlock landscape where possible, cue portrait rotation or restore simulated portrait, recompute viewport and input mapping, and resume without reload. Do not trap user behind orientation prompts. If OS rotation is locked, use supported fallback. Desktop never receives mobile rotation prompt.

## P04

Unified action map for touch, keyboard/mouse and Gamepad API. Configurable bindings, sensitivity, deadzones, invert Y, aim assist, vibration where supported. Detect hotplug and input type, show Xbox/PlayStation prompts, avoid stuck buttons on blur/disconnect. Touch supports simultaneous move, camera and attacks, pointer capture, cancellation and no accidental zoom/scroll in game surface. Preserve accessible menus.

## P05

Test the following ground bindings first. WASD/left stick move, mouse/right stick camera, primary attack LMB/RB, heavy hold or RT, parry RMB/LB, dodge Alt/B, jump Space/A, interact F/X, lock-on middle mouse/R3, weapon swap Tab/Y, sprint Shift/L3, skills Q/E and configurable controller modifier, heal H/D-pad up. Mobile left joystick, right drag camera, attack, dodge, parry, skills, heal, lock and context interaction. Test simultaneous actions and reachable button sizes. Adjust defaults when conflicts arise.

## P06

Handle backgrounding, calls, screen lock, context loss, browser back, low memory, orientation during countdown and reconnection. Solo pauses safely where possible. Multiplayer remains server-authoritative. Test actual iOS Safari and Android Chrome, installed and uninstalled, plus desktop browsers and physical controllers. Record unavailable hardware tests.

## S01

Preserve existing overhead portrait gameplay and premium visuals. Add optional cockpit view behind flag. Do not remove overhead view. Evaluate cockpit motion comfort, aim, hazard visibility and performance. Shared simulation and fair hitboxes across views.

## S02

Fire tap emits normal shot. Holding charges for 2.5 seconds instead of continuous firing. Release before full charge fires normal or proportional shot according to tested balance. Full charge releases stronger attack with distinct audio, glow and progress indicator. Define ammo cost, cooldown and damage from measured economy. Prevent duplicate release, auto-repeat exploits and stuck charge on pause. Keep accessible alternate input.

## S03

Improve bullet readability, hit feedback, enemy telegraphs, meteor variety, gravity, black hole visuals (especially level 3), time dilation, shields, powerups and ship trails. Preserve progressive difficulty without arbitrary level cap. Reduce excessive healing while avoiding ammo starvation. Measure survival and ammo across rarity/level tiers.

## S04

Mini-boss every level. Major boss every fourth level, with distinct abilities and clear progression. Confirm existing rule interpretation before modifying encounter sequencing. Suspend unrelated spawns during major boss when appropriate. Resume deterministically. Black hole boss uses proximity-based time loss and damage with fair warnings and escape routes. Reward slow-time ability according to prior progression rules.

## S05

After every successfully completed eligible level and required bosses, spawn a visible planet naturally in flight. Approach animation, planet name and four-second auto-land countdown starting at T−04 with cancel. Cancel animates ship passing planet, then next level title and enemies/asteroids resume. Ensure no duplicate planets or skipped levels. Verify co-op agreement and reconnect behavior.

## S06

Refine these HUD elements, including armor, ammo, timer, level, score, shards, power and stage progress bar. Remove ambiguous text. Readable on desktop and mobile. Boss alerts must not obstruct play. Keep extraction rules including existing shard threshold where applicable. Inspect prior directives before changing.

## C01

Establish one authoritative selected ship ID and visual descriptor (model, skin, rarity, upgrades, colors, damage, scale). Snapshot at mission start. Use same descriptor for space, approach, landing, landed ship, extraction, atmospheric exit, cockpit and hangar. Never silently substitute generic blue ship. If asset unavailable, use explicitly documented matching fallback and queue missing asset fix. Guest selection works without account rewards. Verify every available ship and skin.

## C02

Preserve beautiful existing atmospheric cinematic style. Improve landed ship from cheap/stylized placeholder to consistent premium model with physically plausible materials, silhouette, landing gear, contact shadows, correct scale, engine emissives, dust and environmental lighting. Use actual model rather than flat unrelated image. Keep collision and extraction interaction clear.

## C03

Planet descriptor controls sky, terrain, atmosphere, lighting, weather, gravity, title and hazards in both cinematics and gameplay. Match visited planet and time of day. Dynamic real-time ship compositing over reusable backgrounds is preferred over fixed video with wrong ship. Use original/licensed prerendered backgrounds or video where beneficial. Never claim generated footage depicts live selected ship unless it actually does.

## C04

Approach, descent, touchdown, disembark, takeoff, atmospheric exit, wormhole, initial load and boss intro/death each get storyboard, camera path, sound, VFX, skip behavior and performance budget. Smooth cuts and transitions. Avoid loading flashes, stretched models, mismatched aspect and sudden exposure changes. Skip must lead to identical valid gameplay state.

## C05

For assisted landing or takeoff, rapid taps/key/controller presses stabilize thrust or balance ship. Readable meter, forgiving timing, accessibility alternative (hold/auto assist), no mandatory repetitive strain. Failure produces a bounded consequence. Rotation and lag must never cost progression. Test all input types. No forced QTE during loading or orientation change.

## C06

When external footage adds value, document scene, planet, ship reference, camera, duration, aspect, lighting, continuity, compositing requirements, fallback and estimated credit usage. Request approval before spending. Store generated asset provenance. Prefer dynamic ship layer so every ship/skin remains accurate.

## G01

Retain current isometric implementation behind fallback flag until new system passes acceptance. Build one complete Kestrel IX mission first. Third-person over-the-shoulder camera with adjustable distance/FOV, collision avoidance, obstruction fading, lock-on framing and optional elevated tactical view. Do not merely lower current camera while leaving movement and combat unchanged.

## G02

Camera-relative locomotion, acceleration/deceleration, strafing, sprint, jump where terrain supports it, slopes, steps, collision, grounded detection and responsive turning. Prevent clipping, falling through terrain and camera jitter. Separate animation and authoritative movement.

## G03

Premium original astronaut/armored character with consistent proportions, readable silhouette, equipment sockets, rig, idle/walk/run/strafe/sprint/turn/jump/land/dodge/attack/parry/hit/stagger/death/interact animations. Blend transitions, foot placement where affordable, weapon trails aligned to motion. Avoid sliding, abrupt snaps and toy-like proportions. Create mobile LODs and test actual gameplay distance.

## G04

The combat state machine covers light combos, charged heavy, ranged attack, block/parry, dodge with bounded invulnerability, counterattack, stagger/posture, stamina/energy, skill cooldowns, recovery and interrupt rules. Input buffering with explicit cancel windows. Hitboxes tied to animation timing. Prevent repeated hit on same swing unless intended. Lock-on and target switching. Aim assistance adjustable.

## G05

Start with the plasma blade and energy rifle, then dual blades, heavy gravity weapon and additional archetypes after first two are polished. Distinct range, cadence, damage, stamina, effects and tactical tradeoffs. Existing Surge/Pulse/Dodge/Strike migrate with clear descriptions and balance. Do not erase saved unlocks. No mandatory pay-to-win mechanics.

## G06

Enemy behaviors include patrol, detect, investigate, pursue, flank, ranged spacing, attack selection, cooldown, retreat, stagger, death and navigation recovery. Distinct enemy roles (melee, ranged, shield, fast, support). Readable silhouettes and telegraphs. Limit concurrent attack pressure fairly. Do not rely solely on HP inflation.

## G07

Build terrain with coherent paths, landmarks, ruins, cover, elevation, atmosphere, hazards and encounter arenas. Improve material scale, lighting, contact shadows and contrast while keeping loot/enemies readable. Start with handcrafted compact zone. Expand planet variety only after vertical slice meets performance gates. Use bounded procedural variation with reproducible seeds.

## G08

The ground HUD covers HP, energy/stamina, cooldowns, boss posture/health, objective, loot proximity, minimap/compass, interaction prompts and stash access at safe times. Landscape controls must not cover enemies. Desktop uses appropriate keyboard/controller prompts, not oversized touch buttons. Preserve premium midnight/navy/cyan identity with restrained rarity colors.

## L01

Drops have distinct rarity beams, labels, icons, name, category and concise comparison. Preserve existing Flux mesh, Prism coil, Keeper core and other actual item definitions where present. Separate Sheet Shards from ordinary shard currency if existing schema does so. Do not invent exchange rates. Define loot ownership, rarity, power, affixes, stack limits and inventory capacity in data.

## L02

Tap/click a visible loot label or object to select it. Character automatically navigates to the loot using valid pathfinding. On arrival within pickup radius, collect into mission cargo/stash as allowed. Do not teleport or drag character through walls. Show selection/path feedback. Manual movement, dodge, attack, danger or new target cancels auto-walk. Unreachable loot shows clear message. Controller cycles nearby loot and confirms pickup. Prevent UI clicks from triggering attacks.

## L03

Stash UI with grid/list, rarity filters, item details, compare, stack, equip where applicable, discard confirmation and capacity feedback. Distinguish temporary mission cargo from permanently banked stash. Successful extraction commits eligible loot once. Death applies existing loss rules. Guest cargo stays local and never awards account rewards. Do not silently delete overflow. Offer choice or safe overflow policy documented before implementation.

## L04

Server validates ownership, proximity, item IDs, pickup and extraction. Idempotent transactions prevent duplication on double tap, reconnect or repeated requests. Co-op uses clear personal/shared loot policy. No race-condition theft. Test full inventory, simultaneous pickups, interrupted path, death, disconnect and repeated extraction.

## L05

Boss drops guaranteed Sheet Shard where specified by prior rules, plus balanced rarity loot. Cinematic finishing blow must not hide or lose drops. Item beams and labels remain readable without excessive bloom. Use deterministic test seeds and loot distribution simulations.

## R01

Add repair kit stash with hard maximum of three carried kits. Display 0/3–3/3 in hangar, relevant inventory and flight HUD. Purchase with ordinary shards at repair station/hangar. Not SP unless owner later approves. Prevent purchase when full or insufficient funds. Server-authoritative atomic debit and inventory increment, idempotent requests, no negative balances.

## R02

First test 150 shards per kit, restore 30% maximum ship armor rounded consistently, 20-second cooldown, no overheal, no use at full armor. Tune using actual median shard income, repair costs and survival data. Target meaningful choice without trivializing damage. Compare price against roughly one to two successful ordinary level rewards rather than blindly retaining 150. Keep config data-driven. Do not deploy unvalidated economy changes.

## R03

Kits repair active ship during eligible flight states. Cannot resurrect destroyed ship, bypass extraction penalties or erase permanent degradation. Ground character healing remains separate unless explicitly designed. Add touch button, keyboard/controller bind, cooldown feedback and confirmation where accidental consumption likely. Test death, disconnect, simultaneous activation and full armor.

## R04

Preserve existing hangar repair and ship damage persistence. Repair cost scales with rarity, level, damage and degradation according to verified prior rules. Extracting saves damage. Dying without extraction disables ship until repaired if existing rules require. Clarify repair vs kit distinction. Display cost breakdown and affordability. Simulate economy for common/rare/epic ships, new players and veteran balances. Avoid runaway repair costs or unlimited survival.

## B01

Measure these values for every existing space and ground boss, including health, DPS, attack patterns, phase transitions, time-to-kill, damage taken, failure rates, loot and readability. Identify why bosses are easy (healing, AI, damage, stagger loops, player scaling or weak mechanics). Do not simply multiply HP.

## B02

Proposed ground archetypes include armored sentinel (shield break and parry), gravity warden (pull zones and escape timing), phase stalker (teleport tells and counter windows), swarm architect (summons and weak points). Original names/art. Each has at least three distinct attacks and a meaningful defensive or positioning mechanic. Major bosses add multiple phases, arena changes and punish predictable repetition with fair cooldowns.

## B03

Attacks include telegraphed cones, sweeps, targeted projectiles, area denial, charges, delayed strikes, combos, summons and stagger windows. Clearly distinguish blockable, parryable and dodge-required attacks by shape/audio as well as color. Avoid unavoidable overlapping attacks and offscreen instant kills. Telegraph duration tuned on touch and controller latency.

## B04

Difficulty scales by stage, ship/player progression and party size with bounded curves. Common ships should not trivially clear endgame. Higher rarity offers meaningful but not automatic advantage. Add optional challenge tiers after baseline balance. Test low/high gear, solo/co-op, new and experienced players. Track median time-to-kill, deaths, healing and damage sources. Proposed major boss target 2–4 minutes for appropriately geared players, adjust from evidence.

## B05

Stage the final blow and death with short camera emphasis, hit-stop and unique animation, skippable/reduced-motion alternative, safe handling in co-op. Freeze or resolve hazards fairly. No lost loot or double rewards. Spawn extraction ship near defeated boss on valid safe terrain with navigation marker, not at original landing point. Preserve selected ship identity.

## E01

On successful extraction, commit cargo once, display premium compact summary with item rarity, power, shards and guest/account distinction. Remove Resume flight button from normal success flow. Display exactly `Resuming flight in T-minus 4` then 3, 2, 1, 0. Automatically resume flight and spawn next eligible encounter. Countdown begins when summary is ready and required space assets are available. If not ready, show honest preparing-flight state before countdown. No hidden extra click.

## E02

Use monotonic timing. Prevent duplicate transitions on frame stalls, skip, visibility change or network retry. In solo background, suspend safely and resume countdown on return. Co-op coordinate server transition and readiness with timeout/reconnect handling. Do not start hostile spawns while player is still in cinematic or cannot control ship. Brief safe entry window if needed.

## E03

Blend takeoff and atmospheric exit into restored portrait space scene. Use selected ship and visited planet. Reinitialize camera, viewport, DPR, input and renderer before control returns. Verify sharpness, correct stage, armor, ammo, cargo, HUD, music and enemy spawn. No black screen, fuzzy image, stretched canvas or duplicated rewards. Test ten consecutive cycles, rotation lock, slow loading, guest/account and co-op.

## H01

Premium space station hub with hangar, repair station, stash, vendors, mission/planet selection, ship management, loadouts, rewards and SheeTy ID. Preserve existing functioning UI. Improve navigation and responsive layout. Introduce cinematic arrival/departure without delaying routine actions. Skip supported.

## H02

Preserve three-ship limit and reroll rules. Warn before replacing ship. Free roll and prior 50 SP boosted rarity roll only if authorized existing design. Disclose odds, prevent duplicate debit, maintain guest free play. Keep SP separate from shards. No changes to sweepstakes or real-money economy under this directive.

## H03

Player and ship XP, rarity perks, progressive levels, saved sessions, resume/new game distinction. New game confirmation wipes only intended run state, not account inventory. Track repairs, permanent perks and loot provenance. Migrations backward-compatible, backup and rollback tested.

## H04

Balance healing, ammo, shard sources/sinks, repair kits, loot rarity and extraction risk through simulation and real gameplay. Document economy changes and avoid retroactive confiscation. Preserve rewards and verified account records.

## M01

Reproduce broken co-op, inspect matchmaking, transport, auth, session lifecycle, server logs and latency. Verify actual two independent clients, not mocked connection alone. Preserve queue while solo, match at lower player level where existing rule applies, match info (level/ship level), auto-extract countdown with cancel when eligible.

## M02

Server-authoritative combat/rewards, snapshots, interpolation, prediction/reconciliation where appropriate, sequence numbers, rate limits, reconnect and timeout. Measure RTT, jitter, packet loss, bandwidth and server tick. Do not trust client reward claims. Avoid sending cosmetic state every frame unnecessarily.

## M03

Two-player ground missions after solo vertical slice accepted. Synchronize planet, selected ships, landing, boss phases, damage, loot, extraction and orientation-independent readiness. Define host disconnect, death, revive if approved, spectate or return to hangar. Spectator sees live player HUD, health and buffs. Test simultaneous actions, high latency, reconnect, duplicate reward requests and session cleanup.

## M04

Validate auth, input, inventory and economy. Protect sessions, CSRF where applicable, rate-limit abuse, redact logs, avoid secrets in client bundles. Maintain guest/account boundaries. Load test within approved EC2 budget. No infrastructure purchase without permission.

## V01

Document the original sci-fi identity, premium materials, consistent scale, coherent silhouettes, midnight/navy/cyan/ultraviolet accents, planet-specific palettes. Establish reference screenshots and compare at actual gameplay resolution. Avoid generic primitives, toy-like ships, excessive bloom and unreadable dark scenes.

## V02

VFX library for muzzle flashes, projectiles, charge, shields, parry, dodge, impacts, stagger, boss telegraphs, loot beams, gravity, atmosphere, landing dust, engine trails, wormholes and extraction. Pool effects. Scalable particle counts and distortion. Prioritize gameplay readability. Reduced flashes, shake and motion options.

## V03

The audio library needs distinct weapon reports, charge stages, impacts by material, parry cues, footsteps by surface, enemy tells, boss phases, ship engines, UI, loot, repair, ambience, station and cinematics. Spatial audio for ground, stereo cues for space. Dynamic music layers for exploration/combat/boss/extraction. Smooth transitions, volume buses, limiter, mute, subtitles for meaningful cues. Respect browser audio unlock and background lifecycle. Original/licensed assets only.

## V04

Polish the UI with consistent typography, spacing, safe areas, touch targets, focus navigation, contrast, color-independent rarity/telegraphs, text scaling, remappable controls, aim assist, reduced motion, optional QTE assist. No double-tap zoom in game surface. No inaccessible modal traps. Test landscape notches and small screens.
