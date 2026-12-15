# SheeTy Abyss Web · continuation

15 December 2026 · Candidate preserved on `codex/abyss-refinement-v3` in both Levelupsheet repositories. Start with [active work](ACTIVE_FEATURE.md), [all 32 systems](FEATURE_REGISTER.md), [defects](BUGS.md), [decisions](DECISIONS.md), [reproduction commands](EVIDENCE/RUNS.md), [timing](EVIDENCE/PERFORMANCE.md) and [release controls](RELEASE_GATE.md).

## Last checkpoint

- Paired Onda source `fabe06bbf0f6add01966037f81f7367b32042dce` with flight `99a04329195a7f4e96eefa5ba995b1244674e52c` in Onda manifest commit `9c75824428e20a096dfdf7425dcabb27c131f988`. Subsequent web commits hold diagnostics and records. The tested trees match GitHub. A mirror may use different local commit IDs. Verify the exact tree IDs in [release controls](RELEASE_GATE.md).
- Replayed both stage 4 → 5 and 8 → 9 with two required space defeats, a single automatic landing, Keeper defeat and shard pickup, local boarding and restored flight. Confirmed a two-client WebGL kill at tick 427 and a second shared kill at tick 592 with elevated delay on Canvas. The high-delay run recovered across a 2.835-second response gap. Two separate browsers also signed in via the isolated broker and joined stage five after complete unaccelerated stage-four and stage-five runs. The full shared follow-up killed Lancer on tick 2,886 in both browsers, picked up one shard each and verified the two separate bank balances. See [replay and captures](EVIDENCE/REPLAY.md).
- Completed clean packaging, 250 tests, SQL account and retry cases, two release flag states, 12 asset responses, the ten-visit test, waypoint coverage, 3,048 static terrain camera samples, five-color comparisons, controller and multi-touch emulation, and offline sound checks. The second-cycle register has 16 scoped passes, 13 in progress, one performance failure and two blocked. No feature is marked deployed.
- Production health was read only. The live planet URL still returned HTTP 404. Keep the package off main while the gates remain open. No AWS change, production data operation or new infrastructure was performed. No deployment runs in the background. Check both working trees before continuing.

## Latest endurance checkpoint

On the paired source, the shared CPU ran 1,202 seconds of desktop Auto and 51 full WebGPU ground extractions with 1206.52 seconds of active ground combat. No page errors were recorded. Desktop averaged 23.29 FPS and fell back to Canvas during the third minute. Ground averaged 18.06 FPS. **SA-31 remains failed**. The next task is the isolated hardware-backed desktop run in [ACTIVE_FEATURE.md](ACTIVE_FEATURE.md). Port the resulting diagnostic traces back to this register before any graphics retuning.

The longer broker and economy evidence is in web 49674e37 and terrain camera probes in 0e11b2b9. QA and documentation are separate from the pinned runtime. Recheck both remote main heads before any eventual integration.

## Checkpoint references

Earlier integration checkpoints were Onda 13e1dd9b with SheeT 095ce628, then Onda 9c603e58 with SheeT cc4ed2e7. The first second-cycle manifest 1dbdc3d3 paired the same server with SheeT 53c76452 before the desktop shader change. All remain on the remote branch histories. A [960-run economy audit](EVIDENCE/BALANCE.md) verified that 432 losses excluded unsecured cargo and 528 extractions each carried two boss shards. Review the nonmonotonic stage-eight difficulty and high late-stage yield without repricing existing rewards from bot results alone. The matched software Auto sample improved from 29.91 FPS on main to 49.26 FPS. The desktop target remains unmet.

The flight checkout has a deterministic 60 Hz JavaScript rules engine and a Three.js and Canvas view. There is no active Phaser entry point in this baseline. Do not introduce a second simulation. Ground uses the existing modular Orbit renderer. Both sides share the same simulation source byte for byte.

## Resume without replaying finished work

1. Check out the two remote refinement branches in adjacent folders named web and flight. Verify both trees recorded in [release controls](RELEASE_GATE.md), and compare to current main before applying further work. Never overwrite another developer’s changes.
2. Resume **SA-31** with the hardware-backed desktop command in [ACTIVE_FEATURE.md](ACTIVE_FEATURE.md). The next independent check is two authenticated staging pilots on separate networks using **SA-26**. Collect pair packet intervals, input latency, a disconnect and a surviving partner report. Ground multiplayer remains off.
3. Complete device-only checks for SA-13, SA-15, SA-24, SA-29 and SA-30. Use the retained receipts to finish staging identity and official score checks for SA-28. Continue every IN_PROGRESS item in the register. In particular, validate the automated stage-eight and late-stage balance results with human input before retuning. Preserve the old repair paths for legacy data.
4. Rerun the complete gameplay, purchasing and persistence matrix. Refresh the evidence for changed inputs. Any new release code requires new verified pins, a fresh build-only package and both regression suites. Advance main and the existing protected deployment only after all mandatory checks are green. Record workflow, deployed SHA, host metrics and public smoke outcomes. Retain rollback.

**Current decision** — hold main and deployment. The branch tests do not establish production delivery. The old live planet route returned 404. The work does not schedule a recurring background agent.
