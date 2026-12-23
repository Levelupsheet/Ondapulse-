# Web polish · status

The [V1.6 directive](../../SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE_V1.6.md) governs the web program started 23 December 2026.

**Codex · 23 December · pending review.** [Kestrel IX](KEEPER_V16.md) has an original skinned Keeper, two detail levels, motion and event-driven telegraphs, impact and HUD work. See [captures](evidence/keeper/) and [asset intake](ASSET_PROVENANCE.md). The benchmark recordings and physical-device review remain open. Keep this approach confined to the flagship encounter until accepted.
Older records stay in `docs/abyss/`; this folder is the live record for the finishing program.

## Source pair at the start

| Repository | Branch | Revision |
|---|---|---|
| Levelupsheet/Ondapulse- | main | 26bc557 (code as 9a5c577; the last commit added the directive only) |
| Levelupsheet/SheeT | main | 8f2302f |

`deploy/deployment-manifest.json` pins Onda 9dc81ff and SheeT 8f2302f. `src/abyss-simulation.js` and
`server/abyss-simulation.js` are byte-identical.

## Working branches

`claude/web-polish` in both repositories (Claude: rules, services, multiplayer, tests). Codex uses its own
branch and worktree. One integrator pushes to `main`; the owner approved that push for completed, checked work
on 23 December 2026.

## Baseline (23 December 2026, Windows 11, Node 26.15)

| Check | Result |
|---|---|
| SheeT `npm run build`, `npm test` | builds; 91 of 91 pass |
| Onda `node --test test/*.test.js` | 169 of 170; the one failure is a Windows path bug in the test itself (W-07) |
| Onda `npm run build` | builds |
| Orbit `npm test`, `npm run build` | 14 of 14 pass; builds |

See `VALIDATION.md` for measured frame pacing and `ISSUES.md` for what is open.

## 23 December · web presentation candidates

Both local branches are `codex/abyss-web-polish`. Integration awaits independent review.

| Area | Revision | Change |
|---|---|---|
| Flight | SheeT 4bcb5cd over 8f2302f | Desktop hangar, bounded Auto sampling and 11 original pickup signs shared between flight renderers and menus. The final diff leaves Claude's flight-budget.js unchanged. |
| Ground | Ondapulse- df83314 over 762e6eb | Blender-authored pilot and Keeper armour, recoil and dodge timing, Keeper windup and health, last signal camera, HDR pipeline warmup and confirmed return clock. |
| Racing | Ondapulse- df83314 | Embed-only signs and instrument layout, single-lap distance, cached pickup plates and gravity well visibility. |
| Ascent | Ondapulse- 77c9e81 | Extended star field coverage through camera bank. |

A second W-01 pass in 491c37e moves hull sampling off the GPU readback path and prepares visible material groups before the camera changes. The latest replay still exceeds the acceptance limit.

The armour source is `orbit/art/exosuits.py`. Two Blender 5.3.1 bakes produced identical packed output. The geometry change adds 27,448 bytes to plating.ts before compression. Original vector work lives in SheeT src/pickup-icons.js and Orbit src/race-display.ts. No new external assets or runtime dependencies were introduced. Historical art and licences still need the release inventory check.

Earlier repository imagery and gameplay feedback informed these changes. No separately identified owner reference reel or matching approved camera set was available for sign-off. Remaining work includes space boss and ship silhouettes, finish-line presentation, circuit scenery, broader audio and effects review and sustained performance checks.
