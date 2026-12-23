# Web polish · issues

| ID | Priority, state | Owner | Reproduction | Acceptance | Evidence, commit |
|---|---|---|---|---|---|
| W-01 | P0 open, partial improvement | Codex (rendering), Claude measured | Defeat the stage 4 boss and land. The picture freezes 0.9 to 3.0 s on entry and about 1.5 s on return. | No frame over 100 ms across ten visits at 1440p on the target desktop. | df83314 and 491c37e, VALIDATION.md, evidence/codex/transition-*.json and visits-pacing*.json |
| W-02 | P0 open | Claude | Auto quality at 2560 × 1440 or 3440 × 1440 on a desktop draws flight at 1.3 MP and stretches it. | Auto on a fine-pointer desktop starts at native resolution up to the High budget and still sheds load under measured strain. | flight-budget.js |
| W-03 | P1 ready for review | Codex | Die on the planet without moving: the camera sinks into the floor behind the "Signal lost" card. | Camera holds a readable view of the pilot on death. | df83314, evidence/codex/lost-*.jpg, orbit/test/presentation.py |
| W-04 | P1 ready for review | Codex | Hangar at 2560 × 1440: one 450 px card in the centre of the screen. | Desktop hangar uses the available width without stretching phone controls. | SheeT 4bcb5cd, evidence/codex/hangar2-*.jpg |
| W-05 | P0 open | Claude | Owner reports broken online co-op. | Two independent clients through queue, match, play, death, spectate, extraction and rewards; reconnect. | not run yet |
| W-06 | P0 open | Claude | Owner reports extraction in space failing after a planet visit. | Extract succeeds after one, two and three planet returns in one session, banked once. | Single seeded guest return passed. Repeated account returns remain open. |
| W-07 | P2 open | Claude | `node --test test/*.test.js` on Windows: "production portal server is syntactically valid" builds a path of `F:\F:\…`. | Test passes on Windows and Linux. | base run |
| W-08 | P1 ready for review | Codex | Hosted ascent immediately returned on prepared acknowledgement. | Show four foreground seconds and return once. | df83314, route5 and visibility replay in VALIDATION.md |
| W-09 | P1 ready for review | Codex | Enter embedded race at stage 2 on portrait. Distant well obscures the starting grid. | Clear launch lane and readable instruments in both orientations. | df83314, race-before and race-final captures |
| W-10 | P2 ready for review | Codex | Upper left hard edge of sky during outbound bank. | Preserve visible star density to all corners on 16:9. | 77c9e81, route4 and route5 countdown captures |
