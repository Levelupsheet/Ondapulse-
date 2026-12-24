# The UI kit

Directive: `SHEETY_ABYSS_WEB_AAA_DIRECTIVE_V2.0.md`, section 5.4 (One UI kit), and section 4 points 2, 4 and 5.

The kit is one set of plain files that the hub and flight (SheeT), the planet and the race (`orbit/`) all load. It gives the game one display face, one UI face, one icon family, one colour system and one way a panel opens. It was built on 24 December 2026 as new files only: **no existing screen uses it yet.** This document says how to load it and in what order to move the screens over.

## Where it lives

| Copy | Path | Contents |
|---|---|---|
| Master | `Ondapulse/orbit/src/ui-kit/` | Everything below, plus the gallery |
| Mirror | `SheeT/src/ui-kit/` | The same files, byte for byte, without the gallery |

`orbit/test/ui-kit.test.mjs` fails when the two copies differ (it skips when the SheeT checkout is not beside this one). Edit the master, copy to the mirror, run the test.

| File | What it is |
|---|---|
| `tokens.css` | Every `--ak-` custom property: colour, type, space, radii, timings, safe areas, layers, handedness, reduced motion |
| `kit.css` | Components. Every selector starts with an `ak-` class |
| `kit.js` | `openSheet`, `closeSheet`, `setValue`, `hydrate`, `radial`, `bindTabs`, `toastQueue` |
| `icons.js` | `ICONS`, `ICON_META`, `icon(name, {size, title})`: 64 icons on a 24 grid |
| `icons.svg` | The same icons as `<symbol id="ak-NAME">` |
| `fonts/` | Two WOFF2 subsets, their licence texts, `fonts.css` |
| `FONTS.md` | Provenance, hashes and subset commands for the fonts |
| `gallery.html`, `gallery.js`, `gallery.css` | Master only. Every token, component and icon, and three composed screens |

## Before the first screen moves: one blocker

**No CSP in either repository allows fonts.** `SheeT/server.js`, `Ondapulse/server/service.js` and `Ondapulse/deploy/universe/portal.mjs` each set `default-src 'none'` with no `font-src`, so the browser will refuse the kit's two font files and fall back to system fonts without any visible error. Add `font-src 'self'` to each policy in the same change that first links `fonts.css`. Nothing else in the kit needs a policy change: there is no inline script or style, no remote request, and run-time values go through `element.style.setProperty`, which a strict `style-src 'self'` allows.

## Loading it

Order matters: fonts, tokens, components, then the screen's own sheet.

**Flight and hub (`SheeT/SheeTyGame.html`)** already links its styles as plain files; add the kit ahead of them so existing rules still win until a screen is moved:

```html
<link rel="preload" href="/src/ui-kit/fonts/AbyssUI-Inter-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/src/ui-kit/fonts/AbyssDisplay-Oxanium-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/src/ui-kit/fonts/fonts.css">
<link rel="stylesheet" href="/src/ui-kit/tokens.css">
<link rel="stylesheet" href="/src/ui-kit/kit.css">
<link rel="stylesheet" href="/style.css">
```

```js
import {icon} from './ui-kit/icons.js'
import {openSheet, closeSheet, setValue, radial, toastQueue} from './ui-kit/kit.js'
```

**Planet (`orbit/planet.html`)** the same three links before `/src/planet.css`, and the same imports from `./ui-kit/` in `src/planet.ts`.

**Race (`orbit/quantum.html`, styles in `src/race-display.css`, `src/telemetry.css` and `quantum/`)** the same three links. The standalone race deployment excludes `planet-*` assets (see the note in `orbit/vite.config.mjs`); the kit's files have no such prefix, so they travel with both builds.

Vite hashes the fonts when it bundles `fonts.css`. `icons.svg` is only fetched if markup uses `<use href="…/icons.svg#ak-NAME">`; prefer `icon()` from script, and if a page does use the sprite, import the file's URL (`import sprite from './ui-kit/icons.svg?url'`) so the build includes it.

