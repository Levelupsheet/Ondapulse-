# Combat balance trials

The same simulation as the packaged client and authority ran 576 isolated stage starts. These trials compare input policies. They cannot estimate human success rates. Each cell counts clears across seeds 123 through 126. There are four starts per cell. Both pilots fire continuously and aim at the boss or first visible enemy. Tracking holds vertical position at 1090. Evading varies it sinusoidally by 60 units. Stop at a route choice, terminal state or 13,500 ticks.

The first 216 starts model progression. The remaining 360 hold level and gear constant. To repeat the second run in a disposable copy of `orbit/test/balance.mjs`, replace the array of three loadouts with `['red','green','blue','orange','purple'].map(color=>[color,8,1])`. Run both with Node from the Onda checkout.

| Cohort | Color | Level / gear | Input | 1 | 2 | 3 | 4 | 8 | 12 | 16 | 32 | 80 | Patches | Ammo pickups | Dry ticks |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| balance | red | 1 / 0 | track | 4 | 4 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 44 | 0 |
| balance | red | 1 / 0 | evade | 4 | 4 | 3 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 60 | 0 |
| balance | blue | 8 / 1 | track | 4 | 4 | 0 | 4 | 2 | 4 | 0 | 0 | 0 | 0 | 48 | 0 |
| balance | blue | 8 / 1 | evade | 4 | 4 | 4 | 4 | 1 | 4 | 0 | 0 | 0 | 3 | 54 | 0 |
| balance | purple | 18 / 3 | track | 4 | 4 | 1 | 4 | 4 | 4 | 4 | 4 | 0 | 1 | 30 | 0 |
| balance | purple | 18 / 3 | evade | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 2 | 36 | 0 |
| colors | red | 8 / 1 | track | 4 | 4 | 0 | 4 | 1 | 0 | 0 | 0 | 0 | 1 | 51 | 0 |
| colors | red | 8 / 1 | evade | 4 | 4 | 4 | 4 | 1 | 0 | 0 | 0 | 0 | 1 | 60 | 0 |
| colors | green | 8 / 1 | track | 4 | 4 | 0 | 4 | 1 | 0 | 0 | 0 | 0 | 1 | 52 | 0 |
| colors | green | 8 / 1 | evade | 4 | 4 | 4 | 4 | 1 | 0 | 0 | 0 | 0 | 3 | 65 | 0 |
| colors | blue | 8 / 1 | track | 4 | 4 | 0 | 4 | 2 | 4 | 0 | 0 | 0 | 0 | 48 | 0 |
| colors | blue | 8 / 1 | evade | 4 | 4 | 4 | 4 | 1 | 4 | 0 | 0 | 0 | 3 | 54 | 0 |
| colors | orange | 8 / 1 | track | 4 | 4 | 0 | 4 | 4 | 4 | 0 | 0 | 0 | 1 | 31 | 0 |
| colors | orange | 8 / 1 | evade | 4 | 4 | 4 | 4 | 3 | 4 | 0 | 0 | 0 | 0 | 36 | 0 |
| colors | purple | 8 / 1 | track | 4 | 4 | 1 | 4 | 4 | 4 | 0 | 0 | 0 | 1 | 30 | 0 |
| colors | purple | 8 / 1 | evade | 4 | 4 | 4 | 4 | 3 | 4 | 0 | 0 | 0 | 0 | 36 | 0 |

## Interpretation

The moving rare hull cleared all four stage-three runs where fixed tracking cleared none. At level eight with one module, Epic and SHEET cleared three of four stage-eight evasive runs versus one of four for Common, Uncommon and Rare. None cleared stage 16 at that level. The level-18 SHEET hull cleared all four stage-32 runs but none at 80. Revisit the transition around stages 8 and 12 with manually aimed pilots and more seeds. Short runs with identical inputs do not establish that the late game is fair.

Only six repairs were collected in the progression sweep and eleven in the equal-level sweep. Neither study recorded a dry tick. Explicit empty-ammo tests cover reserve recovery. Preserve supply, healing, XP and price settings while measuring collection-focused play.

## Second-cycle sweeps

Run `node orbit/test/wave-audit.mjs` on the current source pair. The earlier comparison ran the same harness before the new entry flag. The probe steers at enemies, pursues nearby repairs and ammo and samples up to 3,600 ticks per wave. It uses seeds 701–732 at stages 3, 8, 14, 22, 28, 50 and 80 with level-12 green and orange hulls and two modules. A stack means initial centres closer than 48 percent of the sum of widths. Exclude small fragments.

