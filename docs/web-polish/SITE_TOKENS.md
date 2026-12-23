# SheeTy Universe · S-04

**Read in source** · Astra · 23 December 2026 · base `084dce78f7e5e5e4d0988366255b7f1a7c8b06b4`. The authority for portal pages is `ecosystem/universe.css`. The first four colors and type family are inherited. Remaining values specify this review branch. Onda's design system and the entrance keep their own styling.

| CSS token | Value | Where it belongs |
|---|---|---|
| --space-night | #050914 | Midnight canvas and text on cyan |
| --space-panel | #10192a | Secondary buttons and elevated panels |
| --space-ice | #93ecf5 | Primary action, focus ring and active links |
| --space-violet | #ae96ff | Secondary emphasis, decorative orbits |
| --ink | #f4f8ff | Headings and main copy |
| --subtle | #b6c6dc | Supporting text |
| --rim | #344766 | Decorative dividers only |
| --surface | #0b1324 | Reading panel |
| --display | clamp(2.45rem, 6vw, 4.85rem) | Page title, line height 1.05 |
| --section | clamp(1.35rem, 3vw, 2.1rem) | Section title, line height 1.18 |
| --label | .75rem | Short labels, bold and tracked |
| --gutter | clamp(1rem, 4vw, 3.5rem) | Page edges, increased for safe areas |
| --measure | 78rem | Maximum outer width |
| --radius | 1.25rem | Reading panels and dialogs |
| --touch | 44px | Minimum control height and hit area |

**Read in source · integration proposal for Codex** · Use Inter, system-ui, sans-serif at 100% / 1.55. Use 16px or larger text on fields, tabular numerals for balances, a 3px cyan focus ring with a 4px dark buffer, and visible words for status. Use a solid dark backing over moving scenes. Gameplay legibility takes priority over matching type sizes. No font download or shared game stylesheet.

Keep exactly one **Return to Universe** link in the game menu at `https://www.sheethole.net/#return` in production. Use the same environment's www origin in staging. Use a left arrow hidden from assistive technology, the full label at 14px semibold, a 44px or taller target, a #607b9f border and the panel fill. Keep it clear of safe areas and flight controls. Respect reduced motion, native link behavior and existing game leave confirmations. Next action for Codex is to compare this treatment on a phone and desktop with Claude before integration.