A screen opts in by putting `ak-root` on its container. That sets the UI face, the ink colour and the base size for everything inside; nothing outside is touched.

## Naming rules

1. Tokens are `--ak-<group>-<name>` in `tokens.css` only. A component never carries a raw colour, size or duration.
2. Components are `ak-<block>`, parts `ak-<block>__<part>`, variants `ak-<block>--<variant>`, states `is-<state>` (`is-open`, `is-low`, `is-warn`, `is-critical`, `is-exposed`, `is-on`, `is-cooling`).
3. A value that changes at run time is the custom property `--ak-value` (0 to 1), with `--ak-ghost` for the trailing bar. Set them with `setValue(el, value, ghost)`. Never write a `style` attribute into markup.
4. Scopes recolour without new rules: `ak-scope-concord`, `ak-scope-dominion`, `ak-scope-success`, `ak-scope-loss`, `ak-scope-timeout`, `ak-scope-offline` reassign `--ak-accent`. A report for a lost hull is the same markup inside `ak-scope-loss`.
5. Rarity is `ak-rarity--common|uncommon|rare|epic|legendary` on the item. It sets a colour **and** a frame shape (square, one cut corner, two, four, hexagon), and the row prints the rarity mark icon with the word.
6. Icons are named for what they mean in the game (`hull`, `shards`, `strike`), lower-case with hyphens, drawn on the 24 grid with a 1.75 stroke, round caps and joins, no fills. A new icon goes into both `icons.js` and `icons.svg`; the test compares them.
7. Text sizes come from `--ak-text-*`. 12 px (`--ak-text-xs`) is the smallest for anything read in play; 11 px (`--ak-text-label`) is for labels only. The test fails on anything smaller.
8. Motion is transform and opacity, timed by `--ak-dur-feedback` (120 ms), `--ak-dur-panel` (240 ms) and `--ak-dur-screen` (480 ms, 600 ms long). Distances are `--ak-travel-*`, which reduced motion sets to zero so fades remain. `.ak-reduce-motion` on the root forces the same from the Settings switch; `.ak-allow-motion` on `<html>` overrides the system setting if the player asks for motion.
9. Fixed edges read `--ak-edge-*` (safe area or 8 px, whichever is larger).
10. `ak-left-handed` on the root mirrors `.ak-dock`, `.ak-cluster` and `.ak-tray`.
11. Page-specific layout keeps its own prefix and its own file. The kit never gains a rule for one screen.

## The components, in one line each

| Class | Use |
|---|---|
| `ak-panel` (+ `__header`, `__title`, `__kicker`, `__body`, `__footer`; `--strong`, `--light`, `--accent`, `--compact`) | The one panel: hairline frame, glass fill, cut top-left corner in the scope's accent |
| `ak-sheet` + `ak-scrim` | The one way a panel opens: `openSheet(sheet, {scrim})`. Bottom sheet on a phone, centred from 720 px. Start closed sheets with the `inert` attribute |
| `ak-screen` | A whole screen entering or leaving, 480 ms |
| `ak-btn` (`--primary`, `--secondary`, `--quiet`, `--danger`, `--icon`, `--block`, `--sm`) and `ak-actions` | 44 px minimum; the primary is 56 px. `ak-actions` puts the primary on its own row and `ak-actions__apart` sets one control apart |
| `ak-chip` | A short state word |
| `ak-stat`, `ak-statgrid` | A label, then the number in the display face |
| `ak-meter` (`--hull`, `--shield`, `--ammo`, `--xp`, `--objective`, `--hostile`; `is-low`, `is-hit`) and `ak-readout` | A shaped bar with a trailing ghost; a readout is icon, bar, number |
| `ak-pips` / `ak-pip` | Stored charges and levels |
| `ak-radial` (from `radial()` in `kit.js`) | An icon with a cooldown ring, level pips and a charge count. Replaces every text chip such as "LV1" and "×2" |
| `ak-toast`, `ak-toasts`, `toastQueue()` | One queue, one line at a time, same-kind messages merged, `hold(true)` during a warp or cinematic |
| `ak-tip` | A one-line teaching hint |
| `ak-item`, `ak-frame`, `ak-rarity-mark`, `ak-list` | An item: name, type line, use line |
| `ak-tabs` / `ak-tab` / `ak-tabpanel`, `bindTabs()` | Tabs with arrow keys |
| `ak-field`, `ak-toggle`, `ak-slider`, `ak-select`, `ak-segmented` | Settings rows |
| `ak-hud` (`__ship`, `__status`, `__goal`, `__cell`), `ak-goal`, `ak-clock`, `ak-dock`, `ak-tray`, `ak-cluster` | HUD scaffolding: information at the top edge, controls at the bottom |
| `ak-boss` | Name, segmented bar with notches at 67% and 34%, exposed marker |
| `ak-letterbox` | Cinematic bars, `is-on` to show |
| `ak-headline` | The report's headline |
| Focus | A 3 px pale cyan ring with a 4 px dark buffer on `:focus-visible` only: keyboard and controller, never after a touch |

