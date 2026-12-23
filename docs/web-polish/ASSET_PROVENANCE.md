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
"Only for use with Unreal Engine", and the tier bought (Personal or Professional). Epic-published content is
Unreal-only whatever the tier.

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
