# Web polish · release

Nothing released by this program yet.

**V1.6 Keeper candidate · 23 December.** Local review only. This requires the new worker, both hashed GLBs, decoder notice and updated planet assets in the same version. Rebuild with production mode and verify hashed assets and CSP through the guest server. Roll back the whole matched pair on a regression. Block publication pending the existing W-01, online, licensing, footage, device and review gates. No manifest change in this delivery.

- Live pin before the program: Onda 9dc81ff, SheeT 8f2302f (rollback target).
- A push to `main` of Ondapulse- with a non-markdown change starts the production workflow, which deploys the
  revisions pinned in `deploy/deployment-manifest.json` when `SHEETY_DEPLOY_ENABLED` is true.
- Gates still open: see the "Not yet run" list in VALIDATION.md.

## 23 December · local presentation candidate

No push, manifest change, release or deployment. Production was not exercised. The implementation pair for review is Ondapulse- 491c37e725a89b7bd21a89297ab7743f604b1209 and SheeT 4bcb5cd5abad69f84eb117986f571b3566287a45. See VALIDATION.md for coverage. W-01 alone blocks release. Multiplayer, repeated extraction, reward verification, target devices and independent review also remain open.

One integrator must reconcile both reviewed branches and rerun the matrix on the merged pair. Publish only after acceptance and verify the manifest, deployed version, guest entry and account flow against the actual site. For rollback restore the previously verified manifest pair (9dc81ff / 8f2302f at intake) through the established deployment workflow and verify those checks again. Confirm the last good pair before use if the live manifest has moved. Never ship test bundles, local databases, generated QA scripts or captured videos.
