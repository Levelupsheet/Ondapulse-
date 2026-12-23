# SheeTy Abyss Web — Final Production Polish & Release Directive V1.6 — Consolidated

**Target:** The existing browser game at `https://abyss.sheethole.net` and the explicitly authorized public SheeTy Universe website improvements at `https://sheethole.net`.
**Agents:** Claude CLI + Codex CLI.
**Scope:** Existing browser game, its assets/runtime/backend, and the targeted root website makeover, loading repairs, public leaderboards and shared faction read services described in sections 0.7–0.10. This is a finishing program, not a new game or unrelated app rewrite.


**Supersession:** V1.6 is the single controlling web-only directive. It preserves V1.5 in full and adds the owner-mandated civilization milestone system: faction level 5 = Type I, level 10 = Type II, and every subsequent five levels advances the civilization type by one. All prior weighted boss crystal, faction progression, leaderboard, site and gameplay requirements remain binding. Sections 0.7–0.10 govern conflicts with older scope or faction wording. Earlier web directives are historical where they conflict. No other new features or unrelated app changes are authorized.

## 0. Latest owner requirements — binding cross-system acceptance gates

### 0.1 Extraction checkpoints, continue and new game
- Make successful extraction a durable expedition checkpoint, not a forced restart at level 1. On returning to the hub or signing back in, prominently offer **Continue expedition — Level N** (N is the level actually secured by extraction) and **New game — Level 1**. Show checkpoint availability and last save state; no Continue button that silently starts over. Preserve the existing guest path and authenticated account linking, without promising cross-device guest persistence that does not exist.
- Persist the extracted level/encounter identifier on the authoritative backend for authenticated accounts; migrate legacy progress safely, never infer a higher checkpoint than verified existing data supports, and do not reset permanent progress. Guests use the existing supported guest persistence rules; protect guest-to-account linking against loss or duplicate credit. Use a versioned checkpoint schema and document its relationship to the existing stage/level and planet identifiers.
- Resume on the **same saved level where the player extracted**, at a valid playable space-combat checkpoint according to existing level rules; do not automatically skip a required boss or force a replay from level 1. Store sufficient verified context to restore progression deterministically, including eligible encounter state, loadout, and ship damage under existing rules. Do not revive transient enemies, invalid references, stale timers, or already-settled loot. If the extraction occurred on a planet, map it to its corresponding verified space level. Do not change the existing smooth in-run ground extraction → T-04 → flight flow into a mandatory return to the hub. A checkpoint write can occur at the successful extraction boundary while the expedition continues if the current rules allow it.
- Successful extraction is the only event that advances the extraction checkpoint and banks eligible extracted rewards. A disconnect, failed extraction, death, browser refresh, race completion or client-supplied level must not forge a checkpoint or bank loot. Keep last confirmed checkpoint accessible after failure. Retry or reconnect must not grant duplicate rewards; legitimate new encounters may earn rewards under existing rules. Bind rewards to unique authoritative run/encounter/extraction identifiers and settle once, including co-op and faction contributions. Display success only after durable acknowledgement; handle retry/pending/failure explicitly.
- New Game starts a fresh active expedition from level 1, with confirmation describing the checkpoint replacement/reset behavior. Do not delete the previous confirmed checkpoint merely on opening the dialog or canceling. On confirmed replacement, reset only active expedition state and the active saved expedition as required; retain account identity, owned ships, characters, faction, banked shards/SP, earned rewards, permanent upgrades, legitimate faction contributions and existing ship condition according to approved rules. Do not force a new RNG roll on returning players unless the existing approved rule requires it. If the implementation supports a non-destructive new expedition without replacing the checkpoint, clearly disclose which expedition Continue will use. Choose and document one consistent behavior; no silent overwrites.
- Use existing account/guest retention policies. Apply atomic or equivalent idempotent persistence, access checks, concurrency protection and rollback-safe migrations. Avoid destructive production tests. A valid checkpoint is an authorization to continue only that player's own progression, not an editable client-side level selector.

### 0.2 Reachable endgame and difficulty curve
- Audit the actual existing level-to-planet-to-boss table and all gates; document the complete route from Level 1 through the highest intended existing endgame planets and bosses. Preserve mini-bosses each eligible level and major bosses every four levels according to verified web rules. Fix inaccessible content, off-by-one gates, missing planet spawns and progression loops. Do not invent a new endgame roster unless separately authorized; if intended content is missing, report that gap rather than claiming it exists.
- Allow normal players to reach endgame across multiple sessions by banking progress and resuming at the last extracted level. Keep late-game combat meaningfully challenging, but do not make optional racing, perfect race placements, premium ships, purchases or a single uninterrupted marathon prerequisites for endgame access. Preserve legitimate ship/character progression and difficulty scaling. Do not introduce unapproved paywalls or economies.
- Validate full progression using accelerated deterministic test fixtures and representative actual playthroughs. Test every existing endgame gate with multiple checkpoints, land/cancel, enter/decline/lose race, death, reconnect and subsequent extraction. Document exactly which paths have been verified; test fixtures are not proof of a complete human playthrough.

### 0.3 Wormhole racing difficulty — correction to prior AI instructions
- The owner reports that opponents are now **too hard**. Reduce excessive difficulty immediately after measuring the current baseline. Prioritize fun, controllable, fair and competitive racing rather than maximal AI speed. Keep the earlier rule that a player who releases all controls cannot reliably win. Do not swing back to trivially easy AI.
- Tune acceleration, top speed, braking, curve anticipation, racing lines, reaction time, mistakes, recovery, overtaking and power-up timing together with course geometry. Use bounded catch-up behavior only if justified and fair; no teleportation, impossible grip, unavoidable attacks or artificial last-second speed boosts. AI should obey comparable physical limits and valid track boundaries.
- Start with a forgiving default on-ramp for new/casual players, a fair normal challenge for engaged players and a stronger optional expert tuning profile only if appropriate within the existing UI. Use configurable opponent skill variation and gradual progression; avoid adding mandatory difficulty menus. Do not silently change rules in the middle of a race to force a loss or win. If adaptive tuning is used, make it bounded and consistent between race starts.
- Test novice, ordinary, skilled and inactive drivers over several seeds and every supported control scheme. Proposed tuning target, not a proven metric: a competent ordinary driver should regularly place in the competitive portion of the field and be able to win with good driving; a novice should be able to finish without frustration; skilled play should be rewarded; inactivity should not win. Report distributions of finishing position, gaps, finish times, mistakes and control telemetry, rather than declaring victory from a single scripted run. Use real owner playtesting for final subjective difficulty acceptance.
- Maintain finishing-position-based **bounded** progress toward the next encounter, with better placement offering more advancement. A last-place finish, declined race or recoverable race interruption still returns to a valid space progression path. Do not skip mandatory boss rewards or lock endgame; do not duplicate progress on transition retries. Preserve the three-control mobile layout: steering, accelerator, power-up activation.

### 0.4 Extend tracks and improve route variety
- Extend existing wormhole race courses into longer, more satisfying routes with substantially more twists and turns, flowing S-curves, banked corners, elevation changes, crests, descents, visible apexes and scenic changes. Preserve the good existing roadway visuals and upgrade backgrounds, environmental detail and power-up art to the reference standard.
- Build and refine a flagship extended course before propagating validated techniques to the existing roster. Use coherent route pacing: rolling start, readable introduction, technical middle section, faster sections, climactic approach to exit. Avoid repetitive procedural stretches, blind impossible corners, or arbitrary track length inflation. Measure current and revised length, lap/route time and curve variety, and tune them with actual playtests; the owner has not specified a fixed duration or length multiplier.
- Review collision geometry, road boundaries, AI racing paths, banking, camera, input, power-up placement, render distance and streaming together. Test every added turn and elevation change on touch, keyboard and supported controllers. Use predictive course asset streaming, LODs, batching and release of resources to protect mobile frame pacing and loading.

