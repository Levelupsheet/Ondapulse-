# Flight rules v13

`RULES_VERSION = 'abyss-fixed-step-v13'` (was `abyss-fixed-step-v12`). One bump for directive V2.0 package D:
D-2 (clock), D-3 (intro length only), D-4 (boss rules and sheets), D-5 (auto shield), D-7 (wormhole gate).

The rules live in two byte-identical files, `SheeT/src/abyss-simulation.js` and
`Ondapulse/server/abyss-simulation.js`. `abyss-loadout.js`, the only file they import, is unchanged.
Units below: ticks are 1/60 s; positions are pixels in the 720 x 1280 field; every hull moves 10 px a tick on each axis.

## 1. What changed, old to new

### Clock (D-2), exported as `CLOCK`

| | v12 | v13 | Field |
|---|---|---|---|
| Flight starts with | 150 s | 80 s | `CLOCK.start` |
| A new stage tops the clock up to at least | 150 s | 70 s | `CLOCK.stage` |
| Guardian arrival guarantees | 65 s | 45 s | `CLOCK.guardian` |
| Major arrival guarantees | 95 s | 75 s | `CLOCK.major` |
| Boss cleared | +30 s (classic bosses); nothing in the encounter loop | +15 s, both | `CLOCK.boss` |
| Stage cleared on quota, no encounter loop | +15 s | +10 s | `CLOCK.quota` |
| Chrono Core | +25 s, at most three a stage | +12 s, at most two a stage | `CLOCK.core`, `CLOCK.cores` |
| Cap | 999 s | 180 s | `CLOCK.cap` |

Frozen periods are unchanged: the clock does not run in a boss intro, the finish after a boss, the recovery
before a major, or the landing choice.

Decision to note: in v12 the encounter loop gave no time for a guardian or major. The table's "boss cleared
+15 s" is now applied there too. The classic campaign uses the same `CLOCK` values (its boss damage and
phases are untouched, see section 6).

### Boss intro (D-3)

| | v12 | v13 |
|---|---|---|
| Guardian intro (`encounter.phase === 'intro'`) | 60 ticks | 144 ticks (`BOSS_RULES.intro`) |
| Major: finish, then intro (`phase === 'recovery'`) | 120 + 180 ticks | 120 + 192 ticks (`BOSS_RULES.majorIntro`) |

New field `encounter.introFrom` (tick): where the intro's own count starts. For a guardian it is the tick
the quota was met; for a major it equals `encounter.finishUntil`. The boss object does not exist until
`encounter.until`; the presentation stages the entrance from `introFrom` to `until`.

### Boss damage and pacing (D-4), exported as `BOSS_RULES`

| | v12 | v13 |
|---|---|---|
| Damage outside the exposed window | 100% (36% during a warning for Veil, Solar, Void) | 40% (`armour`) |
| Damage inside the window | 135% | 150% (`exposed`) |
| Solar Architect with a node alive | 54%, replacing the others | a further x0.5 on whichever applies: 20% closed, 75% open (`shielded`) |
| Null Sovereign guarded | 57% | 40% x 0.57 = 22.8%, and never exposed (`guard`) |
| Phase thresholds | thirds | 67% and 34% (`thresholds`); classic bosses keep thirds |
| Stagger at a threshold | none | 60 ticks: no attack, boss holds still and is exposed (`stagger`) |
| Supply at a threshold | none | one `repair` pickup for each pilot, dropped under the boss (`supply`) |
| Under 34% | faster by phase scaling only | gap between attacks x0.8 (`haste`) |
| Enrage | none | 60 s after a guardian arrives, 90 s for a major: gap x0.8 again (25% faster) and it crosses 25% faster. Warning lengths are never shortened, and the gap has a floor of 36 ticks (`minimumGap`) |
| A broken part opens the boss | 105 ticks | 105 ticks (`breakOpen`), unchanged |

How the two older rules combine with armour (decided here):

