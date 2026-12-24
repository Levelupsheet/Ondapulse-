# Audio layer (directive V2.0, package K-1)

One mixer for the flight, the planet and the race. Status on 2026-12-24: **built and unit-tested, not integrated**. No
runtime imports it yet, no sound file was added, and it has not been run in a real browser.

| File | Role |
| --- | --- |
| `orbit/src/audio-layer.js` | The layer. Plain ESM, JSDoc types, no dependencies, no DOM writes |
| SheeT `src/audio-layer.js` | The same file, byte for byte (the test compares them, as `frame-meter.js` is compared) |
| `orbit/test/audio-layer.test.mjs` | 28 tests against a fake Web Audio graph: `node --test orbit/test/audio-layer.test.mjs` |

Edit the file in `orbit/src`, copy it to SheeT `src/`, run the test. Never edit one copy only.

## 1. What exists today (read on 2026-12-24)

| Runtime | Today | Notes |
| --- | --- | --- |
| Flight, SheeT `src/audio.js` | Own `AudioContext`, one master gain, four decoded samples (`laser1`, `lose`, `shieldDown`, `shieldUp` from `public/Sounds/sfx_*.mp4`), the rest synthesised by `tone()` and `noise()`, a beam hum, 8 voices in total, a 0.09 s retrigger gap, music disabled (`playBackgroundMusic()` returns null) | Settings `sound` and `volume` only. No limiter, no pan, no suspend when hidden |
| Race, `quantum/src/state.js` | Own `AudioContext` made on the first `pointerdown`, `tone()` for every cue, two held oscillators (`engine`, `whine`), a 119 ms `setInterval` beat, a streamed score through an `<audio>` element (`score(index)`), levels from `cfg.volume`, `cfg.music`, `cfg.fx`, `cfg.ui` | Suspends when hidden. Callers of `tone()` are in `drive.js`, `ui.js`, `online.js` |
| Planet, `orbit/src/*.ts` | **No audio at all.** No `AudioContext`, no `Audio`, no oscillator in the source | The ground fight, the Keeper and the exit film are silent |

So a full loop today changes audio context twice (flight, race) and is silent on the ground. The layer removes both seams.

## 2. Graph

```
voice -> [panner] -> effects   bus --\
voice -> [panner] -> interface bus ---+-> master -> limiter -> destination
voice -> [panner] -> stingers  bus --/      ^
stem  -> track    -> music     bus -> duck -/
```

- **Limiter:** a `DynamicsCompressor` at threshold -3 dB, knee 0, ratio 20, attack 3 ms, release 250 ms. Without the node
  the master feeds the destination directly.
- **Duck:** one gain after the music bus. Only music (and the `score` category, which is on the music bus) is lowered.

### Buses and settings

| Bus | Level | Carries |
| --- | --- | --- |
| master | `sound ? volume : 0`, and 0 while `mute(true)` | everything |
| `music` | `settings.music` | track stems, the `score` category |
| `effects` | `settings.effects` | weapons, impacts, abilities, pickups, alarms, engines, ambience |
| `interface` | `settings.interface` | hover, press, confirm, back, error, panels |
| `stingers` | `settings.stingers` when given, else the larger of `music` and `effects` | musical stingers and voice callouts |

Settings object: `{sound:true, volume:.8, music:.7, effects:1, interface:.8, silentMode:false}`. `sound` and `volume` are
the keys SheeT `src/settings.js` stores today, with the same meaning; the others are new for B-6 and default when absent,
so today's stored settings work unchanged. Unknown keys (`haptics`, `quality`) are ignored. `trim(bus, value)` is a
run-time multiplier on top of a setting, for the game and not the player (a paused race lowers music).

### Categories (voice limits)