### 0.5 Seamless wormhole exit — preserve approved extraction cinematic
- The race must finish by visibly **exiting a wormhole into space combat**, not by abruptly cutting from a racetrack to a static result screen. The selected ship remains visually consistent. Show a readable exit aperture on the final stretch, transition the race camera and propulsion effects smoothly into the established space-flight camera, then restore the normal HUD, controls, spawns, progression and extraction availability. Results may be shown in a compact overlay without a mandatory extra interaction.
- Use the existing smooth planetary extraction transition as the motion/pacing quality reference. **Preserve that cinematic and its T-04 automatic flight resumption.** Do not replace, restyle or degrade the approved planetary extraction transition merely to unify visual systems. Only fix a demonstrated bug, with before/after evidence and regression tests.
- Preload destination assets asynchronously and use controlled transition states, camera interpolation, matched orientation, speed/effect continuity and coherent audio crossfades. If loading is unavoidable, use a coherent in-world transition instead of a blank frame or a stuck modal. No forced result-screen button; no surprise combat damage before controls return. Provide reduced-motion options and avoid excessive flashes or motion blur.
- Advance race rewards/progress exactly once at the authoritative transition boundary. Restore flight input, HUD, asteroid progress, encounter eligibility, extraction and networking state exactly once. Cancel stale callbacks, release old scene resources, and test win/loss/decline, reconnect, interrupted loading and repeated race/planet cycles. No blur, black frame, hitch or incorrect ship/camera orientation should be knowingly accepted as a final visual defect.

### 0.6 Required evidence and division of work
Claude owns checkpoint schema/migration, save/resume/new-game semantics, authoritative extraction and faction contribution transactions, endgame reachability, AI balance, course simulation and transition state integrity. Codex owns the checkpoint and launch UI, course art/geometry and camera, wormhole portal presentation, visual/audio continuity, input accessibility and rendering performance. Both agree on interfaces before editing shared files; both test actual integration.

Release-blocking regression coverage: extraction at representative early/mid/late levels; refresh/relogin and continue at the exact saved level; cancel and confirm New Game; failed extraction and death; duplicate/replayed requests; guest account linking; two authenticated co-op clients; repeated checkpoint cycles; reach intended final content with racing declined or lost; novice/skilled/idle racing tests; at least one extended full route; uninterrupted video of race-to-space return and the preserved planetary extraction sequence; frame-time and resource measurements during transitions. Record verified results, known limitations and owner-review gaps separately.

## 0.7 Weighted boss crystals and progressively harder shared faction levels — latest owner requirements

- Treat boss crystal **weight** as its authoritative faction experience (FXP) contribution value, not physical carrying weight, ordinary banked shards, SP, or a cash-equivalent currency. Inspect existing item IDs and terminology first. If a boss shard and crystal are the same item in the actual implementation, preserve that relationship and display its faction value separately; never double-count or silently change other reward values.
- Create a versioned, configurable server-owned boss reward table keyed by actual encounter/boss ID and approved difficulty tier. Harder ground bosses must award more FXP per crystal than easier ground bosses. Use actual challenge, encounter duration, extraction risk, and progression stage to tune rewards. Do not trust client-reported difficulty, crystal weight, boss kills or XP. Freeze the applicable award/version when the legitimate reward is issued; settle only eligible crystals at a verified successful extraction.
- Illustrative seed values, not a mandated roster or finalized economy: space mini-boss 1 FXP, major space boss 5, early ground boss 10, intermediate ground boss 25, advanced ground boss 60, elite ground boss 150, endgame ground boss 300, legendary endgame boss 500. Map only to actual existing/authorized encounters. Do not create missing bosses merely to fill this table. Validate value per minute/risk to avoid an early-stage farming exploit or unreachable late-game progression. Preserve existing ordinary reward rules and legitimate repeat runs; no arbitrary devaluation of banked rewards.
- Maintain a persistent shared faction XP total and derived level for each existing faction. Increasing level requirements must be strictly monotonic, configurable, versioned and validated, with no accidental cap or overflow. Example proposed initial threshold for advancing from level L to L+1: `100 + 50*(L-1) + 10*(L-1)^2` FXP (L=1 => 100, L=10 => 1,360, L=20 => 4,660). Thresholds are **incremental**, not cumulative. Level derives from cumulative thresholds; carry excess XP across multiple level-ups in one transaction. Tune against realistic population and playtest telemetry; document the final curve and migration strategy. Use integer arithmetic and safe bounds. Do not invent a hard maximum level, seasonal reset, paid boosts, faction buffs or real-money rewards. Keep permanent faction progress across restarts unless separately authorized.
- Record each eligible extraction contribution using an immutable/auditable server ledger with unique settlement keys, account and faction attribution at the verified run/contribution boundary, encounter identity, item/quantity, XP weight/rules version and timestamp. Use transaction-safe/idempotent writes to coordinate with reward banking and checkpoint updates. Reconcile partial failure safely. Prevent client forgery, replay, duplicate item IDs, double settlement, concurrent races and repeated reconnect credit. Never retroactively reassign contributions on faction changes. Preserve historical totals and use explicit migration/reconciliation; do not fabricate historical difficulty weights if unavailable.
- For co-op, credit each participant's own legitimately awarded, successfully extracted crystal(s) exactly once under documented eligibility and loot allocation rules; no automatic multiplication of a shared single crystal by party size unless an approved rule explicitly grants distinct per-player rewards. Verify faction membership, run participation and extraction success per player. Do not accept spectators, failed extractions or unauthorized accounts as eligible. Keep guest play intact; clearly disclose eligibility for public rankings and shared faction contributions. Account linking must not duplicate prior awards.
- Show crystal FXP on loot pickup, inventory, extraction summary and contribution confirmation where relevant. Display actual server-confirmed values; pending transactions must not look settled. Animate faction advancement without blocking gameplay. Show personal contribution alongside shared progress.
- Place a compact, readable faction strip in the station/hangar hub: faction emblem/name, current shared level, small progress bar, XP earned within current level / XP required for next level, and optional personal contribution link. On narrow screens use compact labels and accessible text for the bar. Keep the hub uncluttered and preserve mission launch/continue/new game controls. Do not render fake totals while loading.

### Civilization classification — mandatory five-level milestones (V1.6)

- Every five shared faction levels, the faction advances one civilization type: levels 1–4 = pre-Type I (Type 0), 5–9 = Type I, 10–14 = Type II, 15–19 = Type III, 20–24 = Type IV, 25–29 = Type V, and so on. Derive the integer civilization type as `floor(factionLevel / 5)` from the authoritative faction level. Do not round up, reset at Type III, invent a cap, or confuse individual player/expedition levels with faction levels. The classification is inspired by the Kardashev scale; tiers beyond III are fictional extensions for SheeTy lore, not established scientific categories.
- Maintain the existing increasingly demanding incremental FXP level curve and weighted successfully extracted boss crystal contributions. Civilization type is a derived milestone, not a second XP economy. Do not introduce extra milestone charges, new currencies, exclusive power buffs, paid advantages, level resets or mandatory new content without owner approval. Tune actual FXP thresholds through the existing balancing process; preserve existing legitimate faction totals and levels.
- Public standings on sheethole.net must prominently display each faction's civilization type, faction level, verified cumulative FXP, progress to the next level, and progress toward its next civilization milestone. The station/hangar hub must display a compact readable type and level label alongside its existing small faction XP bar, with a details view for the next civilization milestone. Compute milestone progress from cumulative FXP thresholds under the same versioned curve, not a misleading linear interpolation of levels. Clearly distinguish next-level XP from next-type XP. Show loading/error states without fabricated stats.
- On crossing a five-level boundary, provide a polished, original, nonblocking civilization advancement announcement for the faction and update shared public/hub displays. A multi-level gain crossing multiple milestones must show the correct final type and not duplicate milestone events on retries or reconnects. Existing players must see their correct derived classification after upgrade without retroactive fabricated rewards or unnecessary repeated celebration. Keep cosmetic presentation lightweight on mobile and accessible with reduced motion.
- Claude owns authoritative type derivation, milestone thresholds/progress, API contract, integrity and tests. Codex owns civilization badges/emblems or text treatments, progression bars, advancement animation, main-site and hub presentation, responsive design and performance. Use one shared contract. Validate boundaries at levels 1, 4, 5, 9, 10, 14, 15, 19, 20 and higher levels; test multi-level advancements, concurrent contributions, retries, failed extractions, existing faction migration, and matching displays on both domains. Civilization advancement belongs to the shared faction; it must survive individual New Game and sign-in/out. Treat labels such as planetary, stellar and galactic as optional lore presentation rather than granting unapproved gameplay effects.

