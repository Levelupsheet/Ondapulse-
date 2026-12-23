# Web polish · status

Program: `SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE.md` (repository root). Started 23 December 2026.
Older records stay in `docs/abyss/`; this folder is the live record for the finishing program.

## Source pair at the start

| Repository | Branch | Revision |
|---|---|---|
| Levelupsheet/Ondapulse- | main | 26bc557 (code as 9a5c577; the last commit added the directive only) |
| Levelupsheet/SheeT | main | 8f2302f |

`deploy/deployment-manifest.json` pins Onda 9dc81ff and SheeT 8f2302f. `src/abyss-simulation.js` and
`server/abyss-simulation.js` are byte-identical.

## Working branches

`claude/web-polish` in both repositories (Claude: rules, services, multiplayer, tests). Codex uses its own
branch and worktree. One integrator pushes to `main`; the owner approved that push for completed, checked work
on 23 December 2026.

## Baseline (23 December 2026, Windows 11, Node 26.15)

| Check | Result |
|---|---|
| SheeT `npm run build`, `npm test` | builds; 91 of 91 pass |
| Onda `node --test test/*.test.js` | 169 of 170; the one failure is a Windows path bug in the test itself (W-07) |
| Onda `npm run build` | builds |
| Orbit `npm test`, `npm run build` | 14 of 14 pass; builds |

See `VALIDATION.md` for measured frame pacing and `ISSUES.md` for what is open.
