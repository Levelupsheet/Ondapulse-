# Cinematic V2 release checkpoint

Scope: pre-deployment preparation; no production changes in the development environment.

The portal source is in ecosystem/. The release builder uses pinned application sources and applies the presentation overlays in deploy/universe/navigation.py. The pinned application commits and database migration inventory are unchanged. The original owner-approved media digests match the two files in the pinned Abyss checkout.

| Milestone | Evidence / remaining work |
| --- | --- |
| P0 | Portal and all three product repositories inspected; original main and cinematic branch remain Git recovery points. Live host configuration must be checked at deployment. |
| P1 | Midnight blue/cyan/violet theme, shared surfaces, original orbital designs. Emberfall reference description reviewed; exact visual parity is not a release claim. |
| P2–P5 | Native WebGL orbital disc, projected star field, automatic/low/high settings, six destinations, approved video and existing launch transitions. Browser checks include direct anchors and keyboard preview flow, reduced motion and graphics fallback. |
| P6–P10 | Release-integrated theme overlays for Onda, CheaTSheeT and Abyss, creator and shared services styling; rewards counter reuses database-backed API. Existing product workflows remain in place. Larger individual screen redesign and real-account journey checks remain to be completed. |
| P11 | Registry-driven future showcases, coming-soon action only. |
| P12 | 1440px and 390px portal browser checks; additional application device and assistive-technology coverage pending. |
| P13 | DPR cap, static low quality, paused offscreen rendering. Production video/network performance and physical-device measurement pending. |
| P14 | 115 Node tests, 33 Python deployment tests and 103 pinned education tests passed in local validation. Live account/payment integration and dependency audit remain to verify. |
| P15–P16 | Production deployment and live verification explicitly postponed. Build-only packaging/verification is the next release gate. |
| P17 | This checkpoint records the status. Do not treat partial design and live tests as complete. |

Build rehearsal in an isolated UNIVERSE_ROOT:
```bash
./build-all.sh --production --all
```
Actual host release, only after the reviewed branch is integrated into main and production checks are ready:
```bash
./deploy-all.sh --production --all --approve-production
./deploy-all.sh --production --status
```
Existing rollback:
```bash
./deploy-all.sh --production --rollback --approve-production
```

## Subsequent release validation

- All four original pinned production application packages were built in the isolated environment and verified by check-package.py.
- The CheaTSheeT security audit initially reported two critical advisories. A separate tested dependency commit now pins Next.js 15.5.29, jsPDF 4.2.1, Zod 4.6.7 and patched PostCSS; npm audit reported zero findings for the refreshed production lockfile. All 103 education tests and the Next.js build passed. The deployment manifest now references that exact commit.
- Onda production dependency audit returned zero findings. No additional paid services were provisioned.
- Desktop and mobile public-route smoke checks passed for Onda start/dashboard/account, CheaTSheeT landing and Abyss hangar, plus portal entry, all six previews and responsive navigation. CheaTSheeT was served through a local Next request handler because the test environment prevents the CLI's network-interface enumeration. No live account or credentials were used.
- Community counter fixture checks passed on the selector, rewards and giveaway pages. The database remains the source of the real count.
- Mobile whitepaper overflow from the long contract address was fixed and retested.
- Complete end-to-end deployment, GPU/device performance certification, full screen-by-screen artistic transformation and live account/reward/assessment checks are still outstanding.