## 0.8 Public faction and game leaderboards — sheethole.net and game hub

- Extend scope only as needed to the existing public SheeTy Universe website `https://sheethole.net` (including its actual canonical www configuration), shared read APIs, and Abyss web hub. Keep one authoritative source of truth for game/faction progress; the root site and game must read the same verified data, not duplicate databases or client-computed scores.
- Preserve the existing registered-members display, with accurate existing definition and count. Add a prominent public **Faction standings** section listing each actual faction with original emblem/name, level, progress to next level and total verified FXP; rank by cumulative faction XP descending (equivalently level then within-level XP under common rules). Equal scores share rank with a deterministic display order. Provide a timestamp or freshness indicator where relevant. Keep the compact faction status bar in the game hub and link to the full standings. No invented faction names/counts or mock data in production.
- Add a separate public **SheeTy Abyss player leaderboard**. Recommended initial metrics: highest successfully secured extraction level (default progression ranking), lifetime verified faction XP contributed, and successfully extracted boss crystals; optionally verified major/planetary boss clears if the current data model supports them. Implement tabbed categories rather than an arbitrary composite score. Rank each metric independently, tie with shared ranks and stable display order, and define whether eligible guest accounts can participate. Keep metrics configurable and clearly labeled. The owner has not selected exact categories; treat these as proposed defaults and record final mapping. Never expose unbanked loot or client-only best levels as verified results.
- Show display name/approved public handle, rank, relevant metric and faction emblem where permitted. Do not expose email, real name by default, OAuth ID, internal account ID, IP, location, private inventory or payment details. Honor existing privacy/visibility rules, provide safe display-name sanitization and abuse/reporting handling as appropriate to existing platform capabilities. If public ranking identity is not authorized by existing policy, require approval for new exposure and keep safe private/test views until resolved. No new collection or tracking without approval.
- Keep leaderboard metrics durable across New Game. Update from authoritative successful progression/reward events, not the current active checkpoint alone. Do not allow a reset, account linking or faction change to manipulate rankings. Reuse historical verified records only if available; report missing historical data honestly. Provide index/query strategy, pagination/top-N, bounded requests, caching/TTL or invalidation after confirmed updates, and loading/empty/stale/error states. No expensive query on each render, public write endpoints, unrestricted data exports or unnecessary new paid services.
- Implement rankings in the existing site style but with production-quality typography, spacing, clear headings and usable mobile layout. The public homepage should show a concise preview and access to full standings without requiring login to browse permitted public stats. The game hub may show a player's own rank and quick link without overwhelming core controls. Keep public stats API read-only, minimal, rate-limited where appropriate and correctly configured for root/game origins. Test caching after extraction and reconnect; both sites should converge on the same authoritative figures within a documented freshness budget.

## 0.9 SheeTy Universe main website — professional redesign and first-load repairs

Latest scope extension: the owner explicitly requests a clean professional makeover of the **root website sheethole.net**, the missing splash loading screen, black-hole video first-load defect, confusing Choose Your Destination flow, removal of SheeTy Nexus from the public site, and faction/player leaderboard integration. This authorizes targeted root-site frontend and supporting shared-service work, not a rewrite of other applications or any changes to Ascension/Unreal.

Reference screenshots supplied December 23: `IMG_0641.png`, `IMG_0640.png`, `IMG_0642.png`, `IMG_0643.png` (match by visual content; preserve originals in references if available). The screenshots show a black-hole backdrop, a low-detail station with colored portals, a 2-column destination grid, a branded black splash screen, a generic Abyss dialog, and a members-count section with a globe and OndaSheeT below. Owner reports the loader is now absent and video remains static until refresh; screenshots alone do not establish cause. Reproduce and investigate rather than assume a diagnosis.

### First-load splash and black-hole video — P0 site defects

- Reproduce on cold direct navigation (including iPhone Safari), cleared site data/cache, private browsing, slow/fast networks, warm reload, client-side route navigation, background/foreground, and bfcache restoration as appropriate. Record screenshots/network/media events and exact browser/device. Compare current implementation against known-good behavior and previous commits where available.
- Restore the branded SheeTy Universe loading/splash screen during actual initialization; render a lightweight initial shell immediately rather than waiting for the heavy scene or video bundle. Use real readiness stages and progress where measurable, not fake percentages or forced intro delays. Transition smoothly to an interactive destination page; do not indefinitely block navigation on decorative media or optional assets. On a warm load allow a fast, unobtrusive transition. Respect reduced motion, accessibility, keyboard focus and safe-area insets. Keep the original gold/cyan brand identity, polish logo/text assets without requiring excessive load.
- Audit actual video URL/source encoding, response status/content type, byte ranges/CDN/cache behavior, media element lifecycle, autoplay flags, visibility and route hydration, and overlays/stacking. Prefer an optimized compatible MP4/H.264 source plus an optional efficient alternative where supported; use muted, inline, autoplay/loop attributes and correct initialization where browser policy permits. Handle `play()` promise rejection, media readiness/error events, fallback/retry when appropriate, and cleanup on navigation. Do not force unmuted autoplay or bypass browser/user power/data-saving policies. Provide an attractive poster/fallback and optional clear play control if autoplay is genuinely blocked. Diagnose before changing working code; no refresh dependency.
- Keep background moving on eligible first visits without user refresh, including desktop and mobile, and avoid a flash of black/unintended static frame. Verify actual playback progression (not just a loaded image or a resolved promise). Respect reduced-motion/data-saving and browser restrictions; explicitly label fallback cases in validation. Preserve the beautiful existing black-hole media if its quality is already approved; optimize delivery rather than replacing it with cheap procedural art.
- Load noncritical station scene/assets lazily/asynchronously; do not duplicate rendering loops or video decoding across routes. Profile root page separately from Abyss gameplay. Ensure scroll remains smooth with no intermediate backgrounds, blank gaps, unexpected focus rings from touch interactions, or persistent expensive offscreen effects. Keep visible keyboard focus and proper accessibility; do not globally remove focus outlines.

### Site information architecture and visual polish

