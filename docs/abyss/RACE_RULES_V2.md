# Wormhole race rules, version 2: contract for presentation

Directive V2.0 G-2, G-3, G-4. Source of truth: `quantum/src/sim.mjs` (60 ticks a second, re-run by
`server/wormhole.js` from the pilot's inputs) and `quantum/src/wormhole.mjs` (how a race is laid
out). `RACE_RULES` is `wormhole-race-v2`. Tests: `test/race-layout.test.js`,
`test/race-rules.test.js`, `test/wormhole.test.js`, `orbit/test/race-field.test.mjs`.

Everything below applies only to the game's wormhole race (`game.wormhole`). The standalone Quantum
SheeT page keeps its own rules.

## Start of a race

The server answers `raceStart` with `{sequence, rules, layout}`. `layout` is an unsigned 32-bit
number chosen for this race; the host passes it to the race page as `layout` in the address, and
the page builds the race with `rollingGrid(game, stage, layout)`. A wing race and a local run send
none and both sides use the stage's default layout. A page on other rules is refused with
`reason: 'race-rules'`, as before.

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

Rivals light their boost for the lip; at low levels they sometimes misjudge and fall.

## Boost, pace and the finish

| Rule | Value |
|---|---|
| Refill while not boosting | 6 a second (`BOOST.refill`; was 3) |
| Near miss: past a hazard by under 7 m, untouched | +12, event `near`, `near` is the time |
| Clean jump | +15 |
| Slipstream: 6 to 42 m behind a rival, within 5 m of its line | +5 a second while `draft` is true |
| Clean driving | `flow` rises from 0 to 1 over 10 s without a hit and raises top speed by up to 12%; any hit or wall scrape sets it to 0 |
| Final guard | No seeker, mine or EMP strikes a racer inside the last 300 m; the event carries `blocked: true, final: true` |

A race lasts 50 to 60 s for a driver in the pack.

## Events (`game.fx[]`, at most 16)

`{kind, by, to, s, x, t}` as before, plus `jump-clear`, `jump-fall`, `jump-reset` and `near` (with
`by` and `to` the racer's own index), and `final: true` on a strike refused by the final guard.

## What is drawn today, and what presentation still owes

First versions are in `quantum/src/art.js` and `drive.js`: boost chevrons on the charging strip, lit
lips, a dark gap with the black-hole lens over it, the arc of a cleared jump, a ship that tumbles
into the hole, the callout "JUMP · BOOST TO CLEAR", notices for a clean jump, a fall and a near
miss, an exit gate with a bright mouth behind it and "EXIT · n m", and after the line the race HUD
leaves and the ship flies on to the mouth. The track kit is a second procedural version (emitter
posts, an energy barrier, slender arches).

Owed (G-5, G-6, G-7): a real ramp and a visible drop under the gap, the spiral with the screen
pulled toward the hole, the slipstream and flow shown on the ship, a modelled track kit compared
side by side at race speed, the finish card over the exit shot in the game's display face, and the
single camera move from the far mouth up into the top-down field.