| Category | Bus | Voices | When full | Default retrigger gap |
| --- | --- | --- | --- | --- |
| `weapon` | effects | 6 | oldest goes | 50 ms |
| `impact` | effects | 8 | quietest goes; a new voice quieter than all of them is dropped | 40 ms |
| `ability` | effects | 4 | oldest | 80 ms |
| `pickup` | effects | 4 | oldest | 45 ms |
| `alarm` | effects | 2 | oldest | 250 ms |
| `engine` | effects | 3 | oldest | none |
| `ambience` | effects | 2 | oldest | none |
| `ui` | interface | 3 | oldest | 30 ms |
| `voice` | stingers | 1 | oldest (a new callout replaces the old) | 200 ms |
| `stinger` | stingers | 2 | oldest | 200 ms |
| `score` | music | 10 | oldest | none |

`alarm` is separate so anticipation sounds (K-3: "a second warning channel") are never stolen by weapon fire. A stolen
voice fades over about 25 ms. The retrigger gap is per sound name: `minInterval` on the sound, or `retrigger` on a call,
overrides the category default. A sound with no category is an `impact`. `createAudioLayer({categories})` changes the table.

## 3. API

```js
import {sharedAudioLayer} from './audio-layer.js'
const audio = sharedAudioLayer({settings})        // host page's layer inside a frame, else a new one
```

| Call | Does |
| --- | --- |
| `createAudioLayer(options)` | A private layer. Options: `settings`, `contextFactory`, `base` (URL that relative sound paths resolve against), `categories`, `panWidth` (0.8), and for tests `document`, `navigator`, `fetch`, `createAudio`, `setTimeout`, `random` |
| `sharedAudioLayer(options)` | `parent.__abyssAudio` when this is a same-origin frame under a page that has one; otherwise this window's `__abyssAudio`, created on first call |
| `audio.unlock()` | Call inside every first-gesture handler. Creates the context, sets the audio session, starts a one-sample buffer (iOS), resumes. Resolves `true` when running |
| `audio.settings(obj)` | Copy `sound`, `volume`, `music`, `effects`, `interface`, `stingers`, `silentMode` from any object. Sound off also stops held voices |
| `audio.mute(on)`, `audio.trim(bus, value, ms)` | Game-side mute and per-bus multiplier |
| `audio.load(manifest, {base})` | Fetch and decode. Resolves `{loaded, failed}`; never rejects |
| `audio.define(name, def)` | Register one sound (file, sprite slice or synth recipe) |
| `audio.ready(names?, {timeoutMs})` | Resolves `{ok, missing}` when those names have decoded or failed; never rejects. The stage loader waits on this before a cut (5.2) |
| `audio.has(name)` | Decoded and playable |
| `audio.play(name, {x, gain, rate, category, at, delay, retrigger, loop, params})` | Returns a handle or `null`. `x` is 0 (left) to 1 (right) of the screen; `at` is a context time; `params` go to a synth recipe function |
| `audio.tone(p, opts)`, `noise(p, opts)`, `click(p, opts)`, `drone(p, opts)`, `synth(layers, opts)` | Unnamed synth voices through the same mixer. `opts.key` names the voice for the retrigger gap |
| handle `.stop(fadeMs)`, `.set({gain, rate, freq, x}, ms)`, `.active()` | For held voices: the beam hum, engines |
| `audio.stopAll({category, sustained, fadeMs})` | Stop voices |
| `audio.duck(amount, attackMs, holdMs, releaseMs, at?)` | Lower the music by `amount` (0 to 1) and restore it. Overlapping ducks take the deepest at each moment. Returns the time the music is back |
| `audio.music.define(track, {bpm, beatsPerBar, stems, mix, gain, stream, loop})` | Register a track |
| `audio.music.preload(track)` | Decode its stems ahead of `set` |
| `audio.music.set(track, {fadeMs, state})` | Make it current. The same name again does nothing, so a track survives a runtime change. `null` fades out |
| `audio.music.state('calm' or 'combat' or 'boss', {immediate, fadeMs})` | Cross-fade the stems on the next bar line. Returns the context time of the change |
| `audio.music.stinger(name, {quantize:'none' or 'beat' or 'bar', duck, gain})` | A one-shot on the stingers bus with the music ducked under it |
| `audio.music.position()` | `{track, state, playing, bar, beat, nextBar}` |
| `audio.stats()` | State, session, levels, duck level, voices per category, counters, failed and missing names, music |
| `audio.now()`, `audio.context()`, `audio.bus(name)` | The clock; the raw context and bus nodes for a runtime that must connect a node itself |
| `audio.dispose()` | Stop everything, remove the listener, close the context |