- Replace the confusing destination-first experience with a clear hierarchy: branded header/navigation and account status; an obvious flagship **Play SheeTy Abyss** action and concise description; clearly grouped existing destinations (Games, other existing services as appropriate); faction standings and player leaderboard previews; existing registered-members/community area; footer and existing required legal/help links. Proposed layout, not exact approved design. Maintain direct access to each retained destination and mobile-friendly navigation; avoid forcing visitors to understand a 3D station or click multiple pop-ups to reach a game. Optional cinematic portal interaction may remain as a secondary enhancement with clear text labels and accessible normal links.
- Preserve SheeTy Universe identity: midnight navy/black, restrained electric cyan, violet and warm gold accents, existing approved logo and black-hole art. Upgrade the low-poly-looking station/asteroids if retained, using licensed optimized assets and physically coherent materials, lighting and depth; do not make a heavy 3D scene a prerequisite for navigation. Prefer purposeful layouts, professional type, consistent spacing, responsive content cards, readable contrast and premium artwork. Use existing screenshots and actual site captures as before/after evidence; no generic UI templates or excessive glows that undermine clarity.
- Provide clear distinction between SheeTy Abyss (playable browser game), Ascension (separate project, accurately labeled with actual availability), Quantum SheeT (existing racing destination), SheeT Gaming and OndaSheeT/other existing authorized services. Do not invent links, release dates, availability, features or status. Audit existing routes and CTAs. Preserve authentication, existing rewards/community links, public stats and shared branding. Do not touch unrelated application internals. Keep the existing removal of CheaTSheeT links intact where applicable.
- **Remove SheeTy Nexus from the public SheeTy Universe experience**: destination grid, portal labels/interaction, homepage cards/navigation, and relevant public discovery copy on the root site. Do not delete its repository, hosting, database, private project, user data or independent deployment; removal from public navigation is the approved interpretation. Audit direct/deep-link behavior and report any decision requiring owner approval; do not destroy or silently redirect unrelated routes. Rebalance layout and station visuals after removal; no empty ghost portal or dead button.
- Reduce modal friction. Make playable game CTA direct, with optional clear details without blocking launch; replace generic dialogs if retained with concise product information and obvious close action, accessible dialog semantics, escape handling and focus restoration. Validate existing focus and routing tests rather than masking failures.
- Use responsive layouts across actual mobile/desktop widths, readable headings, consistent action styles, safe-area padding, non-overlapping browser chrome, real touch targets and keyboard navigation. Test first-time visitor tasks: identify playable game, launch it, find faction standings, find player rankings, sign in, and return from the game to the root site. Use tester feedback and compare steps/time/errors against baseline; distinguish automation from independent human UX validation. Do not claim a tester approved the redesign until actual feedback is available.
- Preserve the approved smooth planetary extraction cinematic, all gameplay requirements and existing site integrations. No new paid products, promotions, tracking, sweepstakes modifications or monetization changes under this section. Respect the existing hosting budget and avoid unapproved purchases. Optimize delivery/caching and measure transfer, startup, scroll frame pacing and memory on mobile. Maintain a functional low-motion/non-WebGL navigation fallback.

## 0.10 Ownership, integration and release gates for the expanded scope

- Claude: authoritative crystal reward configuration, faction level curve, ledger and migrations, extraction settlement/co-op correctness, durable leaderboard aggregates, minimal public read endpoints, cache consistency, security and tests. Codex: crystal presentation, compact hub faction bar, public faction/player leaderboard UI, root site IA and premium visual reconstruction, splash/video lifecycle fixes, asset optimization, mobile/accessibility and visual regression. Coordinate on shared API schema, route/auth integration and media lifecycle; designate single owners for shared files. Both verify actual end-to-end behavior.
- Priority: protect data and resolve extraction/co-op/desktop regressions first; root site first-load defects may proceed in parallel under distinct ownership. Then weighted faction XP and standings contract, responsive hub/site UI, and the rest of existing V1.4 quality passes. Do not abandon flagship race/boss, checkpoint, endgame and performance goals for the site redesign.
- Add explicit tests for every actual boss tier, increasing XP weights, multiple level-ups/overflow, failed extraction, replay, concurrent contributions, co-op eligibility, faction change, migration/legacy data, account linking, New Game retention, tie ranks, privacy sanitization, pagination/caching, and identical totals on game hub and main site. Use nonproduction accounts/fixtures and dry-run migrations; back up before authorized production migration. Test first-load splash/video on real supported devices where available, no-refresh playback, autoplay-blocked fallback, slow network, repeated navigation, all retained destination links and no public Nexus entry. Collect before/after screenshots/videos, actual performance profiles, test outputs and known limitations.
- Keep `docs/web-polish/` records current with separate root-site and game workstreams, API/reward rules, acceptance evidence, verified commit IDs and deploy/rollback order. Use compatible additive migrations and coordinated deployment with one designated integrator; retain old API compatibility until both clients are upgraded where necessary. Validate both actual production domains after authorized deployment. No change to Ascension, its code, or other unrelated services. Do not claim release without verified evidence; continue other safe work if authorization/device availability blocks one gate.


## 1. Hard project boundary

- Locate the actual web-game repository, application entry point, deployment configuration and shared-service dependencies. Confirm identity from source and configuration before editing. Do not assume a local path, branch, framework version or production access.
- Do not open for editing, rebuild, migrate, or modify SheeTy Abyss: Ascension, Unreal Engine projects, Unreal assets, or their branches. Do not import Ascension-specific mechanics merely because they exist in another directive.
- Continue the existing browser implementation. Use its actual HTML/CSS/JavaScript or TypeScript, rendering and backend stack. Retain Three.js/WebGL2 and WebGPU paths where already appropriate; do not force a framework migration to finish polishing.
- Preserve the working web gameplay, existing visual identity, mobile experience, account data, ships, shards, SheeT Points, rewards and permanent progression. Preserve other SheeTy Universe applications and shared authentication/economy contracts. The targeted root website changes in sections 0.7–0.10 are explicitly authorized exceptions; remove Nexus from public root navigation only.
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

## 3A. Owner mandate — sustained, maximum practical production effort

The web game is intended to become a credible commercial product and potentially generate revenue that can support the separate Ascension project. This is a business objective, not a revenue forecast. **The owner explicitly prioritizes exceptional actual gameplay presentation, smoothness, reliability and retention over speed of delivery or number of completed tasks.** There is no artificial one-session, one-day or one-week completion deadline. Work over successive authorized sessions for as long as meaningful improvements remain and resources permit. Do not treat this as an instruction to consume tokens or time without measurable benefit.

- Use the highest practical reasoning and technical-art effort available for difficult tasks. Spend substantial dedicated time on asset production, animation, lighting, UI, effects, sound, camera, game feel and optimization, not only gameplay code. Do not use a model name or a successful build as a proxy for quality.
- Preserve attractive existing space and planetary environments and the good mobile experience. Concentrate reconstruction on the visibly weak components and measured bottlenecks. Review actual output at normal gameplay speed; polish the weakest production-quality gap first.
- For each major gameplay mode, follow a repeatable loop: baseline capture → select quality gaps → build or obtain licensed source assets → integrate → playtest → capture real footage → compare to references → profile → refine → regressions → document. Repeat with specific measurable goals while material gaps remain. Do not batch superficial edits across the game to close many tasks at once.
- Use dedicated local browser test scenes or deterministic replay fixtures to reproduce camera angles, race speed, populated boss phases, HUD states and effects; validate separately in normal player-controlled gameplay. Where tooling permits, use browser screenshots, traces and GPU/CPU profiles; distinguish automation from physical-device and human evaluation. Never present a render/mockup as real gameplay.
- Before each visual pass, identify the current three most important visual deficiencies. After each pass, record concrete improvements, remaining differences from approved videos, performance impact and next action. Compare playable frames at matching resolution and representative angles. Do not accept attractive menus as evidence of attractive combat.
- Do not permanently substitute low-quality placeholder art because a tool is unavailable. Inspect existing licensed assets and production tools first. If a particular asset or human specialist is essential, identify it, document an authorized low-risk path, and continue independent work. No new purchases or paid services without owner approval.
- Maintain a ranked remaining-quality backlog with severity, expected player impact, evidence, next experiment and dependency. A feature can be functionally complete yet visually incomplete. Close the latter only with real visual evidence and an explicit review. Routine design choices need not await owner feedback; subjective final acceptance belongs to the owner. If owner review is outstanding, distinguish engineering-ready from owner-approved.
- Keep checkpoint notes and small tested commits suitable for continuation across usage resets. Within an active session, continue with the next useful unblocked task instead of returning only a status report. Agents cannot run through usage caps, absent tools or mandatory approvals; do not claim continuous unattended work when no session is active. Respect the stop rules above. Do not loop indefinitely on a low-impact issue; document diminishing returns and reallocate effort to the next substantial gap.

