# SheeTy Web · Master directive V1.9

**One polished site, one polished game**
December 23, 2026 · Claude Code, Codex CLI and ChatGPT Work (Astra 6.3) · SheeTy Studio

V1.9 adds a third agent and a site clean-up to the web program. It does not restart anything.

- The game work at [abyss.sheethole.net](https://abyss.sheethole.net) continues under V1.8 sections 2 to 5 and 7 (`SHEETY_ABYSS_WEB_FINAL_POLISH_DIRECTIVE_V1.8.md`), unchanged.
- V1.9 **replaces** the "SheeTy Universe website" part of V1.8 section 6 and adds the owner's decisions of 23 December below.
- Where V1.9 and V1.8 disagree about the website, V1.9 wins. The owner's latest explicit words win over both.

Each agent can start from this file plus V1.8.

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
6. No spending, new accounts, new trackers, new monetisation, new third-party scripts, or changes to sweepstakes rules. Tripo use stays under V1.8 section 4.
7. Both repositories are public. No secrets, credentials, signed links, private account data, purchased or Epic-published content, or reference recordings go into them.
8. The Unreal project **SheeTy Abyss: Ascension** and unrelated apps are out of scope. Do not open or change them.
9. Evidence or it did not happen: state for each claim whether it was read in source, built, run locally, or seen on the live site.

## 2. The game: Claude Code and Codex CLI

Claude leads. Claude picks the next game task, publishes the state and event contract for it, and hands Codex the presentation half with files, acceptance and captures wanted. Codex does not change gameplay rules, timing, damage, saves or server code; when presentation needs a rule or a field changed, Codex asks Claude with a proposed patch. Where V1.8 section 3 gives the two agents equal columns, read Codex's column as work done for Claude's task. If Codex has nothing assigned, it takes the next presentation item from `ISSUES.md` and says so in the handoff rather than waiting.

Continue V1.8 without replanning. The order of work is unchanged:

1. P0 regressions in V1.8 section 5: desktop slowdown, two-player co-op, extraction after landing, first entry.
2. The first playable pass in V1.8 section 3: Kestrel IX Relay Keeper, one space boss, one flagship race.
3. Saves, economy, factions and endgame in V1.8 sections 5 and 6.
4. Proof in V1.8 section 7.

What V1.9 adds for the game:

- **In-game clean-up to match the site.** Remove from the game's menus, hangar, loaders and HUD any link or wording for Nexus, SheeTy Pay, "SheeT Wallet" and "SheeT ID". Sign-in reads "Log in" and "Account"; the balance reads "SheeT Points". Codex changes the presentation; Claude changes any server-supplied strings and tests. The obsolete CheaTSheeT links named in V1.8 also go.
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
| `cheat.sheethole.net` | CheaTSheeT education app | Audit. The hub does not list it today; V1.8 removes its links from the game. Recommend keep-hidden, redirect or retire |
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

Each gate is written **verified**, **failed** or **unverified** with its evidence. V1.8 section 7 still governs the game.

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
Read SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md and V1.8 in full, then docs/web-polish/HANDOFF.md, STATUS.md and ISSUES.md. You are the lead developer of the SheeTy Abyss web game and the only integrator for three agents. You do the heavy lifting: gameplay, simulation, server, saves, economy, co-op, bosses, racing rules and tests. Codex is your secondary developer for visuals, UI/UX, polish and sound effects. Check both checkouts' branch, revision and working tree before changing anything.

Game: continue V1.8 at the highest-priority unblocked item (P0 regressions first). For each task, publish the state and event contract, then hand Codex its presentation half in docs/web-polish/HANDOFF.md with files, acceptance and the captures you want. Keep Codex supplied with work; do not wait on it for your own.

Site: Astra owns ecosystem/** except the frozen splash. Your site tasks are S-03, your half of S-06, building what S-07 proposes, and S-08. First publish docs/web-polish/SITE_CONTRACT.md so Astra has real fields to build against. Then prepare the server, route, redirect, package, workflow and test side of removing Nexus, SheeTy Pay, the Wallet wording and the SheeT ID name, using the list in section 4 as a starting point and verifying each entry. Sign-in keeps working: no cookie, route, OAuth subject or account data changes. Switch off before deleting; delete nothing from the tree that section 8 leaves with the owner. No database change, no data deletion, no host retirement.

Land S-02 and S-03 together. Integrate Astra's and Codex's work one change at a time after reading the diff and running the build and tests. Push only when gates pass; a push does not deploy, and the owner deploys by hand. Record evidence, remaining issues and the next exact action before stopping.
```

### Codex CLI

```text
Read SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md and V1.8 in full, then docs/web-polish/HANDOFF.md. Claude Code is the lead developer of the SheeTy Abyss web game. You are the secondary developer and you work for Claude's tasks: visuals, UI/UX, polish and sound effects, meaning renderer, camera, animation, effects, HUD and menus, control feel, audio, art pipeline and captures. Claude owns gameplay rules, simulation, server, saves and integration; do not change them. If presentation needs a rule, timing or data field changed, ask Claude in the handoff with a proposed patch. Astra owns the website; do not edit ecosystem/**.

Take the presentation tasks Claude assigns in docs/web-polish/HANDOFF.md first. If none is assigned, continue your V1.8 work at the highest-priority presentation item in ISSUES.md and say so in the handoff. Add task S-06: remove every in-game link or wording for Nexus, SheeTy Pay, "SheeT Wallet", "SheeT ID" and CheaTSheeT from menus, hangar, loaders and HUD. Sign-in reads "Log in" and "Account"; the balance reads "SheeT Points". Keep exactly one "Return to Universe" control, built to Astra's spec once it is in the handoff; until then keep the current one. Adopt token changes from docs/web-polish/SITE_TOKENS.md only where they do not reduce readability in play, and show a before and after capture.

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

Where things are: repository Levelupsheet/Ondapulse- (public). The site is the ecosystem/ folder: template.html (hub and navigation), registry.mjs (cards and services), build.mjs (page generation), universe.css and the per-page templates. The controlling document is SHEETY_ABYSS_WEB_MASTER_DIRECTIVE_V1.9.md at the repository root; read it in full, especially sections 0, 1, 3, 5 and 8. If you cannot open it, say so and work from this prompt.

First, state what access you actually have in this workspace: can you read the repository, create a branch, run a build, open the live site, take screenshots at phone width? Do not claim a check you could not run. Label every statement as read in source, built, run locally, or seen live.

Your files: ecosystem/** except the splash (the #entrance section, the title reveal, the horizon video and poster, and the entrance code in experience.js). You do not edit server/, deploy/, .github/, test/ outside the portal test expectations that your own change alters, or any game code. When you need a server change, a redirect or a new data field, write the request and a proposed patch in docs/web-polish/HANDOFF.md for Claude. Build only against the fields in docs/web-polish/SITE_CONTRACT.md; if it is missing, ask for it there and use clearly marked placeholders.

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
- **Game references.** Claude and Codex use the existing V1.8 review manifest and checker for the boss and race studies. Keep the footage and extracted frames out of builds, new uploads and Tripo inputs. Record missing references in the handoff.

### Acceptance checks

**W-10 · First flight.** After the unchanged splash, show one clear **Play Abyss** action with a short description of the first mission and what carries over. Match the ship imagery, colours and vocabulary to the hangar so the launch feels continuous. One tap opens the game even while optional scene assets load. Walk a fresh guest through the ship roll, launch, first controllable flight and the single **Return to Universe** control. Check a returning player's save separately. Neither a tour nor giveaway registration may block play.

**W-11 · Leaderboard.** Make standings easy to find from the hub. Show participation separately from best Abyss scores and faction standings. Claude documents the source, time window, tie handling, exclusions and personal rank in `SITE_CONTRACT.md`. Use server-confirmed runs for scores and label their retention window. Use anonymous public labels. Show the signed-in player their own rank even outside the top ten. Test ties, no results, loading, offline and disabled states. Never fill a missing feed with sample players in production.

**W-12 · Participation rewards.** Show the first reward, how to earn it, progress and the unlocked state in Rewards. A player who participates and loses must still qualify. A proposed starting point is cosmetic badges on **1, 3 and 7 distinct signed-in UTC activity days**, with no streak required. Claude verifies qualifying events and retention before promising an unlock. Count each day once across apps, devices and retries. Distinguish a site visit from a played run. Test a loss, repeat visits and the UTC day boundary. Earning a badge costs nothing and leaves SheeT Points, giveaway entries and odds unchanged.

**W-13 · Free giveaway.** Link from the hub and Rewards to the existing giveaway page. For an open campaign, test Google sign-in → return to the giveaway → short existing form → **Enter for free** → server confirmation → **My giveaway entries**. Show another provider only if already configured and verified. Preserve every required eligibility check, notice and consent. Keep optional preferences separate. Sign-in alone never enters a drawing. No purchase, points, badge or win is required. With no open drawing, show the actual status and only offer a free waitlist when available. Label it clearly as interest only. Test cancellation, ineligibility, paused service, duplicate submission and an already-entered account with fixtures or staging. Never submit a live entry as a test.

### Evidence for the owner

Record W-10 through W-13 in `docs/web-polish/VALIDATION.md` using the section 5 verdicts. Include the tested revision, URL, device, steps, expected and observed results, and redacted captures. Identify mocked sign-in separately from a real staging round trip. If a field is missing, log it in the handoff and keep the affected check unverified.

For W-9, distinguish a branch build, a merge and a live release. Claude checks that the portal and service revisions match the intended release. After the owner deploys, verify the served bundle and repeat the safe public navigation checks on the actual hosts. Record the live URL and observation time. If deployment was skipped, say so.
