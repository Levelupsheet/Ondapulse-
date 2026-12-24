# The effect kit

Directive V2.0, foundation 5.3 ("One effect kit"), with the budgets of 5.5 and the flash rule of 2.7 (rule 9).
One set of effect definitions, one runtime that plays them, and two thin renderers: WebGPU/TSL for the
planet and the race, WebGL for the flight.

**State on 2026-12-24: the kit is built, tested and shown in two demo pages, and the planet (ground
combat) draws its combat effects with it** (see "Planet: what was done" under the integration plan).
Flight and race do not call it yet.

## Files

| File | What it is |
| --- | --- |
| `orbit/src/fx/defs.js` | The effects as data, the tier table, `validate`, `cost`, `fit`, `reduce`, the event tables. No imports. |
| `orbit/src/fx/core.js` | The runtime: pools, timelines, emission, ribbons, the camera and screen values, the flash limiter, the generated sprite sheet. No imports from three. |
| `orbit/src/fx/kit.ts` | WebGPU/TSL back end (three 0.180, `three/webgpu`; also runs on its WebGL2 fallback). |
| `orbit/src/fx/demo.ts`, `orbit/fx-demo.html`, `orbit/fx-demo.vite.config.mjs` | Demo page for that back end, with its own vite config. |
| `orbit/test/fx-defs.test.mjs` | `node --test orbit/test/fx-defs.test.mjs` (20 tests, no browser). |
| `SheeT/src/fx/defs.js`, `SheeT/src/fx/core.js` | Byte-identical copies of the two shared files. The test compares them when the checkouts sit side by side. |
| `SheeT/src/fx/kit.js` | WebGL back end (three 0.160, `WebGLRenderer`, `InstancedBufferGeometry` and `ShaderMaterial`). |
| `SheeT/src/fx/demo.js`, `SheeT/fx-demo.html`, `SheeT/fx-demo.vite.config.js` | Demo page for that back end. |

`defs.js` and `core.js` are edited in Ondapulse and copied to SheeT; never edit the copies.

## The data format

An effect is a named list of layers on a timeline measured in simulation ticks (60 a second). Nothing
in a definition is in milliseconds or frames, and `validate` refuses a field that is.

```js
'ground.leap.land':{
 meaning:'ring',            // the layer that carries the gameplay meaning: no tier may drop it
 peak:4,                    // the tick the demo photographs
 radius:3,                  // default radius in effect units, used when the event gives none
 defaults:{ticks:0},        // default span (see below)
 colors:[0xff5a3c,0xffc27a],// colour 'param' and 'param2' when the event gives none
 layers:[
  {id:'ring',kind:'shockwave',role:'meaning',at:0,life:20,size:[.25,1.1],width:.1,color:'param',max:1,overdraw:.12},
  {id:'dust',kind:'sprite',role:'secondary',at:0,life:0,burst:14,/* … */ max:14,overdraw:.1},
  {id:'kick',kind:'camera',at:0,life:14,trauma:.5,zoom:.02,hitStop:3},
  {id:'thud',kind:'cue',at:0,sound:'leap.land',haptic:[3,1,2]}
 ]
}
```

Every layer has `id`, `kind`, `at` (first tick) and `life` (ticks it emits or shows). Every drawn layer
also declares `role` (`meaning`, `primary` or `secondary`), `max` (its worst-case live particle count,
which `validate` checks against what the layer can actually emit) and `overdraw` (the share of a phone
screen it covers at its peak, as a fraction of one full-screen layer).

| Kind | Draws | Notes |
| --- | --- | --- |
| `sprite` | Camera-facing particles from the generated sheet | `burst` or `rate`, `dir`, `speed`, `drag`, `gravity`, `age`, `size`, `stretch` (velocity-aligned), `white` (hot core) |
| `flipbook` | The same, stepping through sheet frames | The blast is frames 0 to 35 |
| `mesh` | Instanced debris (one tetrahedron-like shard) | The first thing a tier drops |
| `ribbon` | A fixed 17-point strip | `mode`: slash arc, path from origin to target, or a trail behind a moving effect |
| `beam` | A stretched quad between two points | Held for the span; `move()` carries both ends |
| `decal` | A flat quad on the ground with a shape function | `shape`: circle, lane, cone, cell (scorch, cracks). `telegraph:true` makes it outline-first |
| `shockwave` | A flat ring that grows | Thin by design |
| `distortion` | Bends the picture behind it | Only on tiers that allow it |
| `light` | One of a fixed set of point lights | Idle lights stay in the scene at intensity 0 |
| `camera` | `trauma`, `zoom`, `hitStop` | Values for the host to apply; the kit never touches a camera |
| `screen` | `flash`, `vignette`, `fringe`, `speedLines` | Values for the host to apply |
| `cue` | `sound`, `haptic` | Handed to the audio layer as data by `fx.cues()`; the kit plays nothing |

