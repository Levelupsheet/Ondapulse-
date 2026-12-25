# Wormhole race rules, versions 2 and 3: contract for presentation

Directive V2.0 G-2, G-3, G-4. Source of truth: `quantum/src/sim.mjs` (60 ticks a second, re-run by
`server/wormhole.js` from the pilot's inputs) and `quantum/src/wormhole.mjs` (how a race is laid
out). `RACE_RULES` is `wormhole-race-v3`: version 2 with the rival field retuned (issue W-61), see
[Version 3](#version-3-the-rival-field-issue-w-61) for what changed. Everything else on this page
is as version 2 had it. Tests: `test/race-layout.test.js`, `test/race-rules.test.js`,
`test/wormhole.test.js`, `orbit/test/race-field.test.mjs`.

Everything below applies only to the game's wormhole race (`game.wormhole`). The standalone Quantum
SheeT page keeps its own rules.

## Start of a race

The server answers `raceStart` with `{sequence, rules, layout}`. `layout` is an unsigned 32-bit
number chosen for this race; the host passes it to the race page as `layout` in the address, and
the page builds the race with `rollingGrid(game, stage, layout)`. A wing race and a local run send
none and both sides use the stage's default layout. A page on other rules (version 2 included,
and a page from before the tag) is refused with `reason: 'race-rules'` and "The game was updated.
Reload to race this wormhole.", as before.

## Layout (`game.c`)

| Field | Meaning |
|---|---|
| `start` | Metres along the lap where the race begins. The race is the last 18.5 km of the route (`LAYOUT.distance`), so every route takes about the same time and ends at the exit, `length` |
| `zones[20]` | Twenty gates spread evenly over the race, in order. `kind` is `pad`, `gate`, `heal`, or a hazard: `well`, `jumpwell`, `meteor`, `beam` |
| `items[18]` | Pods, spread over the race; none on a jump-well's approach or over its gap |

Hazards are placed from the layout: three to five black holes a race of which one to three are
jump-wells (more as stages rise: `LAYOUT.holes`, `LAYOUT.jumps`), two meteors or beams, none in
the first 12% or the last 8% of the race, at least 8% of the race between two of them. An ordinary
black hole (`well`) sits to one side (`x` is ±half the half-width) and is survivable by steering. A
jump-well spans the track (`x: 0`, `b` the half-width) on the straightest places of the route.

## A jump-well

Numbers are the frozen table `JUMP`.

1. From 400 m out (`JUMP.warn`) it is called out. Between 400 m and 60 m the deck is a charging
   strip: boost refills fast and a jammed drive is cleared, so nobody reaches the lip without the
   means to clear it.
2. At the lip (`zone.s`): a racer who is boosting (`fire`), or is above 1.2 times its hull's top
   speed, clears it. `jump` is the tick it lands, `air` the time in the air (1.5 s), `cleared`
   counts them. Event `jump-clear`. It keeps a little speed and gains boost.
3. Any other racer falls: `fall` is `{at, until, to, x}` for 1.25 s (0.55 s with an Aegis running),
   speed 0, position held at the lip. Event `jump-fall`. Nothing can strike it. At `until` it is
   set down at rest at `to` (160 m past the lip) in the centre with one second of immunity and a
   short launch. Event `jump-reset`; `falls` counts them. A fall costs about 2.5 s.

Rivals light their boost for the lip; at low levels they often misjudge and fall (version 3: about
one rival in four on the first stage, none from stage 8).

## Boost, pace and the finish

| Rule | Value |
|---|---|
| Refill while not boosting | 6 a second (`BOOST.refill`; was 3) |
| Near miss: past a hazard by under 7 m, untouched | +12, event `near`, `near` is the time |
| Clean jump | +15 |
| Slipstream: 6 to 42 m behind a rival, within 5 m of its line | +5 a second while `draft` is true |
| Clean driving | `flow` rises from 0 to 1 over 10 s without a hit and raises top speed by up to 12%; any hit or wall scrape sets it to 0 |
| Final guard | No seeker, mine or EMP strikes a racer inside the last 300 m; the event carries `blocked: true, final: true` |

A race lasts 50 to 60 s for a pilot who uses boost on the straights at all (measured in version 3:
a mean of 56 s for the competent model, 48 to 50 s for the two that burn boost freely). A pilot who
boosts only at the jump-wells takes about 62 s, as in version 2: the pilot's ship is unchanged.

## Events (`game.fx[]`, at most 16)

