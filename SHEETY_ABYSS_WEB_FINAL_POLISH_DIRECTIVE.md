# SheeTy Abyss Web — Final Production Polish & Release Directive

**Target:** The existing browser game at `https://abyss.sheethole.net`, part of `sheethole.net`.
**Agents:** Claude CLI + Codex CLI.
**Scope:** Existing web frontend, game runtime, assets, backend and services required by this web game. This is a finishing program, not a new game.

## 1. Hard project boundary

- Locate the actual web-game repository, application entry point, deployment configuration and shared-service dependencies. Confirm identity from source and configuration before editing. Do not assume a local path, branch, framework version or production access.
- Do not open for editing, rebuild, migrate, or modify SheeTy Abyss: Ascension, Unreal Engine projects, Unreal assets, or their branches. Do not import Ascension-specific mechanics merely because they exist in another directive.
- Continue the existing browser implementation. Use its actual HTML/CSS/JavaScript or TypeScript, rendering and backend stack. Retain Three.js/WebGL2 and WebGPU paths where already appropriate; do not force a framework migration to finish polishing.
- Preserve the working web gameplay, existing visual identity, mobile experience, account data, ships, shards, SheeT Points, rewards and permanent progression. Preserve other SheeTy Universe applications and shared authentication/economy contracts.
- Previous **web-only** directives and owner feedback remain authoritative for existing behavior; this document prioritizes and clarifies finishing work. If older web requirements conflict, use the latest owner instruction. Do not apply an Ascension directive to this project.

## 2. Parallel agent ownership

| Claude — gameplay, systems & services | Codex — technical art, UI & rendering |
|---|---|
| State machines, combat rules, boss AI, race rules and opponents | Browser-rendered ship/character/boss assets, animation, VFX and lighting |
| Multiplayer protocol, matchmaking, spectator and recovery | Space/ground/race HUDs, menus, controls, cinematics and accessibility |
| Account persistence, economy, transaction safety and server-side validation | Scene lifecycle, GPU profiling, asset loading, texture/mesh optimization |
| Integration tests and authoritative gameplay correctness | Visual regression, input/browser tests and performance captures |

Both agents own end-to-end integration and release quality. Assign individual files or modules before concurrent edits; use separate worktrees or branches. For shared files, designate one writer and have the other review. Communicate through a committed handoff log and interface contracts. Never revert, reset, overwrite, or clean another agent's uncommitted work. Do not run two simultaneous production deployments. Nominate a single integrator after both branches are reviewed.

## 3. Execution and stop rules

1. Read the existing web directives, code, prior test evidence and issue logs. Inspect current branch and worktree state. Run the app locally and establish baseline screenshots, FPS/frame times and known failures, using available test accounts and nonproduction data.
2. Create or update `docs/web-polish/STATUS.md`, `HANDOFF.md`, `ISSUES.md`, `VALIDATION.md` and `RELEASE.md` (reuse equivalent existing records instead of duplicating them). Record each issue, owner, reproduction, status, acceptance test, evidence and commit.
3. Fix critical regressions first. Work in small, independently reviewable changes; test and document each before continuing. Do not mark a visual feature done simply because a function exists or a test passed.
4. After a task, immediately take the next highest-priority unblocked task. Do not repeatedly stop for planning, progress reports or routine implementation decisions. If blocked on a noncritical issue, record it and continue other work.
5. Stop only on usage limits, genuinely required owner authorization, a safety/data-integrity blocker that prevents further safe work, or all achievable release gates passing. Respect tool permissions; never bypass approvals, spend money, expose credentials or perform destructive operations without authorization.
6. If a required tool, asset, device or production permission is unavailable, record exactly what was not verified and how to verify it. Never invent performance numbers, multiplayer results or deployment status.

## 4. P0 — Repair existing regressions before expanding content