**Span.** Some effects last as long as the event says: a telegraph's lead, a projectile's flight, a
held beam. The event gives `ticks`; a layer with `fill:'span'` lasts that long and a layer with
`from:'span'` starts when it ends. So `ground.mortar` with `ticks:40` shows the shell's arc for 40 ticks
and lands its burst, scorch and cue on tick 40.

**Parts.** Layers may carry `part` (`muzzle`, `trail`, `impact`). `fx.spawn('flight.blaster#impact', …)`
plays only those layers, at once, where it is told. A runtime that already knows when a shot hits uses
the parts; one that knows only the launch uses the whole effect with `to` and `ticks`.

**Variants.** `hit.spark` has `variants` keyed by material (`metal`, `organic`, `shield`, `rock`,
`energy`); the event's `variant` picks the colours.

**Repeats.** `repeat:{count,every,scatter}` plays a layer several times, scattered inside the radius.
The boss death is built from it.

**Telegraphs.** `ground.telegraph.circle`, `.lane` and `.cone` are one decal each: a firm outline at
full size from the first tick, an inner edge that grows toward the outline and meets it on the release
tick, a fill of at most 15% opacity, and a colour that is amber until the last nine ticks of the
lead and red after that. The ground stays visible through them (package F, item F-2). `fx.stop(handle)` removes a
telegraph whose attack was cancelled.

### The first effects

`ground.telegraph.circle`, `ground.telegraph.lane`, `ground.telegraph.cone`, `ground.melee.slash`,
`ground.bolt`, `ground.mortar`, `ground.charge.streak`, `ground.leap.land`, `pilot.dodge`, `pilot.pulse`,
`hit.spark`, `death.small`, `death.medium`, `death.large`, `flight.blaster`, `flight.laser`,
`pickup.collect`, `shield.up`, `boss.death`, `race.boost`, `race.emp`, `warp.streak` (22 names).

## Budgets

`BASE_BUDGET` is what one effect may cost at 100%: 120 particles and 1.2 screens of overdraw.
`fit(def, tier)` removes layers until the effect is inside the tier's row, in this order: mesh particles,
lights, distortion, secondary sprites, other secondary layers, primary layers. It never removes the
meaning layer, and never a camera, screen or cue layer (those cost no fill).

| Tier | Budget | Particles | Overdraw | Lights | Debris | Distortion | Soft particles | Sheet cell |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `phone-high` | 100% | 120 | 1.20 | 2 | 12 | yes | no | 64 px |
| `phone-balanced` | 60% | 72 | 0.72 | 1 | 6 | no | no | 64 px |
| `phone-saver` | 35% | 42 | 0.42 | 0 | 0 | no | no | 64 px |
| `desktop-ultra` | 200% | 240 | 2.40 | 6 | 48 | yes | yes | 128 px |
| `desktop-high` | 150% | 180 | 1.80 | 4 | 32 | yes | yes | 128 px |
| `desktop-balanced` | 100% | 120 | 1.20 | 2 | 16 | yes | yes | 128 px |
| `desktop-low` | 60% | 72 | 0.72 | 1 | 8 | no | no | 128 px |

`tierFor(quality, touch)` maps the stored setting (`auto|ultra|high|balanced|saver`) to a row; Ultra on a
touch device reads as `phone-high`. Soft particles exist only in the WebGPU back end (the WebGL back end
has no depth texture to read in the flight's forward pass; the flight is seen from above and its
particles rarely cut through geometry).

