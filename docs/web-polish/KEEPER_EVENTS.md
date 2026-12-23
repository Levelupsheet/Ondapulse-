# Relay Keeper · state and event contract

23 December 2026 · Claude · web directive V1.8 section 3. Source of truth: `server/expedition-sim.js`
(`KEEPER`, `enemyTurn`, `attack`). Pinned by `test/keeper-cycle.test.js`. Kestrel IX only; the Frost Marshal
and the Pyre Matriarch are unchanged and carry none of the new fields.

Units: ticks at 30 Hz (`HZ`), metres on the deck (`x`, `z`), whole hit points. The renderer reads the
expedition snapshot only. Nothing here may be predicted or timed by the frame rate.

## What changed in play

| | Before | Now |
|---|---|---|
| Attacks | One: a 2.6 m circle on the pilot | A fixed cycle: slam, slam, lance, vent |
| Counterplay | Any movement cleared it | A slam is cleared in any direction; a lance is cleared only sideways |
| Recovery window | None | The Keeper vents after every lance: no attack, no movement, 1.5 times damage taken |
| Health, stage 1 | 550 | 990 (`KEEPER.hp` 1.8); still rises 9 % a stage to +80 % |
| Fight length, stage 1, scripted pilot | 16.9 s | 26.5 s |

## State on the Keeper (`enemies[]`, `type:'keeper'`)

| Field | Meaning |
|---|---|
| `warn` | `null`, or `{at, areas, kind}`. `at` is the release tick. `areas` are circles `{x,z,r}`: the true danger radius, at most four. They never move after the warning starts. |
| `warn.kind` | `'slam'` or `'lance'`. Absent on other planets' bosses. |
| `warn.at - tick` | Ticks to release. Always 31 at the start (`KEEPER.lead`). |
| `open` | Tick until which the Keeper is venting. Venting while `open > tick`. Absent or 0 otherwise. |
| `n` | Attacks released so far. The next kind is `KEEPER.cycle[n % 3]`. |
| `phase` | 1, then 2 at half health. Entering phase 2 cancels a warning and a vent and calls two guards. |
| `next` | First tick a new warning may start. 27 ticks after a phase 1 release, 14 in phase 2, the vent length after a lance. |

- **Slam.** One circle, radius 2.6, centred where the pilot stood when the warning began. In phase 2 it adds
  the two flank circles (radius 2.25) and, if the pilot is over 3.5 m away, a 3.2 m circle on the Keeper.
- **Lance.** Four circles, radius 1.8, on the line from the Keeper through the pilot: 3.2 m short of the pilot,
  on the pilot, and 3.2 m and 6.4 m beyond. The Keeper should turn to face that line as the warning starts.
- **Vent.** 54 ticks in phase 1, 42 in phase 2. This is the moment to show the iris open and unguarded.

## Events (`events[]`, each `{id,kind,x,z,radius,start,end}`)

| Kind | When | Notes |
|---|---|---|
| `impact` | On the release tick, one per area | New: `hit:true` on every impact of a release that damaged a pilot. No `hit` field means the release missed. Use it to give a miss different feedback from a hit. |
| `vent` | On the release tick of a lance | New. Radius 2 on the Keeper, lasts the whole vent (`end` equals the Keeper's `open`). An unknown kind currently draws as the default cyan ring. |
| `shift` | Phase 2 begins; Keeper defeated | Unchanged. |

Damage to a pilot is 24 a release, with the existing 13 ticks of immunity after any hit, so overlapping
circles never hit twice. Two pilots: each is tested against the same circles; `hit` is set if either was hurt.

## Measured on the rules (`orbit/test/keeper-trace.mjs`, stage 1, scout)

| Pilot | Result | Fight | Releases that hit |
|---|---|---|---|
| Stands still | Fails | n/a | all |
| Backs straight away from every warning | Wins, 90 of 120 HP | 28.3 s | 4 of 12 (the lances) |
| Steps sideways | Wins, 120 of 120 HP | 26.5 s | 0 of 12 |
| Two pilots, both step sideways | Wins | shorter | 0 |

Browser check, real GPU, 1600 × 900, stage 4 planet: both kinds in both phases, both vents, kill and
extraction captured with no page error (`evidence/v18/keeper-capture-log.txt`, `keeper-lance-warning.jpg`,
`keeper-vent.jpg`).

## For Codex

1. Lance: turn the body to the line when the warning starts (reference R03, 5.60 to 7.50 s). The four circles
   already draw; a single lane graphic between them would read better than four rings.
2. Vent: iris open, stabilizers down, a clear "exposed" label in the threat readout while `open > tick`.
   Today it is only the default ring. The player cannot yet tell that damage is higher.
3. Miss and hit: branch the release effect on `hit` (reference R04, 0.40 to 1.10 s and 24.40 s).