## Migration order

One screen at a time, smallest risk first. Each step replaces the listed selectors with kit classes, then deletes the old rules in the same change so two looks never ship together.

| # | Screen | Directive | Replaces | Notes |
|---|---|---|---|---|
| 0 | Policy and links | 2.7 rule 8 | Nothing visible | `font-src 'self'` in the three policies; link the three stylesheets in the three pages; add the provenance rows |
| 1 | Pause, all three runtimes | F-9 | SheeT `#pauseMenu` (`src/instruments.css`); planet `dialog`, `#panel`, `#tag`, `#title`, `#desc`, `#options`, `#status`, `button`, `summary` (`orbit/src/planet.css`); the race pause | Smallest surface and the clearest "three different games" finding. One markup template, three mounts |
| 2 | Settings | B-6 | SheeT settings dialog opened by `#open-settings` and its rows; planet `#options` controls (`#view`, `#tier`, `#auto`, `#calm`, `#left`, `#size`, `#opacity`) | Shares its rows with the pause sheet's Settings tab, so do it straight after step 1 |
| 3 | Flight report and its other outcomes | H-2 to H-4 | `#flightReport`, `.run-ledger`, `.run-extra`, `.run-next` (`src/deck-kit.css`, `style.css`); `.race-finish` | Removes the serif title. Outcomes are scopes, not new markup |
| 4 | Flight HUD | D-1 | `#hud`, `.hud-top`, `.hud-cell`, `.hud-label`, `.hud-score`, `.hud-stage`, `.hud-timer`, `#hud-seconds`, `.hud-loot`, `.shard-icon`, `#hud-pause`, `.hud-bar`, `.hud-armor`, `.hud-ammo`, `.hud-quota`, `.hud-lv`, `#hud-effects`, `#hud-toasts`, `#hud-banner`, `#hud-extract`, `#dock`, `#fireButton`, `#extractButton` (`style.css` from line 766, `src/instruments.css`) | The ring timer becomes `ak-clock`; `.hud-lv` and the text chips become `ak-radial`; toasts go through `toastQueue` |
| 5 | Ground HUD | F-7 | Planet `header`, `header>*`, `#task`, `#goal`, `#boss`, `meter`, `small`, `strong`, `#hint`, `#health`, `#integrity`, `#bag`, `#pause`, `#slots`, `#actions`, `#controls` (`orbit/src/planet.css`) | `planet.css` styles bare elements (`button`, `small`, `strong`, `meter`, `dialog`); those rules must go in this step or they will fight the kit |
| 6 | Race HUD and finish | G | `#item`, `#gas`, `#raceLine`, `.held` (`orbit/src/race-display.css`), `telemetry.css`, the finish card | Removes the italic sans |
| 7 | Hub: status row, loadout, faction strip | B-1, B-2, I | `#startScreen` children, `.deck-panel`, `.abyss-sheet`, `#faction-strip`, `.faction-card`, `#faction-top`, `#hull-condition`, `#bank` (`src/deck-kit.css`, `style.css` from line 1076) | Largest surface; do it with the 3D hub so it is rebuilt once |
| 8 | Field guide | B-4 | `#legend`, `#mission-intel`, `#briefing-powerups`, the codex opened by `#open-codex` | Tabs, item rows and the icon grid are already in the kit |
| 9 | Roll reveal | B-5 | `.reveal-bay`, `.reveal-heading`, `.reveal-rank`, `.reveal-tier`, `.reveal-spec`, `.reveal-data`, `.reel-*`, `#roll-odds` (`src/ship-reveal.css`) | Mostly a 3D staging job; the kit supplies the nameplate, the rarity frame and the two buttons |