The pools are sized once from `BASE_POOL` times the tier's percentage (1,024 sprites, 48 flat quads,
16 beams, 12 ribbons and 48 live effects at 100%). A full pool overwrites its oldest entry and counts
it in `stats().poolOverwrites`; a full effect table retires the effect nearest its end.

### Flash and motion limits

`FLASH = {perSecond:3, windowTicks:60, luminanceCap:.3, reducedCap:.08, largeFrom:.1}`.

- No screen layer may ask for more than `luminanceCap` (validated), and the runtime clamps the summed
  value to it.
- The runtime refuses a fourth large flash (`largeFrom` or more) inside any 60 ticks and counts it in
  `stats().flashesSuppressed`.
- `reduce(def)` is the reduced-motion variant: trauma and zoom are 0, speed lines and fringe are 0, and
  flash is cut to `reducedCap`. Hit-stop stays (it holds a pose; it does not move the view). The runtime
  builds both variants of every effect for every tier at start, so `setReducedMotion` allocates nothing.

## The API

Both back ends have the same one.

```ts
const fx=createFx(THREE,renderer,scene,{tier,reducedMotion,camera,plane,unit})
await fx.prewarm(camera)             // build and compile everything; call it under the loading cover
const handle=fx.spawn('ground.mortar',{position,to,radius:3,ticks:40,tick:sim.tick})
fx.update(sim.tick,alpha)            // once a frame, before the render call
fx.move(handle,position,to)          // carry a held effect (boost, beam, telegraph) with its owner
fx.stop(handle)                      // end it now; a telegraph leaves without its release
fx.cues(cue=>audio.play(cue.sound,cue))  // sound and haptic cues that came due, as data
fx.camera                            // {x,y,roll,zoom,trauma,hitStop}: the host applies them
fx.screen                            // {flash,vignette,fringe,speedLines}: the host applies them
fx.stats()                           // live counts, draw calls added, dropped layers, overwrites
fx.setTier(name); fx.setReducedMotion(on); fx.reset(); fx.dispose()
```

Options: `tier` (or `quality` and `touch`), `reducedMotion`, `camera`, `plane` (`'xz'`: ground is XZ
and Y is up, the planet and race; `'xy'`: the field is XY and Z points at the camera, the flight),
`unit` (world units in one effect unit: 1 on the planet, 40 to 64 logical pixels in the flight),
`lightScale`, `renderOrder`; the WebGL back end also takes `depth` (flattens motion toward the camera)
and `gravity`.

Spawn parameters: `position`, `to` (target, or use `direction` in radians and `length`), `radius`,
`scale`, `color`, `color2`, `ticks` (the span), `tick` (the simulation tick it happened on; default is
the next one), `half` (cone half-angle), `variant`, `flip`.

`spawn` returns a handle, or 0 when the name is unknown (counted in `stats().refused`).
`setTier` may move to a tier of the same or a smaller budget than the one the kit was created with;
going up needs a new kit, because pools are never grown.

**What the back ends do.** Each instance is written once, when it is born (position, velocity, drag,
gravity, birth tick, life, colours, sheet frame); the vertex shader moves it from `uTime`. Only ribbons
and lights are rewritten per frame. Colour is premultiplied (blend One, OneMinusSrcAlpha), so additive
and covering particles share a draw call. The kit adds at most six draw calls (flat, debris, ribbon,
beam, sprite, distortion); a batch with nothing live is hidden and costs none.

**Nothing is created after `prewarm`.** Geometries, materials, the sprite sheet, the lights and every
typed array are made in `createFx`. `prewarm` uploads the sheet and compiles every material with
`renderer.compileAsync` (WebGPU, with the batches shown for one frame because it skips hidden objects)
or `renderer.compile`/`compileAsync` (WebGL). The one exception is the WebGL distortion copy, which is
reallocated in place when the canvas changes size; the texture count does not change.

**Two engine facts the WebGPU back end depends on** (three 0.180): a node material discards fragments
whose alpha is 0 unless `alphaTestNode` is set, which would delete every additive particle; and nested
`select()` nodes and `smoothstep` with reversed edges gave wrong values on WGSL, so the shape code uses
masks and `mix` only.

## Evidence