| Metric | Before | After |
|---|---:|---:|
| Arrivals | 15,132 | 15,132 |
| Stacked | 420 | 7 |
| Overlapping pilot on arrival | 0 | 0 |
| Peak concurrent hostiles on screen in simulation | 24 | 24 |
| Peak hostile projectiles | 64 | 64 |
| Active gravity samples | 365,634 | 365,625 |
| Repair pickups | 13 | 20 |
| Ammo pickups | 221 | 216 |
| Empty-ammo ticks | 0 | 0 |
| Total ticks | 573,956 | 573,979 |

This is a 98.3 percent reduction in initial stacks. The seven residual cases are retained for future review. Lane changes affect later aiming and pickups even with the same seeds. Keep current healing and supply rates until manual play confirms a need. Three separate level-eight hulls completed twelve missions and kept independent progression in [the roster test](REPLAY.md).

## Stage yield review

Run `node orbit/test/stage-yields.mjs` from the web repository. The four stage starts used five colors of frame one, levels 1, 8 and 18 with 0, 1 and 3 modules, seeds 123–130 and target sampling every tick or every 12 ticks. Each case starts with 9,000 synthetic shards, three previous repairs and a purchased 30-shard warp. Pilots track the front target, hold fire and take their warp after both boss drops. The trial uses the ordinary simulation, settlement, XP, damage and repair functions, with no production connection. Each scenario starts fresh to avoid attributing an earlier failure to a later stage.

Each row covers 80 attempts. Secured is the median on successful extractions only. Repair and net medians include losses, with zero repair cost for undamaged hulls. Net includes the warp and full repair after the attempt. Patches and ammo are pickup counts across all attempts.

| Stage | Level / modules | Cleared | Secured | Repair | Net | Patches | Ammo |
|---|---|---:|---:|---:|---:|---:|---:|
| 4 | 1 / 0 | 80 | 101.0 | 0.0 | 63.0 | 0 | 167 |
| 4 | 8 / 1 | 80 | 93.0 | 0.0 | 51.5 | 0 | 105 |
| 4 | 18 / 3 | 80 | 93.0 | 0.0 | 59.0 | 0 | 67 |
| 8 | 1 / 0 | 0 | — | 93.0 | -123.0 | 0 | 59 |
| 8 | 8 / 1 | 22 | 1083.0 | 171.5 | -126.0 | 5 | 152 |
| 8 | 18 / 3 | 74 | 1047.0 | 179.0 | 762.5 | 8 | 179 |
| 12 | 1 / 0 | 0 | — | 93.0 | -123.0 | 5 | 40 |
| 12 | 8 / 1 | 47 | 412 | 110.5 | 183.5 | 0 | 196 |
| 12 | 18 / 3 | 80 | 364.0 | 98.0 | 227.5 | 0 | 113 |
| 16 | 1 / 0 | 0 | — | 93.0 | -123.0 | 0 | 2 |
| 16 | 8 / 1 | 0 | — | 174.0 | -204.0 | 1 | 36 |
| 16 | 18 / 3 | 65 | 2203 | 244.0 | 1730.5 | 6 | 281 |

In 960 runs the game settled 528 extractions and 432 deaths. None ended by timeout. Each extracted ship had two boss shards. Each death left unsecured cargo out of the bank. Damage, repair count, checkpoint and XP assertions passed. These two auto-aim policies experienced zero empty-ammo ticks. They cannot replace human miss rates or deliberate collection. At one-tick aim, 260 of 480 succeeded. At 12 ticks, 268 of 480 succeeded. Shorter sample intervals offered no consistent advantage.

The level-8 group with one module cleared 22 of 80 at stage eight and 47 of 80 at twelve. The level-18 loadout cleared 74 and 80. Stage eight has a gravity field, 890-point quota and dense traffic. Stage twelve uses the old Prism template with a sparse wave and 195-point target. Enemy classes and ordinary drop counts vary. Each ordinary pickup is worth the stage number up to 14. The higher-level group’s median successful cargo was 93 at stage four and 1,047 at eight. Boss pickups alone cannot explain the difference. Existing cache rewards, SP prices, shard multipliers and repair formulas are unchanged.

The next tuning test should separate gravity exposure, target selection and ship power at stages seven through twelve with manual pilots. Preserve risk and variation. Do not infer a price change or a desired human clear rate from these synthetic totals.
