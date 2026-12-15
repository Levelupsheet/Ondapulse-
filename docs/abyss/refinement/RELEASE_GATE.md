# Release gate · HOLD

15 December 2026. The owner authorized main and the existing EC2 workflow after mandatory validation. No main ref, workflow, public route, account, database or AWS configuration was changed. The paired branch is `codex/abyss-refinement-v3` in both repositories.

## Source and artifact identities

| Item | Revision or digest |
|---|---|
| Onda main at inspection | `69d1c399f2cadc215b085c1c5d12dea5e99e66ed` |
| SheeT main at inspection | `e2b3307e9d343760f08b62c951ee1875b4219d5b` |
| Previous Onda pin | `7e702a637801992f50b5c898490ac51a51a2baa2` |
| Previous SheeT pin | `e2b3307e9d343760f08b62c951ee1875b4219d5b` |
| Candidate Onda source | `fabe06bbf0f6add01966037f81f7367b32042dce` |
| Candidate Onda tree | `1a3f72bc92b13a639c78e6ee08c37093442e3418` |
| Candidate SheeT source | `99a04329195a7f4e96eefa5ba995b1244674e52c` |
| Candidate SheeT tree | `7b921398c24fb1fdc779d46229d6e8c250245abd` |
| Manifest checkpoint | `9c75824428e20a096dfdf7425dcabb27c131f988` |
| Onda archive SHA-256 | `1d6f245906d08a64c8f31ff58c3845d89665f58b525a0ee4010e0127383f60fc` |
| Abyss archive SHA-256 | `2463d4c706e6aad733c9ba75f43150d3df9154009eae3abb8b6691f69e3437d9` |

The source pin precedes the manifest commit by design. Verified Git object trees were identical to the local trees. The follow-up trace program only runs on loopback. Previous pins are repository evidence. The live generation SHA is unknown.

## Results and open gates

- The [paired replay](EVIDENCE/REPLAY.md) passed 250 suite tests. The software 3D pair completed the latest reconnect case near 16 FPS per client. The boss run with competing disk activity fell near 11 FPS. The [sustained runs](EVIDENCE/PERFORMANCE.md) under shared CPU load averaged 23.29 FPS desktop and 18.06 FPS ground. Graphics targets remain open. Package build-only generation `20261215T151644761400Z` used the actual production-mode release script with a private UNIVERSE_ROOT and verified tree cache. It packaged Onda and Abyss only. Both tar checksums, the existing archive validator and all 12 served immutable orbit assets passed. The 179 MiB flight archive includes about 4.7 MiB of planetary assets before compression. Onda was about 3.3 MiB archived.
- The marker `planet=kestrel-v3` pairs the runtime with its authority. The packaged server reported `abyssPlanet=true` and an explicit `ABYSS_PLANET_V1=0` override reported false. The standalone smoke used no DB or ledger credentials. It therefore reported database and live rewards false. The account tests exercised two isolated databases and the match fixture used its own temporary store. Client build switches are VITE_ABYSS_ENCOUNTERS and VITE_ABYSS_PLANET. Server defaults are ABYSS_ENCOUNTERS_V2 and ABYSS_PLANET_V1. Explicit operator overrides still apply.
- Read-only public probes returned 200 for the portal, flight HTML, flight health and Onda API health. The latter reported database true, live true and rules v12. The flight asset was `SheeTyGame-DOy-0efl.js`. The public /orbit/planet.html still returned 404. This is the pre-release service.
- [Performance](EVIDENCE/PERFORMANCE.md) remains below the verification threshold. No direct physical GPU, iOS, Android, controller, independent live pilots or authenticated staging host were available. Public device and network checks remain open. Production generation status, CPU, memory, disk headroom, egress and cost were not accessible. No additional paid resources were provisioned. Actual monthly headroom is unknown.
- Read-only requests from this runner to both configured staging health paths returned 503 text/plain. The runner cannot establish whether a private staging instance is online. Neither a staging login nor a production write was attempted. Real OAuth, two separate networks, EC2 utilization, database backup and deployment outcome remain unverified.
- No schema diff. No live database operation or backup was attempted. Retain the normal protected database dump and migration checks at activation. Rollback tests exercised generation switching and failed activation recovery in a temporary root. Live rollback has not been run.

## When cleared

1. Recheck both main heads. If changed, integrate without force and rerun the gates against new pins. Never substitute a documentation commit for a verified source tree.
2. Close the outstanding device and staging checks. Review [the register](FEATURE_REGISTER.md) and run another full integrated mission. Move the validated flight ref first. Integrate the paired web manifest last through existing branch protections.
3. Observe the SheeTy Universe production workflow. It uses GitHub Actions verification and AWS SSM only when SHEETY_DEPLOY_ENABLED is true. Confirm the actual generation, both revisions, backups, host headroom, active flags and HTTPS health. Validate the live portal, identity, planet route and its content types. Confirm resume, pickup settlement and two independent pilots before recording PASS.
4. If the activated generation fails, the deployer restores the prior link automatically. The documented operator fallback is `./deploy-all.sh --production --rollback --approve-production` from the deployment checkout. Verify both services and existing balances again. Never restore database contents automatically.

[Continuation](HANDOFF.md)