Demo pages, driven by Playwright in Chromium with `--enable-gpu --use-angle=d3d11` at 390 x 844, on the
development machine (RTX 5060 Ti). Scratch output is under `F:\SheeTyWeb\qa\v23\agent-fx\`; each folder
has a still of every effect at its peak, `_contact.png`, `_contact-moments.png` and `report.json`.

| Run (folder) | What ran | Geometries / textures / programs before and after every effect fired twice | Heaviest three together (`boss.death`, `death.large`, `warp.streak`): frame p95 / worst | Script time per frame, p95 / worst | Same, main thread slowed 4x | Brightest frame above the idle picture |
| --- | --- | --- | --- | --- | --- | --- |
| `orbit-shots` (`phone-high`) | WebGPU itself (NVIDIA adapter, not the fallback) | 10 / 5 / not reported → 10 / 5 | 16.7 / 16.8 ms | 0.4 / 0.5 ms | 1.3 / 2.0 ms | +0.19 |
| `orbit-desktop-ultra` | WebGPU, soft particles and distortion on | 10 / 6 → 10 / 6 | 16.8 / 16.8 ms | 0.4 / 0.7 ms | 1.4 / 2.0 ms | +0.19 |
| `orbit-webgl2-fallback` (`phone-high`) | `kit.ts` on WebGPURenderer's WebGL2 fallback (`forceWebGL`) | 10 / 5 → 10 / 5 | 16.8 / 16.8 ms | 0.3 / 0.4 ms | 0.9 / 1.1 ms | +0.19 |
| `flight-shots` (`phone-high`) | `kit.js` on WebGL2 (three 0.160) | 9 / 3 / 8 → 9 / 3 / 8 | 16.8 / 16.8 ms | 0.2 / 0.2 ms | 0.6 / 0.8 ms | +0.18 |
| `flight-desktop-ultra` | `kit.js` on WebGL2 | 9 / 3 / 8 → 9 / 3 / 8 | 16.7 / 16.8 ms | 0.2 / 0.3 ms | 0.6 / 1.1 ms | +0.18 |

- The counts are `renderer.info.memory.geometries`, `.textures` and `renderer.info.programs.length`, and
  they include the demo's own floor and figures. They were also unchanged after the heaviest-three run.
  The WebGPU renderer does not report a program count, so on that back end "nothing compiles at first
  use" rests on the frame times (no frame over 16.8 ms while every effect fired for the first time
  after `prewarm`), not on a counter.
- Frame time is the gap between animation frames on a 60 Hz display, so 16.7 ms means no frame was
  missed. Script time is `fx.update`, the host's camera work and the render call together; `fx.update`
  alone was at most 0.1 ms unthrottled (1.3 ms worst with all 22 effects firing together, slowed 4x).
- With all 22 effects firing together at 4x slowdown the script-time p95 was 1.7 ms (WebGPU), 2.0 ms
  (WebGL2 fallback, with one 18.7 ms frame in 300 that did not recur in the other runs) and 0.8 ms (flight).
- The kit added at most 6 draw calls (4 for the heaviest three) and 382 live particles of 1,024.
- "Brightest frame" is the rise in the mean luminance of the whole screenshot (0 to 1) over the idle
  picture, stepping through the first seven ticks of each effect that flashes. The cap is 0.3. The
  largest flash value the kit asked for was 0.20. In sequence no two large flashes were closer than
  28 ticks and no three fell inside one second.
- `orbit-phone-saver`, `orbit-reduced` and `flight-reduced` hold stills only. With reduced motion every
  still had trauma 0 and zoom 0 and the largest flash was 0.05; speed lines and fringe are absent.
- Layers dropped across the 22 effects: none on `phone-high` and the three larger desktop tiers, 11 on
  `phone-balanced`, 10 on `desktop-low`, 34 on `phone-saver`.

A desktop graphics card says nothing about a phone's fill rate. The CPU-throttled rows show that the
kit's own script time is small; the frame time on a real phone is not measured.

Rebuild a demo with `npx vite build --config fx-demo.vite.config.mjs --outDir <scratch folder>` in
`orbit/` (`fx-demo.vite.config.js` in SheeT), never into `dist`.

## Adding an effect

1. Add it to `EFFECTS` in `orbit/src/fx/defs.js`. Give exactly one layer `role:'meaning'` and name it in
   `meaning`; give every drawn layer `max` and `overdraw`; write every time in ticks.
2. If a runtime event should fire it, add the event to `EVENTS[runtime]`.
3. If it needs a new picture, paint it into a free cell in `paintAtlas` in `core.js` and name it in
   `ATLAS.frames`. Do not load an image.
4. Copy `defs.js` (and `core.js` if changed) to `SheeT/src/fx/`.
5. Run `node --test orbit/test/fx-defs.test.mjs`. It fails an effect that does not validate, has no
   meaning layer, cannot fit a tier, or flashes above the cap.
6. Add a line for it to `stage` in both demos, rebuild, and look at it at 390 x 844 on `phone-saver`
   and `phone-high`. On `phone-saver` it must still say what it means.

## Integration plan

Step 1 is done (notes at the end of it); steps 2 to 4 are not. The order below is by player-visible gain per change, and
each step is one runtime change that can ship alone.

### 1. Planet (`orbit/src`), first

Create the kit in `buildOutpost` (`orbit/src/outpost.ts`) beside `flux`, with `plane:'xz'`, `unit:1`,
the tier from `tierFor(settings quality, touch)`. Call `fx.prewarm(camera)` where the outpost already
awaits its compile, `fx.update(g.tick, alpha)` where it calls `flux.update(g.events, g.tick, motion)`
(line 730), and `fx.dispose()` beside `flux.dispose()` (line 753). `planet.ts` owns the camera and the
HUD: in `presentFrame` (line 266) add `fx.camera` to the camera it already poses and write `fx.screen`
to the vignette and flash elements; pass `fx.camera.hitStop` to the presentation clock only (the
simulation is never paused by an effect).

Events come from `server/expedition-sim.js` `event(s,kind,x,z,radius,duration,from)`. Fire each one once,
on the frame its tick is first seen, as `fx.spawn(effectFor('planet',e.kind,e), {position:{x:e.x,y:0,z:e.z}, radius:e.radius, ticks:e.duration, tick:e.tick, to:e.from&&…})`.

| Simulation | Effect | Replaces |
| --- | --- | --- |
| `enemy.warn` of kind `charge`, `burst` | `ground.telegraph.lane` for `warn.at - tick` ticks | The lane and sight meshes in `skirmish.ts` and the `flux.warning` marks made at `outpost.ts` 361, placed at 704 onward |
| `enemy.warn` of kind `sweep` | `ground.telegraph.cone` | The sweep arc mesh in `skirmish.ts` |
| `enemy.warn` of kind `leap`, `mortar`, keeper circles | `ground.telegraph.circle` | The `flux.warning` circle atlas (`flux.ts`) and `keeper-field.ts` marks |
| Warn reaches `at`: `charge` | `ground.charge.streak` from the start to the end of the charge | The charge tail in `skirmish.ts` |
| Warn reaches `at`: `leap` | `ground.leap.land` | The landing ring in `skirmish.ts`; the body hop at `outpost.ts` 688 stays |
| Warn reaches `at`: `mortar` | `ground.mortar` (spawn it at the launch with `ticks` = lead, so the arc and landing are one effect) | The blast atlas in `flux.ts` |
| Warn reaches `at`: `burst` | `ground.bolt` per shot | The bolt and tail meshes in `skirmish.ts` |
| Event `slash`, `sweep` | `ground.melee.slash` | The slash and sweep meshes in `skirmish.ts` |
| Event `dodge`, `dashstrike` | `pilot.dodge` | The dash streak in `skirmish.ts` |
| Event `pulse`, `surge` | `pilot.pulse` | The pulse ring, and the `impulse` light at `outpost.ts` 720 to 727 |
| Event `impact` | `hit.spark` on a hit, `ground.mortar#impact` on a miss, `death.large` at radius 5 or more | `flux` blasts; the `impulse` light |
| Event `spark`, `arc` | `hit.spark` (`variant:'metal'` or `'energy'`) | `skirmish.ts` halos |
| Event `rail` | `ground.bolt` | The rail mesh in `skirmish.ts` |
| Event `salvage` | `pickup.collect` in the item's colour | Nothing today |
| Event `shift` | `shield.up` | Nothing today |
| Event `vent` | `ground.leap.land` | `flux` |
| An enemy's health reaches 0 | `death.small`, `.medium`, `.large` by `type`; `boss.death` for the keeper | The scale-out in `outpost.ts` |