- Desktop lag: reproduce the owner's reported severe slowdown while preserving mobile performance. Profile actual frame times, long tasks, render resolution/DPR, draw calls, postprocessing, object allocations, garbage collection, simulation, networking and scene transitions. Compare before/after with identical test scenarios.
- Online co-op: exercise two independent authenticated clients through queue, match, actual simultaneous gameplay, damage, power-ups, death/spectating, extraction and rewards. Validate spectator HUD, teammate shields/health, matching summary and reconnect behavior. Test latency and interrupted connections. Restore queue auto-extraction countdown if applicable and cancel behavior.
- Fix extraction in space after returning from a planet; confirm no stale flags, listeners, timers or scene states prevent extraction.
- Fix transient background on universe selection, fuzziness after planet departure, stuck overlays, loading and input regressions.
- Sign-in and guest paths: clearly show sign-in, save/resume (where supported), restart and New Game. Guest ship rolling must work under existing rules. New Game resets the active run, not permanent account data. Prevent accidental account or currency loss.

**Exit gate:** Repeatable regression tests plus real gameplay evidence. If physical devices or a second authorized client are unavailable, explicitly leave those gates open.

## 5. Space combat and progression

- Retain the existing web space-combat gameplay and its successful visual style. Improve readability of bullets, enemy telegraphs, weapon charge effects, hit feedback, shields, damage, explosions and loot visibility.
- Verify mini-bosses at level ends and major bosses every four levels using the actual web level rules. Improve boss abilities, attack selection, evasion and recovery windows; difficulty should come from mechanics rather than excessive HP.
- Preserve existing weapon charge behavior or implement the previously approved hold-to-charge mechanic if missing; ensure short taps, holds and mobile/controller input behave consistently. Do not silently substitute Ascension's control scheme.
- Balance ammo availability, heal frequency, shields, repairs and damage. HP recovers to full after the configured damage-free interval; new damage interrupts recovery. Make HUD indicators accurately reflect live health.
- Preserve black hole mechanics: meaningful gravity/time dilation, damage near the hazard, suppress competing spawns while the boss is active, and the earned slow-time/motion buff lasting until ship destruction, according to existing web rules.
- Correct space extraction animation: transport/teleport the ship to safety rather than depict its destruction. Successful extraction banks eligible rewards exactly once.
- Verify saved-run restoration, death, restart, level advancement, encounter eligibility and clean resets. Preserve approved gameplay rules and do not invent unrelated systems.

## 6. Planets, ground combat and extraction

### Planet approach and scene transitions
- Planet appears after each eligible completed encounter/level. Verify mini-boss and major-boss paths, including repeat visits and co-op eligibility.
- Show planet title and a compact automatic landing countdown with cancel. Preserve the latest approved web countdown; if the repository contains competing timings, reconcile with the most recent web feedback (T-04 for the specified landing/resume displays, not an arbitrary new duration).
- Cancel means a smooth fly-past, then the next progression/wormhole opportunity, with no stuck modal.
- Landing/departure presentation must use the selected ship and destination planet, not generic or mismatched images. Preserve the attractive existing environments and cinematics; improve the landed ship and fluid transition back to space.

### Ground combat production pass
- Maintain the web version's third-person action-RPG direction, not the Unreal project's Anthem implementation. Inspect the actual existing movement, camera, abilities, loot and input before changing them.
- Replace permanently cheap-looking player, enemy and boss art with original or properly licensed, optimized browser-ready assets. Use Blender if installed and suitable. Prefer GLB/glTF, reusable materials, skeletal animations, LODs, compressed textures and appropriate asset streaming. Preserve editable sources and license records.
- Improve animation blending, movement, attacks, dodges, reactions, death, targeting and weapon/ability VFX. Improve the camera, lighting, silhouettes, environmental integration and touch usability. Keep telegraphs and loot readable.
- Preserve click/tap-to-loot behavior: approach/pull the character toward selected loot as approved, collect/stash through actual inventory rules, and handle interruptions, full inventory and co-op correctly.
- Use the owner-supplied boss footage as an optional **quality reference** only: strong silhouettes, layered materials, readable attack effects, convincing animation and cohesive arenas. Do not copy assets or mandate Unreal-only rendering features. First polish one representative ground boss and one space boss, then apply the proven pipeline to the remaining existing encounters.
- Bosses drop a Sheet Shard according to the web reward rules. Make the final hit and death sequence visually satisfying, without interrupting damage accounting or multiplayer consistency.
- Spawn extraction transport near the defeated ground boss, on a valid reachable location. No unnecessary backtracking.
- After extraction, remove unnecessary Back on Board/Resume Flight buttons. Show the approved T-04 automatic resume countdown, then restore space flight, spawns, input, HUD and space extraction. Test multiple complete loops in one session.