### Manifest

```js
await audio.load({
  'ui.confirm': 'sounds/ui-confirm.ogg',                                    // a whole file
  'weapon.blaster.fire.1': {url:'sounds/flight.ogg', start:0, duration:.31, category:'weapon'},   // K-5 sprite slice
  'ambience.flight.loop':  {url:'sounds/flight.ogg', start:12, duration:8, category:'ambience', loop:true},
  'ability.nova.fire.1':   {category:'ability', duck:[.5,30,600,400],       // a synth recipe: no file
                            synth:[{kind:'noise',duration:1.1,gain:.45,from:4000,to:60},{kind:'tone',freq:70,to:28,duration:1,gain:.35}]},
}, {base: import.meta.url})
```

Per-sound fields: `category`, `gain`, `rate`, `minInterval` (seconds), `loop`, `duck` (an amount, or `[amount, attackMs,
holdMs, releaseMs]`). Slices of one URL share one fetch and one decode. Synth layer kinds: `tone` (`freq`, `to`,
`duration`, `type`, `gain`, `delay`, `attack`), `noise` (`duration`, `from`, `to`, `gain`, `delay`, `filter`), `click`,
`drone` (`freq`, `type`, `gain`, `lfo:{freq, depth}`). `synth` may be a function `(params, random) => layers`.

### Music

```js
audio.music.define('flight.stage1', {bpm:120, beatsPerBar:4,
  stems:{calm:'music/s1-calm.ogg', combat:'music/s1-combat.ogg', boss:'music/s1-boss.ogg'},
  mix:{calm:['calm'], combat:['calm','combat'], boss:['combat','boss']}})   // optional; default is one stem per state
await audio.music.preload('flight.stage1')      // behind the covering shot
audio.music.set('flight.stage1')
audio.music.state('combat')                     // changes on the next bar line
audio.music.stinger('stinger.boss.enter', {quantize:'bar'})
```

- Buffer stems start on the same sample and loop. They must be the same length, a whole number of bars.
- `stream:true` plays each stem through an `<audio>` element and `MediaElementSource`. Use it for one long file (the hub
  theme, the race score): two elements do not stay in sample sync, so do not stream a layered set.
- A state with no stem is silence. A stem whose file is missing is skipped. A track with no files still runs its bar clock.
- The music belongs to the layer, not to a runtime. When the planet frame asks the host's layer for the track that is
  already playing, nothing restarts; when it asks for another, the two cross-fade (default 800 ms). That is the "no
  silence at a seam" mechanism of K-2.

### Failure rules

- A missing file, a failed decode, an unknown name, no Web Audio, a blocked context: `play` returns `null` and adds to a
  counter in `stats().dropped` (`missing`, `throttled`, `limit`, `suspended`, `muted`, `error`). Nothing throws.
- While the context is not running (before unlock, hidden), plays are dropped and counted as `suspended`; they are not
  queued, because a suspended clock would release them all at once on resume.
- `stats().missingNames` lists up to 64 names that were asked for and not playable, with counts. During K-3 this is the
  to-do list: play a loop with `?debug=1`, read the names.

### Lifecycle

- The context is created on the first call that needs it (`load`, `unlock`, `music.set`) and stays suspended until `unlock()`.
- `visibilitychange`: hidden suspends the context and pauses streamed music; visible resumes both when the layer was
  unlocked. A context left `interrupted` (a phone call on iOS) is resumed the same way.