## 3B. Production-quality work allocation and review

Claude owns combat and racing intelligence, responsiveness, progression, multiplayer, state integrity and service performance. Codex owns asset production, animation, rendering, HUD, VFX, lighting, camera and visual validation. Both review each other's relevant integration work. Reserve sustained dedicated technical-art work, not merely cosmetic code edits; do not force fixed percentages of tokens or hours. Keep critical bug fixes moving in parallel where module ownership permits.

Finish one existing flagship race, one existing planetary boss and one existing space boss to a repeatable high standard before spreading changes across the rest of the content. These are vertical slices of the existing browser game, not separate prototypes. Keep all existing gameplay paths operational. Propagate validated production techniques throughout the shipped roster, courses and environments; every shipped mode must meet its own release gates. Do not declare the entire product complete because one scene looks impressive.

For every applicable encounter/course/menu, review visual composition, scale, silhouette, model/material quality, animation quality, lighting, VFX readability, camera motion, HUD, audio and player feedback independently. Check close-up and normal gameplay views; inspect the transitions into and out of the mode. Review for original, consistent SheeTy art direction rather than literal copying of references. Record an evidence link and a concrete gap or pass rationale for each category; never self-award an arbitrary numerical score as a substitute for owner review. Flag visible primitive placeholders, animation snaps, texture stretching, confusing telegraphs, noisy effects, inconsistent UI and unacceptable stutter as unresolved production defects.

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
- Use the owner-supplied boss footage as a **mandatory artistic quality benchmark** (see section 7A): strong silhouettes, layered materials, readable attack effects, convincing animation and cohesive arenas. Do not copy assets or mandate Unreal-only rendering features. First polish one representative ground boss and one space boss, then apply the proven pipeline to the remaining existing encounters.
- Bosses drop a Sheet Shard according to the web reward rules. Make the final hit and death sequence visually satisfying, without interrupting damage accounting or multiplayer consistency.
- Spawn extraction transport near the defeated ground boss, on a valid reachable location. No unnecessary backtracking.
- After extraction, remove unnecessary Back on Board/Resume Flight buttons. Show the approved T-04 automatic resume countdown, then restore space flight, spawns, input, HUD and space extraction. Test multiple complete loops in one session.

## 7. Quantum SheeT optional wormhole racing

- Maintain the integrated optional racing opportunity after planet departure or canceled landing. Clearly distinguish wormholes from black holes with shape, color, movement and UI cues. Keep the opportunity visible long enough to make a meaningful choice; decline must never block progression.
- Preserve rolling start, extend the course per section 0.4, and implement the seamless wormhole exit per section 0.5. Improve distant scenery, track surroundings, ship models, power-up artwork, speed sensation and sound while preserving the existing good road quality.
- Mobile controls: steering, accelerator and a dedicated power-up activation button; remove air-left/right controls. Support simultaneous steering + acceleration + power-up as appropriate. Preserve keyboard/controller mappings and prevent unintended browser gestures.
- Rebalance currently over-difficult AI according to section 0.3, then improve AI racing lines, acceleration, braking, overtakes, obstacle avoidance and fair power-up use. Do not allow released controls to sustain a competitive winning pace. Test idle and skilled-driver scenarios with multiple seeds; avoid unfair AI teleportation or unavoidable rubber-banding.
- Race finishing position must affect subsequent level progress using an explicit, tested, bounded mapping consistent with existing rules. If no mapping exists, define a reversible configuration, document the proposed values, and verify no progression skips required bosses or rewards. Return to space closer to the next encounter as approved; restore the correct asteroid/boss progress. Prevent duplicate advancement on retries/reconnects.
- Test enter, decline, loss, win, interruption, return to space, and repeated racing opportunities. Do not build a separate racing game or modify unrelated Quantum SheeT deployments unless explicitly necessary and authorized.

## 7A. Mandatory racing and boss visual benchmark — December 23, 2026

This section strengthens sections 6–8 and 10–11. It does not change the hard web-only project boundary or supersede P0 stability gates. The two owner-supplied recordings are mandatory artistic review targets (not source code, proof of a specific rendering technique, or a guarantee of identical graphics on every device).

### Reference manifest
Place copies of the original owner-supplied recordings in a local, shared, access-controlled project reference folder, e.g. `references/web-polish/`. Do not commit or redistribute third-party footage without appropriate permission. Both CLI agents must be able to open the files or inspect extracted frames. These paths are proposed, not assumed to exist:
- `ScreenRecording_12-23-2026 08-31-22_1.mp4`: futuristic racing; useful gameplay approximately 0–31 seconds (ignore social-media overlay and subsequent unrelated footage). At approximately 24s, elevated roadway, turquoise water, cliffs, waterfalls, dense foliage and strong cyan propulsion trails are visible; at approximately 28s, dramatic upward track geometry and glowing pickups are visible.
- `ScreenRecording_12-23-2026 08-33-23_1.mp4`: elevated third-person dragon boss encounter; approximately 0–16 seconds. At approximately 9s, articulated anatomy, detailed surface materials, golden attack effects and a custom health/ability HUD are visible; at approximately 13s, a blue defensive effect, dust/debris, damage numbers and ability cooldowns are visible.

The targets are visual composition, material quality, animation, feedback, environment richness and presentation. Preserve SheeTy's original sci-fi art, models where already good, mechanics, camera options and branding. Do not recreate third-party characters, tracks, logos, UI artwork or assets. Neither clip proves multiplayer correctness, physical input behavior, frame rate, asset provenance or how long the original development took. If the reference is not locally available, log it as missing and continue other work; do not claim comparison.

### A. Racing: one flagship existing course first
Codex leads technical art/rendering; Claude owns racing simulation, opponents and progression.
- Preserve existing successful roadway art and selected SheeTy ship identity. Build coherent, original scenic track surroundings with modeled cliffs/rock formations, layered terrain, water, waterfalls or equivalent planet-specific features, foliage/alien vegetation, skyline, volumetric-looking atmosphere where affordable, and purposeful trackside props.
- Add or refine banked curves, elevation, descents, crests and trackside depth on a representative existing course, only as compatible with current collision, AI and course design. Use smooth spline-based track frames where appropriate; keep road contact, boundaries and camera horizon stable. Do not introduce jumps or inversions that require new player controls or break mobile steering.
- Use PBR materials, baked detail, texture variation, selective shadows, affordable animated water and waterfall effects, distant impostors and LODs. Do not render a full costly simulated ecosystem.
- Make ships feel fast: speed-dependent camera FOV with a comfortable cap, smooth banking, controlled camera damping, engine glow, persistent cyan or ship-specific energy trails, speed lines and boost feedback. Provide reduced motion/flash options; avoid blur hiding road hazards.
- Replace generic power-up shapes with original readable 3D pickups, clear silhouettes, animated emissive materials and collection feedback. Held power-ups display a matching icon and are activated manually by the dedicated control. Do not change the approved three-control mobile layout (steer, accelerator, power-up).
- Build a coherent original HUD: speed, position, progress, held power-up and other existing mechanics such as boost/timer where applicable. Do not copy the reference HUD or add unrelated collectible economies.
- Claude: fair and beatable AI (section 0.3) with racing lines, speed control, overtakes, collision avoidance and fair use of power-ups. Idle drivers must decelerate and must not reliably win. Preserve rolling starts, optional entry/decline and bounded finishing-position progression. Test course geometry and AI together.
- Polish actual in-game camera, propulsion, impacts, track ambience, music and transitions. Preserve current space-to-race-to-space loop. Complete the flagship course before propagating the art pipeline to existing race content.

