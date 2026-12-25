# Ground rules, second version: contract for presentation

Directive V2.0 packages C and F. Source of truth: `server/expedition-sim.js` (30 ticks a second; the
planet page bundles the same file for prediction and practice). Tests: `test/pilot-kits.test.js`,
`test/roster.test.js`, `test/keeper-cycle.test.js`, `orbit/test/ground-attacks.test.mjs`.

Everything here is read-only for presentation. The page draws what the state and events say; it never
decides damage, placement or loot. Old fields keep their names and meaning; everything below was added.

## Landing

`{action:'planet', op:'land', pilot}` where `pilot` is one of `PILOT_IDS`
(`vanguard`, `bulwark`, `wraith`, `ember`). The older `loadout` is still accepted
(`scout` → Vanguard, `warden` → Bulwark); sending both is refused. The planet address carries `pilot`
and, for an older page, `loadout`.

## Input

`{x, z, buttons, aim?}` each tick.

| Bit | Value | Slot | Vanguard | Bulwark | Wraith | Ember |
|---|---|---|---|---|---|---|
| 0 | 1 | strike | Carbine | Slug cannon, shield bash up close | Blade chain of three, knives at range | Cinder bolt; held up close, the flamethrower (overheats) |
| 1 | 2 | dodge | Roll (untouchable 8 ticks) | Shoulder charge (guarded, hits what it passes) | Shadow step | Flame dash, leaves a burning trail |
| 2 | 4 | skill 1 | Frag grenade | Bastion wall | Blink strike, two charges | Meteor |
| 3 | 8 | skill 2 | Recon drone | Seismic slam | Veil | Fire wall |
| 4 | 16 | ultimate | Orbital lance | Siege mode | Thousand cuts | Supernova |

`aim` is optional: an integer 0 to 255, 256ths of a turn, 0 pointing along +z and 64 along +x.
Without it the pilot faces the nearest hostile in sight, as before. Numbers for every move are the
frozen table `KITS`; do not copy them into the page, import them.

## Pilot state (`state.player`, and `state.ally` in a wing)

| Field | Meaning |
|---|---|
| `kit` | One of `PILOT_IDS` |
| `hp`, `max` | Health |
| `ready[0..4]` | Tick at which each slot is ready again (strike, dodge, skill 1, skill 2, ultimate) |
| `ult` | Ultimate charge, 0 to `ULT` (900). Full means ready. Gained from damage dealt and taken |
| `yaw` | Facing, radians |
| `guard` | Tick until which a Bulwark charge halves damage |
| `siege` | Tick until which Siege mode is up (damage taken ×0.6, slower, fires on its own) |
| `veil` | Tick until which the Wraith is unseen; `ambush` is the tick until which the next hit doubles |
| `charges`, `chargeAt` | Blink charges held and the tick the next one returns (`charges` is absent until the first tick: read it as full) |
| `flame`, `flameAt` | Flamethrower heat, 0 to `KITS.ember.flame.limit`, and the tick it last fired; `overheat` is the tick it works again |
| `chain`, `chainAt` | Step of the blade chain (0 to 2) and the tick it lapses |
| `inv` | Tick until which a dodge leaves the pilot untouchable |
| `wind` | Bulwark: `{at, ...}` while the slam is wound up |
| `flurry` | Wraith: the ultimate in progress (dashes left and the next tick) |
| `drone` | Tick until which the recon drone is out |
| `root` | Tick until which an elite's grab holds the pilot |
| `down` | Tick of going down in a wing (existing) |

## Zones (`state.zones`)

Things that stay on the floor. Each is `{id, kind, x, z, owner, ...}` with `until` (the tick it ends) or `at` (the tick it lands); `owner` is 0 for the first
pilot and 1 for the wingmate.

