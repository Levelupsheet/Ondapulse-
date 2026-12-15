# SheeTy Abyss Web · continuation

15 December 2026 · Candidate preserved on `codex/abyss-refinement-v3` in both Levelupsheet repositories. Start with [active work](ACTIVE_FEATURE.md), [all 32 systems](FEATURE_REGISTER.md), [defects](BUGS.md), [decisions](DECISIONS.md), [reproduction commands](EVIDENCE/RUNS.md), [timing](EVIDENCE/PERFORMANCE.md) and [release controls](RELEASE_GATE.md).

## Last checkpoint

- Integrated the flight, authoritative simulation, new paired package checks and Kestrel IX route. Restored a real signed offer after a reload and completed a stage-four-to-five gameplay mission. Reproduced and fixed the paired reconnect failure. Reconciled the original and new cargo policies.
- Validated archives and directly served the package, including the disabled operator switch. Completed both long diagnostics and the two-store economy probe. No live player state was touched. All intentional edits are in Git. The working checkout must be checked again on resumption. No release or production mutation is pending in a background process.
- The paired manifest points at web `9c603e5860ed83f0c293dae31db1be2541413a7a` and flight `cc4ed2e7fabe0a0a041eade4e384c689ce6b732c`. The web branch tip includes records and QA beyond its source pin. The GitHub source trees and local test trees matched. If local commit IDs were produced by a mirror, use the manifest trees and remote branches as the reference.

## Checkpoint references

The first paired integration is in Onda 13e1dd9b and SheeT 095ce628. The browser suite replay used Onda d5cf34b1 and SheeT c8498343. The final packaged pair is in the deployment manifest. The web branch’s first evidence commit f7f966c5 carries the candidate pins, and b67a4c1a adds the complete register and two-store SQL check. See the branch tip for the final isolated benchmark.

The flight checkout has a deterministic 60 Hz JavaScript rules engine and a Three.js and Canvas view. There is no active Phaser entry point in this baseline. Do not introduce a second simulation. Ground uses the existing modular Orbit renderer. Both sides share the same simulation source byte for byte.

## Resume without replaying finished work

1. Check out the two remote refinement branches in adjacent folders named web and flight. Verify both trees recorded in [release controls](RELEASE_GATE.md), and compare to current main before applying further work. Never overwrite another developer’s changes.
2. Resume **SA-31** with the hardware-backed desktop command in [ACTIVE_FEATURE.md](ACTIVE_FEATURE.md). The next independent check is two authenticated staging pilots on separate networks using **SA-26**. Collect pair packet intervals, input latency, a disconnect and a surviving partner report. Ground multiplayer remains off.
3. Complete device-only checks for SA-13, SA-15, SA-24, SA-29 and SA-30. Use the retained receipts to finish staging identity and official score checks for SA-28. Continue every IN_PROGRESS item in the register. In particular, validate stage-eight and late-stage balance with human input before retuning. Preserve the old repair paths for legacy data.
4. Rerun the complete gameplay, purchasing and persistence matrix. Refresh the evidence for changed inputs. Any new release code requires new verified pins, a fresh build-only package and both regression suites. Advance main and the existing protected deployment only after all mandatory checks are green. Record workflow, deployed SHA, host metrics and public smoke outcomes. Retain rollback.

**Current decision** — hold main and deployment. The branch tests do not establish production delivery. The old live planet route returned 404. The work does not schedule a recurring background agent.