- **Solar Architect nodes.** A living node halves damage on top of armour or exposure. Breaking a node opens
  the boss for 105 ticks as before. Both nodes are restored once, at 67%.
- **Null Sovereign guard.** The Sovereign has no timed window. It is guarded on every second attack and
  exposed (150%) the rest of the time. Guarded it takes 22.8%. From 67% two void anchors stand at the field's
  edges during each guard; breaking both ends that guard at once and opens the boss.

### Boss health and movement

Base values in `SENTINELS` (health before the unchanged stage and tier formula in `encounterAt`):

| Boss | hp v12 | hp v13 | speed v12 | speed v13 | rest after window v12 | v13 (`cool`) | Health at first meeting |
|---|---|---|---|---|---|---|---|
| Violet Interceptor | 34 | 80 | 3.3 | 4.2 | 96 | 36 | 149 (stage 1) |
| Drone Foundry | 44 | 80 | 1.9 | 3.2 | 119 | 40 | 153 (stage 2) |
| Cinder Guardian | 52 | 70 | 1.5 | 4.0 | 110 | 36 | 138 (stage 3) |
| Veil Hunter | 45 | 80 | 3.4 | 4.4 | 95 | 32 | 160 (stage 4) |
| Graviton Warden | 152 | 219 | 1.8 | 2.8 | (own) | 40 | 335 (stage 4) |
| Rift Leviathan | 243 | 203 | 2.3 | 2.3 | 145 | 44 | 311 (stage 8) |
| Solar Architect | 358 | 187 | 2.1 | 3.0 | 112 | 40 | 286 (stage 12) |
| Null Sovereign | 440 | 150 | 2.55 | 4.0 | 99 | 36 | 230 (stage 16) |

The later majors have less health than in v12 because 60% of shots now meet armour or a guard; the times in
section 4 are what was tuned.

**Stations.** New in v13 and the reason a parked ship cannot win: when a boss locks its attack it picks the
station on the far side of the pilot (boss centre at x = 180 or 540; 360 is used by the Veil Hunter's
decoys) and crosses to it during the warning. It then holds that place through its exposed window. The
Interceptor and the Veil Hunter (`strafe: true`) keep crossing while they fire. The Leviathan blinks to its
station instead of crossing. In a wing the lead pilot's position decides the station.

### Auto shield (D-5)

| | v12 | v13 |
|---|---|---|
| Stored charge | spent only by `use: 'charger'` | spent by the rules at or below half hull (`hp * 2 <= maxHP`) |
| Cooldown | none | 1200 ticks (`SHIELD_COOLDOWN`) from the tick a shield ends, whether it was broken or ran out, and whether it came from a charge or a pickup |
| `use: 'charger'` | fires a charge | still accepted: fires a charge early, at any hull, under the same conditions and cooldown |

A charge fires when all of these hold: a charge is stored; no shield is running; `tick >= shieldReady`; the
ship is not invulnerable (`invincible`); it is not leaving (`extract`); the encounter is not in `intro`,
`recovery` or `choice`. The check runs right after a hit lands (so the hit to half is taken in full and the
shield is up for the next one) and once every tick (so a charge that becomes usable while the hull is
already low fires on that tick). The shield itself is unchanged: 12 s or two hits. Each ship in a wing has
its own `chargers`, `shieldReady` and `shieldUp`.

Note: no rule in the simulation adds a charge during a flight today (charges are loaded at launch). "Fires
on pickup when already low" is therefore covered by the every-tick check and tested by adding a charge to
the state.

### Wormhole gate (D-7)

| | v12 | v13 |
|---|---|---|
| Path | enters above the field (y = -124) and falls the whole height in 6 s | opens at x = 360 +/- 205 (far side from the pilot), centre y from 640 to 770 over its life, radius 89: always inside y 551 to 859 (`GATE_BAND`) |
| Count | 360 ticks from the offer | 60 ticks opening (`GATE_OPENING`), then 360 ticks (`GATE_DURATION`) |
| While opening | - | visible, not counting, cannot be entered; a ship already in the mouth is taken on the tick it opens |

