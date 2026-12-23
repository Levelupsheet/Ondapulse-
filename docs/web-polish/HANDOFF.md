# Web polish · handoff log

Newest entry first. Each entry: who, what changed, what the other agent needs.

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