- K-6: where `navigator.audioSession` exists its type is set to `ambient` (follows the ring switch) or, when
  `settings.silentMode` is true, `playback`. Every access is guarded. If the owner answers Q-13 the other way, flip
  `silentMode` in `DEFAULT_SETTINGS`.
- Reduced motion (2.7 rule 9) has no audio counterpart here: the layer draws nothing. The limiter is the audio cap.

### Frames

The planet (`/orbit/planet.html`) and the race (`/orbit/quantum.html`) run in same-origin iframes made by SheeT
`src/landing.js` and `src/wormhole.js`. `sharedAudioLayer()` in a frame returns the flight page's layer.

- The host's layer fetches with the **host's** `fetch`. A frame must pass `{base: import.meta.url}` (or an absolute URL)
  to `load` and `music.define`, or a relative path resolves against the flight page.
- A frame should register synth recipes as arrays. A recipe function belongs to the frame's realm and is kept by the host
  after the frame is removed.
- When a frame leaves it stops what it started: keep the handles of held voices and call `.stop()`, or
  `audio.stopAll({category:'engine'})`. It must not call `dispose()` on a layer it did not create
  (`audio !== window.__abyssAudio` tells it).

## 4. Naming convention proposed for K-3

`<family>.<subject>.<event>[.<detail>][.<variant>]`, lower case, dots between parts, hyphens inside a part, a trailing
number for round-robin variants. The family is the first word and decides the default category.

| Family | Category | Pattern | Examples |
| --- | --- | --- | --- |
| `weapon` | weapon | `weapon.<weapon>.<fire, charge, loop, empty>.<n>` | `weapon.blaster.fire.1`, `weapon.spread.fire.1`, `weapon.plasma.fire.1`, `weapon.beam.loop`, `weapon.missile.launch.1` |
| `impact` | impact | `impact.<target>.<material>.<n>` | `impact.hull.metal.1`, `impact.shield.energy.1`, `impact.ground.rock.2` |
| `enemy` | alarm for `anticipate`, impact for the rest | `enemy.<kind>.<anticipate, attack, death>.<n>` | `enemy.drone.anticipate.1`, `enemy.sentinel.death.1`, `enemy.small.death.1`, `enemy.large.death.1` |
| `boss` | alarm, ability | `boss.<name>.<move>.<anticipate, hit, death>` | `boss.keeper.slam.anticipate`, `boss.guardian.warning`, `boss.keeper.death` |
| `ability` | ability | `ability.<pilot or kit>.<ability>.<cast, loop, end>` | `ability.nova.fire.1`, `ability.warden.barrier.cast` |
| `pickup` | pickup | `pickup.<item>.collect.<n>` | `pickup.shard.collect.1`, `pickup.repair.collect`, `pickup.powerup.collect` |
| `shield` | impact | `shield.<up, down, break>` | `shield.down`, `shield.up` |
| `engine` | engine | `engine.<vehicle>.<loop, boost, brake>` | `engine.ship.loop`, `engine.race.thrust`, `engine.race.whine`, `engine.race.boost` |
| `step` | impact | `step.<surface>.<n>` | `step.metal.1`, `step.ice.3` |
| `ambience` | ambience | `ambience.<place>.loop` | `ambience.hub.loop`, `ambience.flight.loop`, `ambience.cinder-7.loop` |
| `race` | pickup, impact, alarm | `race.<item or event>.<phase>` | `race.item.collect`, `race.item.deploy`, `race.hit.taken`, `race.lap`, `race.lap.final`, `race.count.tick`, `race.count.go`, `race.warp.enter` |
| `extract` | ability | `extract.<charge, done, denied>` | `extract.charge`, `extract.done` |
| `ui` | ui | `ui.<action>` | `ui.hover`, `ui.press`, `ui.confirm`, `ui.back`, `ui.error`, `ui.panel.open`, `ui.panel.close`, `ui.match.found`, `ui.hull.scan`, `ui.hull.arrive.<tier>` |
| `voice` | voice | `voice.<speaker>.<line>` | `voice.ops.boss-incoming` |
| `stinger` | stinger | `stinger.<moment>[.<detail>]` | `stinger.boss.enter`, `stinger.boss.death`, `stinger.levelup`, `stinger.roll.rare`, `stinger.extract`, `stinger.fail`, `stinger.stage.clear` |
| music tracks | (music bus) | `<mode>.<place>` | `hub`, `flight.stage1`, `ground.rime-3`, `race.phase0`, `race.final` |