## 7. Quantum SheeT optional wormhole racing

- Maintain the integrated optional racing opportunity after planet departure or canceled landing. Clearly distinguish wormholes from black holes with shape, color, movement and UI cues. Keep the opportunity visible long enough to make a meaningful choice; decline must never block progression.
- Preserve rolling start and smooth race entry/exit. Improve distant scenery, track surroundings, ship models, power-up artwork, speed sensation and sound while preserving the existing good road quality.
- Mobile controls: steering, accelerator and a dedicated power-up activation button; remove air-left/right controls. Support simultaneous steering + acceleration + power-up as appropriate. Preserve keyboard/controller mappings and prevent unintended browser gestures.
- Improve AI racing lines, acceleration, braking, overtakes, obstacle avoidance and fair power-up use. Do not allow released controls to sustain a competitive winning pace. Test idle and skilled-driver scenarios with multiple seeds; avoid unfair AI teleportation or unavoidable rubber-banding.
- Race finishing position must affect subsequent level progress using an explicit, tested, bounded mapping consistent with existing rules. If no mapping exists, define a reversible configuration, document the proposed values, and verify no progression skips required bosses or rewards. Return to space closer to the next encounter as approved; restore the correct asteroid/boss progress. Prevent duplicate advancement on retries/reconnects.
- Test enter, decline, loss, win, interruption, return to space, and repeated racing opportunities. Do not build a separate racing game or modify unrelated Quantum SheeT deployments unless explicitly necessary and authorized.

## 8. UI/UX and accessibility

- Preserve the successful hangar layout and established midnight/navy, cyan/ultraviolet identity. Replace cheap gameplay HUD elements with a cohesive browser design system.
- Use existing **web** reference art where available; reconstruct actual reusable SVG/CSS/canvas/texture elements rather than flattening a screenshot into an overlay. No Ascension UMG/Slate widgets.
- Polish sign-in, start/resume/restart, universe selection, hangar/ship roll, repair, space/ground/race HUDs, matchmaking, teammate/spectator UI, boss bars, inventory/loot, planet/wormhole prompts, extraction and rewards.
- Use live game state, clear iconography, readable typography, proper button states, safe-area handling, responsive layout and appropriate control spacing. Avoid giant landing buttons and boss notices obscuring play. Make shards and projectiles visible.
- Desktop uses available UI space without merely stretching mobile controls. Mobile remains touch-friendly in the supported orientations, with multi-touch, browser gesture protection scoped to the game, accessible settings, and no accidental page scrolling/zoom during active play. Maintain keyboard/controller navigation where supported.
- Capture actual screenshots at matched viewport sizes and representative states; compare to approved web references. Track deviations and correct them. If the references are absent, document the missing file rather than claiming a match.

## 9. Economy, accounts and service integrity

- Preserve all balances, purchases, rewards, ship levels, rarity, damage/degradation and permanent progression. Extraction must bank eligible shards and persist damage under existing rules. Maintain the repair kit stash cap of three and shard-funded repairs/extraction resources where approved.
- Resolve unclaimable respins/rewards, duplicate claims and race/extraction reward edge cases. Validate server authorization, idempotency, concurrency and negative/invalid values. Do not use real-money transactions as test fixtures.
- Balance existing resource acquisition and difficulty using measured test runs. Keep tuning configurable. No arbitrary balance resets, new monetization, or new currencies.
- Remove obsolete CheaTSheeT links from this web game without modifying unrelated products or breaking shared sign-in.
- Keep credentials out of commits/logs; preserve session security and existing deployment data. Back up before any necessary migration; prefer backward-compatible changes.

