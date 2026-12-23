# Web polish · handoff log

Newest entry first. Each entry: who, what changed, what the other agent needs.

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