`encounter.wormholeUntil` is now offer tick + 420. Gates saved by an older encounter (`gateY`, or no
`gateBand`) keep their old geometry inside the function, though a v12 run cannot continue anyway (section 7).

## 2. New state and events

All additions; no existing field was renamed or removed. "Public" means it is in `publicState()`.

### Player and flight

| Field | Type, unit | Lifetime |
|---|---|---|
| `shieldReady` (public) | tick; 0 if no shield has ended yet | Set when a shield ends to end tick + 1200. A charge can fire when `tick >= shieldReady`. HUD ring: `(shieldReady - tick) / 1200` |
| `shieldUp` (public, absent until the first) | `{seq, auto, tick}`; `seq` counts from 1; `auto` false for a manual trigger | Replaced each time a stored charge fires. An event: react when `seq` changes |
| `gate` (public, only while a gate exists) | `{x, y, radius, opening, opensIn}`; `opensIn` in ticks | From the offer to the gate's end (420 ticks). `opening` is true for the first 60. Same object `wormholeGate()` returns |
| `encounter.introFrom` | tick | See D-3 above |
| `encounter.gateBand` | 1 | Marks a v13 gate |
| `supplied` | id of the last stagger this pilot was supplied for | internal |

### Boss (`publicState().boss`, encounter loop only)

| Field | Type, unit | Lifetime and meaning |
|---|---|---|
| `open` | boolean | Now means exposed: taking 150% (75% with a Solar node alive). False while guarded or cloaked |
| `openUntil` | tick | End of the current timed window (not used by the Sovereign) |
| `guarded` | boolean | Sovereign only: taking 22.8% |
| `cloaked` | boolean | Veil Hunter during its lance warnings: shots pass through it, missiles ignore it |
| `stagger` | `{id, phase, at, until}` or null | Set at 67% and 34% and kept afterwards; `until - at` = 60 |
| `staggered` | boolean | `tick < stagger.until` |
| `enrageAt`, `enraged` | tick, boolean | Arrival + 3600 (guardian) or + 5400 (major) |
| `act` | `{mode, start, end, ...}` or null | The lasting part of a move: `dash`, `molten`, `collapse`, `eclipse`. `warning` is null while it runs, except the eclipse's own marks |
| `rings` | array of `{x, y, at, gapX, gap, speed}` | Each lives 92 ticks. Radius = 132 + (tick - at) x `speed` (10); it hurts within 24 of that radius unless the ship's centre is within `gap` (79) of column `gapX` |
| `hazards` | array of `{kind, x, y, width, height, from, until, safe?}` | Rectangle that hurts a ship whose centre is inside it from `from` to `until`. With `safe` (array of rectangles) it hurts everywhere except inside them. Kinds: `sweep`, `flare`, `burn`. Present from the start of the warning, so it can be drawn as a telegraph before `from` |
| `decoys` | array of `{x, y, width, height}` or null | Veil Hunter under 34%: two false images, from the decoy move's second volley until the next attack begins |
| `rifts` | array of two `{x, y, radius}` or absent | Leviathan under 34%, permanent: (180, 600) and (540, 600), radius 58 |
| `zone` | `{x, y, width, height}` or absent | Sovereign, always: 130 x 90 at y 560, erases player shots, swings +/-70 around the boss's centre |
| `dark` | `{from, until, radius}` or null | Sovereign's eclipse: 180 ticks; `radius` 230 is the lit circle the presentation should leave around the ship. The rules do not hide anything |
| `repair` | `{part, from, at}` or null | Foundry under 34%: index into `nodes` of the door being repaired and the tick it completes |
| `nodes[]` | adds `part`, `side`, `max` | `part` is one of `door`, `stabiliser`, `debris`, `tail`, `node`, `mirror`, `anchor`. All are 46 x 46 and take player shots. `hp` 0 means broken |
| `warning` | existing shape plus optional fields | `at` (fire tick), `pulse`, `pulses`, `every`, `lanes` as before. New, by move: `band {y, height}` and `dir`, `from`, `to`, `start` (dash); `gaps [x, x]` and `tail`, `tailed` (rings); `safe` (flare); `feint` 1 or 2; `fired`; `exposure` |