## 10. Audio, asset lifecycle and performance

- Polish original or licensed music/SFX for combat, ships, bosses, planetary transitions, wormholes, racing, loot, extraction and UI. Synchronize with events; avoid audio duplication and clipping. Respect mobile audio unlock and mute/settings persistence.
- Keep a shared renderer/asset cache where justified by profiling. Load scenes asynchronously and dispose GPU resources, subscriptions and timers on exit. Avoid resource duplication across space, ground and racing.
- Preserve working WebGL2 fallback and test WebGPU only where available/supported. Feature-detect capabilities. Tune quality tiers, resolution, particles, shadows, LODs and postprocessing; avoid artificially large asset bundles. Prefer visual quality with stable frame pacing over indiscriminate effects.
- Proposed performance targets: 60 FPS on capable desktop hardware (owner RTX 5060 Ti 16 GB at 1440p as a target device); stable 30 FPS fallback on lower-powered supported mobile devices and 60 where sustainable. Measure frame-time percentiles, long frames, memory trends and loading times across real scenarios; not just average FPS on an empty scene. Report exact hardware, browser and quality tier. These are goals, not verified performance claims.

## 11. Release acceptance matrix

| Gate | Required evidence |
|---|---|
| Functional solo | Fresh start, guest/sign-in, save/resume, death/restart and repeated full gameplay loops |
| Full progression | Space boss → planet land/cancel → ground boss/loot/extraction → T-04 → optional race/decline → space extraction/rewards |
| Multiplayer | Two independent clients with real simultaneous play, queue, spectator, rewards, disconnect/reconnect and repeated transitions |
| Visual quality | Actual in-game screenshots/video across all modes; reviewed models, animations, effects, UI, no permanent primitive placeholders where production assets are required |
| Performance | Before/after comparable desktop and mobile profiles, sustained gameplay and repeated scene transitions without leaks or severe stutter |
| Input | Real supported keyboard/mouse, multitouch and controller checks; desktop and mobile layouts |
| Browser support | Available Chrome/Edge/Firefox desktop, iPhone Safari and Android Chrome; unavailable physical-device gates explicitly identified |
| Persistence/security | Nonproduction accounts, saved runs, rewards, repair cap, idempotent claims, authorization, no unexpected data changes |
| Build/release | Reproducible build, existing automated tests, regression tests, dependency/license review and documented rollback |

Do not claim a physical-device, multiplayer or production test passed if it was not performed. Keep unverified gates open. Do not ship critical defects or data-loss risks; escalate any required owner decision about remaining noncritical limitations.

## 12. Integration, deployment and completion

- Merge/reconcile only reviewed web changes. Run the repository's actual lint/typecheck/build/test commands and the acceptance matrix. Preserve unrelated changes and use the established deployment pipeline.
- Once gates pass, prepare release notes, backup/rollback instructions and verified commit IDs. If authorized and credentials are available, the designated integrator pushes to `main` and validates the actual deployed `abyss.sheethole.net` build. A successful push alone does not prove deployment.
- Do not modify Ascension or unrelated site apps. Do not deploy to production if essential gates fail or deployment permissions are missing. Record any blocker and leave a safe tested branch ready for review.
- A final report must show what is implemented, what was actually verified, before/after evidence, unresolved issues and the exact release/deployment state. Do not equate a polished prototype with a fully verified release.

**Final objective:** Finish the existing SheeTy Abyss browser game. Preserve its strengths, fix its regressions, polish each current mode to a cohesive and responsive standard, and validate the complete experience. Do not restart development or expand scope unnecessarily.
