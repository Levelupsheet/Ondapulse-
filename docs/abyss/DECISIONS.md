# Decisions and tuning log

## 16 December 2026 · opening V4 pass

- Scope stays with the existing Abyss web client, its planetary package and its own authority. Keep the production pins and both main branches unchanged until acceptance. Use matched feature branches and isolated SQL stores.
- Preserve the active flight stack. The runtime has its own fixed-step JavaScript rules, Three.js presentation and Canvas fallback. No live Phaser scene controls this game. Adding a second scheduler to meet an older engine label would increase contention. Leave the existing simulation and working art intact.
- Keep the current WebGPU-capable surface renderer and its WebGL2 path. Use the same geometry algorithm across the two Three.js revisions. A pure module generated from the paired flight tree keeps private state and engine instances out of the asset interface.
- Keep one authored destination. Bind presentation to the simulation ID and version. Missing or incompatible route art must allow continued flight. A signed run resolves its ship from the service. Cosmetic URL parameters cannot grant ownership, alter a balance or set the signed destination.
- Solo eligibility follows a mini-boss on each stage followed by the major on multiples of four. Preserve the existing six-second approach. A successful return counts four visible seconds after readiness. Keep failure recovery, standalone replay and actual saved-flight continuation distinct. The two-player space session retains its shared clock. Shared planetary agreement remains M03 work.
- Authority playback keeps normal short input windows after landing. A delayed initial input consumes the one existing departure grace interval only once. Do not front-load catch-up damage. Keep one settlement receipt per visit.
- A07 preserves a full CSS sample for phone fields up to 380,000 pixels in Auto and bounds the floor on larger touch screens. Adapt expensive layers first. Preserve multisampling on touch and the quality settings. Reject trading clear flight instruments for a favorable average.
- P01 keeps network access mandatory for authoritative sessions. Cache only a small public offline page and its icon. Offer updates at a safe hangar checkpoint. A failed orientation request must leave a playable layout.
- No economy retuning this pass. Preserve extraction cost, damage and repairs, ship rarity, XP, daily grants and SP. The proposed three-kit capacity, 150-shard price, 30 percent armor restore and 20-second cooldown are design candidates. Test cost against ordinary accounts, injury, full armor, contention and replay before enabling any debit. Existing warp charges are separate.
- Hold broad third-person work until the space and return loop is stable. Build one flagged Kestrel camera and movement slice first. Keep the existing mission accessible during development.

## B01 · combat audit

[Run data](evidence/encounters.json) come from `node orbit/test/encounter-audit.mjs` in Ondapulse-. The audit played 320 seeded solo runs at level 18 and gear 3. It covers stages 1–4, 8, 12 and 16, five rarity keys and seeds 123–130. Stage 8 runs twice per combination. All 474 recorded space boss kills created a shard. The data record shard creation. Browser checks separately verify collection. The simulation never writes a live account.

| Probe | Result | Design implication |
|---|---|---|
| Rift Leviathan, common, distant | 4 of 8 kills. Average armor loss of 9.25 while engaged | At seed 123 the ship dies with 2 boss HP left. Long travel time wastes shots against teleports. |
| Same ship, tracking from y 730 during Rift | 8 of 8 kills. Mean 14.11 s on wins and 2.63 armor lost | Give players readable information about reappearance and range. Keep both samples in the audit. |
| Epic vs Lancer and Foundry | Average 3.52 and 4.27 seconds to kill. Zero armor loss in the boss windows | Check how often an entire special attack is skipped by higher tier pilots. Review entry exposure before changing HP. |
| Epic vs Solar and Void | Average 24.13 and 29.41 seconds. Armor loss of 7.38 and 8.63 | Avoid blanket difficulty changes which also extend these encounters. |
| Keeper, scout, basic only | 12.5 s, six warnings, 90 damage, no dodge | A pilot can finish without reacting to mechanics. Test readable position checks. |
| Keeper, scout, attack with Pulse and Surge | 7.6 s, three warnings, 54 damage and 14 restored | Burst and healing reduce the number of decisions. Measure counterplay before changing rewards. |
| Keeper, warden | Basic only failed. With all three attacks, 8.43 s and four warnings | Preserve loadout tradeoffs. Review grace between telegraphs and actual retreat paths. |

Seconds run from boss creation to the lethal hit, including arrival. Damage and restoration count net per-step health changes. Warning counts refer to attack windups. The ground probes start on activation, follow the first enemy within three world units and use the indicated abilities as soon as ready. These scripted outcomes are sensitive to steering, level and available ammo. They cannot estimate player win rates. Keep the historical boss roster and cooperative scaling open for separate review.