New `warning.mode` and `act.mode` values: `pass`, `feint`, `dash`, `bays`, `vee`, `suicide`, `rings`,
`molten`, `twin`, `decoy`, `collapse`, `sweep`, `flare`, `eclipse`, `barrage`. The v12 modes (`fan`, `swarm`,
`ring`, `lance`, `well`, `rift`, `solar`, `void`) still occur.

### Other entities

| Field | Where | Meaning |
|---|---|---|
| `kind: 'ember'`, `until` | enemy bullet | Stationary, 30 x 54, left by the Interceptor's dash; removed at tick `until` (60 ticks) |
| `kind: 'molten'` | enemy bullet | A bolt of the Cinder Guardian's molten streams |
| `blink: true` | enemy | A Foundry suicide drone (role `diver`); draw it flashing |

## 3. Boss sheets as implemented (`SENTINEL_SHEETS`)

Each sheet gives `warning` and `exposure` in ticks, `moves` for the three phases (the move a phase adds
comes first in its list; the boss cycles through the list), and `parts`. Every move begins with a warning of
at least 44 ticks, in which a hull can cross 440 px; bosses that cross to a station extend the warning until
they arrive. After a move the boss is exposed for `exposure` ticks, then rests `cool` ticks.

| Boss | Base move | Adds at 67% | Adds at 34% |
|---|---|---|---|
| Violet Interceptor (44 / 110) | `pass`: three aimed volleys while strafing to the far station; the last is a five-bolt fan | `feint`: starts a pass one way, cuts back to the other station, locks again and fires a fan 40 ticks later | `dash`: 54-tick warning with the row marked (`warning.band`), then crosses the field along the pilot's row in 36 ticks leaving embers for 60 ticks; its body hurts. Exposed 150 ticks while it climbs back |
| Drone Foundry (44 / 120) | `bays`: each live bay door launches a drone pair, then two aimed volleys. Two `door` parts (14 hp): a broken door stops its bay and opens the boss | `vee`: five drones enter from the top in a V centred on the pilot's column | `suicide`: three blinking divers from the boss. Once, on entering this phase, the more damaged door is repaired after 180 ticks (`boss.repair`) |
| Cinder Guardian (50 / 100) | `ring`: a ring with its gap under the boss, then an aimed bolt | `rings`: two rings 44 ticks apart with gaps 190 px apart (`warning.gaps`), window opens 84 ticks after the second, lasts 140 | `molten`: two streams of bolts bracket the ship where it was at the start and sway for 150 ticks; the safe place moves with the sway |
| Veil Hunter (50 / 100) | `lance`: cloaks, three marked columns in turn, each locked on the pilot | `twin`: two columns 44 ticks apart, the second locked when the first fires | `decoy`: one column, then three images on the three stations of which one is real; after 40 ticks only the real one fires a three-bolt fan and is the one exposed |
| Graviton Warden (50 / 100) | `well` (marked lanes that hurt and lift) and `ring`. Three `stabiliser` parts (10 hp): each broken one removes a fifth of the well's pull and clock drain and opens the boss | Four `debris` parts (8 hp) orbit at radius 190 and block shots; one returns after each attack. The well marks two lanes | `collapse`: 60-tick warning, then 120 ticks of pull at no less than 4.2 px a tick (a hull moves 10), ending in a ring |
| Rift Leviathan (50 / 100) | `rift`: blinks to its station, spokes and one marked column twice, then an echo burst from its tail. One `tail` part (16 hp): breaking it opens the boss and removes the sweep | `sweep`: 56-tick warning, then the pilot's half of the field hurts for 24 ticks (`hazards` kind `sweep`). `rift` gains a second column and two drones | Two rifts appear (`boss.rifts`): a player shot entering one leaves from the other. Shots fired up the far rift's column reach the boss |
| Solar Architect (50 / 100) | `solar`: spokes and two mirrored beams, then a beam on the pilot's locked column. Two `node` parts (12 hp) halve damage while either lives | Nodes restored; two `mirror` parts (8 hp) at x 80 and 640, y 470: each live mirror adds a beam down its own column | `flare`: 96-tick warning showing two shadow pockets (`warning.safe`); the whole field hurts for one tick except inside them; 50 ticks later the pockets themselves burn for 120 ticks. Exposed 150 |
| Null Sovereign (50 / -) | `void`: spokes and two columns, with a sideways push. Guarded every second attack. The void zone under it erases shots | Two `anchor` parts (12 hp) at the field's edges during each guard; breaking both ends the guard | `eclipse`: 60-tick warning, 180 ticks dark with two marked volleys, then a barrage of three and two columns that makes the pilot shift twice. Exposed 150 |

