# Web game · asset licence and provenance register

Started 23 December 2026 (Claude). This is an engineering record, not legal clearance. A row is "usable" only when
the licence text or store listing has been read by the owner or counsel and recorded here. Nothing was exported,
converted or copied out of the Unreal project to write this file; it was read in place.

## Owner statement, 23 December 2026

The owner stated: "assets are license approved and can be used for the web app." Recorded as the owner's
decision for the purchased Fab and Marketplace packs in the table below; rows marked **Unknown** may now be
converted for the browser game. This file still makes no legal-clearance claim of its own. Two limits remain,
because the owner's approval cannot change them:

- **Epic-published content stays out** (Paragon, Lyra art, Mannequins, templates, Niagara Examples, Soul samples).
  Epic's content licence limits it to Unreal Engine products whoever approves its use.
- **No pack file is committed to these two repositories while they are public.** A file in a public repository is
  redistributed as a raw asset to anyone. Converted files go to a private store that the deploy step reads, or the
  repositories are made private first. Owner to choose.

Every converted file gets a row here: source pack, source path, what was changed, output file.

## Two blockers that apply to every licensed pack

1. **Both web repositories are public.** Licensed source files (meshes, textures, animations, audio) cannot be
   committed to them. A converted asset would need a private store and a deploy step that fetches from it.
2. **A browser game hands its files to every visitor.** Whether serving a converted model or texture as a plain
   download is allowed "incorporation in a product" under each licence is a question for the owner or counsel.
   Until answered, no licensed pack file ships in the web game.

## Owner's Unreal library, by what the recorded licence allows

| Source | Recorded origin | Use in the standalone browser game | Open question |
|---|---|---|---|
| Paragon characters (12 folders), Paragon Minions | Epic | **No.** Epic content licence: Unreal Engine products only | none |
| Lyra art (`Characters/Heroes`, `Weapons`, `Effects`, `Audio`), Mannequins, templates, Niagara Examples | Epic | **No.** Unreal Engine products only | none |
| Soul: Cave, Soul: City | Epic sample content | **Treat as no** until the listing is read | Owner: confirm listing terms |
| Procedural Planets, Stars, Black Hole, Gas Giants, Nebulae, Asteroids; Niagara UI Renderer; Wormhole Portal; Cosmic Architect; root-motion plugin | Fab code plugins | **No.** Engine plugins: nothing in them runs in a browser | none |
| Free Magic, Free Spells, Free Niagara Pack, Stylized Laser Beam VFX, BlackHole | Fab effect packs | **No practical route.** Niagara systems and Unreal materials do not export; only their textures would, and those need the licence check | Owner: licence tier per listing |
| Sci-Fi Mega Bundle (Cyberpunk, Hivemind Spaceship, JunkerTown, Marlitia Outpost) | Marketplace or Fab purchase | **Unknown.** Meshes and textures could be converted if the listing is not marked for Unreal only | Owner: store, receipt, "UE only" flag |
| SciFiWarrior, HiRezSpaceshipsFree, Frostscape, LumenCitySampler, SciFi Thrusters, Space Skyboxes, Skeleton Thrall | Fab | **Unknown**, same test | Owner: per listing, "UE only" flag and licence tier |
| Dark Fantasy RPG UI Kit (PNG) | Bought 12 December 2026 | **Unknown.** Project notes say raw files may not be redistributed | Owner: licence text |

What the owner can check on each Fab listing: the licence name (Fab Standard or other), whether the listing says
"Only for use with Unreal Engine", and the tier bought (Personal or Professional). Treat the project’s Epic sample packs as blocked. Publisher, price and tier
alone do not establish the applicable terms.

## Files already in the web game's repository with no recorded source

| File | Concern |
|---|---|
| `black-hole-dark-space-1-moewalls-com.mp4`, `black-hole-nebula-moewalls-com.mp4`, `black-hole-sun-moewalls-com.mp4` | File names point to a wallpaper site. Author and licence not recorded. |
| `Sounds/Sonic.mp4` | Name suggests third-party audio. Source not recorded. |
| `assets/Science.mp4`, `assets/METEORITE-ELEMENTONLY-s.gif` | Source not recorded. |
| `Sounds/sfx_*.ogg` | Names match a public CC0 space-shooter sound set; not confirmed. |
| Stage images, ship sprites, planet and race models and textures | Made in earlier sessions; provenance not gathered in one place yet. |

These are in production today. They need a source and licence entry, or a replacement, before a commercial release.

## Reference footage

`ScreenRecording_12-23-2026 08-31-22_1.mp4` (racing) and `ScreenRecording_12-23-2026 08-33-23_1.mp4` (boss) were
not found in Downloads, Videos, Desktop, Documents or `F:\SheeTyWeb` on 23 December. No comparison has been made.
They are to be kept in a local folder outside the repositories, for example `F:\SheeTyWeb\references`.

## 23 December 2026 · Codex · V1.6 first-party Keeper and W-19 intake

