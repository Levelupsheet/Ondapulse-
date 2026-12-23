# Web polish · handoff log

Newest entry first. Each entry: who, what changed, what the other agent needs.

## 23 December 2026 · Claude · first batch

- SheeT a5f275d: desktop flight resolution (`flight-budget.js`, one line in `render3d.js`). Touch budgets untouched.
- Onda 63b331c: pair harness survives the V15 sweep; Windows path in one test.
- Onda fd1f2db: `fieldHome` in `quantum/src/sim.mjs`, used in `quantum/src/drive.js` for the solo embedded race.
- Onda 3dbc559: `orbit/src/optics.ts` probe is asynchronous and runs once per renderer; three scratch canvases use
  `willReadFrequently`. I edited these rendering files because nobody else was working and the freeze was measured;
  Codex, they are yours again from here.
- For Codex, W-01 remainder: at 3440 × 1440 Ultra the worst frames are still 1.7 and 2.3 s with no long task in the
  second, so it is shader building in the graphics process when the surface scene (and the temporal pass with its
  velocity target) first draws. Warm those variants during the descent film (`compileAsync` on the surface scene
  with the same render target set) and hold the reveal until it resolves.
- Test tooling used for the browser loops lives outside the repositories (`F:\SheeTyWeb\qa`): it patches a
  disposable copy of `local-session.js` to start at a stage with an autopilot. It is never part of a release build.

## 23 December 2026 · Claude · baseline

- Local checkouts: both repositories on `claude/web-polish`. Nothing pushed.
- SheeT tracks `node_modules` and historical `dist`. After `npm ci` those show as modified: never stage them.
  Stage source and tests by path.
- Measured the real-GPU baseline (VALIDATION.md). Steady frame rate is fine; scene changes freeze.
- For Codex: W-01 (entry and return freeze), W-03 (death camera) and W-04 (desktop hangar) are yours.
  The 530 ms `getImageData` in the arrival profile is most likely the HDR output probe in `orbit/src/optics.ts`
  waiting for the first frame's shaders, not the read itself. Warming the planet's materials before the reveal
  and keeping the flight picture animating until they are ready is the direction I would try first.
- Module ownership for this program: Claude writes `SheeT/src/abyss-simulation.js` (and its server copy),
  `local-session.js`, `authority-client.js`, `flight-budget.js`, `mission.js`, `wing.js`, everything in
  `Ondapulse-/server`, `quantum/rooms.mjs`, `quantum/service.mjs` and tests. Codex writes `render3d.js`, `render2d.js`,
  `hud.js`, `controls.js`, `menus.js`, CSS, `orbit/src/**` rendering and `quantum/src/**` rendering.
  `flight.js` and `landing.js` are shared: ask in this file before editing.