### Simplifications, stated exactly

- **Parts are nodes.** Bay doors, stabilisers, debris, the tail tip, mirrors and anchors are all 46 x 46
  entries in `boss.nodes`, like the Architect's nodes. Debris and mirror "drones" do not move on their own or
  shoot; they are not in `enemies`.
- **Graviton Warden.** The well pulls the ship and drains the clock as before; it does not bend shots.
- **Rift Leviathan.** Rifts teleport player shots only, not enemy shots or the ship. "Blinks between rifts"
  is the boss jumping to its station; it does not travel through the rift discs.
- **Cinder Guardian.** The molten sweep is two swaying streams of ordinary bolts, not a continuous beam.
- **Drone Foundry.** The repair happens once, cannot be interrupted, and is a state field rather than a
  repair drone.
- **Veil Hunter.** Decoys are positions in state. They cannot be shot and do not fire; shots at them are
  simply misses.
- **Null Sovereign.** The darkness is presentation only (`boss.dark`); the rules hide nothing. The void zone
  blocks blaster shots; the laser beam and missiles are not blocked.
- **Solar Architect.** Mirrors add beams down their own columns; beams are not reflected at angles.
- **Supply drop.** One `repair` pickup at each threshold, for each pilot (the existing pickup: a tenth of the hull, at least 2; its 20 s patch lockout is cleared for this drop).
- **Enrage** shortens the rest between attacks and speeds the crossing. It adds no new move.
- Tier 2 and later (`aux` moves from stage 17) keep the v12 mechanism: every third attack is the auxiliary
  move, now under the new armour and station rules. Not tuned or pilot-tested beyond tier 1.

## 4. Scripted pilots

Pilots drive the public step function (`test/flight-pilots.js`; the same file is
`SheeT/tests/flight-pilots.mjs`). Starting hull: red, no gear, the level the stage recommends, at the boss's
first stage. Clock set to the arrival guarantee (45 s or 75 s). The fights are deterministic: seeds 123, 7
and 99 gave the same kill times.

- **a** dodges with a short look-ahead and fires only when the shot will land in an exposed window (or on a part).
- **b** holds fire and never moves.
- **c** holds fire and only dodges; it never lines up.
- **d** (extra, not required) flies like a but holds fire throughout.

Targets: guardian 25 to 35 s, major 60 to 90 s.