Rules: an event name says what happened, never how it sounds (`ui.confirm`, not `ui.beep-high`); the game calls the name
and the manifest decides file, slice or synth; variants are chosen by the caller (`.1`, `.2`) until a round-robin helper
is wanted; sprite files are per mode (`flight.ogg`, `ground.ogg`, `race.ogg`, `ui.ogg`), each under 3 MB (K-5).

## 5. Integration plan

Do the steps in order; each one leaves the game working. Nothing below has been done.

### Step 0. Shared (once)

1. Flight page creates the layer early: `const audio = sharedAudioLayer({settings})` and
   `onSettings(s => audio.settings(s))` (SheeT `src/settings.js`).
2. Add to `DEFAULTS` in SheeT `src/settings.js`: `music:.7, effects:1, interface:.8, silentMode:false`. Its `load()`
   already fills missing keys from `DEFAULTS`, so stored settings need no migration.
3. B-6 rows in `SheeTyGame.html` (today lines 198 and 199 hold `data-setting="sound"` and `"volume"`): Music, Effects,
   and on iOS the line "Sound follows your phone's silent switch." with the "Play sound in silent mode" checkbox
   (`data-setting="silentMode"`). `src/menus.js` line 36 already writes any `data-setting` input to `updateSettings`.
4. Add `orbit/test/audio-layer.test.mjs` to whatever runs `orbit`'s `npm test` (it already matches `test/*.test.mjs`).

### Step 1. Flight (SheeT `src/audio.js`), lowest risk

Keep `src/audio.js` and every exported name; change only its inside, so the 40 call sites in `flight.js`, `landing.js`,
`menus.js`, `ship-reveal.js`, `shipSelector.js`, `wing.js`, `intro.js` and `engine.js` do not move.

| Today in `src/audio.js` | Becomes |
| --- | --- |
| `prepareSoundEffects()` (called in the Start gesture by `intro.js:32`, `shipSelector.js:485`, `engine.js:18`) | `audio.unlock()` then `audio.load(MANIFEST)` once. The four `sfx_*.mp4` files become `weapon.blaster.fire.1` (`laser1`), `enemy.large.death.1` (`lose`), `shield.down`, `shield.up` |
| `output()`, `applyVolume()`, the `onSettings` hook, `ready()`, `throttled()`, `MAX_VOICES`, `active`, `lastPlayed` | Deleted: the mixer, `audio.settings`, the category limits and the retrigger gap replace them |
| `createSound(name, rate)` and `playLaser`, `playSpread`, `playPlasma` | `() => audio.play('weapon.blaster.fire.1', {rate})` with `minInterval:.09` in the manifest. `flight.js:236` can pass `{x}` from the ship's screen position later |
| `playExplosion`, `playShieldDown`, `playShieldUp` | `audio.play('enemy.large.death.1')`, `('shield.down')`, `('shield.up')` |
| `tone()`, `noise()` (private) | Deleted. Each caller becomes a recipe in the manifest, copied number for number: `slide` becomes `to: max(30, freq*slide)`, `volume` becomes `gain`, `delay` stays |
| `playPickup(kind)` | `pickup.powerup.collect` as a recipe function of `{kind}`, `minInterval:.05` |
| `playShard`, `playKill(big)`, `playMissile` | `pickup.shard.collect.1` (`.045`), `enemy.small.death.1` and `enemy.large.death.1` (`.05`), `weapon.missile.launch.1` (`.12`) |
| `playNova` | `ability.nova.fire.1` with `duck:[.5,30,600,400]` |
| `playStage`, `playBossWarning`, `playMatch`, `playDenied`, `playClick` | `stinger.stage.clear`, `boss.guardian.warning` (category `alarm`), `ui.match.found`, `ui.error`, `ui.press` |
| `playExtractCharge`, `playExtractDone` | `extract.charge`, `extract.done` |
| `playHullScan`, `playHullArrival(tier)` | `ui.hull.scan`, `ui.hull.arrive` as a recipe function of `{tier}` |
| `startHum(pitch)`, `stopHum()` | `hum = audio.drone({type:'sawtooth', freq:110*pitch, gain:.045, lfo:{freq:17, depth:12}}, {key:'weapon.beam.loop', category:'weapon'})`, then `hum.set({freq})`, `hum.stop(150)` |
| `stopMusic()`, `playBackgroundMusic()` (stubs) | `audio.music.stop()`, `audio.music.set('flight.stage' + n)` once K-2 files exist; until then they stay silent with no error |

