# SheeTy Abyss Web V4 progress

## 16 December 2026 · first engineering pass

The active feature is the flight, planet and extraction loop. Nothing has passed all V4 gates. The [registry](FEATURE_REGISTRY.md) tracks 63 V4 systems with their [criteria](ACCEPTANCE_CRITERIA.md). Retain the [32 earlier systems](refinement/FEATURE_REGISTER.md), their [history](refinement/HANDOFF.md) and the [prior release evidence](refinement/RELEASE_GATE.md) as earlier checkpoints.

### Scope and sources

Reviewed the full attached Web V4 directive, Web Persistent Refinement V3, the available Universe master development V2 and earlier supplied version, and the separate repository Universe V2 intelligence, economy and infrastructure directive. Reviewed five distinct reference screenshots. The original standalone Universe V1.3–1.5, older Phaser V5 and complete earlier V8/V9 instruction texts were unavailable as separate authoritative documents. Prior summaries are context only. Follow the known contracts and flag any missing source before relying on it. Ascension and other games are out of scope.

### Implementation checkpoints

Both projects use branch `codex/abyss-web-v4`. The checkpoints below refer to GitHub revisions. Later documentation-only commits leave the runtime source intact.

| Work | Client, Levelupsheet/SheeT | Authority and planet, Levelupsheet/Ondapulse- | Observation |
|---|---|---|---|
| Starting main | 99a04329195a7f4e96eefa5ba995b1244674e52c | 0bd107f37e50e0c8fdc21c1859344a71ed56cb23 | Paired V3 runtime with rules v12 |
| A02, A07, C01, E01–03 | 9324c10d, 22ea9ae4 | 80dd4846, 5750f226 | Mission hull, preparation messages, foreground countdown, input grace, restored resolution and ten visits |
| P01 | 5dd6538d | Unchanged | Opt-in install, offline notice, safe update and rollback |
| C01–02 | 9dcca852 | 0696c9dd | Shared flight mesh on all 15 arrivals and touchdowns |
| P02–03, A04–06 | be9b586d | 29139503 | Entry and ascent cues, frame preparation and lower fill cost. See [captures](evidence/) at b34a390a |
| C03 | e17560254df3bc65c076e54788d2fb994c7cee6e | a59164991613a48d1621bd78bc2850ab145c0994 | Server world ID and content revision drive terrain, vapor, color, arrival and result. Replayed signed resume. |
| A04, A06, V01–02 | e0e31f9b38eec151431cb8d55496604a1c1be3da | Runtime unchanged. Test harness cf274ca1 | Warm vanishing point and [three-way comparison](evidence/warp.jpg). Preserve the existing higher detail shader. |

### Findings

- The old landing renderer selected one of three tinted meshes even when a different flight silhouette belonged to that livery. The new model derives its raised geometry from the same pixels as flight. Watch for edge loss on dark paint and the single JPEG. The renderer still needs a close-range materials and underside pass.
- The coarse Auto buffer could shrink below the CSS play area and retain pressure across scene changes. Reset on preparation and handover. Refitting solved the measured sharpness issue in the loopback fixture. Software frame pacing still misses the target. See [measurements](PERFORMANCE_BENCHMARKS.md).
- The prior manual summary is replaced on V4 successful hosted visits. The visible timer pauses while hidden. Flight pre-renders one quiet frame and the service remains responsible for cargo, stage and entry timing. One initial regression rejected a valid short first input. The revised lease handles immediate and late arrivals with the normal bounds after consumption.
- Local two-player tests exercised two isolated browsers and the existing identity and game services. The reported live failure did not reproduce in this environment. Do not mark it resolved without independent network validation.
- The first stage eight browser replay exposed a loadout-dependent result. The random selector could yield a common ship which died before killing the Rift Leviathan. A follow-up reproduces this with ordinary simulation steps and changes only pilot steering. See [tuning](DECISIONS.md).

Use [test results](TEST_MATRIX.md), [visual review](VISUAL_QUALITY_STANDARDS.md), [assets](ASSET_MANIFEST.md), [bugs](KNOWN_BUGS.md), [handoff](SESSION_HANDOFF.md) and [next task](NEXT_TASK.md) together. A compiled feature remains open until measured play and visual review support acceptance.