## What goes away

| Today | Where | Replaced by |
|---|---|---|
| `'Orbitron', sans-serif` (15 rules) and its `@font-face` | `SheeT/style.css` | `--ak-font-display` |
| `Georgia, serif` titles (launch title, landing prompt, report, finish card) | `SheeT/style.css` (5), `src/deck-kit.css`, `src/instruments.css` | `--ak-font-display` |
| The bold system sans title in the hangar (`#startScreen h1`, `font:800 … system-ui`) | `SheeT/style.css` | `ak-title` |
| The italic sans in the race (`font:900 italic …` on `#nextTurn` and others; canvas text `italic 900 … sans-serif`) | `quantum/quantum-sheet.html` (inline style block), `quantum/src/detail.js` | `ak-display`, upright |
| `system-ui, sans-serif` and `system-ui, -apple-system, sans-serif` as the working face | `style.css`, `src/instruments.css`, `src/ship-reveal.css`, `src/deck-kit.css`, `orbit/src/planet.css` (`font:15px system-ui`) | `--ak-font-ui` (system fonts stay as the fallback) |
| `Arial, sans-serif` | `SheeT/style.css`, `quantum/quantum-sheet.html` | `--ak-font-ui` |
| 8, 9 and 10 px text (`.hud-label` 9 px, `#build-tag` 8 px, planet `small` 10 px, race `#item` 10 px) | all three | `--ak-text-label` (11) or `--ak-text-xs` (12) |
| Three palettes: `--abyss-*` (warm gold), `--deck-*` (cyan and orange), planet `--ice` / `--glass` | `style.css`, `planet.css` | `--ak-*` |
| CSS-drawn glyphs: `.shard-icon`, the pause bars in `#hud-pause span`, `.ex-icon`; the icon paths in `src/pickup-icons.js` and the two faction marks in `src/faction.js` | SheeT | `icons.js` |

## Decisions this kit makes that the owner or the lead should confirm

- **Faction hues.** Today The Concord is cyan (`#5fe3f2`) and The Dominion violet (`#b48cff`) in `src/deck-kit.css`. Section 5.4 gives cyan to the player and purple to epic loot, so the kit proposes jade (`--ak-concord: #2fd4b4`) and magenta (`--ak-dominion: #f078cf`). Changing two token values restores the old hues.
- **Faction emblems.** `icons.js` has new marks (three joined diamonds for The Concord, a fanged crown for The Dominion). `src/faction.js` already has marks; pick one pair.
- **Primary colour.** Primary buttons are player cyan with dark ink. The site's warm `--launch` (`#f6c5a5`) is kept as `--ak-launch` but no component uses it.
- **Names in the gallery** ("Vesper Lance", "The Brass Warden", "Cinder Reach", "Lattice capacitor", "Warden's core") are placeholder copy for the mock screens, not proposals.

## Checking it

```
node --test orbit/test/ui-kit.test.mjs
```

Nine checks: icons parse and stay inside the grid; the family covers the directive's list; the sprite matches `icons.js`; the gallery has no inline script or style; every `--ak-` variable used is defined and every selector is scoped; no text under 11 px; timings, safe areas and handedness are tokens and nothing animates layout; `FONTS.md` hashes match the files; the SheeT copy is identical.

To look at it, serve `orbit/src/ui-kit/` from any static server and open `gallery.html` (module scripts do not load from `file://`). The contrast table on that page computes each text role against the panel fill.
