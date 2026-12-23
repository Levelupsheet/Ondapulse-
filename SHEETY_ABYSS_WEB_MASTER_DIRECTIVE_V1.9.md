# SheeTy Web · Master directive V1.9

**One polished site, one polished game**

December 23, 2026 · Claude Code, Codex CLI and ChatGPT Work (Astra 6.3) · SheeTy Studio

Use this file for the whole web program. Work on [SheeTy Universe](https://www.sheethole.net/) and [SheeTy Abyss](https://abyss.sheethole.net/) in parallel. Keep the first visit, guest launch, participation rewards and free giveaway as high a priority as the game. Continue from the existing builds.

**[4. Use Tripo MCP deliberately](#4-use-tripo-mcp-deliberately)** · Both game CLIs verify access. Codex submits approved asset jobs by default. Claude supplies gameplay constraints and reviews results. One owner per asset.

| Start here | Sections in this file |
|---|---|
| Part I · Team and website | [Owner decisions](#0-owner-decisions-23-december-2026) · [Who does what](#1-who-does-what) · [Site work order](#site-work-order) · [Agent prompts](#7-start-prompts) · [Open questions](#8-questions-for-the-owner) |
| Part I · Player experience and release | [First visit, leaderboards and free participation](#9-first-visit-leaderboards-and-free-participation) · [Site review and release](#10-site-review-and-release) |
| Part II · Game references and implementation | [1. Get the footage](#1-get-the-shared-footage-for-the-game-work) · [2. Inspect the clips](#2-review-the-actual-moments) · [3. Bosses and racing](#3-split-the-first-playable-pass) · [4. Tripo MCP](#4-use-tripo-mcp-deliberately) |
| Part II · Game systems and validation | [5. Flight, co-op, saves and extraction](#5-protect-the-playable-loop) · [6. Hangar and factions](#6-preserve-the-wider-web-program) · [7. Playable tests and handoff](#7-prove-that-the-changes-work) |

Part I governs assignments, site changes and release authority. Part II contains the complete browser-game instructions, including the V1.8 media pack and asset workflow. Each part retains its own section numbers. The owner's latest explicit decisions take priority. No separate V1.8 directive is required to start.

---

**Part I · Team, website and release**

## 0. Owner decisions, 23 December 2026

In the owner's words:

> "The splash page is fine but all other pages on the site may need a face lift and it needs to be cleaned up. Links should be consolidated or removed. Sheet wallet isn't a thing, SheeTy nexus needs to be removed. SheeTy pay removed. Sheet id removed."

> "have Claude cli and codex to work together on developing SheeTy Abyss the web app and have ChatGPT Work Astra 6.3 work on developing and polishing the website and all other links/sub domains within the site to have one polished site and game."

What that fixes:

| # | Decision | Status |
|---|---|---|
| D1 | The splash (black-hole entrance on the root site) stays as it is. | Owner |
| D2 | Every other page may be redesigned and must be cleaned up. | Owner |
| D3 | Links are consolidated or removed. | Owner |
| D4 | "SheeT Wallet" is removed as a product, label and link. | Owner |
| D5 | SheeTy Nexus is removed from the site. | Owner |
| D6 | SheeTy Pay is removed from the site. | Owner |
| D7 | "SheeT ID" is removed from the site. | Owner |
| D8 | Claude Code and Codex CLI build the game; Astra builds the website and the other hosts' public faces. | Owner |
| D9 | On the game, Claude Code is the lead and does the heavy lifting. Codex is the secondary developer and serves Claude: "visuals, ui/ux, polish, SFX, etc." | Owner |

How this directive reads D4 to D7. These readings are the integrator's, not the owner's, and are listed again in section 8 for the owner to confirm or correct:

- **D7, SheeT ID.** The name, the navigation link and the "Your SheeT ID" branding go. **Signing in stays**, because game saves, ships and SheeT Points depend on it. The button says "Log in"; the signed-in panel says "Account". No server sign-in code, cookie, OAuth subject or account row is changed or deleted.
- **D4, Wallet.** The "SheeT Wallet & Rewards" card, the "SheeT Wallet" dialog title and any wallet-linking wording go. A signed-in player still sees their SheeT Points balance, labelled "SheeT Points", in the Account panel and on the rewards page.
- **D6, SheeTy Pay.** The page, every link to it ("SheeTy Pay", "SP marketplace") and its scripts and styles leave the public site. Payments were never live (sandbox only). Server pay code is switched off and left in place; no table, ledger or balance is dropped.
- **D5, Nexus.** It leaves the hub, the galaxy map, the preview dialog, the `/nexus` route and the release package. Its source stays in Git history and on `origin/nexus/v2-outpost`. Nothing else that shares code with it may break.

Removing a link is not permission to delete data. No database change, no user-data deletion and no DNS or host retirement happens under this directive without a separate yes from the owner.

## 1. Who does what

| Area | Claude Code | Codex CLI | Astra (ChatGPT Work 6.3) |
|---|---|---|---|
| Role | **Lead game developer**: does the heavy lifting, sets the game's priorities and tasks, and is the **only integrator** for all three | **Secondary game developer, serving Claude**: visuals, UI/UX, polish and sound effects | Website design and front end |
| Game (`Levelupsheet/SheeT`, and `orbit/`, `quantum/`, `server/abyss-*` in `Levelupsheet/Ondapulse-`) | Gameplay, simulation, server, saves, economy, co-op, bosses, racing rules, tests, contracts; decides what Codex works on next | Renderer, camera, animation, effects, HUD and menus, control feel, sound effects, art pipeline, captures; takes tasks from Claude and builds against Claude's contracts | Read-only. Reports defects; does not edit |
| Root site (`ecosystem/**` in Ondapulse-) | Reviews, runs tests, merges | Read-only | **Owner of these files**, except the frozen splash (section 3) |
| Other hosts' public faces (onda, cheat, whitepaper) | Server and build side of any change | Read-only | Shared header, footer, type and colour only; proposes, does not change behaviour |
| `server/**`, `deploy/**`, `.github/**`, `test/**`, `scripts/**`, package files | **Owner** | Read-only | Read-only. Requests changes through the handoff with a proposed patch |
| Removing Nexus, Pay, Wallet, SheeT ID | Server routes, deploy package, release scripts, workflow, tests | In-game links and HUD text | Hub pages, navigation, copy, styles |
| Release | Integrates, runs gates, pushes when gates pass | Never pushes | Never pushes to `main`; never deploys |

Rules that hold for all three:

1. One writer per file at a time. Claim files in `docs/web-polish/HANDOFF.md` before editing. Do not touch another agent's uncommitted work.
2. Each agent works on its own branch from current `origin/main`: `claude/web-polish`, `codex/<task>`, `astra/site-polish`. An agent that cannot push a branch delivers a patch or zip with a file list and base commit.
3. Claude integrates in sequence, reads every diff, runs the repository's build and tests, and records the result. Nothing reaches `main` with a failing gate.
4. `src/abyss-simulation.js` (SheeT) and `server/abyss-simulation.js` (Ondapulse-) stay byte-identical.
5. A push does not deploy. Production changes only when the owner runs the deploy on the server. Never say something is live without checking the live site.
6. No spending, new accounts, new trackers, new monetisation, new third-party scripts, or changes to sweepstakes rules. For Tripo, follow [Part II §4](#4-use-tripo-mcp-deliberately).
7. Both repositories are public. No secrets, credentials, signed links, private account data, purchased or Epic-published content, or reference recordings go into them.
8. The Unreal project **SheeTy Abyss: Ascension** and unrelated apps are out of scope. Do not open or change them.
9. Evidence or it did not happen: state for each claim whether it was read in source, built, run locally, or seen on the live site.

## 2. The game: Claude Code and Codex CLI

Claude leads. Claude picks the next game task, publishes the state and event contract for it, and hands Codex the presentation half with files, acceptance and captures wanted. Codex does not change gameplay rules, timing, damage, saves or server code; when presentation needs a rule or a field changed, Codex asks Claude with a proposed patch. In [Part II §3](#3-split-the-first-playable-pass), Codex handles the presentation tasks Claude assigns. If Codex has nothing assigned, it takes the next presentation item from `ISSUES.md` and says so in the handoff rather than waiting.

Continue the current build in this order.

1. Fix [P0 regressions](#p0-regressions) in desktop performance, two-player co-op, extraction after landing and first entry.
2. [Verify the footage](#1-get-the-shared-footage-for-the-game-work) and [compare the clips](#2-review-the-actual-moments) with Kestrel IX Relay Keeper, one space boss and one flagship race. Implement [the first playable pass](#3-split-the-first-playable-pass) under the [Tripo MCP rules](#4-use-tripo-mcp-deliberately).
3. Verify [saves, economy and endgame](#saves-economy-and-endgame), [onboarding and hangar](#onboarding-and-hangar) and [faction standings](#factions-and-standings).
4. [Test the playable build](#7-prove-that-the-changes-work) and [record the handoff](#handoff-and-continuation).

What V1.9 adds for the game:

- **In-game clean-up to match the site.** Remove from the game's menus, hangar, loaders and HUD any link or wording for Nexus, SheeTy Pay, "SheeT Wallet" and "SheeT ID". Sign-in reads "Log in" and "Account"; the balance reads "SheeT Points". Codex changes the presentation; Claude changes any server-supplied strings and tests. Remove obsolete CheaTSheeT links from the game.
- **One way back.** The game keeps exactly one "Return to Universe" control, pointing at the root site. Astra specifies its look; Codex implements it; nobody adds a second.
- **Shared look, separate code.** The game keeps its own HUD and renderer. From the site it takes only the shared tokens (midnight navy, cyan, ultraviolet, type scale). They live in `ecosystem/universe.css`; Astra writes them out in `docs/web-polish/SITE_TOKENS.md`, and Codex adopts them in the game when they do not hurt readability in play. The root `DESIGN_SYSTEM.md` is OndaSheeT's own baseline and is not changed.
- **Contract for the site.** Claude publishes, in `docs/web-polish/SITE_CONTRACT.md`, the read-only endpoints and fields the site may show: sign-in state, display name, SheeT Points balance, member count, faction standings, giveaway state. Each entry has units, loading and signed-out states, and a sample. Astra builds only against that file.

## 3. The website: Astra

### Frozen: the splash

Do not redesign or re-time the entrance on the root site: the `#entrance` section of `ecosystem/template.html`, the title reveal, the black-hole target, the horizon video and poster, and the entrance code in `ecosystem/experience.js`. Bug fixes there (first-load reliability, autoplay fallback, reduced motion) are allowed only as the smallest change that fixes a reproduced fault, with a before and after capture, and go through Claude.

### Everything after the splash

Starting point in the repository (verified in source on 23 December, branch `claude/web-polish`):

| What the visitor sees | Where it comes from | Action |
|---|---|---|
| Nav: SheeT ID · SheeTy Pay · Rewards Exchange · My giveaway entries · Privacy | `ecosystem/template.html`, `.service-navigation` | Rebuild as the navigation in the next table |
| "Ecosystem services": SheeT Wallet & Rewards · SheeT Plus & AI · $SheeT | `ecosystem/registry.mjs`, `services` | Section removed; `$SheeT` gets one page (below) |
| Game cards: Quantum SheeT · SheeTy Nexus | `ecosystem/registry.mjs`, `games` | Nexus entry deleted |
| Product cards: OndaSheeT · SheeTy Abyss · SheeT Gaming; future: Ascension | `ecosystem/registry.mjs` | Kept; restyle; see section 8 for OndaSheeT |
| Log-in dialog "Your SheeT ID", wallet block | `ecosystem/template.html`, `#login-dialog` | Renamed "Log in" / "Account"; balance labelled "SheeT Points" |
| Rewards dialog titled "SheeT Wallet", links "SP marketplace", "Official token" | `ecosystem/template.html`, `#rewards-dialog` | Dialog removed; rewards live on the rewards page |
| Pages built by `ecosystem/build.mjs` | `index`, `gaming`, `rewards`, `sweepstakes`, `pay`, `sheet`, `whitepaper`, `privacy` | `pay` removed; the rest redesigned |
| Nexus preview scene and map node | `ecosystem/experience.js`, `galaxy-map.js`, `scenes.js` | Removed |

Target navigation. This is a proposal to build and show the owner, not a settled design:

| Place | Items |
|---|---|
| Header, every page | Brand (to the hub) · Play Abyss · Creator Corner · Rewards · Log in / Account |
| Hub body | One primary card: SheeTy Abyss, "Play". Secondary: Quantum SheeT race, SheeT Gaming (Creator Corner), Ascension (coming soon, clearly a separate PC game), community standings |
| Rewards page | Rewards exchange and "My giveaway entries" as two tabs of one page; the giveaway page keeps its own URL and rules text |
| `$SheeT` page | Contract, audit link and whitepaper link on one page, with the disclaimer |
| Footer, every page | Privacy · $SheeT · giveaway rules · copyright |

Requirements:

- **No dead ends.** Every removed URL (`/pay.html`, `/nexus`, `/#account` as a nav target, any wallet anchor) answers with a redirect to the hub or its replacement, never a 404 or a blank page. Astra lists the redirects; Claude implements the server and nginx side.
- **Copy.** Short, plain, accurate. Nothing described as available that is not. No "wallet", "pay", "marketplace" or "SheeT ID" anywhere a visitor can read it, including titles, alt text, aria labels, meta descriptions and the privacy page. The privacy page must still describe truthfully what sign-in collects.
- **The `$SheeT` disclaimer stays**, word for word unless the owner changes it, on the hub and on the `$SheeT` page.
- **Giveaway.** Restyle only. Rules, eligibility, state list, entry logic and claim flow do not change.
- **One system.** Header, footer, buttons, cards, dialogs, form fields, focus rings and empty states come from one stylesheet and the tokens in `docs/web-polish/SITE_TOKENS.md`. Remove page-specific one-offs (`pay.css`, duplicated rules in `rewards.css`, `whitepaper.css`) as pages move to it.
- **Mobile first.** The owner reviews on an iPhone. Check 375, 390 and 430 px widths, safe areas, 44 px touch targets, no horizontal scroll, no accidental zoom. Then 768, 1280 and 1440 px.
- **Accessibility.** Keyboard reach and visible focus on every control, dialog focus trap and return, contrast at WCAG AA, reduced-motion path, real headings in order, labels on inputs.
- **Performance.** No new framework or third-party script. Images sized and lazy below the fold. The hub after the splash must stay scrollable without jank on a mid-range phone; pause background animation when the tab is hidden.
- **States.** Signed out, signed in, loading, service unavailable and empty are each designed and shown in the evidence.

### The other hosts

Audit first, then align. For each host, record in `docs/web-polish/SITE_AUDIT.md`: what it serves, whether the hub links to it, what it links back to, what it looks like on a phone, and a recommendation: keep and align, redirect, or retire.

| Host | What the repository says it is | Default under V1.9 |
|---|---|---|
| `www.sheethole.net` | The hub (`ecosystem/`) | Redesign after the splash |
| `abyss.sheethole.net` | The game | Game team's; Astra specifies only the return control and shared tokens |
| `onda.sheethole.net` | OndaSheeT finance app, "coming soon" | Align header, footer and return link only; no feature change. It has its own `wallet` page: audit and report, do not remove (section 8) |
| `cheat.sheethole.net` | CheaTSheeT education app | Audit. The hub does not list it today; S-06 removes its links from the game. Recommend keep-hidden, redirect or retire |
| `whitepaper.sheethole.net` | Whitepaper host | Align with the `$SheeT` page or redirect to it |
| `mm.sheethole.net` and any host found on the live site but not here | One stray reference in source | Audit and report |
| `*-staging.sheethole.net` | Staging | Not public navigation; must not be linked from production pages |

Retiring or redirecting a whole host is an owner decision and a Claude task (nginx, DNS, certificates). Astra recommends; it does not act.

### Site work order

| ID | Task | Owner | Done when |
|---|---|---|---|
| S-01 | Link and page audit of the live site and every host; `SITE_AUDIT.md` with every URL, where it is linked from, status code, phone screenshot, keep / merge / redirect / remove | Astra | Owner can read one table and see every link's fate |
| S-02 | Removal pass on the hub: Nexus, Pay, Wallet, SheeT ID wording; navigation rebuilt; redirect list written | Astra | No removed term is visible or reachable; `test/portal.test.js` expectations updated in the same change |
| S-03 | Server and package side of the removals: routes, redirects, release package, deploy scripts, workflow, tests | Claude | Build and tests pass; removed URLs redirect on staging |
| S-04 | Shared shell: header, footer, tokens, components, dialogs | Astra | One stylesheet drives every hub page |
| S-05 | Page redesigns, one page per change: hub body, Creator Corner, rewards + giveaway entries, `$SheeT`, whitepaper, privacy | Astra | Each has phone and desktop captures in all states |
| S-06 | In-game wording and return control | Codex, Claude | Game shows none of the removed terms |
| S-07 | Other hosts aligned to the shell as far as section 3 allows | Astra proposes, Claude builds | Captures per host |
| S-08 | Whole-site walk on a real phone and a desktop: every link clicked, signed out and signed in | Claude runs, Astra reviews captures | Zero dead links; record in `VALIDATION.md` |

S-02 and S-03 land together. A hub that drops a link while the route still serves the old page, or the reverse, is not a finished removal.

## 4. Where the removals reach (for Claude)

Found in source on 23 December. Verify each before editing; this list is a start, not a guarantee of completeness.

- **Nexus:** `nexus/` (whole folder), `ecosystem/registry.mjs`, `build.mjs`, `experience.js`, `galaxy-map.js`, `scenes.js`, `portal-browser-test.py`, `ecosystem/evidence/Nexus-*.jpg`, `test/portal.test.js`, `test/google-oauth.test.js`, `server/google.js`, `deploy/universe/release.py`, `portal.mjs`, `room_routes.py`, `check-package.py`, `render-host.py`, `ci/install-host.sh`, `ci/run-release.sh`, `.github/workflows/universe-production.yml`.
- **SheeTy Pay:** `ecosystem/pay.html`, `pay.css`, `pay-staging.js`, `sheet-market.js`, mentions in `sheet.html`, `rewards-template.html`, `template.html`; `server/pay/**`; `deploy/universe/install-pay-staging.py`, `sheet-market.mjs`, `paypal-sandbox-webhook-*.conf`; `src/app/coming-soon/page.html`; `SHEETY_PAY_READINESS.md`.
- **SheeT ID (name only):** `ecosystem/template.html`, `privacy.html`, `whitepaper.mjs`, `registry.mjs`; visible strings in `server/sheet-id.js`, `server/service.js`, `server/community.js`, `src/app/admin/page.html`. Module names, cookie names and routes do not change.
- **Wallet:** `ecosystem/registry.mjs`, `template.html`, `build.mjs`, `test/portal.test.js`.

Order: switch features off behind existing flags or routes first, prove the site and game still pass, then delete dead front-end files. Server pay code and Nexus source are removed from the release package before anything is deleted from the tree, and deletion from the tree waits for the owner's answer in section 8.

## 5. Gates

Each gate is written **verified**, **failed** or **unverified** with its evidence. [Part II §7](#7-prove-that-the-changes-work) governs the game.

| Gate | Evidence |
|---|---|
| W-1 Removed terms | A search of the built site output and the game bundle for "Nexus", "SheeTy Pay", "SheeT Wallet", "SheeT ID", "marketplace" returns nothing visitor-facing; list any intentional internal hits |
| W-2 Links | Crawl of the staged site from the hub: every internal link 200, every removed URL redirects, no production page links to staging |
| W-3 Splash unchanged | Before and after capture of the entrance on phone and desktop, same build inputs; pixel comparison or side-by-side |
| W-4 Sign-in intact | Signed-out → log in → Account shows name and SheeT Points → game loads the save → sign out. Run on staging with a test account |
| W-5 Giveaway intact | Entry, "my entries" and claim paths behave as before; rules text unchanged (diff) |
| W-6 Phone | Real iPhone Safari where available, else labelled emulation, at the widths in section 3 |
| W-7 Accessibility | Keyboard walk and an automated check per page, with the remaining issues listed |
| W-8 Tests and build | The repository's own build, lint and test commands, with output |
| W-9 Live check | After the owner deploys: bundle name and the W-1, W-2, W-4 checks repeated on production |

## 6. Records

Keep using `docs/web-polish/`: `HANDOFF.md`, `STATUS.md`, `ISSUES.md`, `VALIDATION.md`, `RELEASE.md`. New in V1.9: `SITE_AUDIT.md` and `SITE_TOKENS.md` (Astra), `SITE_CONTRACT.md` (Claude). Every entry names agent, task ID, files claimed, base commit, what was checked and how, what remains, and the next exact action. A note on an unpushed branch is invisible to the others: say where it is.

## 7. Start prompts

### Claude Code

```text
Read both parts of SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md, then docs/web-polish/HANDOFF.md, STATUS.md and ISSUES.md. You are the lead developer of the SheeTy Abyss web game and the only integrator for three agents. You do the heavy lifting: gameplay, simulation, server, saves, economy, co-op, bosses, racing rules and tests. Codex is your secondary developer for visuals, UI/UX, polish and sound effects. Check both checkouts' branch, revision and working tree before changing anything.

Follow Part II sections 1–4. Verify the shared clips against the pinned manifest. Compare the Keeper, a space boss and one wormhole course against the same builds and seeds as Codex. Inspect your Tripo MCP tools and access. Publish gameplay constraints, review the asset register and approve playable comparisons. Codex is the default submitter. Check the recorded owner and task status before any transfer or retry.

Continue the highest-priority unblocked game item (P0 regressions first). For each task, publish the state and event contract, then hand Codex its presentation half in docs/web-polish/HANDOFF.md with files, acceptance and the captures you want. Keep Codex supplied with work; do not wait on it for your own.

Site: Astra owns ecosystem/** except the frozen splash. Your site tasks are S-03, your half of S-06, building what S-07 proposes, and S-08. First publish docs/web-polish/SITE_CONTRACT.md so Astra has real fields to build against. Then prepare the server, route, redirect, package, workflow and test side of removing Nexus, SheeTy Pay, the Wallet wording and the SheeT ID name, using the list in section 4 as a starting point and verifying each entry. Sign-in keeps working: no cookie, route, OAuth subject or account data changes. Switch off before deleting; delete nothing from the tree that section 8 leaves with the owner. No database change, no data deletion, no host retirement.

Apply the first-visit and release checks in Part I sections 9–10. Land S-02 and S-03 together. Integrate Astra's and Codex's work one change at a time after reading the diff and running the build and tests. Push only when gates pass; a push does not deploy, and the owner deploys by hand. Record evidence, remaining issues and the next exact action before stopping.
```

### Codex CLI

```text
Read both parts of SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md, then docs/web-polish/HANDOFF.md, STATUS.md and ISSUES.md. Claude Code is the lead developer of the SheeTy Abyss web game. You are the secondary developer and you work for Claude's tasks: visuals, UI/UX, polish and sound effects, meaning renderer, camera, animation, effects, HUD and menus, control feel, audio, art pipeline and captures. Claude owns gameplay rules, simulation, server, saves and integration; do not change them. If presentation needs a rule, timing or data field changed, ask Claude in the handoff with a proposed patch. Astra owns the website; do not edit ecosystem/**.

Follow Part II sections 1–4. Verify the media, view R01–R04 and the two openings, record the exact moments examined and compare them with playable footage. Inspect your Tripo MCP tools and access. You are the default submitter for approved jobs. Check the asset register, allowance and existing jobs first. Use original briefs. Keep all reference recordings and frames out of Tripo. Apply the seven asset checks and the Part II section 7 performance and handoff requirements.

Take the presentation tasks Claude assigns in docs/web-polish/HANDOFF.md first. If none is assigned, take the highest-priority presentation item in ISSUES.md and say so in the handoff. Add task S-06: remove every in-game link or wording for Nexus, SheeTy Pay, "SheeT Wallet", "SheeT ID" and CheaTSheeT from menus, hangar, loaders and HUD. Sign-in reads "Log in" and "Account"; the balance reads "SheeT Points". Keep exactly one "Return to Universe" control, built to Astra's spec once it is in the handoff; until then keep the current one. Adopt token changes from docs/web-polish/SITE_TOKENS.md only where they do not reduce readability in play, and show a before and after capture.

Claim files in the handoff before editing. Work on your own branch or deliver a bundle with base commit and file list. Do not push, deploy or stage for Claude. Record what you examined, what you changed, captures, and the next exact action.
```

### Astra (ChatGPT Work 6.3) — platform prompt

```text
You are the website designer and front-end developer for the SheeTy Universe site. Two other agents build the browser game SheeTy Abyss: Claude Code leads it and Codex CLI is its secondary developer for visuals, UI/UX, polish and sound. Claude Code is the only integrator: your work reaches the site through Claude's review, and the owner deploys by hand. You never push to main and never deploy.

Goal: one polished, consistent site around one polished game.

Owner decisions (23 December 2026), binding:
- The splash page (the black-hole entrance on www.sheethole.net) is fine. Do not redesign or re-time it.
- Every other page may get a facelift and must be cleaned up.
- Links are consolidated or removed.
- "SheeT Wallet" is not a thing: remove it.
- SheeTy Nexus is removed.
- SheeTy Pay is removed.
- "SheeT ID" is removed.

How to read the removals:
- SheeT ID: remove the name and the nav link. Signing in stays, because game saves and SheeT Points need it. The button says "Log in"; the signed-in panel says "Account".
- Wallet: remove the card, dialog title and wording. A signed-in visitor still sees a balance labelled "SheeT Points".
- SheeTy Pay: remove the page and every link to it, including "SP marketplace".
- Nexus: remove the card, the map node, the preview and the link.
- The "$SheeT disclaimer" text stays word for word.
- The giveaway is restyled only; its rules, eligibility and flow do not change.

Where things are: repository Levelupsheet/Ondapulse- (public). The site is the ecosystem/ folder: template.html (hub and navigation), registry.mjs (cards and services), build.mjs (page generation), universe.css and the per-page templates. The controlling document is SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md at the repository root; read it in full, especially Part I sections 0, 1, 3, 5 and 8–10. If you cannot open it, say so and work from this prompt.

First, state what access you actually have in this workspace: can you read the repository, create a branch, run a build, open the live site, take screenshots at phone width? Do not claim a check you could not run. Label every statement as read in source, built, run locally, or seen live.

Your files: ecosystem/** except the splash (the #entrance section, the title reveal, the horizon video and poster, and the entrance code in experience.js). You do not edit server/, deploy/, .github/, test/ or any game code. Propose portal test expectations to Claude for the paired change. When you need a server change, a redirect or a new data field, write the request and a proposed patch in docs/web-polish/HANDOFF.md for Claude. Build only against the fields in docs/web-polish/SITE_CONTRACT.md; if it is missing, ask for it there and use clearly marked placeholders.

Work in this order, one reviewable change at a time, on branch astra/site-polish from current origin/main (or as a patch with base commit and file list if you cannot push a branch):
S-01 Audit. Every page and link on www.sheethole.net and every sheethole.net host you can find (abyss, onda, cheat, whitepaper, others). One table in docs/web-polish/SITE_AUDIT.md: URL, linked from, what it is, phone screenshot, and keep / merge / redirect / remove with a one-line reason.
S-02 Removal pass on the hub, with the list of redirects every removed URL needs. No dead ends.
S-04 Shared shell: one header, footer, component set and stylesheet. The existing colours and type (midnight navy, cyan, ultraviolet) are in ecosystem/universe.css; write them out as tokens in docs/web-polish/SITE_TOKENS.md so the game team can match them. Do not change the root DESIGN_SYSTEM.md, which belongs to OndaSheeT.
S-05 Page redesigns, one page per change: hub body after the splash, Creator Corner, rewards with giveaway entries as a second tab, the $SheeT page, whitepaper, privacy.
S-07 Proposals for aligning the other hosts' header, footer and return link. You propose; Claude builds. You do not change how OndaSheeT or CheaTSheeT work, and you do not retire a host.

Proposed navigation to build and show the owner: header on every page — brand, Play Abyss, Creator Corner, Rewards, Log in / Account. Footer — Privacy, $SheeT, giveaway rules, copyright. The hub's primary action is playing SheeTy Abyss; Quantum SheeT, SheeT Gaming and "Ascension — coming soon" are secondary.

Standards: design for an iPhone first (375, 390, 430 px; safe areas; 44 px targets; no horizontal scroll), then 768, 1280, 1440. WCAG AA contrast, keyboard reach, visible focus, dialog focus return, reduced motion. No new framework, tracker, third-party script, payment, subscription or account system. Plain, accurate copy: nothing shown as available that is not. Design the signed-out, signed-in, loading, unavailable and empty state of every page.

Never: put secrets, credentials or private data in the repository; touch the Unreal project or unrelated apps; change a database; delete user data; link a production page to staging.

For each change deliver: files changed, base commit, before and after captures at phone and desktop width in each state, what you checked and how, what you could not check, open questions for the owner, and the next exact action. If something is blocked, name the exact gap and continue with other safe work.
```

## 8. Questions for the owner

None of these blocks the start. Each has a default that the agents follow until the owner says otherwise.

| # | Question | Default until answered |
|---|---|---|
| Q1 | "SheeT ID removed": remove the name and link but keep log-in, or remove signing in from the hub entirely? | Keep log-in, rename it |
| Q2 | "SheeTy Pay removed": also delete the sandbox payment code and its deploy scripts from the repository? | Switched off and out of the release package; not deleted |
| Q3 | "Nexus removed": also delete the `nexus/` source folder from `main`? | Out of the site and package; source left in place |
| Q4 | "SheeT Plus & AI" card (planned, billing inactive): remove with the services section? | Removed from the hub with that section |
| Q5 | OndaSheeT "coming soon" card and `onda.sheethole.net`: keep on the hub? Its own `wallet` page: is that part of "wallet isn't a thing"? | Card kept; onda's page untouched |
| Q6 | CheaTSheeT (`cheat.sheethole.net`): keep unlisted, redirect to the hub, or retire? | Unlisted, unchanged |
| Q7 | Rewards Exchange and giveaway: keep both? | Both kept, merged into one page with two tabs |
| Q8 | Does Astra have write access to the repository, or does it deliver patches? | Patches, until its own access report says otherwise |

## 9. First visit, leaderboards and free participation

Apply these checks to S-01 through S-08 alongside the three start prompts in section 7. The owner wants a new player to feel part of the Universe, launch easily, earn something for participating and find the free giveaway. Keep sections 0–8 in force.

### Integration notes

- **Use this file as the shared V1.9.** [Draft PR #5](https://github.com/Levelupsheet/Ondapulse-/pull/5) at `ed647bee21e5` predates these decisions. Do not merge it as written. It changes the frozen entrance, retains retired branding and leaves Nexus in the release. Review its navigation, leaderboard, badges and giveaway states individually against current `main`. Rebuild compatible pieces under section 1 ownership and rerun the gates.
- **S-02 and S-03.** Astra supplies the expected portal behaviour and proposed test changes in the handoff. Claude owns edits to `test/portal.test.js` and integrates them with the matching site and route changes. For old bookmarks, Claude handles HTTP paths. Astra maps legacy fragments such as `/#account` to the intended view in the browser because the server never receives the fragment. Test direct visits, reload, Back, focus and sign-in return.
- **Game references.** Claude and Codex use the [manifest and checker in Part II](#1-get-the-shared-footage-for-the-game-work) for the boss and race studies. Keep the footage and extracted frames out of builds, new uploads and Tripo inputs. Record missing references in the handoff.

### Acceptance checks

**W-10 · First flight.** After the unchanged splash, show one clear **Play Abyss** action with a short description of the first mission and what carries over. Match the ship imagery, colours and vocabulary to the hangar so the launch feels continuous. One tap opens the game even while optional scene assets load. Walk a fresh guest through the ship roll, launch, first controllable flight and the single **Return to Universe** control. Check a returning player's save separately. Neither a tour nor giveaway registration may block play.

**W-11 · Leaderboard.** Make standings easy to find from the hub. Show participation separately from best Abyss scores and faction standings. Claude documents the source, time window, tie handling, exclusions and personal rank in `SITE_CONTRACT.md`. Use server-confirmed runs for scores and label their retention window. Use anonymous public labels. Show the signed-in player their own rank even outside the top ten. Test ties, no results, loading, offline and disabled states. Never fill a missing feed with sample players in production.

**W-12 · Participation rewards.** Show the first reward, how to earn it, progress and the unlocked state in Rewards. A player who participates and loses must still qualify. A proposed starting point is cosmetic badges on **1, 3 and 7 distinct signed-in UTC activity days**, with no streak required. Claude verifies qualifying events and retention before promising an unlock. Count each day once across apps, devices and retries. Distinguish a site visit from a played run. Test a loss, repeat visits and the UTC day boundary. Earning a badge costs nothing and leaves SheeT Points, giveaway entries and odds unchanged.

**W-13 · Free giveaway.** Link from the hub and Rewards to the existing giveaway page. For an open campaign, test Google sign-in → return to the giveaway → short existing form → **Enter for free** → server confirmation → **My giveaway entries**. Show another provider only if already configured and verified. Preserve every required eligibility check, notice and consent. Keep optional preferences separate. Sign-in alone never enters a drawing. No purchase, points, badge or win is required. With no open drawing, show the actual status and only offer a free waitlist when available. Label it clearly as interest only. Test cancellation, ineligibility, paused service, duplicate submission and an already-entered account with fixtures or staging. Never submit a live entry as a test.

### Evidence for the owner

Record W-10 through W-13 in `docs/web-polish/VALIDATION.md` using the section 5 verdicts. Include the tested revision, URL, device, steps, expected and observed results, and redacted captures. Identify mocked sign-in separately from a real staging round trip. If a field is missing, log it in the handoff and keep the affected check unverified.

For W-9, distinguish a branch build, a merge and a live release. Claude checks that the portal and service revisions match the intended release. After the owner deploys, verify the served bundle and repeat the safe public navigation checks on the actual hosts. Record the live URL and observation time. If deployment was skipped, say so.

## 10. Site review and release

### Inspect the earlier portal work

Use the [review notes](https://github.com/Levelupsheet/Ondapulse-/blob/ed647bee21e508468724e97bbd044c70591bdd86/docs/web-polish/PORTAL_V19.md) and the actual diff of [PR #5](https://github.com/Levelupsheet/Ondapulse-/pull/5) to identify reusable work under section 9. Check the current PR status, head and any successor first. Preserve the active branches, unpublished work and any fixes already integrated.

From the `Levelupsheet/Ondapulse-` checkout, verify the remote locally. When the branch exists, inspect it without switching or merging the current branch.

```sh
git status --short --branch
git fetch --no-tags --no-write-fetch-head origin refs/heads/codex/universe-portal-v1.9:refs/remotes/origin/codex/universe-portal-v1.9
git log -1 refs/remotes/origin/codex/universe-portal-v1.9
git show ed647bee21e508468724e97bbd044c70591bdd86:docs/web-polish/PORTAL_V19.md
git diff --stat ed647bee21e508468724e97bbd044c70591bdd86^ ed647bee21e508468724e97bbd044c70591bdd86
```

If the branch has gone, use the pinned review notes and the PR history. Use an isolated review worktree for comparisons. Keep the website revision above distinct from the game reference commit in Part II.

### First visit and navigation

Alongside W-10 through W-13, check the whole path after the unchanged entrance. Offer guest play and Google sign-in. Keep the station optional. Make Quantum, Creator Corner highlights, standings, Rewards and the giveaway reachable without scrolling through the 3D scene. Explain the first action, the objective and what the player can save. Remove redundant dialogs and unexplained terms.

Walk the station, directory, Account, gaming, Rewards, leaderboard, giveaway, Privacy, `$SheeT` and whitepaper. Test Onda and Quantum links where available, signed-in continuity and all return paths. Check direct visits, opening in a new tab, Back, reload, touch and keyboard focus. Test retired destinations only as redirects. Distinguish playable games from future projects.

For badges, check both portal and Abyss activity against the documented qualifying events. Show each unlock by name and progress. Keep the current redemption rules. For standings, distinguish retained scores from permanent extraction and faction progress. For returning giveaway applicants, reuse verified details where the existing form allows it. Keep optional preferences separate and test unavailable, active, returning and already-entered states. Preserve campaign activation, prize terms and operator controls.

### Parallel verification

| Agent | Work and evidence |
|---|---|
| Claude Code | Publish the read-only contract. Review the GET endpoint, real PostgreSQL ranking plan, retention, exclusions, server-confirmed badge milestones and identity return paths. Exercise isolated accounts, a returning Google session, expired sign-in, service failure, repeated submissions and concurrent activity. Verify the release and rollback revisions. |
| Astra | Measure cold load and time to first usable action. Add 320 px, 1024 px and wide desktop to the section 3 widths. Capture the guest and returning flows with mouse, touch, keyboard, reduced motion and autoplay blocked. Compare the public pages with those captures after the owner deploys. |
| Codex CLI | Verify the game side of guest launch, ship selection, HUD and return navigation under Claude's assignment. Record the handoff between the hub and flight at phone and desktop sizes. |

The original candidate reported 26 targeted tests, an eight-page navigation check and an internal URL audit. It used local UI fixtures, a simulated sign-in provider and SQLite-compatible query tests. Recheck the integrated build with PostgreSQL, staging Google OAuth, full 3D media, real iOS and Android devices and the production release. Record each untested item as unverified.

### Trace the deployed build

At the initial review, the public game displayed **V15**. [W-18](https://github.com/Levelupsheet/Ondapulse-/blob/d7865f5d196029c3d0367abb43f8f501e0cdd22b/docs/web-polish/ISSUES.md) recorded the disabled deploy switch. The three production runs examined at the time skipped deployment, including [run 51392438508](https://github.com/Levelupsheet/Ondapulse-/actions/runs/51392438508). Recheck the latest run and actual public build before reporting current status.

1. Record local implementation, PR, merged source, pinned release, successful deployment and live verification separately. A passing verification job alone leaves the release open.
2. Check the portal build against the web checkout and the Onda service against its pinned revision and tree in `deploy/deployment-manifest.json`. Verify that the service exposes the exact leaderboard route and fields the portal uses. Preserve the reviewed Abyss pairing with `Levelupsheet/SheeT`. Record the matching rollback revisions.
3. Claude runs the repository tests and staging checks. The owner deploys by hand under the existing process. Keep unattended deployment settings, campaign flags, databases and release gates unchanged.
4. After that release, verify the root redirect, a fresh www load, Abyss and Quantum launch, guest play, rewards, leaderboard response, sign-in return, actual campaign state and all return links. Record the served revision, run URL, evidence and rollback target. If deployment was skipped, say so and continue independent work.

---

**Part II · SheeTy Abyss Web and Quantum SheeT**

Claude leads game development and integration. Codex takes the assigned presentation and asset work. Both CLIs inspect the same footage, compare it with the current playable build and record what they actually observed. The website work continues independently under Part I. Keep one game, one portal and one economy.

## 1. Get the shared footage for the game work

| Item | Value |
|---|---|
| Repository | [Levelupsheet/Ondapulse-](https://github.com/Levelupsheet/Ondapulse-) |
| Dedicated reference branch | `abyss-web-references-v1.8` |
| Pinned commit | [`5cf29fe7e1e902f8841e43af8cb45b008232aa6c`](https://github.com/Levelupsheet/Ondapulse-/commit/5cf29fe7e1e902f8841e43af8cb45b008232aa6c) |
| Review folder | [references/web-polish/](https://github.com/Levelupsheet/Ondapulse-/tree/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish) |
| Contents | Four primary MP4s, two opening excerpts, six JPEG sheets with 40 timestamps, a [manifest](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/manifest.json), a [checker](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/verify_references.py) and a [review guide](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/README.md) |
| Intended use | Local art, animation and gameplay comparisons. Keep the pack separate from production. |

From the **Ondapulse-** checkout, confirm that `origin` resolves to the project above. If the remote uses another name, substitute the matching remote. If you are in the paired SheeT checkout, locate Ondapulse- first. No stash, reset, pull, checkout, merge or deployment is needed.

```sh
git status --short --branch
git remote get-url origin
git fetch --no-tags --no-write-fetch-head origin refs/heads/abyss-web-references-v1.8:refs/remotes/origin/abyss-web-references-v1.8
git rev-parse refs/remotes/origin/abyss-web-references-v1.8
git show 5cf29fe7e1e902f8841e43af8cb45b008232aa6c:references/web-polish/README.md
```

Use the pinned commit for reproducibility. If the branch advances, check that the pinned object is present and keep using it for this comparison. Never assume the current game branch includes these files. Keep remote credentials out of logs.

The command below exports only the review folder to a new temporary directory, prints its path and verifies the SHA-256 and byte count of every MP4 and JPEG. It works with Python 3.8 or newer. On Windows use `py -3` in place of `python` if needed. Reuse a verified folder for the same commit.

```sh
python -c "import io, pathlib, subprocess, sys, tempfile, zipfile; d=pathlib.Path(tempfile.mkdtemp(prefix='abyss-v18-')); b=subprocess.check_output(['git','archive','--format=zip','5cf29fe7e1e902f8841e43af8cb45b008232aa6c','references/web-polish']); zipfile.ZipFile(io.BytesIO(b)).extractall(d); p=d/'references/web-polish'; print(p,flush=True); subprocess.check_call([sys.executable,str(p/'verify_references.py')])"
```

Read `README.md` and `manifest.json` in the printed directory. The manifest paths resolve from that directory. If Python is unavailable, use `git archive --format=zip` with the same commit and path, extract outside the game, and compare each file against the manifest using available SHA-256 tools. If Git is unavailable, use the pinned folder links above. Only a missing remote, blocked download or failed check should be reported as a pack access issue. Report the exact failed step and continue other safe work.

### Reconcile the active build

- Read applicable repository instructions, `docs/web-polish/HANDOFF.md`, `STATUS.md`, `ISSUES.md`, `KEEPER_V16.md`, `ASSET_PROVENANCE.md`, validation and release notes where present, and `deploy/deployment-manifest.json`. Check both working trees, recent commits and open changes before assigning files.
- The deployment manifest pairs **Levelupsheet/Ondapulse-** with **Levelupsheet/SheeT** for the web game. Record the actual pair under test. The reference commit above pins media only. Never use its older game snapshot as the integration target.
- The repo already records a Kestrel IX Relay Keeper pass with an original skinned model, two detail levels, attack cues and evidence. Hub and checkpoint work also exists. Verify recent merges and the loaded build before reapplying patches or replacing anything. An old “recordings missing” entry can be closed after local inspection. Physical-device review stays open until performed.
- Keep the existing browser architecture and working authentication, saves, economy, co-op, desktop controls and mobile layout. Leave the live **SheeTy Abyss: Ascension** Unreal project, its original assets, unrelated products and unrelated app deployments untouched.

## 2. Review the actual moments

Times use each exported clip’s own clock. The two opening excerpts are separate because the recordings were interrupted. The files have been trimmed, cropped, reoriented where needed and muted. The capture rate is 30 fps. Benchmark the game separately. No sound judgment can be made from this pack.

| Reference and files | Inspect these seconds | Apply to the browser build |
|---|---|---|
| R01 · Volcanic boss · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-volcanic-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R01.jpg) | 1.40–2.60 and 3.90–4.50 | The warm floor sweep, cool player arc and lifting silhouette stay distinct. Check whether the Keeper’s warning, weapon trail and player can be read together. Apply the same separation to a space boss’s weak point and projectile field. |
| R02 · Scenic race · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/racing-scenic-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R02.jpg) | 0.90–2.30, 3.70–5.00, 6.60–9.10 and 11.80 | The crest reveals a distant route. Watch which lane is open around the barriers and how the road climbs back into view. Test the same choices at racing speed with a thumb on the screen. |
| R03 · Dragon arena · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-dragon-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R03.jpg) | 2.00, 5.60–7.50 and 11.10–12.80 | Watch the body turn before the directed attack and the space available near the floor hazards. Make the next dangerous area and a safe route evident from the live third-person camera. |
| R04 · Arena duel · [MP4](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-arena-reference.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R04.jpg) | 0.40–1.10, 4.90, 11.40, 24.40 and 30.90–34.00 | Compare strike arcs, contact, dash trails, spacing and recovery. Confirm that a missed attack has different feedback from an actual hit. |
| R02a · [Race opening](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/racing-scenic-opening.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R02a.jpg) | 0.10–2.60 | Follow the rising bend, the track edge, distant supports and the horizon. Check the approach to a banked curve. |
| R04a · [Arena opening](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/videos/boss-arena-opening.mp4) · [frames](https://github.com/Levelupsheet/Ondapulse-/blob/5cf29fe7e1e902f8841e43af8cb45b008232aa6c/references/web-polish/frames/R04a.jpg) | 0.30, 4.30 and 8.50–10.20 | Study distance closing, recovery and repositioning. Test the same decisions with the player’s real abilities. |

**If video playback is unavailable**, open the JPEG sheets with the CLI’s image viewer. Read left to right, top to bottom. For a motion question, extract adjacent frames locally. From the review directory, this example samples R03 every 100 ms starting at 5.5 seconds.

```sh
ffmpeg -n -ss 5.5 -i videos/boss-dragon-reference.mp4 -t 2.5 -vf fps=10 R03-motion-%03d.png
```

Record exactly which media and time ranges you inspected. A file hash proves file integrity. Visual assessment requires viewing the media. Identify unobserved timing, input response and device behavior explicitly. Study timing, framing, legibility and visual density. Build original SheeTy designs. Keep the recordings and sheets out of Tripo inputs, player downloads, public runtime assets, service-worker caches, production bundles and deployment manifests.

## 3. Split the first playable pass

Do a quick baseline review, then implement. Keep each change small enough to verify independently. Resolve P0 failures first. A separate art worktree can continue while gameplay defects are being fixed.

| Work | Claude Code | Codex CLI |
|---|---|---|
| Shared build | Own simulation, backend, save integrity, tests, integration and release coordination. Publish the state and event contract. | Own renderer, camera, animation, HUD, controls, art pipeline, performance captures and the asset queue. Check transitions against the contract. |
| First ground fight | Reproduce one Keeper warning, dodge, hit, miss, phase transition, kill, loot and extraction in solo and two-client play. Log authoritative timing and positions. | Capture the same events on the current high and light rigs. Compare R01, R03 and R04 against real frames. Correct the worst readability issue in the existing rig or effects first. |
| Space encounter | Choose an existing boss where pattern selection, safe lanes or recovery need work. Reproduce it under normal flight rules. | Capture the whole fight and improve silhouette, attack lead-in, projectile contrast, vulnerable window and final destruction. |
| Flagship race | Select one existing course and record its seed, route length, times, placements, opponent behavior and exit state. Improve fairness, route and return logic. | Use those same seeds to improve horizon stability, visible apexes, scenery depth, vehicle trails, the held-item display and the race-to-space handoff. |

Assign one writer per shared file. Use separate worktrees and a shared handoff in the established project records. A note on an unpublished local branch is invisible to the other agent. Share the current task, intended file changes, dependency and revision through the existing coordination channel. Do not touch the other agent’s local edits. Claude is the sole integrator under Part I.

### First comparison on Kestrel IX

1. Start from the live expedition simulation. Find the warning, release and damage events for a repeatable attack. Capture the simulation tick, attack identity, phase, target area, actual active interval and recovery. Reuse the existing event format.
2. The previous Keeper notes describe an 18-joint rig, a 31-tick warning and a targeting line over the final eight ticks. Verify these against current code. Keep the ring boundary on the true danger radius. Tie windup, iris motion, release and recoil to the simulation. No damage from decorative particles, predicted hits or frame-rate-dependent timers.
3. Record a successful sidestep, a hit and a two-player exchange. At the same simulation moment on each client, check whether the danger area, boss pose, vulnerable point and safe floor are clear. Verify the collision boundary just inside and outside the attack. Check the view when close to walls and under reduced motion.
4. Review the fight at normal playback speed, then compare stills at windup, contact and recovery. Test a low-detail device profile. If large effects obscure control feedback, reduce their coverage and lifetime before adding more particles. Prioritize a readable decision over decoration.
5. Finish the scene with the actual selected character, damage, death, Sheet Shard drop, eligible boss crystal, reachable extraction transport, automatic return to flight and the next opportunity to extract. Record one uninterrupted walkthrough. Propagate only reviewed improvements to the next encounter.

### The race must feel better to drive

- Keep the existing roadway art and the selected ship. Extend one existing course with a rolling start, readable opening, banked S-curves, changing grade, a fast scenic reveal, a more technical section and a visible wormhole exit. Record the before/after distance, time and turn variety. Avoid adding repetitive straightaways to meet an arbitrary length.
- Use R02 to test three player decisions. Can the driver see the road beyond a crest? Can they change lanes in time to avoid a barrier? Can they anticipate the next turn while boosting? Record the first visible frame and time to reach each obstacle at normal and boosted speed. Retest on touch and controller. Adjust sight lines and approach speeds before increasing difficulty.
- Derive track mesh, collision, banking, camera targets, checkpoint boundaries and AI lines from compatible track data. Avoid invisible ledges, camera flips, blind corners, compulsory jumps and scenery that hides a safe path. Build near, middle and distant scenery with coherent planetary color, layered rock, water or atmosphere and distinct landmarks. Use affordable distant meshes, instancing and LODs.
- Make the current overcompetitive opponents easier to race. Tune acceleration, braking, corner entry, overtakes, reaction, mistakes, recovery and item use. Check novice, ordinary, skilled and inactive drivers on multiple repeatable seeds. A novice should finish, ordinary drivers should contend and be able to win, and good driving should improve placement. Show results and gaps rather than relying on a single AI replay. Do not grant opponents impossible grip or speed.
- Preserve three simultaneous mobile actions — steer, accelerate and use the held power-up. Remove air-left/right controls. Support keyboard and controller. Show a matching icon for the held item, require deliberate activation, and preserve existing boost behavior. Respect reduced motion. Keep the open lane, ship, speed, placement and progress legible under all effects.
- Offer the race after planet departure or a canceled landing. Distinguish its portal clearly from the dangerous singularity. Preload flight resources, carry forward the ship’s orientation and motion, and visibly exit through the wormhole into space. Keep the approved planetary extraction cinematic intact. Restore controls, camera, audio, HUD, asteroid progress, next-boss eligibility and space extraction. Avoid a blocking results screen.
- Test wins, losses, decline, interruption and retries. Bound the advancement by placement. A better finish moves the player closer to the next encounter without bypassing mandatory bosses. A last-place finish or declined race still leaves a valid progression path. Apply progress once at the authoritative boundary.

## 4. Use Tripo MCP deliberately

Both agents have been signed in by the owner. Each CLI must inspect its own available tools and schemas. Check account or task access with a read-only operation when available. Preserve the existing connection. Confirm support for the intended input, export and rig type before relying on a capability. Git supplies the visual reference. Tripo handles supported asset work. The browser simulation owns gameplay.

**One generation owner per asset.** Codex is the default submitter. Claude supplies gameplay constraints and reviews acceptance. If a transfer is necessary, record the owner change and existing task status before the next submission. Do not assume the two sessions share task history or quota visibility.

1. Inspect the current asset, its editable source, the asset register and existing provider jobs. If tuning a shader, pose, camera or material will solve the problem, make that change first. Keep the approved Keeper source and both LODs until a replacement demonstrably improves the encounter.
2. Write an original brief with the role, scale, silhouette, materials, articulation, clearance, weak points, sockets, animation needs, screen coverage and runtime budget. Use text or owned original concepts in a format supported by the configured tools. Avoid passing the third-party footage or extracted frames to the provider. Never assume a video import will generate an animated encounter or a drivable course.
3. Claim the job in the shared register before submission. Reuse existing authorized allowance only. Check cost and quota where available. Never purchase credits, change billing, enable overages or launch speculative batches. If authorization or capacity is unclear, continue local modeling, optimization and testing.
4. Record the recoverable task identifier privately when necessary. After a timeout, inspect that job before any retry. Save accepted outputs promptly to approved durable storage. Keep credentials, signed links, private billing and account responses out of public Git and diagnostic logs.
5. Inspect silhouette from all relevant angles, scale, normals, UVs, seams, PBR channels, pivots, collision, intersections, skin weights, retargeting and deformation. Reject an unsuitable base before refining it. Clean up and animate locally where needed. Preserve editable source separately.
6. Deliver optimized GLB/glTF assets through the existing loader. Verify textures, LOD transitions, shader behavior, decode time, draw calls, triangles, memory and frame impact. Reuse existing mesh and texture compression where the loader supports it and measurements justify it. Keep a tested fallback when an asset fails to load.
7. A model enters the game only after a playable before/after comparison. Track source provenance and applicable rights. Follow the existing asset register for purchased packs. Use isolated staging copies for permitted conversion. Keep restricted content and raw Unreal packages out of public Git. Never open or modify the active Ascension project for this work.

### Candidate briefs if the comparison reveals a real gap

| Candidate | Original design and acceptance test |
|---|---|
| Keeper iris guard | A heat-stained ceramic guard with an asymmetric vent cutout and a single bearing pivot. Fit it to the current attachment and keep the vulnerable iris readable in both LODs. Prefer editing the original mesh when possible. |
| Space boss detail | A segmented radiator collar around an existing emitter. Keep the approach vector, vulnerable area and collision outline clear. Test its silhouette at the normal flight-camera distance. |
| Scenic route kit | One reusable set of basalt shelf forms, cut-water pylons and weathered turbine supports. Maintain road clearance, coherent scale and low-cost distant variants. The track centerline, collision and AI stay procedural or authored in the game. |

These are conditional briefs, never a batch order. Maintain the existing shared asset register or an equivalent to `docs/web-polish/TRIPO_ASSET_REGISTER.md`. For each asset track the owner, state, brief, reference IDs, existing candidate, task recovery record, settings, source rights, authorized usage, durable output, technical review, evidence, commit and next action. Keep sensitive details in private storage.

## 5. Protect the playable loop

### P0 regressions

- **Desktop slowdown.** Reproduce the reported lag with frame-time traces before changing quality. Check CPU and GPU work, compositing, pixel ratio, duplicated loops, overdraw, texture uploads, shader compilation, input listeners and resource leaks. Preserve the mobile experience. Document the measured cause and fix.
- **Two-player co-op.** Use two independent authorized clients. Queue while playing solo, find a match, show a concise ship and level summary, then verify simultaneous movement, damage, buffs, shields, teammate and spectator HUDs, death, reconnect, extraction, rewards and repeated transitions. Verify any existing queued auto-extraction countdown and cancellation. Bots and mocked messages are useful test fixtures. Actual two-client acceptance requires live clients.
- **Extraction after landing.** Reproduce a planet visit, automatic flight return and another space extraction. Test the same sequence after landing cancellation and both race choices. Clear stale timers, HUD locks, listeners, pending transition state and camera targets. Check that the ship remains controllable and the scene regains full sharpness.
- **First entry.** Fix the intermittent universe-selection background, guest ship roll, broken reward claims, stuck loading overlays and accidental mobile scrolling or zoom. Keep sign-in, resume, restart and New Game clear. Report root site first-load issues to Astra. Apply the frozen-splash rule in Part I §3.

### Flight, planets and bosses

Preserve the existing space combat perspective and control scheme. Keep short taps and hold-to-charge reliable on supported inputs. Improve projectile contrast, aim cues, shields, loot, phase transitions, final blows and impacts. Balance ammunition, damage, healing frequency and repair availability from recorded runs. HP returns to full after the configured damage-free interval and fresh damage interrupts regeneration.

Verify the existing mini-boss cadence and major bosses every four levels. Add readable attack choices, counterplay, stagger or recovery windows and meaningful late phases. Keep room to dodge. Preserve the black hole’s gravity, time pressure, proximity damage, suppression of other spawns and earned slow-time effect until ship destruction. Under the latest web decision, singularity capture loses the ship and its unbanked haul. The pilot rolls a replacement and can continue at the level where the ship was lost or explicitly choose New Game. Keep this recovery distinct from successful extraction. Never fabricate a deposit or erase previously banked rewards.

Every eligible completed encounter presents its actual planet, title, compact **T-04** landing countdown and cancel action. Cancellation flies past smoothly. Preserve the existing cinematic quality, use the selected ship and destination in approach, landing, ground staging and departure, and return cleanly to the play camera. Keep the original browser game’s third-person ground combat, responsive attacks, movement, dodge, loot approach, inventory and targeting. Tapping or clicking eligible loot guides the player into pickup range under existing rules.

On a confirmed boss defeat, synchronize the final hit, reaction, death, actual Sheet Shard drop and eligible crystal feedback. Spawn the extraction transport on reachable terrain near the defeated boss. Preserve the smooth departure and automatic **T-04** return without a Resume Flight button. Use transport or teleport effects for a successful space extraction. Reserve ship destruction for actual loss. Verify solo and co-op outcomes through repeated cycles.

### Saves, economy and endgame

- **Continue expedition — Level N** restores the last successfully extracted level and a valid space checkpoint. Persist the verified encounter, ship condition and loadout. Avoid stale enemies, timers, rewards and invalid references. A successful in-run planetary extraction can save progress while flight resumes automatically.
- **New Game — Level 1** confirms replacement before resetting active expedition state. Cancel leaves the save intact. Preserve accounts, owned ships, permanent progress, faction, banked shards, SheeT Points, earned rewards, repair history and purchases. Support guest retention and safe account linking under current rules.
- Only durable authorized settlement banks eligible rewards or advances an extraction checkpoint. Tie retries to stable player, run, encounter and settlement identities. Test concurrent claims, duplicate callbacks, refresh, failed extraction, lost connection, stale clients, invalid values, death and relogin. Validate linked and guest data separately.
- Preserve ship level, rarity, damage and degradation. Respect the repair kit cap of three, shard-funded repair and extraction resources, and existing reroll entitlement. Fix unclaimable respins and protect against double spending. Use nonproduction test accounts. Preserve real balances and existing product rules.
- Map the actual route from level 1 to the highest intended encounter. Exercise each gate with deterministic fixtures and representative normal play across sessions. Confirm checkpoints, planet eligibility, co-op and optional races never dead-end or skip required rewards. Tune the difficulty curve so the endgame is reachable.

## 6. Preserve the wider web program

### Onboarding and hangar

Use the existing midnight navy, cyan and ultraviolet identity. Present sign-in or guest play, faction choice when available, one of three mechanically distinct characters, ship roll or selection, the hangar and launch. Explain character strengths and abilities. Give the ship roll anticipation, lighting, camera motion, reveal, rarity and class feedback tied to the actual outcome. Preserve returning-player and guest paths.

Respect current server preconditions. If a pilot must own a ship before joining a faction, let them preview a choice early, then complete the eligible server-confirmed step after ship selection. Clearly disclose the permanent choice before committing it. Do not infer enrollment from a local selection. Preserve a working flow when the feature is disabled.

Keep the hangar readable. Show selected character, ship and condition, missions, checkpoint, stash, resources, repairs, upgrades, co-op, faction contribution and settings with a clear launch or continue action. Use live reusable UI components for all HUDs. Keep damage, boss announcements and landing prompts away from critical play areas. Use desktop space purposefully and preserve touch targets, safe areas, simultaneous controls, keyboard focus, controller navigation, readable contrast and reduced motion.

### Factions and standings

Use the current contract for **The Concord** and **The Dominion**. Respect the `ABYSS_FACTIONS_V1` rollout state and any outstanding database approval. Keep the disabled path healthy. This directive grants no new migration or production activation permission.

- Keep ordinary shards separate from faction crystals. Only successfully extracted eligible boss crystals contribute weighted faction XP (FXP). Use versioned server-side weights for actual boss tiers. Higher difficulty should yield higher appropriate weight. Check risk, duration, repeat farming and co-op eligibility. Show pending and confirmed contributions separately.
- Attribute each qualifying player’s own award exactly once in a durable ledger. Handle simultaneous extractions, replay, account linking, failed extraction, legacy data and membership timing. Carry excess FXP across multiple level-ups. Advancement costs must rise strictly at each level. Preserve cumulative contribution across New Game. Do not add automatic wipes, paid progression or invented bonuses.
- Civilization type is `floor(factionLevel / 5)`. Below level 5 show progress toward Type I. Level 5 unlocks Type I, 10 unlocks Type II, 15 unlocks Type III and so on. Test threshold crossings, several milestones in one credit, ties, overflow and replay. Show each newly confirmed milestone once. Keep the compact hub strip and public totals consistent.
- Preserve the real registered-member count. Rank factions by cumulative verified FXP. Give players independent rankings for supported metrics such as highest secured extraction level, lifetime verified FXP and extracted boss crystals. Share ranks for ties with a deterministic display order. Use anonymous public labels for the site leaderboard. Where a game ranking supports public handles, display only approved handles. Preserve privacy, pagination, freshness, accessibility, read-only APIs, caching, origin controls and correct empty or unavailable states.

### SheeTy Universe website

Reproduce cold direct loads, reloads and return navigation on desktop and mobile. Verify the existing branded splash during real initialization and first-visit black-hole playback where supported. Keep the entrance and timing unchanged. Route a reproduced defect through the limited fix process in Part I §3. Inspect media loading, range responses, encoding, autoplay handling, muted inline playback, readiness, visibility changes and duplicate initialization. Test the existing poster and low-motion fallback. Avoid scroll jank, excessive background GPU work, blank gaps and delayed navigation.

Simplify the destination flow. Make playing Abyss direct, distinguish the separate Ascension project and preserve accurate links to the existing Quantum SheeT, SheeT Gaming, OndaSheeT, account, rewards and community destinations. Apply the full removals in Part I §§0–4, including the Nexus route and release package. Remove obsolete CheaTSheeT links from the game. Preserve the underlying services, data and unrelated apps. Keep standings easy to reach. Check dialog dismissal, focus return, browser history and deep links. No new monetization, tracking, subscriptions or changes to sweepstakes.

## 7. Prove that the changes work

Keep separate statuses for gameplay correctness, visual quality, performance and release readiness. Write **verified**, **failed** or **unverified** beside each gate and attach the evidence. A rendered preview cannot close a playable-build gate.

| Gate | Evidence required |
|---|---|
| Matched comparisons | Same build pair, seed, scene, viewport, camera position, input mode and quality tier before and after. Record three concrete gaps, fix the most important and review the result. |
| Bosses | Uninterrupted normal-speed gameplay from approach through warning, dodge, hit, miss, phase change, final blow and reward. Include the real HUD, near-boss extraction and subsequent working space extraction. |
| Racing | Rolling start through the extended course, item activation, an avoidance decision and wormhole exit. Include placement distributions, route measurements, supported input methods, and success, decline and interruption paths. |
| Co-op and data | Two real clients, observer HUD, disconnect and rejoin, successful settlement once, repeated actions, early/middle/late saves and correct New Game behavior. Retain traceable nonprivate test results. |
| Desktop | Target 1440p on the owner’s RTX 5060 Ti 16 GB or label substitute hardware. Aim for 60 FPS and p95 frame intervals around 20 ms or better under representative load. Report slow frames, CPU/GPU costs, memory and cold/warm loading. |
| Mobile | Real iPhone Safari and Android Chrome when available. Target stable 30 FPS with p95 around 40 ms or better at the fallback tier and 60 FPS where sustainable. Record device, browser, thermal behavior and simultaneous inputs. Label emulation clearly. |
| Endurance | Aim for 20–30 minutes and at least five complete mode transitions. Check memory growth, shader stalls, duplicated audio, timers, scene cleanup, reconnection and input focus. |
| Site and release | Exercise fresh loads, scrolling, standings, sign-in, navigation and low-motion fallback. Run actual repository build, lint and regression commands. Record outstanding risks, hosting impact, rollback and verified revisions. |

Preserve supported WebGPU and WebGL2 paths. Feature-detect, stream assets asynchronously, pool short-lived effects, bound particle work, share resources where justified and release them safely. Scale resolution, post-processing, shadows, textures and detail without changing collision or simulation timing. Test populated scenes and the fastest race segment. Use original or approved audio for attacks, propulsion, hazards, loot, portals and interface feedback. Respect volume, mute, mobile unlock, event synchronization and scene teardown.

### Handoff and continuation

Maintain the existing `docs/web-polish/` records. Keep private footage, account details and restricted assets in approved storage. Record evidence against each specific change in this form.

```text
Agent / task / files claimed
Game repository revisions / build / scene / seed / device
Reference ID / clip seconds / MP4, sheet or frame sequence actually examined
Observed player problem / likely cause / change made
Before and after captures / test commands / measurements
Tripo asset owner / recoverable job record / accepted output, if applicable
Gameplay status / visual status / performance status / release status
Remaining issue / next action / integration owner
```

Continue through authorized sessions without repeatedly returning to initial planning. If one capability, device or asset is unavailable, document the precise gap and move to independent work. Stop when genuinely blocked across all safe work, when a decision requires the owner, when usage limits intervene or when all achievable gates are verified. Leave a precise continuation record.

Only the designated integrator reconciles reviewed game changes under the existing release process. Protect dirty worktrees and uncommitted work. Run the paired build and regression tests before any authorized release. Keep tested rollback instructions and verify the deployed revision separately. **The reference upload changes no gameplay, approves no spending and triggers no instruction to merge or deploy.**