Order inside the planet: telegraphs first (they are the owner's readability complaint and are the
smallest change: three spawn calls and the removal of the warn meshes), then releases and deaths, then
the pilot's own effects, then delete `flux.ts`'s blast and warning atlases and the pooled meshes in
`skirmish.ts` once nothing calls them. `downwash.ts` and `spray.ts` are continuous surface effects, not
event effects, and stay.

A cancelled attack must call `fx.stop(handle)`: keep the telegraph's handle on the enemy's view record.

#### Planet: what was done (2026-12-24)

Files: `orbit/src/ground-fx.ts` (new: the director that turns a simulation frame into kit calls),
`outpost.ts`, `skirmish.ts`, `keeper-field.ts`, `optics.ts`, `planet.ts`, and two additions to `fx/kit.ts`.
`defs.js` and `core.js` are unchanged, so the SheeT copies stay byte-identical.

- **Kit additions.** `createFx(..., {effects})` takes a replacement effect table, and `fx.stage(frames)`
  shows every batch for the host's own compile and first draws. The planet uses `stage`, not `prewarm`,
  because it links its pipelines itself in `prepareScene` (`lens.prepare`, then a hidden draw).
- **Tick mapping.** The simulation runs at 30 Hz and kit ticks are 60 a second, so `ground-fx.ts`
  multiplies by `K = 2` and keeps a smooth clock clamped to a few ticks around the last simulation tick.
  A jump in the tick (new visit, resume) calls `fx.reset()`.