| Kind | Shape | Fields |
|---|---|---|
| `frag` | A grenade in flight, lands at `x, z` | `r`, `at` (tick it bursts) |
| `meteor` | A falling body | `r`, `at`; becomes `burn` |
| `burn` | Burning ground, a disc | `r` |
| `lance` | A painted line from `x, z` along `ux, uz`, fires at `at` | `ux, uz`, `length`, `width` |
| `nova` | A ring that spreads from the pilot | `reach`, `start` (tick), `spread` (ticks to reach full size) |
| `firewall` | A line that burns and slows | `x2, z2`, `w` (half-width) |
| `trail` | The flame dash's wake, a line | `x2, z2`, `w` (half-width) |
| `bastion` | A wall that stops bolts, shells (a sentry's mortar, a lobber's canister, the Marshal's barrage), the Marshal's rail and ring, the Matriarch's rush and embers | `x2, z2` |

`state.pools` are a lobber's acid pools (`{id, x, z, r, until}`); `state.orbs` are health orbs
(`{id, x, z, until}`), one for every fourth kill.

## Hostiles (`state.enemies[]`)

`type` is one of `guard`, `sentry`, `elite`, `keeper`, and new: `shieldbearer`, `lobber`, `stalker`,
`swarmling`, `sapper`, `warder`. Which types arrive on which wave is `wavesFor(stage)`: stage 1 is as
before, and one new type is introduced per stage from 2 to 7. Build bodies from that list, not from
`worldFor(stage).groups`.

| Field | Meaning |
|---|---|
| `warn` | The attack being wound up: `{kind, at, areas[]}` and for some `{reach, yaw, half}`. `kind` is one of `charge`, `sweep`, `burst`, `mortar`, `leap`, `grab`, `bash`, `lob`, `pounce`, `lunge`, `arm`, `orb`, and for the Keeper `slam`, `lance`, `spin`. `at` is the tick it lands |
| `shield`, `yaw` | Shieldbearer: frontal shield health and facing. Hits from the front are absorbed while it is above 0 |
| `cloak` | Stalker: tick until which it is unseen (auto-aim skips it). Draw a shimmer, not nothing |
| `guarded` | Tick until which a warder's tether cuts damage to 40%; the warder carries `tether`, the id of the hostile it guards |
| `burn`, `slow` | Tick until which it burns, or moves slowly |
| `marked` | Tick until which the drone's mark is on it (takes 15% more) |
| `stagger` | Tick until which it cannot act (existing) |
| `spent` | A sapper that has gone off |
| `open` | Keeper: tick until which it vents and takes 50% more (existing) |
| `phase` | Boss: 1, 2, 3. The Relay Keeper turns at 67% and 34%, the Marshal and the Matriarch at 66% and 33% (`phaseTurns(variant)`) |
| `spin` | Keeper phase 2 and 3: `{from, until, yaw, dir}` while the beam sweeps. The beam's bearing at tick `t` is `yaw + dir × KEEPER.spin.rate × (t − from)`, its length `KEEPER.spin.reach` |
| `panels` | Keeper phase 3: `{at, strips[]}` while floor strips are armed; each strip is a line `{x, z, x2, z2}` of half-width `KEEPER.panels.width` |

## Bosses (rules `ground-v3`)

`GROUND_RULES_VERSION` is `'ground-v3'`. It is bumped whenever the rules change what a visit can
contain. The server and the planet page both bundle `server/expedition-sim.js`: **they deploy
together** (a page built from older rules would replay a different fight than the server judges).
`OUTPOST.version` is the manifest version used in loot keys and is unchanged.

**Rotation.** The boss belongs to the world, and the worlds rotate with the stage:
`bossFor(stage)` is `keeper` on stages 1, 4, 7..., `marshal` on 2, 5, 8... and `matriarch` on
3, 6, 9.... All three are `type: 'keeper'` in `state.enemies` (so an older reader still sees a boss);
`variant` is 0, 1, 2 and the new two carry `boss: 'marshal' | 'matriarch'`. Boss health rises 9% a stage
(to +80%) and is doubled when a wingmate is on the deck (`PAIR`), for all three.

**Warnings that say their shape.** A warning of the new bosses carries `shape`:

| `shape` | Fields | Struck when it lands |
|---|---|---|
| `circles` | `areas[]` | inside any circle |
| `lines` | `lines[] {x, z, x2, z2}`, `width` (half-width); `areas[]` are beads along the lines for older readers | within `width` of any line |
| `cone` | `from`, `yaw`, `half`, `reach` | inside the cone |
| `ring` | `from`, `reach`, `speed`, `width`, `count`, `again`, optional `gap {yaw, half}` | nobody on that tick: it releases `state.waves` |
| `flood` | `safe[] {x, z, r}` | everywhere except inside a `safe` circle |
| `self` | `from` | nobody: the boss releases something (embers) |

`threatened(state, point)` gives the tick at which an already announced attack would strike a pilot
standing at `point`, or 0. `dodgeHeading` (a dodge with no stick) heads for the nearest `safe` circle.

**State the bosses leave on the floor** (plain data on the state; a saved visit resumes with it; all
cleared when the boss falls):

| Field | Meaning |
|---|---|
| `state.waves[]` | A ring spreading from `x, z`: radius `speed * (tick - from)`, band `width`, gone past `reach`. Strikes a pilot the band passes over unless they are mid-dodge, behind a column or a Bastion, or inside `gap {yaw, half}` (a bearing from the centre) |
| `state.storm` | `{x, z, from, r0, r1, over, damage, every}`: from `from`, outside `stormRadius(storm, tick)` a pilot loses `damage` every `every` ticks, with no moment of safety. The radius closes from `r0` to `r1` over `over` ticks |
| `state.chasers[]` | Embers `{id, x, z, from, until}`: lie still until `from`, then fly at the nearest pilot that is not veiled at `MATRIARCH.brood.speed`; burst on reaching one (not on a pilot mid-dodge), die on a column or a Bastion, and at `until` |
| `state.calls[]` | Reinforcements on their way `{at, type, x, z}`, each announced by an `arrival` event |
| boss `enraged` | Tick it entered phase 3 |
| boss `shield`, `yaw`, `mend` | Marshal's aegis: health, the bearing it guards (arc `MARSHAL.aegis.arc` either side), tick it comes back after breaking |
| boss `open`, `stun` | Tick until which it takes 50% more (recharge, pant, after a crash or a broken aegis), and until which it cannot act |
| boss `dash` | Matriarch mid-rush: `{id, ux, uz, left, crash}` |

**Frost Marshal** (`MARSHAL`; ranged, takes the floor away). Holds 6.5 to 10.5 m, keeps its aegis
toward the pilot (direct hits inside the arc are soaked; 90 aegis health; broken, it is stunned 75 ticks
and open, loses its wind-up, and the aegis mends after 165). After each cycle it recharges, open
and aegis down (60 / 54 / 45 ticks by phase).

| Attack | Phases | Warning (ticks) | Shape | Damage | Answer |
|---|---|---|---|---|---|
| `rail` | 1 | 28 | a line from it through the pilot to the first column, half-width 0.9 | 20 | step sideways; a Bastion stops it |
| `fan` | 2, 3 | 32 (28 enraged) | three rails 0.36 rad apart; phase 3 a second volley of two down the gaps 16 ticks later | 20 | stand between rails, then move onto a spent one |
| `barrage` | all | 34 (30) | circles r 1.9 on the pilot and 3.8 m to each side; phase 2 one behind as well; each leaves rime r 1.7 for 105 ticks | 18; rime 4 every 15 ticks | walk toward the Marshal; a Bastion between it and a landing spot stops that shell |
| `ring` | all | 26 (22) | a ring from the Marshal at 0.4 m a tick, band 1.1, to 15 m; from phase 2 it has a notch (0.45 rad either side) 0.75 rad to one side of the pilot, alternating; phase 3 sends a whole ring, then a notched one 24 ticks later | 18 | dodge through it, stand in the notch, or stand behind a column or a Bastion |
| `repulse` then `relocate` | all, when a pilot is within 4.2 m, at most every 240 ticks | 20, then 26 | a cone (reach 5.4, half 1 rad), then it jets to the anchor farthest from the pilot and lands on a circle r 2.8 | 16, 18 | get behind it or out of reach; stay off the landing mark |
| `flood` | 2, 3 | 56 | the whole floor except two circles r 2.6, one 4.8 m to a side of each pilot (alone: one to each side) | 34 | walk into a circle (every kit can without a dodge) |
| summon | on turning to 2 | 42 | two sentries, announced by `arrival` | | |
| `storm` | from turning to 3 | 60 | the arena closes from r 17 to r 9 over 300 ticks around the middle of the fight | 5 every 15 ticks | stay inside |

Enraged (phase 3): warnings 4 ticks shorter, rests 14 ticks.

**Pyre Matriarch** (`MATRIARCH`; fast and close). Runs the pilot down at 6 m/s (6.9 enraged). After each
cycle she pants, open (48 / 42 / 36 ticks).

| Attack | Phases | Warning (ticks) | Shape | Damage | Answer |
|---|---|---|---|---|---|
| `rake` | all | 16, then 13 between swings | a cone (reach 4.7, half 0.85) 0.5 rad to one side, then the other; from phase 2 a `slam` follows: 20 ticks, a circle r 2.3 on the pilot | 15, slam 18 | back out of reach, get behind her, dodge through; leave the slam's circle |
| `pounce` | all, from 5 m or more | 20; she is in the air for the last 8 | a circle r 2.5 where the pilot stood; two in a row in phase 2, three in phase 3 (later ones 20 ticks, r 2.2) | 20 | walk out of the circle |
| `rush` | all | 24; the lane follows the pilot until 8 ticks before | a lane half-width 1.5 to the first column or the deck's edge, up to 15 m; she runs it at 0.75 m a tick and strikes a pilot once | 22 | step aside after the lock. **If the lane ends on a column, or a Bastion is across it, she breaks on it: stunned and open 84 ticks** |
| `snare` | all, within 8 m | 16 | a line half-width 0.7 to 8.5 m; whoever it catches is held 28 ticks and she pounces on them 16 ticks later | 8, then the pounce | step off the line; a miss costs her 16 ticks |
| `brood` | 2, 3 | 24 | two embers (three in phase 3) hatch behind her, wait 15 ticks, then chase for 150 ticks at 4.4 m/s and burst within 1.1 m | 10 each | outrun them, put a column or a Bastion in the way, dodge through one, or veil |
| `roar` | 2, 3, within 6 m | 26 | a circle r 5.4 around her | 22 | walk out |
| hatch | on turning to 2 | 42 | four embers in a ring 4 m around her, each announced by `arrival` | 10 each | as for the brood |

Enraged (phase 3): warnings 2 ticks shorter, rests 14 ticks, and her landings and her rush leave burning
ground (`state.pools`, r 1.25, 150 ticks, a patch every 2.6 m of a rush).

**Per kit.** Vanguard: 9 m carbine keeps it outside the Matriarch's rake and inside the Marshal's keep
range; roll (8 ticks untouchable) through rings and embers. Bulwark: the Bastion stops the rail, shells
and the ring and breaks the Matriarch's rush; its shoulder dodge is a guard (half damage), not
untouchable, so rings are answered with the wall, a column or the notch. Wraith: the longest dodge and
10 untouchable ticks; the Veil makes a boss lose it (an attack already announced still lands) and embers
ignore it. Ember: flame dash through rings; the firewall slows either boss.

**Rule fixes in ground-v3.** (1) Ground that hurts a little at a time (acid, rime, burning ground, the
storm) no longer gives 13 ticks of being untouchable on each tick of damage: `hurt(..., grace)` and pools
pass 0. Standing in a pool used to shield a pilot from the next real attack. (2) A Bastion now stops a
sentry's mortar shell and a lobber's canister when the wall is between the shooter and the landing
spot (a `spark` on the wall, no impact, no pool). (3) Two pilots: boss health is doubled for all three
bosses; before, the Keeper had solo health against a pair.

**Events.** The bosses add no event kinds. Their moments reuse kinds with cues and pictures already in
the contract, and carry `look` so a page that knows them draws its own picture:

| Kind | `look` | Meaning |
|---|---|---|
| `sweep` | `ring` | The Marshal's ring leaves it (`speed`, `width`); the ring itself is `state.waves` |
| `impact` | `flood` | The flood lands (`safe[]`) |
| `sweep` | `rush` | The Matriarch starts her run, `from` to `x, z`; lasts as long as the run |
| `sweep` | `lash` | Her snare, `from` to `x, z` |
| `shieldbreak` | `crash` | She breaks on a column or a Bastion; a `vent` for the 84 ticks follows |
| `arrival` | `brood` | A brood hatches at her |
| `panelfire` | | A rail fires along `from` to `x, z` (as the Keeper's strips) |
| `shift` | | Any boss turns to its next phase; the storm and `enraged` are read from the state |

A defeat's `fatalHit.source` names the attack: `rail`, `barrage`, `ring`, `repulse`, `relocate`, `flood`,
`storm`, `rake`, `slam`, `pounce`, `rush`, `snare`, `brood`, `roar`, `pool`.

**Balance** is held by `test/ground-bosses.test.js` and measured by `node test/ground-balance.mjs
[seeds] [stages] [pair]` with the scripted pilots of `test/ground-pilots.js` (careless, competent, expert).

## Events (`state.events[]`)

`{id, kind, x, z, radius, start, end, from}`; `from` is `[x, z]` of where it came from, or null. At
most 28 are alive at once. An `impact` or `panelfire` with `hit: true` struck somebody.

| Kind | Meaning |
|---|---|
| `rail`, `slug`, `knife`, `cinder`, `arc` | A shot, from `from` to `x, z` |
| `slash`, `cut`, `bash` | A melee swing at the pilot's position |
| `dodge`, `dashstrike`, `trail` | Dodge, the strike out of one, the flame dash |
| `frag` → `blast` | Grenade thrown, grenade bursts |
| `dronecall`, `drone` | Drone launched; a drone shot at a marked hostile |
| `lancepaint` → `lancefire` | Orbital lance painted, then fired |
| `bastion`, `slamwind` → `slam`, `siege` | Bulwark's wall, slam wind-up and landing, Siege mode |
| `blink`, `veil`, `flurry` | Wraith's blink, veil and ultimate |
| `flame`, `overheat`, `meteormark` → `meteor`, `firewall`, `nova` | Ember's flamethrower tick, overheat, meteor, wall, ultimate |
| `arrival` | A hostile is about to arrive at this spot (42 ticks of warning): door, pod or burrow |
| `block`, `shieldbreak` | A shot stopped by a shield; the shield breaking |
| `pool`, `grab`, `sweep`, `impact` | Acid pool laid; grab landed; guard swipe; an attack landing |
| `orb`, `heal` | A health orb dropped; a pilot healed |
| `shift` | The Keeper turns to its next phase (radius 5, or 6 for the third) |
| `spin` | The Keeper's beam starts; carries `yaw`, `dir`, `rate` |
| `panel` → `panelfire` | A floor strip armed (30 ticks ahead), then live |
| `vent` | The Keeper vents (existing) |

## What presentation still owes

The planet page does not yet read `pilot`, send `aim` or bit 16, show five buttons, or draw any of the
six new hostiles, zones, pools, orbs or the new events. Until it does, a visit plays with the rules
above and shows the old picture: hostiles without bodies are a blocker, not polish.