| Boss | Stage, level, boss hp | a: time, hull lost, clock left | b: result, boss left | c on the arrival clock | c with unlimited clock | d |
|---|---|---|---|---|---|---|
| Violet Interceptor | 1, L1, 149 | won 28.8 s, 0/12, 31.2 s | dead at 25.4 s, 98% | timed out at 45 s, 98% | not done at 70 s, 98% | 22.1 s |
| Drone Foundry | 2, L1, 153 | won 29.1 s, 0/12, 30.9 s | dead at 30.9 s, 98% | timed out at 45 s, 98% | not done at 70 s, 98% | 26.5 s |
| Cinder Guardian | 3, L2, 138 | won 32.4 s, 2/13, 27.6 s | dead at 27.4 s, 97% | timed out at 45 s, 96% | dead at 51.5 s, 96% | 21.5 s |
| Veil Hunter | 4, L3, 160 | won 30.8 s, 0/14, 29.2 s | dead at 23.3 s, 99% | timed out at 45 s, 99% | not done at 70 s, 99% | 24.3 s |
| Graviton Warden | 4, L3, 335 | won 63.3 s, 0/14, 38.7 s | dead at 6.0 s, 99% | dead at 53.2 s, 82% | dead at 53.2 s, 82% | 51.0 s |
| Rift Leviathan | 8, L8, 311 | won 64.8 s, 0/19, 25.1 s | dead at 20.3 s, 96% | timed out at 75 s, 87% | not done at 180 s, 87% | 56.2 s |
| Solar Architect | 12, L14, 286 | won 72.4 s, 0/25, 29.6 s | dead at 52.7 s, 99% | timed out at 75 s, 99% | not done at 180 s, 99% | 49.6 s |
| Null Sovereign | 16, L18, 230 | won 70.0 s, 0/29, 32.0 s | dead at 31.6 s, 96% | timed out at 75 s, 83% | not done at 180 s, 71% | 47.0 s |

The clock-left figures include the +15 s for the kill and any Chrono Core or well drain during the fight.

**Ordinary-pace stage** (a simple wave pilot, then pilot a on the guardian; a fresh flight at each stage,
seeds 123, 7 and 99): the clock after the guardian fell was 30.9 / 30.7 / 54.8 s (stage 1), 27.1 / 41.5 /
29.7 (stage 2), 28.0 / 31.1 / 34.7 (stage 3), 29.9 / 29.4 / 35.8 (stage 4), 30.9 / 30.6 / 36.7 (stage 5),
31.1 / 41.5 / 42.5 (stage 8). Fifteen of eighteen are inside the directive's 20 to 40 s; three are above.
The wave took 38 to 61 s of the clock.

### What the numbers say plainly

- All eight meet (a), (b) and (c).
- **Holding fire costs nothing.** Pilot d, which flies like a and never releases the trigger, is faster
  than a on every boss (the 40% shots add up). The rules punish not lining up and not dodging; they do not
  punish spraying. If the owner wants discipline rewarded, that needs a rule this package does not have.
- **A major must be beaten inside its 75 s guarantee** unless the pilot arrives with more or collects cores:
  a's 63 to 72 s leaves little slack against a 60 to 90 s target. A player at the slow end of the band needs
  time in hand from the wave. Either the guarantee or the band should move; this is the directive's own
  table, so it is left as written.
- **A guardian's enrage (60 s) can never matter** while its arrival guarantee is 45 s, unless the pilot
  arrives with spare time.
- The wave pilot's slowest wave was 60.9 s against a 70 s stage clock. A slower human can run out of clock
  before the guardian. Not tuned here (wave quotas are not part of this package).
- The Cinder Guardian is the only guardian that cost pilot a any hull (2 of 13, to the molten streams).
- Pilot a is a script with perfect knowledge of the sheet. These times are a floor for a good player, not a
  measurement of a new one. No human playtest was done.

## 5. What presentation must draw that it cannot today

Until these exist the fights are playable but parts of them are invisible. Already drawn by the current
renderers: enemy bolts (including embers and molten bolts, as ordinary bolts), drones and divers, nodes
(3D: all bosses; 2D: majors only), `warning.lanes` (3D draws only two lane meshes), the centred ring via
`boss.pulse`, well lanes, the open and guarded ring.

1. `boss.rings[]` with an off-centre gap (`gapX`). Only a ring whose gap is under the boss is mirrored into
   the old `boss.pulse`; the Cinder Guardian's second ring is otherwise invisible. Highest priority.
2. `boss.hazards[]`: the Leviathan's `sweep` half-field, the Architect's `flare` (everything but
   `warning.safe` pockets) and `burn` pockets, each from the warning's start to `until`.
