# Web polish · issues

| ID | Priority, state | Owner | Reproduction | Acceptance | Evidence, commit |
|---|---|---|---|---|---|
| W-01 | P0 partly fixed (3dbc559) | Codex (rendering), Claude measured | Defeat the stage 4 boss and land. The picture freezes 0.9 to 3.0 s on entry and about 1.5 s on return. | No frame over 100 ms across ten visits at 1440p on the target desktop. | VALIDATION.md, evidence/baseline-*.json |
| W-02 | P0 fixed, SheeT a5f275d | Claude | Auto quality at 2560 × 1440 or 3440 × 1440 on a desktop draws flight at 1.3 MP and stretches it. | Auto on a fine-pointer desktop starts at native resolution up to the High budget and still sheds load under measured strain. | flight-budget.js |
| W-03 | P1 open | Codex | Die on the planet without moving: the camera sinks into the floor behind the "Signal lost" card. | Camera holds a readable view of the pilot on death. | qa capture, 3440 × 1440 |
| W-04 | P1 open | Codex | Hangar at 2560 × 1440: one 450 px card in the centre of the screen. | Desktop hangar uses the available width without stretching phone controls. | qa capture |
| W-05 | P0 not reproduced on loopback; open for real networks | Claude | Owner reports broken online co-op. | Two independent clients through queue, match, play, death, spectate, extraction and rewards; reconnect. | not run yet |
| W-06 | P0 not reproduced at V15 (guest, one visit, with and without a race); open for signed-in and repeat visits | Claude | Owner reports extraction in space failing after a planet visit. | Extract succeeds after one, two and three planet returns in one session, banked once. | not run yet |
| W-07 | P2 fixed 63b331c | Claude | `node --test test/*.test.js` on Windows: "production portal server is syntactically valid" builds a path of `F:\F:\…`. | Test passes on Windows and Linux. | base run |
| W-08 | P1 fixed fd1f2db | Claude | Fly into a wormhole and do not drive: the race held the pilot for the full ten-minute server window. | Returned to flight 45 s after the last rival finishes, no progress granted. | orbit/test/race-field.test.mjs, evidence/loop-race-idle.log |
| W-09 | P2 open, owner question | Claude | Solo waves from stage 2: a singularity sweeps the back line every 35 s. A ship held on a still aim point is pulled in and destroyed outright with all unbanked shards. Both test drivers died to it until they were taught to climb. | Decide whether capture should stay an instant loss or become heavy damage with a way out. Rules unchanged for now. | server/abyss-simulation.js `gravity`, `capture` |
| W-10 | P2 open | Claude | `npm test` in `quantum` on a Windows checkout: "Missing Three.js distribution" (line endings in the vendor match). Linux CI is unaffected. | Build script tolerates CRLF. | quantum/build.mjs |
| W-11 | P1 open | Claude | The browser loop driver cannot win the ground mission, so the win path is untested end to end. | A ground driver that clears the mission; three full visits in one session. | qa loop driver |
