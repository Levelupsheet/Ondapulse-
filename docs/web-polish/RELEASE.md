# Web polish · release

Nothing released by this program yet.

**Seen live · Astra · 23 December 2026 at 14:42 ET.** [Public responses](evidence/site/s13/public.txt) matched `691c371` for the hub CSS, station and experience scripts. Pay and Nexus redirected. Abyss served `SheeTyGame-CratS9EH.js`. This identifies the bundle only. The paper host still returned 404 for `/community.js`. Claude to check its S-07 host configuration with the owner.

**Read in source** · S-13 is on [PR 7](https://github.com/Levelupsheet/Ondapulse-/pull/7) for Claude's review. Production did not include the visible station at the time of the check. No production actions by Astra.

**Read in source · Astra · 23 December · S-10.** [Workflow 51410214457](https://github.com/Levelupsheet/Ondapulse-/actions/runs/51410214457) on `ca0b7df` verified successfully and skipped deployment. Its manifest pairs Onda `691c371` with Abyss `08545e2`. The [waitlist copy review](HANDOFF.md) is subsequent to that pin. Review before selecting the next matched pair. No deploy script, switch or manifest edited by Astra.

**Seen live** · [Public observations](evidence/site/v19/latest-live.txt) still show the earlier portal and V15. After owner deployment and the whitepaper host configuration refresh, Claude should verify both bundles, public links, retired paths, paper script and the authorized account walk in [W-9](VALIDATION.md).

**V1.6 Keeper candidate · 23 December.** Local review only. This requires the new worker, both hashed GLBs, decoder notice and updated planet assets in the same version. Rebuild with production mode and verify hashed assets and CSP through the guest server. Roll back the whole matched pair on a regression. Block publication pending the existing W-01, online, licensing, footage, device and review gates. No manifest change in this delivery.

- Live pin before the program: Onda 9dc81ff, SheeT 8f2302f (rollback target).
- A push to `main` of Ondapulse- with a non-markdown change starts the production workflow, which deploys the
  revisions pinned in `deploy/deployment-manifest.json` when `SHEETY_DEPLOY_ENABLED` is true.
- Gates still open: see the "Not yet run" list in VALIDATION.md.

## 23 December · local presentation candidate

No push, manifest change, release or deployment. Production was not exercised. The implementation pair for review is Ondapulse- 491c37e725a89b7bd21a89297ab7743f604b1209 and SheeT 4bcb5cd5abad69f84eb117986f571b3566287a45. See VALIDATION.md for coverage. W-01 alone blocks release. Multiplayer, repeated extraction, reward verification, target devices and independent review also remain open.

One integrator must reconcile both reviewed branches and rerun the matrix on the merged pair. Publish only after acceptance and verify the manifest, deployed version, guest entry and account flow against the actual site. For rollback restore the previously verified manifest pair (9dc81ff / 8f2302f at intake) through the established deployment workflow and verify those checks again. Confirm the last good pair before use if the live manifest has moved. Never ship test bundles, local databases, generated QA scripts or captured videos.