### B. Ground boss: one flagship existing encounter first
Codex leads art, animation and presentation; Claude owns state, damage, boss AI and combat correctness.
- Audit and improve one existing representative planetary boss and the actual player character as the first quality slice. Match the reference's model richness, coherent scale and readability with original armored exosuits, alien organisms or mechanical guardians. Do not replace the established browser combat with the Ascension ground combat design.
- Use original/properly licensed rigged assets, Blender when available, optimized glTF/GLB, PBR maps (base color, normal, roughness/metallic, emissive as appropriate), authored silhouettes, layered surfaces, clean skin weights and LODs. Preserve editable source and licenses. Make player quality comparable to boss quality, not just the backdrop.
- Preserve the web game's approved third-person controls and camera; use the elevated view in the clip as a composition/readability reference, not a forced camera change. Maintain touch readability, occlusion handling, player visibility, responsive movement and loot interactions.
- Provide full animation coverage for idle, locomotion, anticipation, attack, recovery, defensive actions, impact, phase transitions and death. Blend with appropriate timing and synchronize animation events with authoritative damage windows. Avoid sliding feet, clipping and snapping poses; use procedural secondary motion only where beneficial.
- Implement distinct, readable attack patterns, fair telegraphs, useful dodge/recovery windows, tactical weaknesses where appropriate, and meaningful changes in existing boss phases. Avoid simple health inflation; ensure solo/co-op difficulty and synchronization are validated.
- Produce layered attack trails, energy barriers, sparks, dust, impact flashes, localized light and debris as appropriate. Use pooled GPU-friendly effects, depth-aware rendering and bounded effect counts. Avoid effects that obscure the player or upcoming attacks.
- Match the environmental quality already present in the web app: grounded props, detailed terrain, atmospheric depth, contact shadows and coherent lighting, without a costly unnecessary scene rebuild.
- Reconstruct the boss health bar and actual ability HUD with custom icons, frames, live cooldowns, health percentage where suitable, damage feedback and mobile-safe layout. Use actual gameplay values; no static screenshot overlay.
- Make the final hit and death visually satisfying while preserving reward authority, Sheet Shard drop, near-boss extraction transport and T-04 auto-resume. Preserve the space boss quality gate in section 6 and adapt this pipeline to the existing space encounter, not a new roster.

### C. Browser production pipeline and performance
- Keep the established web engine. Do not use Unreal, introduce a second runtime or migrate frameworks simply for visuals. Build a reusable asset/animation/VFX pipeline within the existing rendering architecture.
- Use compressed textures/geometry (KTX2/Basis, Meshopt or Draco only if supported and useful), atlases, instancing, appropriate LOD, selective lighting/shadows, pooled particles and asynchronous scene loading. Measure decode, transfer and GPU cost before choosing compression.
- Establish scalable desktop high/balanced/mobile tiers with identical gameplay timings and collision. Lower particle counts, shadow cost, texture/mesh LOD, resolution and postprocessing selectively; do not replace production characters with crude placeholders. Avoid unnecessary per-frame allocations and duplicate resources.
- Preserve WebGL2 fallback and any supported WebGPU path; verify both if available. Profile populated boss fights with multiple simultaneous effects and the fastest racing sections, not empty arenas. Report frame-time percentiles, long frames, loading and memory over repeated scene transitions. Retain the section 10 goals; do not claim a device target passed without physical measurements.

### D. Required evidence and sequence
1. Capture the existing baseline for the flagship race and boss before edits; identify scene, viewport, quality tier, device and actual observed problems.
2. Build/review individual assets and animations; capture playable integration. Compare side-by-side with reference frames for silhouettes/materials, background complexity, animation readability, VFX, camera and HUD.
3. Record uninterrupted interactive gameplay with original UI (no promotional overlay, cutscene substitute, sped-up footage, or composited reference). Include racing input, turning, power-up activation, competing AI, win/loss and space return; include boss attacks, player dodge, hit reactions, phase behavior, kill, loot and extraction.
4. Validate actual inputs, solo/co-op where relevant, desktop/mobile, rendering fallback and repeated scene transitions. Produce before/after performance evidence and record missing tests honestly.
5. Keep visual quality, functional correctness and performance gates independently open until their evidence is acceptable. If a reference quality gap remains, log concrete differences and next action. If asset/tool access is blocked, continue on unblocked work; do not buy assets or falsely claim completion.
6. After the first polished racing course and ground boss are accepted, propagate reusable improvements to remaining existing content and the representative space boss; validate the full release matrix. Do not expand the roster, add unrelated gameplay or sacrifice the already-good mobile experience to achieve a prettier screenshot.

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

## 11A. Measurable smoothness and release gates

These are proposed engineering acceptance goals, not claims about the current build. Establish the real baseline and supported device matrix first; report deviations and obtain owner approval for material compromises. A high-end screenshot is not a reason to sacrifice mobile playability.

| Area | Proposed target and required measurement |
|---|---|
| Desktop representative target | RTX 5060 Ti 16 GB at 1440p; 60 FPS target in active combat and high-speed racing, with p95 frame interval approximately 20 ms or better during steady gameplay and investigation of recurrent long frames. Record quality settings, browser, CPU, resolution, scene and capture method. |
| Supported mobile | Stable 30 FPS fallback, 60 FPS where sustainable; p95 frame interval approximately 40 ms or better at 30 FPS under steady gameplay. Validate real iPhone Safari and Android Chrome where accessible; use adaptive settings and preserve readable UI, controls and timing. |
| Sustained play | Run representative 20–30 minute sessions and repeat at least five complete mode transitions where feasible. Investigate memory/resource growth, thermal throttling, repeated hitching, input lag, stale timers and listeners. Loading screens are measured separately, not silently omitted from reporting. |
| Input and network | Validate simultaneous touch controls, keyboard/controller where supported, authoritative rewards and two independent co-op clients; record representative latency and disconnect recovery. No stuck state, unintended automatic racing wins, or duplicate reward claims. |
| Loading | Measure cold/warm startup, time to playable, transition duration and transferred asset bytes on representative connections. Stream nonessential assets; do not grow downloads without an evidenced visual benefit. Define practical size/loading budgets from baseline and supported connectivity, not arbitrary file-size minimums. |
| Reliability | No reproducible critical crash, progression loss, security defect, extraction blocker or co-op-breaking regression in the release candidate. Record open defects and do not release with a known critical issue. |

Measure frame intervals with a reproducible browser instrumentation method and capture CPU/GPU traces where feasible. Record sample duration and scene complexity; avoid interpreting an average FPS counter alone as stable frame pacing. Separate actual results from proposed targets and unavailable tests. Scalable graphics tiers may reduce expensive shadows, particles, resolution and texture/mesh LOD without altering gameplay rules or falling back to visibly primitive characters. Performance targets must be tested in populated combat and races, not only empty scenes.

## 11B. Commercial readiness without scope creep

The game must earn player trust before attempting to maximize monetization. Preserve existing authorized economy, accounts, progression and site integration. Make the initial play experience clear, reduce avoidable loading/friction, ensure returning players can resume, keep progression fair and provide reliable settings/help. Where already permitted, measure privacy-conscious aggregate onboarding, gameplay completion, repeat play, error rates, load times and service costs; do not add tracking, collect unnecessary personal data or alter consent policy without approval. Never fabricate engagement, revenue or growth figures.