- **Planet-local effects** (`GROUND_EFFECTS` in `ground-fx.ts`, built from `EFFECTS`): telegraphs turn hot
  nine simulation ticks before release; `ground.telegraph.aim` (a lane with no cues, re-laid while a shot
  tracks the pilot); `ground.bolt.flight` (a bolt whose flight the simulation owns, so no ribbon);
  `ground.zone.circle|lane|cone` (held ground: pools, painted lines, the Keeper's turning arm);
  `ground.mark` (the fallback ring).
- **Shape comes from the data.** A warning with `from`/`to` and kind `charge` is a lane; one with no
  areas is a tracking lane; one with `reach` and `yaw` is a cone; anything else is one circle per area.
  An event kind the director does not know is still drawn from its fields (`from`, `yaw`, `half`,
  `radius`, life), so a new ability or hostile is never invisible. Presentation never decides timing
  or damage: every size and time is read from the frame.
- **Camera and screen.** `fx.camera` shake is applied after `lookAt` and zoom to the field of view;
  hit-stop freezes a pose clock only (never the simulation or the camera). Reduced motion calls
  `fx.setReducedMotion(true)` and skips the shake. `fx.screen` flash and vignette are one quad in front
  of the lens (`fx screen` in `outpost.ts`). A page layer was tried first and removed: its first paint
  was a 60 to 80 ms raster stall in the browser's GPU process, in the middle of the fight.
- **Reads of the framebuffer cannot be compiled ahead.** The distortion batch (`viewportSharedTexture`)
  and soft particles (`viewportDepthTexture`) throw inside `compileAsync` on the WebGL 2 back end when a
  render target is bound. `outpost.ts` marks those two batches `userData.drawOnly`; `optics.ts` `prepare`
  hides such objects for the compile and the hidden draw that follows builds them.
- **Pre-created for the hand-over** (`muster` and `prepareGround` in `outpost.ts`): every hostile body
  of every wave of the stage (`wavesFor(stage)`), health bars, status rings, hazard rims, markers, the
  shard and pad, the wingmate when present, the engine jets, and both hull finishes. The hull used to
  switch one material between solid and see-through with `needsUpdate`, which rebuilt six pipelines in
  the frame play began; it now swaps between two materials that are both linked and drawn in preparation.
- **Removed:** the telegraph, bolt, slash and ring pools in `skirmish.ts` (status rings remain), the
  Keeper's floor marks and glyph texture in `keeper-field.ts` (its targeting ray remains), the impulse
  light and the `flux` pool in `outpost.ts`. `orbit/src/flux.ts` is no longer imported and can be deleted.
- **Not wired:** audio cues (`fx.cues()` is drained and dropped), `fringe` and `speedLines` screen values.
- **Measured** (frame gate, Chromium, WebGL 2, phone balanced): `cut:film-ground` and `play:ground`
  create no geometry, texture or program. What is left over budget there is not GPU object creation:
  traces show the browser's own raster of HUD elements the first time they paint (`#lock`, `#damage`,
  cooldown buttons), a shader compile in the GPU process. Fixing that is HUD work: paint each HUD state
  once behind the loading cover.