`{kind, by, to, s, x, t}` as before, plus `jump-clear`, `jump-fall`, `jump-reset` and `near` (with
`by` and `to` the racer's own index), and `final: true` on a strike refused by the final guard.

## Version 3: the rival field (issue W-61)

Only the rivals changed. The pilot's ship, the boost economy, the items, the hazards, the layout,
the final guard and what a place is worth are version 2's. There is no catch-up: a rival's pace
never looks at where the pilot is. There are no rules for one platform.

**What was wrong** (measured, 24 layouts a stage, stages 2 to 13, `F:\SheeTyWeb\qa\v29\balance`):
the field had no stage curve (the front rival finished in 55 to 57 s at every stage), and a pilot's
result was decided by one habit. Any pilot who burned boost on the straights won 89 to 99% of
races at every stage; one who boosted only at the jump-wells won none, however clean the line.

**What changed.** All in `quantum/src/sim.mjs`.

| Constant | Version 2 | Version 3 | Why |
|---|---|---|---|
| `RACE_RULES` | `wormhole-race-v2` | `wormhole-race-v3` | The server refuses a page on other rules |
| `FIELD.gas`, `FIELD.perLevel`, `FIELD.ease`, `FIELD.top` | throttle `.915 + .006 x level`, less `[0, .03, .11, .24, .36]` by seat; top speed `x .943` for every rival at every level | removed; replaced by `FIELD.pace` and a throttle of `.985` (`FIELD.gas`) | The old form gave every level the same field. Pace is now one table, by seat and level, applied to top speed |
| `FIELD.levels` | none | `[1.7, 2.08, 2.84, 3.6, 5]` (stages 2, 3, 5, 7, 11 and on) | The levels the rows below belong to; a straight line between rows |
| `FIELD.pace` (share of the hull's top speed, seats front to back) | about `.905, .889, .849, .782, .721` at the first level and one hundredth more at the last | `[.855, .84, .82, .79, .765]`, `[.865, .845, .82, .79, .765]`, `[.885, .86, .805, .78, .76]`, `[.885, .86, .80, .775, .755]`, `[.885, .86, .84, .79, .755]` | First stages: a slower front, so the first two races can be won by boosting at the jump. Third seat slower in the middle stages (a jump-only pilot makes the podium) and quicker late (that pilot is fourth). Back markers quicker than before, so a pilot who does not steer is last |
| `FIELD.boost` | a rival boosts on a straight while `sin > .26 - .08 x level` | `[.74, .176]`: while `sin > .74 - .176 x level` | Rivals of the first stages boost on a straight for about a third of the time, those of the last for a little over half (as version 2's did at its top level) |
| `FIELD.ace` | none | `{seat: 1, chance: [0, 0, .25, .45, .65], pace: [.9, .9, .95, .97, 1]}` | In some races the rival in seat 1 (car 2) is an ace and runs at `ace.pace`. Which races is settled by the layout number alone (`rivalAce(game)`), so page and server agree. None on the first two stages; about two races in three from stage 11, where the ace has the pilot's own top speed (never more). This is what makes the late stages harder for a fast pilot without shutting a slower one out: a race without an ace is still there to be won |
| `JUMP.miss` | `[.24, .07]` | `[.5, .13]` | A rival misjudges a jump-well with chance `.5 - .13 x level`: 28% on the first stage, 23% on the second, none from stage 8 (version 2: 12%, 9%, none from stage 7). The first races show what the jump costs, and reward the pilot who clears it |
| `FIELD.lift` | `[.34, .5, .1]` | unchanged | |

New exports: `rivalPace(game, car)` (the factor) and `rivalAce(game)` (whether this race has one).
Presentation may read `rivalAce` to announce an ace; nothing draws it today.

Not changed, and why: no rubber-banding (none was tried: `orbit/test/race-field.test.mjs` asserts a fixed pace for the
stage, and the ace does the work without it); the item in a pod (it is drawn on the track
before it is taken, so it cannot depend on who takes it; the back third of the field still gets
the overcharge); `rivalLevel` (the stage curve is in the table).

**Measured** (scripted pilots, models not people; 24 layouts a stage; win share, version 2 to 3):

| Pilot | Stages 2 to 3 | Stages 4 to 7 | Stages 8 to 13 |
|---|---|---|---|
| Throttle only, no steering | 0% to 0%, last in 40% to 75% | 0% to 0%, last in 68% to 98% | 0% to 0%, last in 79% to 99% |
| Boost at the jump-wells only, middling line, no items | 0% to 44% (podium 52% to 96%) | 0% to 0% (podium 25% to 59%) | 0% to 0% (mean place 3.7 to 3.5) |
| Clean line, jumps, items, some boost on the straights | 54% to 94% | 50% to 60% | 41% to 33% (no stage under 5 of 24) |
| Middling line, boost whenever there is any, no items | 98% to 100% | 82% to 80% | 91% to 60% |
| Expert | 100% to 100% | 98% to 96% | 100% to 83% |

Known limits. A pilot who burns boost on every straight still wins most races late (60%), because
that habit is worth about ten seconds and `orbit/test/race-field.test.mjs` requires the repo's
"ordinary" model (57 to 58 s) to keep winning at stage 10; the two cannot both be had by tuning
rivals. The first two stages are slower for the field than 60 s (front rival about 61 s), since a
jump-only pilot takes 62 s and can only win a race whose leader is slower. The middle of the field
(its third and fourth finishers) now comes home in 60 to 66 s at every stage, against 57 to 62 s in
version 2: the third seat was slowed so that a jump-only pilot can reach the podium. The pilot's
own race is as long as it was. Results differ by circuit: Pulsar Reactor is three to four seconds
quicker for everyone.

## What is drawn today, and what presentation still owes

First versions are in `quantum/src/art.js` and `drive.js`: boost chevrons on the charging strip, lit
lips, a dark gap with the black-hole lens over it, the arc of a cleared jump, a ship that tumbles
into the hole, a ramp up to each jump-well's lip, a visible drop (the shaft) under the gap and the
spiral fall into it (commit 8db3c5b), the callout "JUMP · BOOST TO CLEAR", notices for a clean
jump, a fall and a near miss, an exit gate with a bright mouth behind it and "EXIT · n m", and after the line the race HUD
leaves and the ship flies on to the mouth. The track kit is a second procedural version (emitter
posts, an energy barrier, slender arches).

Owed (G-5, G-6, G-7): the slipstream and flow shown on the ship, a modelled track kit compared
side by side at race speed, the finish card over the exit shot in the game's display face, and the
single camera move from the far mouth up into the top-down field.