Review operational cost drivers (asset transfer, caching, hosting, multiplayer load and database transactions) against the owner's approved budget; flag expensive changes before deployment. Use staging/nonproduction data and test-mode payment paths only where already authorized. Do not introduce purchases, paid currency, gambling/sweepstakes mechanics, real-money flows, new ads or monetization schemes under this polishing directive. Any new commercial model, spending or compliance decision requires separate owner authorization and appropriate review. The web game's revenue may support Ascension if it becomes profitable, but no revenue is guaranteed and no funds or changes should be transferred into the Unreal project by these agents.

Final owner-review packet: provide real uninterrupted gameplay captures for all major modes, side-by-side references and current screenshots, test results, performance profiles, open visual gaps, asset/license inventory, code/asset handoff, cost considerations and rollback plan. Separate engineering-ready, owner-approved, and production-deployed statuses. Do not declare a final production release if critical gates or mandatory owner decisions are still open. Continue safe independent work while awaiting genuinely required decisions.

## 12. Integration, deployment and completion

- Merge/reconcile only reviewed web changes. Run the repository's actual lint/typecheck/build/test commands and the acceptance matrix. Preserve unrelated changes and use the established deployment pipeline.
- Once gates pass, prepare release notes, backup/rollback instructions and verified commit IDs. If authorized and credentials are available, the designated integrator pushes to `main` and validates the actual deployed `abyss.sheethole.net` build. A successful push alone does not prove deployment.
- Do not modify Ascension or unrelated site apps. The authorized root website changes must be integrated and validated alongside the game; validate both domains and their shared read APIs. Do not deploy to production if essential gates fail or deployment permissions are missing. Record any blocker and leave a safe tested branch ready for review.
- A final report must show what is implemented, what was actually verified, before/after evidence, unresolved issues and the exact release/deployment state. Do not equate a polished prototype with a fully verified release.

**Final objective:** Finish the existing SheeTy Abyss browser game. Preserve its strengths, fix its regressions, polish each current mode to a cohesive and responsive standard, and validate the complete experience. Do not restart development or expand scope unnecessarily.

## 13. Consolidated onboarding, hangar, characters and faction systems (formerly V1.3)

The following owner-authorized web systems are in scope even where the earlier finishing directive discouraged feature expansion. They borrow Ascension's onboarding structure only, not its engine, code or assets. Use a one-time first-run setup (sign-in or guest, faction, one of three distinct playable characters, ship roll, then station hub); returning players retain their selections and go directly to the hub unless they explicitly choose an authorized change. Continue and New Game in section 0 take precedence over any implication that players must redo onboarding every session. Existing players must retain account and ship ownership; safely migrate missing selection fields. No paid randomized purchases, new monetization or unapproved faction reward mechanics.

For shared faction progression, count eligible successfully extracted boss crystals exactly once under the existing verified reward rules. Distinguish boss crystals from ordinary shards unless the actual web implementation explicitly uses the same item; do not silently convert or double-count either. Use a server-side contribution ledger tied to the authenticated participant's eligible extraction and faction-at-contribution, with transaction safety, membership/eligibility checks and duplicate protection. Preserve existing guest play; if authenticated identity is required for shared contributions, make that limitation explicit and safely handle approved account linking. No client-trusted faction totals, no duplicate contribution on reload/reconnect, no retroactive faction reassignment. Define level thresholds and co-op attribution in configurable documented rules based on existing economy and owner-approved intent; do not invent monetary rewards. Display shared faction level, progress to next level and the player's confirmed contributions in the hub. Test concurrent legitimate contributions from multiple participating players, retry, failed extraction, and faction membership changes. Section 0.1 governs checkpoint settlement.

### 13.1 Purpose of this addendum

The start screen, onboarding flow, player selection flow and hub experience are now elevated to **critical production systems**.

The current start screen is functional, but it is not yet sufficiently clear, premium, or strategically aligned with the broader SheeTy Universe product vision.

The web app must evolve from a simple entry screen into a **professionally structured live-service style entry hub** that immediately communicates:

- account state,
- faction identity,
- player/hero choice,
- ship roll/selection,
- progression,
- hub options,
- mission readiness,
- and the larger shared-world progression loop.

The onboarding and hub experience should feel much closer to the intended **Ascension-style structure**, while remaining fully appropriate for the browser-based architecture and performance constraints.

---

### 13.2 Start screen reconstruction requirements

Rebuild and significantly upgrade the SheeTy Abyss Web start screen and initial interaction flow.

The revised start experience must be:

- visually premium,
- highly readable,
- intuitive for new users,
- fast to understand,
- attractive enough to function as marketing material,
- and structured like a real product rather than a prototype menu.

#### Required qualities

- Clear hierarchy and spacing.
- Strong visual identity consistent with SheeTy Universe.
- High-end sci-fi styling.
- Easy-to-understand calls to action.
- Mobile-first readability without sacrificing desktop polish.
- A clean, premium, Blizzard-quality sense of clarity and navigability.

#### Remove or redesign weak areas

- Any confusing or cramped layout sections.
- Any generic-looking buttons.
- Any unclear status text.
- Any prototype-like panel compositions.
- Any UI that makes onboarding, selection or progression difficult to understand.

---

### 13.3 Required pre-mission flow

The web app should adopt a more structured pre-mission preparation flow similar in spirit to Ascension.

The player should proceed through a clear sequence:

1. **Sign in / guest selection**
2. **Faction selection**
3. **Character selection (choose 1 of 3 playable characters)**
4. **Ship roll / ship selection**
5. **Load into hangar / station hub**
6. **Review mission and progression state**
7. **Launch gameplay**

This flow must be fast, readable, and polished.

It should never feel tedious, but it should give the game more identity, agency and progression meaning.

---

### 13.4 Faction selection system

Players must choose which faction they are currently representing.

#### Requirements

- Present faction choice clearly and visually.
- Give each faction distinct identity, visual styling, tone and purpose.
- Clearly explain what faction participation affects.
- Display the player’s current faction and allow the system to reference faction participation throughout the experience.
- Preserve room for future faction progression, rewards and identity systems.

#### UX requirements

- Selection must be easy to understand.
- Faction identity must be memorable.
- The selection screen should feel premium and important.
- Faction choice should not feel like hidden configuration.

If faction switching is later allowed, it must be clearly explained and must not compromise the integrity of shared faction progression.

---

### 13.5 Character selection — choose 1 of 3 players

Before missions, the user must select **1 of 3 playable characters**.

These are not merely cosmetic slots.

Each character must have differentiated gameplay identity.

#### Requirements

- Three clearly distinct characters.
- Strong visual presentation for each character.
- Each character must have different abilities, mechanics or gameplay strengths.
- Character differences must be understandable at selection time.
- Selection must be cleanly explained with role summaries and ability summaries.
- Character cards or hero panels must look premium and easy to scan.

#### Example differentiation direction

These are structural examples only; final names and mechanics may evolve.

- **Assault / Vanguard** — aggressive, durable, strong direct damage.
- **Tech / Specialist** — control tools, utility, support mechanics, tactical gadgets.
- **Recon / Mobility** — speed, evasion, precision or mobility-based mechanics.

#### UX expectations

- Selecting a character should feel meaningful.
- Character art, animations and ability readouts should be clear and professional.
- The system must be understandable on mobile and desktop.

---

### 13.6 Ship roll and ship selection overhaul

Rolling for a ship must become one of the most exciting moments in the onboarding flow.

The owner wants the **RNG excitement of Apex Legends loot crates** translated into the SheeTy Abyss Web ship-roll experience.

Do not copy copyrighted presentation directly.

Instead, capture the feeling:

- anticipation,
- high production value,
- dramatic reveal,
- rarity excitement,
- and satisfying presentation.

#### Requirements

