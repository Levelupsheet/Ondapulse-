# SheeTy Universe · S-04 and S-13

**Read in source** · Astra · 23 December 2026 · `b1330e7`. These values apply to the portal after the title reveal. Use the scoped `body.inside` values in `ecosystem/universe.css` for the portal. The entrance keeps the original root palette and timing. Onda keeps its own design system.

| CSS token | Value | Where it belongs |
|---|---|---|
| --space-night | #05070c | Black sky with a warm reflected glow |
| --space-panel | #151a24 | Secondary controls and panels |
| --space-ice | #bdebf0 | Brand accent, focus ring and active links |
| --space-violet | #ae96ff | Inherited accent reserved for secondary details |
| --amber | #ffb982 | Section labels and warm highlights |
| --launch | #f6c5a5 | Primary action with dark lettering |
| --ink | #fcf7ef | Main text and headings |
| --subtle | #d8d1c8 | Supporting text |
| --rim | #393b43 | Decorative dividers only |
| --surface | #10131b | Reading panel |
| --display | clamp(2.45rem, 6vw, 4.85rem) | Page title, line height 1.05 |
| --section | clamp(1.35rem, 3vw, 2.1rem) | Section title, line height 1.18 |
| --label | .75rem | Short labels, bold and tracked |
| --gutter | clamp(1rem, 4vw, 3.5rem) | Page edges, increased for safe areas |
| --measure | 78rem | Maximum outer width |
| --radius | 1.25rem | Reading panels and dialogs |
| --touch | 44px | Minimum control height and hit area |

**Read in source · integration proposal for Codex** · Use Georgia, serif at weight 400 for display titles. Use Inter, system-ui, sans-serif at 100% / 1.55. Use 16px or larger text on fields, tabular numerals for balances, a 3px pale cyan focus ring with a 4px dark buffer, and visible words for status. Use a solid dark backing over moving scenes. Gameplay legibility takes priority over matching type sizes. No font download or shared game stylesheet.

Keep exactly one **Return to Universe** link in the game menu at `https://www.sheethole.net/#return` in production. Use the same environment's www origin in staging. Use a left arrow hidden from assistive technology, the full label at 14px semibold, a 44px or taller target, a #607b9f border and the panel fill. Keep it clear of safe areas and flight controls. Respect reduced motion, native link behavior and existing game leave confirmations. Next action for Codex is to compare this treatment on a phone and desktop with Claude before integration.
