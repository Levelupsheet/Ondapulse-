# Portal review history · 23 December 2026

**Read in source** · Astra · [PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7) · [Audit](SITE_AUDIT.md) · [Tokens](SITE_TOKENS.md) · [Handoff](HANDOFF.md) · [Checks, limitations and next actions](VALIDATION.md).

### S-13 · Return to the station

**Read in source** · Start from `084a21ceab68cc60cef012972f387f5164bdbfb4` on `astra/site-polish` over `ca0b7df586b11f648aa7c92f586af1c276e61eeb`. [9d206ee](https://github.com/Levelupsheet/Ondapulse-/commit/9d206ee51b0195bb881f634df299154a9a053bce) and [cea7e3d](https://github.com/Levelupsheet/Ondapulse-/commit/cea7e3df4b5f14c4bf63e59ee413d39b2586fa3e) record the owner request and file claims in HANDOFF.md. [b1330e7](https://github.com/Levelupsheet/Ondapulse-/commit/b1330e7194d5da2690581ddc9865684645af7550) changes nine files in `ecosystem/`.

| Files | Change |
|---|---|
| template.html, build.mjs, index.html | Bring the station into the first view after the reveal. Keep an ordinary Play Abyss link and five destinations. |
| experience.js, station-flight.js, galaxy-map.js | Start the station after entry, share one Three.js renderer with the launch effect and pause when hidden. |
| orbital-observatory.webp, universe.css | Use a still rendered from this station when motion is unavailable. Carry the entrance colors and typography through the interior. |
| portal-browser-test.py | Exercise the poster, destinations, visible scene, pause and launch. |

**Built** · Review records in `docs/web-polish/` include HANDOFF.md, ISSUES.md, RELEASE.md, SITE_CHANGES.md, SITE_TOKENS.md, STATUS.md, VALIDATION.md and [evidence/site/s13](evidence/site/s13/).

| Run locally | Before · 691c371 | After · b1330e7 |
|---|---|---|
| 390 × 844 | [Phone](evidence/site/s13/before-390.jpg) | [Phone](evidence/site/s13/after-390.jpg) |
| 1440 × 960 | [Desktop](evidence/site/s13/before-1440.jpg) | [Desktop](evidence/site/s13/after-1440.jpg) |

**Run locally** · See [validation](VALIDATION.md) for method and limits. The separate owner review archive covers five account states. Owner review of the new first screen remains open. Claude can verify the station on iPhone and integrate PR 7 after regression checks. No game edits.

**Read in source** · Rows use the GitHub review revisions. The two application batches were integrated by Claude at `284ffe1` and `c79ee9f`. The first batch starts at `084dce7`, the next at `a9e20d8`. Claude took the host and evidence records through `99894c7` into `f6731c1` and built host changes at `691c371`. A branch sync at `84a6c67` has the tree of `ca0b7df`. W-13 count wording follows that sync. The records following it affect this folder only.

**Run locally** · The owner comparison archive groups phone and desktop captures by page, revision and state. Includes guest, signed-in, loading, unavailable and empty responses, with account panels where present. Missing prior views and unchanged nonvisual work have no invented frames. Consecutive fixes to the same page share milestone comparisons. File lists below include generated output tracked by the repository. A, M and D mean added, modified and deleted.

**Read in source** · For every integrated change the next step is the corresponding staging and live check in VALIDATION. For the count message the next step is Claude review. Owner review remains open on the proposed navigation and optional cross-host visual treatment. No open question affects rules, balances or login.

### Claim portal scope and request the missing read contract

**Read in source** · Base `084dce78f7e5e5e4d0988366255b7f1a7c8b06b4` · [review 23e8186](https://github.com/Levelupsheet/Ondapulse-/commit/23e8186fef430f70b13fcb4422adc261970b2235)

- M `docs/web-polish/HANDOFF.md`

### S-01 Audit portal routes, links and public hosts with anonymous phone captures

**Read in source** · Base `23e8186fef430f70b13fcb4422adc261970b2235` · [review 0f3be83](https://github.com/Levelupsheet/Ondapulse-/commit/0f3be83b1138129248bd772cb29e7f480658cd7c)

- A `docs/web-polish/SITE_AUDIT.md`
- A `docs/web-polish/evidence/site/live/abyss.jpg`
- A `docs/web-polish/evidence/site/live/account.jpg`
- A `docs/web-polish/evidence/site/live/cheat-dashboard.jpg`
- A `docs/web-polish/evidence/site/live/cheat-rewards.jpg`
- A `docs/web-polish/evidence/site/live/cheat.jpg`
- A `docs/web-polish/evidence/site/live/entrance.jpg`
- A `docs/web-polish/evidence/site/live/entries.jpg`
- A `docs/web-polish/evidence/site/live/gaming.jpg`
- A `docs/web-polish/evidence/site/live/hub.jpg`
- A `docs/web-polish/evidence/site/live/index.jpg`
- A `docs/web-polish/evidence/site/live/learn.jpg`
- A `docs/web-polish/evidence/site/live/nexus.jpg`
- A `docs/web-polish/evidence/site/live/onda-wallet-page.jpg`
- A `docs/web-polish/evidence/site/live/onda.jpg`
- A `docs/web-polish/evidence/site/live/paper-host.jpg`
- A `docs/web-polish/evidence/site/live/pay.jpg`
- A `docs/web-polish/evidence/site/live/privacy.jpg`
- A `docs/web-polish/evidence/site/live/quantum.jpg`
- A `docs/web-polish/evidence/site/live/rewards.jpg`
- A `docs/web-polish/evidence/site/live/sheet.jpg`
- A `docs/web-polish/evidence/site/live/sweepstakes.jpg`
- A `docs/web-polish/evidence/site/live/whitepaper.jpg`

### S-02 Remove retired destinations and services, preserve account and bookmark routes

**Read in source** · Base `0f3be83b1138129248bd772cb29e7f480658cd7c` · [review 34204c4](https://github.com/Levelupsheet/Ondapulse-/commit/34204c404b2eddf11a8ecbe325422f82dd554e65)

- M `docs/web-polish/HANDOFF.md`
- M `ecosystem/build.mjs`
- M `ecosystem/community.css`
- M `ecosystem/community.js`
- M `ecosystem/experience.js`
- M `ecosystem/galaxy-map.js`
- M `ecosystem/index.html`
- D `ecosystem/pay.css`
- D `ecosystem/pay.html`
- M `ecosystem/portal-browser-test.py`
- M `ecosystem/privacy.html`
- M `ecosystem/registry.mjs`
- M `ecosystem/rewards-template.html`
- M `ecosystem/rewards.css`
- M `ecosystem/rewards.js`
- M `ecosystem/scenes.js`
- D `ecosystem/sheet-market.js`
- M `ecosystem/sheet.html`
- M `ecosystem/sweepstakes-template.html`
- M `ecosystem/template.html`
- M `ecosystem/universe.css`
- M `ecosystem/whitepaper.mjs`

### S-04 Share portal navigation, account states, footer and design tokens

**Read in source** · Base `34204c404b2eddf11a8ecbe325422f82dd554e65` · [review 181614f](https://github.com/Levelupsheet/Ondapulse-/commit/181614f87801e3d147ea3a9646248778ef9692bf)

- A `docs/web-polish/SITE_TOKENS.md`
- M `ecosystem/build.mjs`
- D `ecosystem/community.css`
- M `ecosystem/community.js`
- M `ecosystem/creator.mjs`
- M `ecosystem/experience.js`
- M `ecosystem/gaming.html`
- M `ecosystem/index.html`
- A `ecosystem/privacy-template.html`
- D `ecosystem/privacy.html`
- M `ecosystem/rewards-template.html`
- D `ecosystem/rewards.css`
- A `ecosystem/sheet-template.html`
- D `ecosystem/sheet.html`
- A `ecosystem/shell.mjs`
- M `ecosystem/sweepstakes-template.html`
- M `ecosystem/template.html`
- M `ecosystem/universe.css`
- D `ecosystem/whitepaper.css`
- M `ecosystem/whitepaper.mjs`

### S-05a Lead with a direct Abyss launch and keep the five-stop station optional

**Read in source** · Base `181614f87801e3d147ea3a9646248778ef9692bf` · [review afa03bd](https://github.com/Levelupsheet/Ondapulse-/commit/afa03bd271cf835d76c0fc05b0a77d44acc00b9a)

- M `ecosystem/build.mjs`
- M `ecosystem/experience.js`
- M `ecosystem/galaxy-map.js`
- M `ecosystem/index.html`
- M `ecosystem/portal-browser-test.py`
- M `ecosystem/registry.mjs`
- M `ecosystem/station-flight.js`
- M `ecosystem/template.html`
- M `ecosystem/universe.css`
- M `ecosystem/whitepaper.mjs`

### S-05b Put clips first in Creator Corner and load approved embeds on request

**Read in source** · Base `afa03bd271cf835d76c0fc05b0a77d44acc00b9a` · [review d555bb4](https://github.com/Levelupsheet/Ondapulse-/commit/d555bb48aa6bb3168b72fdeb7b9c639c1dd772f3)

- M `ecosystem/community.js`
- M `ecosystem/creator.mjs`
- M `ecosystem/gaming.html`
- M `ecosystem/universe.css`

### S-05c Add keyboard-operated Rewards and giveaway entries tabs without a new account read

**Read in source** · Base `d555bb48aa6bb3168b72fdeb7b9c639c1dd772f3` · [review 18a1453](https://github.com/Levelupsheet/Ondapulse-/commit/18a1453073ef9a3fc87a14cf1153ad1a1cf2c122)

- M `ecosystem/rewards-template.html`
- M `ecosystem/rewards.js`
- M `ecosystem/universe.css`

### S-05d Restyle the existing giveaway forms, dialogs and notices

**Read in source** · Base `18a1453073ef9a3fc87a14cf1153ad1a1cf2c122` · [review 4bda4aa](https://github.com/Levelupsheet/Ondapulse-/commit/4bda4aaed188a914cc2a28e96ef0e528b2b26872)

- M `ecosystem/universe.css`

### S-05e Consolidate $SheeT contract, receipt, historical snapshot and exact disclaimer

**Read in source** · Base `a9e20d89a4b254b5df95dd5a84c13cd9f84cef7d` · [review 2d52796](https://github.com/Levelupsheet/Ondapulse-/commit/2d5279654fed90fc83441482e4a4f7bffc608e00)

- M `ecosystem/sheet-template.html`
- M `ecosystem/universe.css`

### S-05f Preserve whitepaper anchors in a responsive chapter reader

**Read in source** · Base `2d5279654fed90fc83441482e4a4f7bffc608e00` · [review bd4ece9](https://github.com/Levelupsheet/Ondapulse-/commit/bd4ece966d528b707e18bf5a17bfd36638233c99)

- M `ecosystem/universe.css`
- M `ecosystem/whitepaper.mjs`

### S-05g Explain the existing Google session and retain the draft giveaway privacy notice

**Read in source** · Base `bd4ece966d528b707e18bf5a17bfd36638233c99` · [review 88152b8](https://github.com/Levelupsheet/Ondapulse-/commit/88152b8d194187ecba3eebaa721e37bbc87b1613)

- M `ecosystem/privacy-template.html`
- M `ecosystem/universe.css`

### S-04 Apply the published account and member-count failure states and size vertical clips

**Read in source** · Base `88152b8d194187ecba3eebaa721e37bbc87b1613` · [review bada367](https://github.com/Levelupsheet/Ondapulse-/commit/bada367ec4de744c0d8d2352acf0cb767cd1033a)

- M `ecosystem/community.js`
- M `ecosystem/universe.css`

### W-11 Show separate anonymous activity and flight rankings, private placement and gated faction progress

**Read in source** · Base `bada367ec4de744c0d8d2352acf0cb767cd1033a` · [review f96f4b8](https://github.com/Levelupsheet/Ondapulse-/commit/f96f4b80845b9e3b023ba7c3b72860ed4427baff)

- M `ecosystem/community.js`
- M `ecosystem/index.html`
- M `ecosystem/template.html`
- M `ecosystem/universe.css`

### W-12 Present server-confirmed badge progress, activity rules and the Rewards login return

**Read in source** · Base `f96f4b80845b9e3b023ba7c3b72860ed4427baff` · [review 9603d49](https://github.com/Levelupsheet/Ondapulse-/commit/9603d49a1affb60d1be320f6b5ed72aac5c7600f)

- M `ecosystem/community.js`
- M `ecosystem/index.html`
- M `ecosystem/rewards-template.html`
- M `ecosystem/shell.mjs`
- M `ecosystem/template.html`
- M `ecosystem/universe.css`

### W-13 Show private giveaway history only while the second Rewards tab is active

**Read in source** · Base `9603d49a1affb60d1be320f6b5ed72aac5c7600f` · [review 756e9c7](https://github.com/Levelupsheet/Ondapulse-/commit/756e9c7b466e10a9cf51cd8ac2aa136a8ff00355)

- M `ecosystem/community.js`
- M `ecosystem/rewards-template.html`
- M `ecosystem/universe.css`

### W-13 Distinguish off, paused, interest-only and entered states without changing rules or submissions

**Read in source** · Base `756e9c7b466e10a9cf51cd8ac2aa136a8ff00355` · [review 7d0fb74](https://github.com/Levelupsheet/Ondapulse-/commit/7d0fb74f361c5caa13b14dcb074ae9db7cbcd470)

- M `ecosystem/community.js`
- M `ecosystem/sweepstakes-template.html`

### W-10 Restore the shell on direct standings visits, return preview focus and drop cached identity on Back

**Read in source** · Base `7d0fb74f361c5caa13b14dcb074ae9db7cbcd470` · [review 22d3c6c](https://github.com/Levelupsheet/Ondapulse-/commit/22d3c6c9919f7200a783232c8f8029806daf1e5d)

- M `ecosystem/community.js`
- M `ecosystem/experience.js`

### S-10 Keep station targets steady, offer pause and retire the unused member globe

**Read in source** · Base `22d3c6c9919f7200a783232c8f8029806daf1e5d` · [review 1371c3c](https://github.com/Levelupsheet/Ondapulse-/commit/1371c3ca21354adb01bd1e3d19bfbdf83e609220)

- M `ecosystem/galaxy-map.js`
- M `ecosystem/station-flight.js`
- M `ecosystem/universe.css`

### S-05 Preserve whitepaper chapter and return contracts on both hosts

**Read in source** · Base `1371c3ca21354adb01bd1e3d19bfbdf83e609220` · [review b6c6002](https://github.com/Levelupsheet/Ondapulse-/commit/b6c6002c84164c7bd84075e33d11eb0c214855b6)

- M `ecosystem/creator.mjs`
- M `ecosystem/gaming.html`
- M `ecosystem/shell.mjs`
- M `ecosystem/whitepaper.mjs`

### S-10 Clear the decorative distance overlay from the station controls

**Read in source** · Base `b6c6002c84164c7bd84075e33d11eb0c214855b6` · [review 8c41be5](https://github.com/Levelupsheet/Ondapulse-/commit/8c41be5dee9d1f806349b467a79d633fdc4e4b30)

- M `ecosystem/galaxy-map.js`

### S-07 Hand off host alignment proposals and verified retirement routes

**Read in source** · Base `8c41be5dee9d1f806349b467a79d633fdc4e4b30` · [review 042037b](https://github.com/Levelupsheet/Ondapulse-/commit/042037be075e60749fa777fd38dfa125d8dc02d0)

- M `docs/web-polish/HANDOFF.md`
- M `docs/web-polish/SITE_AUDIT.md`

### S-10 Record phone and desktop comparisons, synthetic states and local verification

**Read in source** · Base `042037be075e60749fa777fd38dfa125d8dc02d0` · [review 99894c7](https://github.com/Levelupsheet/Ondapulse-/commit/99894c7646fb08720ae2ad54de3ece42b0c02d84)

- A `docs/web-polish/evidence/site/v19/after-1440.jpg`
- A `docs/web-polish/evidence/site/v19/after-390.jpg`
- A `docs/web-polish/evidence/site/v19/before-1440.jpg`
- A `docs/web-polish/evidence/site/v19/before-390.jpg`
- A `docs/web-polish/evidence/site/v19/contrast.txt`
- A `docs/web-polish/evidence/site/v19/entries-390-account.jpg`
- A `docs/web-polish/evidence/site/v19/final-flow.txt`
- A `docs/web-polish/evidence/site/v19/final-grid.txt`
- A `docs/web-polish/evidence/site/v19/final-maps.txt`
- A `docs/web-polish/evidence/site/v19/invariants.txt`
- A `docs/web-polish/evidence/site/v19/performance.txt`
- A `docs/web-polish/evidence/site/v19/rewards-390-account.jpg`
- A `docs/web-polish/evidence/site/v19/routes.txt`
- A `docs/web-polish/evidence/site/v19/served.txt`
- A `docs/web-polish/evidence/site/v19/standing-1440.jpg`
- A `docs/web-polish/evidence/site/v19/standing-390.jpg`
- A `docs/web-polish/evidence/site/v19/station-1440.jpg`
- A `docs/web-polish/evidence/site/v19/station-390.jpg`
- A `docs/web-polish/evidence/site/v19/updated-tests.txt`

### W-13 Distinguish an unknown waitlist count from a closed form

**Read in source** · Base `84a6c679b934110ae4f7ebd6dd2643a756a09599` · [review 9ed9037](https://github.com/Levelupsheet/Ondapulse-/commit/9ed9037b7cc7f2612efee70ce689d0ed8bd6e387)

- M `ecosystem/community.js`