- Create a premium ship-roll animation sequence.
- Add anticipation and reveal pacing.
- Clearly present rarity and ship class.
- Make the ship reveal feel rewarding.
- Improve camera motion, lighting and presentation during rolls.
- Ensure ships are readable and attractive in the reveal screen.
- Allow rerolls where appropriate according to the progression and reward rules.

#### Quality restrictions

- Do not use static boring rotations as the final implementation.
- Do not make the roll screen feel like a basic carousel.
- Do not leave the reveal visually underwhelming.

Ship selection and reveal should be a standout feature of the web app.

---

### 13.7 Hangar / space station hub reconstruction

The hangar or station hub must become much more readable, elegant and professional.

The user specifically wants a **professional quality hub similar in clarity and usability to Blizzard’s World of Warcraft**.

Do not copy copyrighted UI layouts, artwork or branding.

Instead, emulate the product qualities:

- clear information hierarchy,
- readable navigation,
- intuitive feature grouping,
- premium paneling,
- confidence-inspiring visual structure,
- and easy understanding of what to do next.

#### Hub requirements

The hub should clearly expose:

- current player/character,
- current faction,
- current ship,
- progression state,
- available missions,
- shards/resources,
- repair and upgrade access,
- inventory and loot,
- faction progress,
- boss crystal contribution state,
- multiplayer / co-op state,
- settings,
- and return/launch options.

#### UX goals

- Easy for a first-time player to understand.
- Fast to navigate.
- Rich enough to feel like a real game hub.
- Not cluttered.
- Not visually cheap.
- Should look credible in screenshots and promotional clips.

#### Presentation requirements

- Premium station or hangar backdrop.
- Better ship display area.
- Improved panel composition.
- Better typography, spacing and contrast.
- High-quality button states and transitions.
- Strong mobile adaptation and full desktop use of screen space.

---

### 13.8 Boss crystal shared faction progression system

Boss crystals collected and successfully extracted must now contribute to a **server-side faction progression system**.

This is a major ecosystem feature and should be engineered carefully.

#### Functional requirements

- Only successfully extracted boss crystals count.
- Contributions must be tracked server-side.
- Contributions must be associated with the player’s current faction.
- All participating players should help advance their faction’s shared level.
- The system must function in solo and multiplayer contexts.
- Multiplayer participation rules must be fair and clearly defined.
- Anti-exploit protections must be considered.

#### Shared progression requirements

- Each faction has a global or server-side faction level.
- Boss crystal contributions increase that faction’s progression.
- Players should be able to see that their extracted crystals matter.
- The UI should communicate current faction level, contribution progress and advancement feedback.
- Participation should feel meaningful and community-driven.

#### Design expectations

This system should help create:

- ongoing engagement,
- faction pride,
- repeat play motivation,
- and a stronger sense that the web app is a living product rather than a disconnected session game.

#### Implementation caution

Do not ship a superficial client-only version.

The shared progression must be architected as a legitimate persistent system with proper validation, persistence and recovery behavior.

---

### 13.9 Claude responsibilities for this addendum

Claude shall lead:

- faction system engineering,
- character gameplay differentiation,
- ship roll reward logic,
- boss crystal extraction logic,
- server-side faction progression,
- persistence and validation,
- multiplayer participation rules,
- anti-exploit logic,
- and systems integration.

Claude must ensure these new systems work correctly within the existing web architecture and do not break accounts, progression or other gameplay loops.

---

### 13.10 Codex responsibilities for this addendum

Codex shall lead:

- start screen redesign,
- faction selection UX,
- character selection UX,
- ship roll cinematic presentation,
- hangar / station hub reconstruction,
- premium UI panel design,
- visual clarity improvements,
- ship showcase presentation,
- premium animations and transitions,
- and visual presentation of shared faction progression.

Codex must elevate the entire onboarding and hub experience to production-level quality.

---

### 13.11 Validation requirements

These new systems are not complete until they are validated through actual use.

#### Validate the full flow

- Enter start screen.
- Sign in or proceed as guest where appropriate.
- Select faction.
- Select 1 of 3 characters.
- Roll for ship.
- Enter hangar / station hub.
- Review readable progression and mission state.
- Start gameplay.
- Extract boss crystals.
- Confirm server-side faction contribution.
- Confirm progression appears correctly on later sessions.

#### Visual validation

- Capture screenshots and recordings of the revised start flow and hub.
- Ensure the interface looks attractive enough for real marketing use.
- Compare the clarity and readability of the new hub against the old implementation.

#### Performance validation

- Ensure the improved interface remains responsive.
- Avoid excessively heavy front-end implementations that harm desktop or mobile performance.
- Balance beauty with responsiveness and load time.

---

### 13.12 Final standard

The start screen and hub experience should no longer feel like a temporary launcher or basic menu.

They should feel like the opening experience of a polished live-service browser game that players can understand, trust and become invested in.

The player must quickly understand:

- who they are playing as,
- what faction they represent,
- what ship they are using,
- what their next objective is,
- and how their actions contribute to something larger.

That product clarity is now a core release requirement.

---


## 14. Unified activation / continuation prompt for Claude CLI and Codex CLI

```text
Read SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE_V1.6.md in full. It is the consolidated, controlling web-only master directive; earlier web documents are historical where they conflict.

Work on the existing SheeTy Abyss browser game at abyss.sheethole.net and the explicitly authorized main-site improvements at sheethole.net (sections 0.7–0.10). Do not modify SheeTy Abyss: Ascension, Unreal projects or unrelated applications.

Continue the sustained commercial production program across authorized sessions. Preserve all working features, accounts, rewards, assets and mobile performance. Check repository identity, worktrees, current implementation and handoff logs before editing; begin implementation rather than stopping after an audit.

Claude leads gameplay, authoritative persistence, extraction checkpoints, faction and character systems, multiplayer, endgame reachability, fair racing AI, course simulation and backend performance. Codex leads premium graphics, Blender/browser assets, UI/UX, hub, character and ship presentation, extended racing environments, camera, VFX, seamless wormhole exit and rendering optimization. Coordinate shared module ownership and integration.

Implement the latest owner requirements: resume at the last successfully extracted level or explicitly start a new Level 1 expedition without losing permanent rewards; reachable endgame across sessions; easier, fair and competitive racing AI; longer tracks with more twists and turns; seamless exit from a wormhole back into space combat. Preserve the smooth existing planetary extraction cinematic and T-04 automatic resumption. Racing remains optional and no loss or decline blocks endgame. Preserve the V1.3 onboarding and shared faction progression requirements.

Implement weighted boss crystal faction XP (harder ground bosses contribute more), progressively increasing shared faction level thresholds, server-authoritative contributions, civilization types at every five faction levels (5 = I, 10 = II, 15 = III, 20 = IV, and so on), compact hub faction bar with type and level, public faction standings with type and next-milestone progress, and game player leaderboards. Restore branded first-load splash and black-hole video playback without refresh where browser policies allow, redesign the confusing root destination experience, remove SheeTy Nexus from public navigation only, and preserve the registered-members display. Claude owns authoritative data, rewards, ranking APIs and security; Codex owns root/hub UI, media lifecycle and visual optimization. Test both sites and retain all previous game requirements.

Treat the supplied racing and boss footage as mandatory visual targets. Dedicate substantial effort to real asset production, animations, lighting, cinematic transitions, polished interfaces and sustained desktop/mobile smoothness. Implement, playtest, capture actual footage, compare, profile, refine, document and repeat. Do not mistake code or test success for visual acceptance. Keep working on the highest-priority useful unblocked task until usage limits, required authorization, a genuine safety blocker or verified release readiness. No artificial deadline, no unauthorized purchases or production data changes.

Update shared handoff and acceptance evidence before session end. On usage reset, read those records and continue from the next unfinished task without restarting work. Integrate reviewed changes and deploy only through the established authorized release process after critical gates pass.
```