Read-only inventory of the owner's Content, Plugins and Art directories against both local Ascension asset registers.
Counts are files observed by folder, not distinct store products. No marketplace data, screenshots of protected art,
licence keys, private receipts or Unreal files were transferred. Public terms checked for triage only.
The [Fab Standard summary](https://www.fab.com/eula) describes commercial incorporation and compatible tools,
limits standalone redistribution and distinguishes Reference-Only access. The
[Epic Content License Agreement](https://www.unrealengine.com/eula/content) covers UE-Only content and distribution
in projects. Neither establishes which terms the account acquired. Never rely on filename similarity to a listing.

| Candidate folders and possible use | Commercial / compatible tools / downloadable browser asset | Current disposition |
|---|---|---|
| Paragon collections including Minions and Sevarog, Characters/Heroes, Mannequins, FirstPerson, ThirdPerson, Weapons, Effects, Audio, NiagaraExamples | Prior project restrictions. No standalone web clearance | Block all including animations, skins, weapons, FX, audio and derivatives |
| SciFiWarrior (41), SkeletonThrall (87) for armored player, creature rig, combat and reaction clips | All three unverified | Hold. No transferable licensed rig or animation source identified |
| SciFi_Bundle (3033) including Hivemind ships, Cyberpunk City, JunkerTown and Marlitia Outpost, HiRezSpaceshipsFree (182), StarSparrow (77) | All three unverified | Hold ships, weapons, structures and materials |
| SoulCave (604), SoulCity (982), Frostscape (188), LumenCitySampler (362), SpaceSkyboxes (107), N3D (70) | Samples and third-party environment art, no verified entitlement for this use | Hold meshes, sky and texture maps |
| FreeStylizedLaserBeamVFX, Free_Magic, Free_Spells, FreeNiagaraPack, SciFi_Thrusters, Sparks_Embers, BlackHole and cosmic plugins | Unreal effects or code, no direct browser runtime. Texture rights unverified | Keep out, including any extracted textures |
| Abyss, SA and Art/Audio (56 WAVs) | Mixed project origins, underlying rights unresolved | Hold for source-by-source audit |
| Art/Higgsfield (12 GLBs and 43 MP3s) including boss_warden, carrier, ships, drones, gate, capsule, loot and terminal | Container types could work. Generation records, commercial and distribution rights missing | Hold despite portable format |

The only FBXs located in Content were four template helpers. A pack installed on disk is insufficient evidence.
For reconsideration attach a private entitlement record, vendor, exact SKU/version, acquisition date, tier and
terms at purchase, provenance of any included third-party work, attribution and the intended delivery design.
Require owner and qualified legal review of unresolved commercial, non-Unreal and browser extraction questions.
Maintain a private source store and keep raw third-party files out of Git even after a review.

### New web assets

| Artifact | Origin and handling |
|---|---|
| `orbit/src/keeper-relay.glb` (698208 bytes, SHA256 `47d7be6f0585a8b31ae54862a54a92fedbbc733ed35c585fac1bb0ab0b9d6227`) | New Blender rig and hard-surface design created with Codex for this web task via `orbit/art/keeper.py`. No imported models or animation. |
| `orbit/src/keeper-relay-lite.glb` (256256 bytes, SHA256 `b32d7a3950d479f7a8febf94c1faf341ec5e9d8f504890d35185fd38840da908`) | Same source, reduced geometry. Both use original embedded engraved normal tiles from `orbit/art/pack-keeper.mjs`. Editable scene files and uncompressed exports retained separately. |
| Kestrel field, HUD glyphs, pose and motion | New project-specific AI-assisted code and vectors. No traced benchmark artwork or vendor media. Human creative review and final originality check pending. |
| Meshoptimizer 0.22.0 | MIT. Build-time encoder and worker JS decoder. Notice from the pinned package in each GLB and emitted at `/orbit/MESHOPTIMIZER-LICENSE.txt`. Existing Three.js 0.180.0 MIT notice retained. |

This pass covers new assets and candidate intake only. The legacy unverified items above remain open.

## Abyss mobile roll and wormhole · 23 December 2026

The paired SheeT patch adds `public/Levels/dispatch.jpg` (1024 × 1536, 244995 bytes, SHA256 `456d4db79239a8f19aff958848ffbebb9327c597a829e9626af478419d88f89d`). The empty hangar and orbital backdrop were generated for this pass with OpenAI image generation and encoded as JPEG. Existing catalog hulls are rendered separately. The new portal uses procedural canvas filaments, star trails and depth layers. The roll cues are synthesized with Web Audio. No external race footage, Unreal content or new third-party audio was bundled.

## UI kit fonts · directive V2.0 section 5.4 · 24 December 2026

Asset class 1 by licence (SIL Open Font License 1.1, no Reserved Font Name), self-hosted because the CSP forbids remote fonts. Both were downloaded from `github.com/google/fonts` at commit `ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9` and subset with fonttools to Basic Latin plus the symbols the game uses. Exact source URLs, sha256 values and subset commands are in `orbit/src/ui-kit/FONTS.md`; the licence texts sit beside the files.

| Output | Face | Author | Licence | Use |
|---|---|---|---|---|
| `AbyssDisplay-Oxanium-var.woff2` | Oxanium 2.000, variable 200 to 800 | Severin Meyer | OFL 1.1 | Titles, numbers, boss names |
| `AbyssUI-Inter-var.woff2` | Inter 4.001, optical size 14, 400 to 800 | Rasmus Andersson | OFL 1.1 | Everything else |

The icon family (`orbit/src/ui-kit/icons.js`, 64 icons) and the kit's styles were drawn for this game in this pass; no third-party artwork.