### 2. Flight (`SheeT/src/render3d.js`), second

Create the kit after `world` is made, with `plane:'xy'`, `unit:40` to `64`, `gravity:0`, `depth:.3`, the
scene `world`, and the tier from `tierFor(settings.quality, touch)` (`src/settings.js` already exports a
`tierFor`; import the kit's under another name). Prewarm inside `warmShaders` (line 1639), so the frame
gate's program count is settled before play. The flight has no tick counter in the renderer: use
`clock*60` as the tick and 0 as alpha.

| Today (`render3d.js`) | Effect |
| --- | --- |
| `burst`, `ring`, `spray` in `enemyLeave` (1132 to 1134) | `death.small`, `.medium` or `.large` by `size`, in the record's colour |
| `spray` on enemy damage (1106), boss damage (1446) | `hit.spark` with `variant` by kind |
| Muzzle `burst` (1324) and bolt impact `spray` + `burst` (1338, 1339) | `flight.blaster#muzzle`, `flight.blaster#impact` (the `basicShots` instanced bolts stay as the projectile) |
| Laser | `flight.laser` held with `move()` while it fires |
| Pickup `spray` + `ring` (1373) | `pickup.collect` with `color:r.tint` |
| Repair `ring` (1240), shield pulse `ring` (1268) | `shield.up` |
| Hull damage `spray` and `shake = 1` (1239) | `hit.spark`, and the camera layer through `fx.camera` in `poseCamera` (1010 to 1019) |
| Nova `wave` + `ring` + `burst` (1209) | `pilot.pulse` |
| Stage change `wave` and `warp = 1` (1205) | `warp.streak` |
| Boss deaths (1275 and 1276, 1476 and 1477, 1509 and 1510) | `boss.death` |

Then remove the pools `rings`, `waves`, `blasts`, `chips`, the `effects[]` list and the `THREE.Points`
particle system (`spark`, `spray`, `stepParticles`), and lower `flight-budget.js`'s counts to match.
`fx.screen.flash` goes to the element `hud.js` already uses for the damage edge.

### 3. Race (`quantum/src`, mounted by `orbit/src/racing.ts`), third

`racing.ts` passes a platform object to `mount` (`spray, raceDensity, engines, …`). Add the kit to that
object (`fx: createFx(THREE, renderer, scene, {plane:'xz', unit:1})`, made in `quantum/src/art.js` once
`world` exists, because that file owns the scene) and prewarm it before `wormhole.ready()`.

| Today | Effect |
| --- | --- |
| The EMP torus `wave` in `ordnanceArt` (`art.js` 351 to 357), from `g.fx` entries of kind `EMP-wave` | `race.emp` with `radius:e.range` |
| Other `g.fx` marks (`sim.mjs` 241 to 293: a seeker or mine hit, `blocked` when the target is immune) | `hit.spark`, or `shield.up` when `blocked` |
| `contrails()` and the `trail` line segments shown while `p.fire` or above 223 speed (`art.js` 571, 642) | `race.boost`, held with `move()` on the player's craft |
| `feedbackFX()` sparks (`detail.js` 259) | `hit.spark` with `variant:'metal'` on a scrape |
| Warp and gate zones (`art.js` 490) and the tunnel cut into the race | `warp.streak` |
| Pod collected | `pickup.collect` |

The race's simulation time is `g.t` in seconds: use `g.t*60` as the tick.

### 4. After all three

Feed `fx.cues` to the audio layer (`orbit/src/audio-layer.js`, `docs/abyss/AUDIO_LAYER.md`) so a cue
name plays its sound and haptic. Add `fx.stats()` to the frame gate's report (draw calls added, pool
overwrites, suppressed flashes), and run the gate on each runtime to confirm geometries and textures do
not rise during play with the kit in place.