## Directive V2.0 · owner answers and defaults changed (24 December 2026)

| Item | Decision | Source |
|---|---|---|
| Q-1 licensed pack files | Private store outside Git, with a committed first-party fallback for every asset loaded from it. The repositories stay public. | Owner, 24 December: "the default is fine for license packs" |
| Q-2 drop rates | Percentages are off the roll. One quiet "Drop rates" card stays in the field guide for the paid Boosted roll. | Owner, 24 December: "the default" |
| Guest report button | "Restart game" removed, not renamed "New run": a guest's next flight continues from its checkpoint, so "Fly again" is the true label. | Read in `server/abyss-guest.js` (`launch(g.progress, g.ship, action.fresh)`) |
| Hub ship redraw | The 32 ms throttle is removed outside Battery saver, ahead of B-1, because the owner's recording measured it as 30 fps. | Directive 3.1 and B-1 |
| Loading card | Dropped in M0 by holding the flight view until the planet reports `k9-loaded`, instead of waiting for M2's dive shot. The hold is a still frame for as long as the card used to show. | Directive M0: "where the card can already be dropped safely" |

## Directive V2.0 · M1 foundations (24 December 2026)

| Item | Decision | Why |
|---|---|---|
| Texture format for models (5.6) | WebP inside the GLB, not KTX2, until the CSP changes. The validator's `compression.textures` is `webp`; KTX2 files still pass. | The site's CSP forbids runtime WebAssembly and the Basis transcoder is WebAssembly (the same reason `orbit/src/keeper.ts` uses the JavaScript meshopt decoder). Allowing `wasm-unsafe-eval` is a production security setting and is the owner's to change. |
| Stage loader (5.2), first user | The planet page is opened out of sight when the planet begins its approach (`?warm=1`), builds and compiles its scene in time-sliced batches, and is entered with `k9-enter` when the landing is accepted. Declining removes it. | Every measured freeze at this seam was the planet starting on the thread the flight was still drawing on. |
| Where the warm-up's cost goes | Into the four-second approach, where the only motion is the planet growing (compositor-driven). It is judged as its own span, `play:approach`, and is a known debt until scene construction is sliced too. | Better a short hitch while nothing moves fast than a freeze and a loading card at the cut. |
| Frame-gate play budget | 34 ms, not 33. | Two display frames at 60 Hz are 33.3 ms. |
| Frame record length | Five minutes at 60 Hz, not 30 seconds. | A race or ground fight is longer than 30 seconds, and the gate judges whole spans. |
| Display and UI faces | Oxanium (display) and Inter (UI), both OFL 1.1, self-hosted and subset. | One voice across hub, flight, planet, race and report (section 4 point 4). |
| Faction hues (proposal) | The kit proposes jade for The Concord and magenta for The Dominion, because cyan is the player colour and violet is the epic rarity colour. The existing hues stay live until the owner chooses. | Section 5.4: each faction gets a hue used nowhere else. |
| Race length and the last 300 m (Q-6) | Built to the default: every race is the last 18.5 km of its route (50 to 60 s), and no item strikes inside the final 300 m. | The owner has not answered Q-6; section 10 says build the default and record it. |
| Race layout | The server picks one layout number per race and sends it; the page builds from it. Wing races share one. | A fixed order of hazards was learnable after two races (R4). |
| Rival pace by level | Nearly flat (`FIELD.perLevel` .006, top-speed rise 0). Difficulty comes from more and harder hazards and from rivals misjudging jumps less. | With the old slope an ordinary driver could not place at stage 10 once falls cost 2.5 s. Needs the owner's play to judge. |
| Flight rules v13: Solar Architect and Null Sovereign | A living Solar node halves the damage factor; the Sovereign is guarded every second attack rather than on a timed window. | The shared 40% / 150% armour rule had to coexist with their existing shields. Details in `FLIGHT_RULES_V13.md`. |
| Flight rules v13: stations | A boss takes its window on the far side of the field from the pilot and holds there. | Otherwise a parked ship wins. |
| Debrief route | The run keeps a capped list of planet visits and races (`state.trail`) in its stored state; no column was added. | H-2 asks for the route; `server/schema.sql` is append-only and needs no change for this. |
| Tripo export | Not worked around. No lower tier or other format was tried after the refusal. | The tool says to stop and ask; section 2.1 forbids buying a plan. W-58. |