3. More than two `warning.lanes` (Architect with mirrors: up to four; the Sovereign's barrage: three).
4. `warning.band` for the Interceptor's dash row, and the boss body moving down the field.
5. Part kinds in `boss.nodes[].part` with their own art, and nodes for guardians in the 2D renderer (Foundry doors).
6. `boss.decoys`, `boss.cloaked`, `boss.rifts`, `boss.zone`, `boss.dark` (with reduced-motion and
   brightness limits), `boss.repair`.
7. `boss.staggered`, `boss.enraged`, and ticks at 67% and 34% on the boss bar instead of thirds.
8. Bullet kinds `ember` (stationary, fades at `until`) and `molten`; enemy `blink`.
9. HUD: cooldown ring from `shieldReady`, burst on a change of `shieldUp.seq`, one-time tip when `shieldUp.auto`.
10. Gate: stage the opening from `gate.opening` and `gate.opensIn`. `SheeT/src/wormhole.js` computes its
    label from `wormholeUntil`, so until it reads `gate.opensIn` it will show 7 s at first. Not edited here.
11. Intro: 144 or 192 ticks from `encounter.introFrom` to `encounter.until`.

## 6. Classic campaign and the switch

Flights without the encounter loop keep the stage-table bosses, thirds for phases, no armour, no stagger and
no stations. They do get the new `CLOCK` values (the table's "without encounter loop" row), the auto shield
and the Chrono Core limits. How the encounter loop is switched on (`enableEncounters`, behind the server's
`ABYSS_ENCOUNTERS_V2`) is unchanged.

## 7. A flight in the air when the server goes from v12 to v13

Read from the code; nothing in this handling was changed.

- Each saved run carries `rules_version`. In `server/abyss-authority-store.js`, any action other than
  `start` or `abandon` on a run whose version differs from the server's answers **409 "Rules changed; start
  a new run"**. A duplicate `start` for it answers 409 "Run no longer active". `abandon` still works.
- So a pilot in the air at deploy loses that flight at the next command batch: no score, shards or cargo
  from it are banked by that path, and the client must start a new run. What the pilot had already banked
  is untouched.
- Matchmaking and expeditions select runs by the current `rules_version` (`abyss-match.js`,
  `expedition.js`), so a v12 run is never paired with a v13 one. `stepSimulation` itself throws "Rules
  version mismatch" on a state of another version.
- The client refuses a state of another version with error code `rules`. A browser still holding the v12
  bundle will send v12 runs and be refused until it reloads; deploy both sides together.
- Recommendation for the owner: deploy at a quiet hour, client and server in the same change.

## 8. Tests

- New, in both repositories: `Ondapulse/test/abyss-flight-v13.test.js` and `SheeT/tests/flight-v13.test.mjs`
  (same body). Version and byte-identity of the two copies (and of `abyss-loadout.js`), clock table, core
  limit, intro lengths and frozen clock, boss and quota bonuses, auto shield (once at the threshold with the
  hit landing in full, never in the cooldown, nothing without a charge, at once when a charge appears while
  low, pickup shields start the cooldown, manual trigger, per ship in a wing), gate band and opening, frozen
  sheets, armour ratio, stagger and supply, enrage tick, pilots a, b and c for each boss (all eight on the
  server side; the four guardians on the client side to keep its run short), and one ordinary stage.
- Re-pinned on purpose:
  - `abyss-encounters.test.js` / `encounters.test.mjs`: intro waits 60 -> `BOSS_RULES.intro`, recovery waits
    300 -> 120 + `BOSS_RULES.majorIntro`.
  - `abyss-chrono.test.js`: "the singularity owns an empty arena" now holds the ship at its post in the
    second phase and checks the four debris parts; a new test covers the collapse (an idle ship is drawn in,
    a ship flying away is not).
  - `routes-v13.test.js`: the falling-portal test is replaced by one for the band, the opening second and
    entry from either side.
  - `simulation.test.mjs`: Chrono Core +25 s -> `CLOCK.core`; classic boss bonus "more than 20 s" -> "more
    than 10 s" (it is 15 s).
