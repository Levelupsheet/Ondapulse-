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
| `bastion` | A wall that stops bolts | `x2, z2` |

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
| `phase` | Keeper: 1, 2, 3 on the first world (turns at 67% and 34%); 1, 2 on the others (turn at 50%) |
| `spin` | Keeper phase 2 and 3: `{from, until, yaw, dir}` while the beam sweeps. The beam's bearing at tick `t` is `yaw + dir × KEEPER.spin.rate × (t − from)`, its length `KEEPER.spin.reach` |
| `panels` | Keeper phase 3: `{at, strips[]}` while floor strips are armed; each strip is a line `{x, z, x2, z2}` of half-width `KEEPER.panels.width` |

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