Check after: the existing flight tests, then by ear on a phone and a desktop that every cue still fires and none is
louder than before (the old chain had no per-bus gain; `effects:1` keeps it equal).

### Step 2. Planet (`orbit/src`), no existing audio to replace

1. In `orbit/src/planet.ts` (it already knows `hosted` and posts to the parent at line 40):
   `const audio = sharedAudioLayer()`; call `audio.unlock()` in its first `pointerdown` or `keydown` handler for the
   standalone case.
2. `await audio.ready(GROUND_NAMES)` and `audio.music.preload('ground.' + world)` before it posts `ready` to the host
   (5.2: "report readiness, not time").
3. `audio.music.set('ground.' + world)` at first frame; `audio.music.state('combat')` when the skirmish starts
   (`skirmish.ts`), `'boss'` when the Keeper wakes (`keeper.ts`), `'calm'` after; stingers at the Keeper's entrance and
   death and at the exit film.
4. Sounds are all new (K-3): weapon fire, hits by material, enemy anticipation, footsteps, ambience. Pass `x` from the
   projected screen position.
5. On leave: stop held voices; do not dispose the host's layer.

### Step 3. Race (`quantum/src/state.js`), the riskiest

The race source is not a module: `orbit/vite.config.mjs` (lines 28 to 33) and `quantum/build.mjs` (line 11) concatenate
`sim.mjs, state.js, detail.js, gateway.js, art.js, ui.js, online.js, touch-guard.js, drive.js` into one function body,
`mount(THREE, platform)` for the embedded race and an inline script with `platform = null` for the standalone
`quantum-sheet.html`. So the layer cannot be imported from `state.js`.

1. Embedded: `orbit/src/racing.ts` builds `platform`; add `audio: sharedAudioLayer({base: import.meta.url})` to it.
   Standalone: `quantum/build.mjs` adds `orbit/src/audio-layer.js` to its list (its `replace(/^export /gm,'')` already
   strips exports) and `state.js` uses `platform?.audio ?? sharedAudioLayer()`.
2. Replace in `quantum/src/state.js`:

