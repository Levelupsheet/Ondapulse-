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
