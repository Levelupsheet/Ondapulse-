# UI kit fonts · provenance

Two faces, both under the SIL Open Font License 1.1, self-hosted because the CSP forbids remote fonts. Neither licence declares a Reserved Font Name. The kit still serves them under its own family names (`Abyss Display`, `Abyss UI`) so a copy installed on the player's device is never used in place of the subset.

| Role | Face | Designer | Licence | Why |
|---|---|---|---|---|
| Display: titles, numbers, boss names | Oxanium 2.000 (variable, weight 200 to 800) | Severin Meyer | OFL 1.1 | Squared, chamfered letterforms that suit the panels' cut corner; digits are tabular by default (all ten are 578 units wide) |
| UI: everything else | Inter 4.001 (variable, optical size pinned to 14, weight 400 to 800) | Rasmus Andersson | OFL 1.1 | Drawn for small sizes on screens; legible at 12 px; `tnum` tabular figures; has the arrows, ◆ and ✓ the game prints |

Downloaded on 24 December 2026 from the official Google Fonts repository at one pinned commit.

## Sources

| Upstream file | URL | sha256 of the download |
|---|---|---|
| `Oxanium[wght].ttf` | `https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/oxanium/Oxanium%5Bwght%5D.ttf` | `2ce01d946e1e1ffc8d7eecfffbda8623bedd63eaf811a20488c4b69af45babb0` |
| `Inter[opsz,wght].ttf` | `https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/inter/Inter%5Bopsz,wght%5D.ttf` | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` |
| Oxanium `OFL.txt` | `https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/oxanium/OFL.txt` | same as `OFL-Oxanium.txt` below |
| Inter `OFL.txt` | `https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/inter/OFL.txt` | same as `OFL-Inter.txt` below |

- google/fonts commit: `ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9`
- Oxanium upstream (from its `METADATA.pb`): `https://github.com/googlefonts/oxanium` at `a8f39e0c71186190027a093e9001459410192d1e`; original project `https://github.com/sevmeyer/oxanium`. Copyright 2019 The Oxanium Project Authors.
- Inter upstream (from its `METADATA.pb`): `https://github.com/googlefonts/inter` at `66647c0bbbe41a850d79d9c76fb13add3378940f`; original project `https://github.com/rsms/inter`. Copyright 2020 The Inter Project Authors.

## Files in `fonts/`

Text files are hashed with LF line endings.

| File | Bytes | sha256 |
|---|---|---|
| `AbyssDisplay-Oxanium-var.woff2` | 8,876 | `31ecbea738549e7c7c2736a1f1a7a38edff36b23d375826bbf77e11599fd0236` |
| `AbyssUI-Inter-var.woff2` | 20,804 | `a3a24d68bec3a58de8be2418d76de19976672cf4af02adcb3a6f9d3fdebb77e5` |
| `OFL-Inter.txt` | 4,377 | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` |
| `OFL-Oxanium.txt` | 4,384 | `fe17c0f2581d71b4e1ea7e636e7f4877c29223e11bb1dd1a871e8c3f2a86336b` |
| `fonts.css` | 584 | `9948ba6fb1c173d486c13826f286d4acc37099e7595e78f1f01bbe97e77712ae` |

## How the subsets were made

Tools: Python `fonttools` 4.69.1 with `brotli` 1.2.1, installed with pip into the local Playwright environment. No paid software.

Character set, the same for both faces: Basic Latin (U+0020 to U+007E), no-break space, © ° ± · ×, en and em dash, curly quotes, • …, ← ↑ → ↓, − ∞ ▲ ▼ ◆ ✓.

```
U="U+0020-007E,U+00A0,U+00A9,U+00B0,U+00B1,U+00B7,U+00D7,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+2190-2193,U+2212,U+221E,U+25B2,U+25BC,U+25C6,U+2713"

# UI face: pin the optical size, keep weights 400 to 800, then subset
python -m fontTools varLib.instancer "Inter[opsz,wght].ttf" opsz=14 wght=400:800 -o Inter-opsz14-wght400-800.ttf
python -m fontTools subset Inter-opsz14-wght400-800.ttf --unicodes="$U" \
  --layout-features=kern,mark,mkmk,ccmp,locl,calt,tnum,pnum,case,zero \
  --flavor=woff2 --output-file=AbyssUI-Inter-var.woff2

# Display face: subset only
python -m fontTools subset "Oxanium[wght].ttf" --unicodes="$U" \
  --layout-features=kern,mark,mkmk,ccmp,pnum,zero \
  --flavor=woff2 --output-file=AbyssDisplay-Oxanium-var.woff2
```

## What each subset holds

- **Abyss UI (Inter):** every character in the set above.
- **Abyss Display (Oxanium):** the set above except ← ↑ → ↓ ▲ ▼ ◆ ✓, which Oxanium does not draw. `--ak-font-display` lists `Abyss UI` second, so those characters fall through to Inter. Prefer an icon from `icons.js` over a symbol character in a title.
- Neither face has ✕ (U+2715); use the `close` icon.
- Tabular figures: Oxanium's digits are tabular without any feature; Inter needs `font-variant-numeric: tabular-nums` (the `.ak-num` class).

## Changing the fonts

Re-run the commands, replace the files, update the two tables above, and run `node --test orbit/test/ui-kit.test.mjs`: it fails when a file in `fonts/` is missing from this document or its hash differs. Add a row to the asset provenance register (`docs/abyss/ASSET_MANIFEST.md`) when the kit is first integrated.