| Today | Becomes |
| --- | --- |
| `sound()` (line 16) and `window.addEventListener('pointerdown', sound)` (line 31) | `audio.unlock()` on `pointerdown`; the `AudioContext`, `master` and their creation go |
| `tone(f, d, type, vol, to, music)` (line 10), 20 or so callers in `drive.js`, `ui.js`, `online.js` | Keep the function and its signature as a shim: `audio.tone({freq:f, to, duration:d, type, gain:vol, attack:0}, {category: music ? 'score' : 'impact', key:'race.'+f})`. `cfg.fx` and `cfg.music` multipliers go (the buses do it). Rename callers to K-3 names afterwards, one at a time |
| `engine` and `thrust`, `whine` and `filterGain` (lines 20, 21), driven at `drive.js:196` and in `mix(p)` (line 47) | Two `audio.drone(...)` handles, `engine.race.thrust` and `engine.race.whine`, updated with `.set({freq, gain}, ms)`; stop both on leave |
| The 119 ms `setInterval` beat (lines 22 to 29) | Stays as it is at first, through the `tone` shim on the `score` category, so it is ducked and follows the Music level. Removed when K-2 delivers `race.*` tracks |
| `score(index)` (line 33) with `scoreDeck`, `scoreGain` | `audio.music.define('race.phase'+index, {stream:true, bpm, stems:{calm: url}})` and `audio.music.set(...)`. `mix()`'s `scoreGain` line becomes `audio.trim('music', game && !paused ? 1 : 0, 180)` |
| The `visibilitychange` handler (line 57) | Keep `window.onblur()` and `last = performance.now()`; drop the `audio.suspend()` and `audio.resume()` calls (the layer does it) |
| `cfg.volume`, `cfg.music`, `cfg.fx`, `cfg.ui` (line 3) and the race's options screen | Standalone: `audio.settings({volume:cfg.volume, music:cfg.music, effects:cfg.fx, interface:cfg.ui})`. Embedded: the host's settings rule and the race's own sliders are hidden |

**Riskiest step: this one, and inside it the levels.** Three things can go wrong together.

- *Loudness.* The race multiplies every tone by `cfg.fx` (0.6) or `cfg.music` (0.24) and a master of 0.48; the flight
  uses a master of 0.8 and no bus gain. Moved onto one mixer with one set of sliders, the race will be about 1.7 times
  louder on effects, and its beat about 5 times louder, unless each recipe's `gain` is rescaled when it is ported
  (effects by 0.36, beat by 0.14 against the layer's defaults, to be confirmed by ear). The limiter will hide the
  mistake as pumping instead of clipping.
- *Voice limits against a design that had none.* The race relies on unlimited overlapping tones: the beat alone holds
  up to about eight voices. With the wrong category the engine or the beat would be stolen by hits. That is why `score`
  and `engine` are separate categories; check `stats().stolen` and `dropped.limit` stay at 0 in a quiet lap.
- *Two build paths.* A change to `state.js` must work in the embedded build and in `quantum/build.mjs`'s standalone
  page, and the standalone's test (`quantum/test.mjs`) imports `sim.mjs` only, so nothing automatic covers audio there.

Do it behind a switch (`platform.audio` present or not) so the old code path stays for one release.

### Step 4. Seams (K-2)

1. Host owns the music: the flight sets `flight.stageN`; when the guardian spawns it also calls
   `audio.music.preload('ground.' + world)`; `warmRace()` in SheeT `src/wormhole.js` (line 50) does the same for the
   race track.
2. During a tunnel shot the outgoing runtime does nothing to the music; the incoming one calls `music.set(next)` at its
   first real frame, which cross-fades. A stinger (`stinger.warp`) on the stingers bus covers the cut itself.
3. Add to `frame-gate`: between `cut:*:start` and `cut:*:end` no `decodeAudioData` may be pending
   (`audio.stats().loading === 0`).

## 6. Verified and not verified

Verified (unit level, fake context, Node 26): the 28 tests in `orbit/test/audio-layer.test.mjs`; the file passes
`tsc --allowJs --checkJs --strict` on its own.

Not verified, because no browser was run: real output on any device; that the limiter settings sound right; autoplay
unlock on iOS Safari and that a gesture inside a frame unlocks the host's context; `navigator.audioSession` on a real
iPhone and the ring switch; `MediaElementSource` behaviour for streamed music after a suspend; sample-accurate stem
sync and bar timing by ear; decode time of a 3 MB sprite on a phone; behaviour when the frame that defined a recipe is
removed. Each needs a device check when step 1 lands.
