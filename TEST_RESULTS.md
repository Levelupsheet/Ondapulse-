# Test results

- npm run build, Node syntax checks, Bash syntax checks and git diff --check.
- PostgreSQL integration with deterministic provider fixtures covered full and intraday scans, tracked-crypto overlay, SEC registration status, stored prices, AI cache and quota reservation, scanner failure preservation, OAuth redirect PKCE, session revocation, account isolation, portfolio conflict checks, CSV entitlements, and quote limits.
- Alert checks covered authenticated creation, two consecutive scanner passes yielding a single notification, account isolation and read-state mutation.
- Live OAuth, external data coverage, billing, wallet, browser acceptance and EC2 procedures remain separate staging checks. The available Chromium launcher cannot locate its executable.

OndaScore unit tests run with node --test and cover missing inputs and independence of risk from opportunity.

Investment unit tests cover FIFO allocation, partial sales, fee treatment, malformed dates, precision, oversells and absent quotes. PostgreSQL integration covers unauthorized access, concurrent duplicate retries, rollback of an oversell, realized and hypothetical comparison, and cross-account isolation.

Account export integration verifies authentication, no-store attachment headers, inclusion of the expected account records, and isolation across two subjects.

Correction integration checks cover rejected oversells after edits, cross-account denial, stale revisions, preserved idempotency of original transaction retries, recalculated proceeds/basis results and export of the audit trail.

Academy page and script passed local HTTP smoke checks. Quiz visual interaction remains pending browser acceptance.

Manual transfer tests cover inbound basis, outbound FIFO removal, prevention of unsupported proceeds, and insufficient quantities.

Academy PostgreSQL tests cover anonymous access, lesson validation, concurrent idempotent writes, account isolation and export. Paper performance unit coverage includes partial sales, gains and losses, profit factor and missing quotes.

Checkpoint 14 integration verified that Operations denies unauthenticated and unauthorized subjects, only exposes aggregate data to a granted role, rejects mutation, and immediately checks revocation on a new request. The staged verifier now checks authentication for all account data endpoints listed in the script and requires HTTPS for remote hosts.

Market-engine unit coverage checks directory classification and missing-value filter behavior. Fixture PostgreSQL coverage checks closed-session skipping and inclusion of newly detected crypto overlay assets.

Morning Pulse unit coverage validates exact cents, invalid dates, debt subtraction and watchlist scoping. Fixture integration checks account authorization, balance updates, history, deletion cascade and data export without external finance credentials.

The budget integration checks concurrent reservations from separate database connections, including legacy AI reservations, fixed expenses and persisted threshold deduplication.

V2 feed checks include deterministic identifiers, evidence deduplication, unverified listing labels, private price alert isolation, saved evidence after source removal, and account export. Commands include npm run build, node --test, node --check and systemd-analyze calendar. Live integration and browser acceptance are separate.

Manual cash flow checks cover exact cents, malformed dates and transfers, concurrent identical retries, mismatched idempotency key reuse, rejection of cross-account references, monthly category math, transfer exclusion, and export. Run npm run build and node --test, then the isolated PostgreSQL HTTP fixtures.

Approved UI smoke at 390px and 1440px used Chromium and a local app server with a mocked Pulse response. Verified primary navigation, mobile More, light theme persistence, interactive chart keyboard input and page-width containment for Pulse, Markets, Settings, Financial Health, Portfolio, Cash Flow and Intelligence. Inspected rendered Pulse screenshots at both widths. Real iPhone, OAuth and staged data validation are separate.

Cash CSV tests cover quoted values, duplicate keys and malformed rows. PostgreSQL fixtures verify atomic rollback, original payload idempotency after category edits, amount/category totals and cross-user import and category isolation.

Portal registry batch: node ecosystem/build.mjs and npm run build succeeded; node --test passed 23 tests. Local Chromium exercised the education disclosure and destination, keyboard activation of a shared-service disclosure, product count and page-width containment at 390, 768 and 1440 pixels. External education availability and production DNS were not tested.

Abyss fork guest build 023c53b: clean dependency installation, TypeScript/Vite guest build and full multipage build succeeded locally. Chromium selected a ship, entered the original game, advanced the timer and fired one round (500 to 499 ammo) via keyboard at 1440px and touch emulation at 390px. No 404 responses in final smoke. Dependency audit of the declared npm graph went from eight findings to zero following compatible lockfile updates. Vendored copies, archived pages, API dependencies outside the manifest, full campaign, identity, reward integrity, EC2 and real iPhone remain unverified.

V1.3 local verification: finance build and 23 tests, education Next.js production build (116 static pages) and 92 tests, Abyss guest build and 2 tests. Portal activation, successful generation switch, rollback and recovery after injected restart failure exercised real loopback Node processes with a test process manager. Systemd, Nginx, EC2 capacity, protected staging and database restoration are pending target-host checks.

Packaged finance passed the isolated PostgreSQL HTTP integration suite with deterministic providers, including scanning, AI deduplication, portfolio isolation, cash CSV atomicity, export and concurrent budget enforcement. Packaged education returned HTTP 200 for the home page and 401 with authenticated=false for anonymous /api/auth/me. Portal, finance, education and restricted guest-game archives were generated locally and their SHA-256 checksums verified. Finance source came from the pinned content tree in the local mirror; private EC2 checkout still requires a read-only credential.

## Cinematic portal V1.4

node --test passed 25 tests. python3 deploy/universe/test_release.py passed the local portal release/rollback test. Packaged Chromium checks passed at widths 390, 768 and 1440: entrance, card count, education destination, Creator Corner round trip, remembered skip, replay, no horizontal overflow and no uncaught page errors. The 768px run used reduced motion. Physical device and HTTPS staging tests remain pending.

The unified local staging build completed for all four targets. Pinned OndaSheeT passed 23 tests, CheaTSheeT passed 92 and generated 116 Next.js static pages, and the restricted SheeTy Abyss guest build passed two tests. All five SHA-256 files verified, including the deployment bundle. Started the three packaged product servers on loopback. Each served a homepage linking back to the staging portal. The guest service returned HTTP 410 for the retired claims route. Education produced a CSS compatibility warning. Real account, market-provider, shared SSO, physical-device and EC2 tests are outside this result.

## V2 identity and economy continuation

The production frontend build and all 30 Node tests passed. The local release and rollback fixture passed. Applied all three Universe migrations twice on disposable PostgreSQL. Verified identical subjects resolve to the same account across three applications, distinct subjects remain isolated, duplicate ledger events create one entry, concurrent debits cannot overdraw, and Alpha unlocks charge once and expire. The HTTP resolver fixture exercised app authentication, audience checking and rejection of client-supplied account identity. Google provider traffic and EC2 were outside these checks.

## OndaAI V2.2

V2.2 local checks passed the build, 36 Node tests, local release rollback and disposable PostgreSQL HTTP checks for account isolation, no-store and cross-site protection. Chromium at 390, 768 and 1440 pixels exercised scan submission, unmatched symbol feedback, five-tab navigation and opening the existing asset research modal. The browser run used synthetic stored data and manual symbols.

The unified release builder packaged the pinned V2.2 OndaSheeT commit and the package verifier passed its archive and release-entry checks. EC2 activation was outside this run.

## Abyss deployment correction

Abyss fresh dependency installation, build, three Node tests and desktop/touch Chromium smoke passed. Tests cover campaign thresholds, guest service retirement and owner-authorized media. Unified two Python release tests passed including all-app selection with obsolete rights flags false.

### Final owner-authorized asset release

The corrected pinned Abyss build includes 320 media files whose SHA-256 hashes match their originals under public/Sprites, public/Levels and public/Sounds. The original assets replace the intermediate generated-media variant. Desktop and emulated touch Chromium again passed ship selection, game start, firing and countdown. The three Abyss Node tests passed, including all six background files, all fifteen selectable ship appearances, boss artwork, original soundtrack/effects and legacy API retirement.

The full `./build-all.sh --staging --all` workflow completed on a workspace-backed release root with the final manifest. OndaSheeT passed 36 tests, CheaTSheeT passed 94 tests and Abyss passed three. All four application package checks passed. The first rerun exhausted the small temporary filesystem during the game checkout; the workspace-backed retry succeeded. Ensure sufficient free space on EC2 for the original game media, source checkout, installed dependencies, current release and rollback release.

A local activation fixture started all four packaged services on loopback with a disposable PostgreSQL instance, using subprocesses in place of systemd. The real release health checks passed for all apps. An injected Abyss restart failure restored the previous generation and all four services passed health again. The portal links to the staging Abyss host and the game returns to the staging portal. Both environment configurations rendered with dedicated Abyss loopback ports and the staging basic-auth gate. Actual EC2, DNS, HTTPS, provider and cross-application account verification remain outside these tests.

## Automated EC2 production installer

The installer is implemented in deploy-all.sh and deploy/universe/install.py with database.py and nginx_install.py. Eight installer fixture tests passed for private role URLs, migration rehearsal ordering and failure handling, additive-only compatibility, unrelated Nginx host preservation, Nginx restoration after injected HTTPS failure, repeat provisioning with retained secrets, DNS preflight, and the production update/status/rollback command paths. Two existing release tests also passed. Shell syntax and Python compilation passed. A local OpenSSL certificate fixture confirmed hostname-specific certificate selection and expiry checking.

A real isolated PostgreSQL rehearsal initially exposed missing GameSession columns in a historical education migration. Two additive migrations repair this sequence and add UserSkill, QuestionExposure, QuestionCalibration and ContentLane.INTERVIEW. All 38 Prisma migrations apply on a fresh dedicated database role, rerun with no pending migrations and report up-to-date status. The Onda schema also applies twice. Prisma schema comparison showed no remaining missing tables or enum values after the fix. Legacy extra tables remain intentionally preserved.

The full all-app build passed 36 OndaSheeT tests, 96 education tests and three Abyss tests. The final education revision adds the unconfigured-Google unavailable response, passed 97 tests and generated 116 Next.js static pages. All package checks passed. The final pinned education package was run alongside the other three packaged services on loopback with a disposable PostgreSQL instance and a subprocess-based service-manager fixture. All four health checks passed. Injected Abyss restart failure restored all four previous services. The actual packaged education Google start endpoint returned HTTP 503 with no provider configured. Launch and return routes passed. These are local fixtures. Actual EC2 systemd provisioning, pg_dump/pg_restore with the installed host client, DNS, Nginx and Certbot issuance/renewal require the privileged installer run on the target instance.

## Google login consistency — 2026-12-03
- CheaTSheeT: TypeScript check and Next.js production build passed; existing 94 tests passed; new mocked OAuth test passed (canonical HTTPS callback behind loopback proxy, PKCE, state mismatch and absent config).
- OndaSheeT: existing pinned Google handler verified with local fixture (HTTPS callback, PKCE, nonce, secure flow cookie, invalid callback and missing credentials); no live Google requests executed.
- Installer/configuration: 4 Python unit tests passed, including preservation of private settings, callback verification and rollback on activation failure. Portal build and two registry tests passed; actual EC2 activation and Google consent/token exchange remain pending owner configuration.

## Cinematic portal video update — 2026-12-03
- Built the portal locally with both actual, owner-authorized H.264 MP4 files.
- Verified HTTP byte-range responses (206) for both media paths; source hashes match the recorded asset checksums.
- Chromium desktop 1440×900 and touch/mobile 390×844: both videos played, muted, loop enabled, inline, entrance hotspot remained visible and aligned, entrance pause on reveal, Universe pause on replay, skip and project grid worked. Reduced-motion mobile test loaded neither MP4 and retained the fallback. No browser page errors.
- Visually inspected both desktop and mobile results. Release regression tests 3/3 passed (including reviewed asset selection, override rights gate and tamper rejection); portal registry tests 2/2 passed. Live EC2 playback, Safari and traffic costs remain unverified.
- The release builder packaged the actual two videos from a local Git mirror of the original asset-bearing Abyss revision, and both release-manifest hashes matched the reviewed originals.

## Abyss deployment manifest hotfix — 2026-12-03
- Fixed a stale local variable reference introduced when the product checkout was extracted for shared portal/guest media retrieval. The Abyss release manifest now reads its media policy directly from the pinned product record.
- Release unit tests: 4/4 passed, including reused-checkout guest package creation, manifest and archive checksum validation. Python compilation passed.
- Repackaged the existing locally built real Abyss guest assets, performed actual navigation integration, tar packaging and release checksum verification with check-package.py. npm steps were skipped for this packaging-only check; owner reported all three guest tests passed on EC2 before the manifest error. Full production retry remains unverified.

## Abyss mobile performance — 2026-12-03 Eastern
- Stage background runtime payload reduced from 157.43 MB of animated GIFs to 2.10 MB of H.264 loops (five unique clips). Original assets retained; optimized versions and audio-only soundtrack are prebuilt, no EC2 encoder needed.
- 5/5 guest tests passed including Safari byte ranges, optimized media, campaign thresholds and controller behavior. TypeScript and Vite production build passed.
- Chromium 390×844 touch emulation: active video, Fire, no level GIF downloads, and reduced-motion static fallback verified; approximately 60.2 rAF callbacks/sec in a four-second local sample. Physical iPhone frame rate not yet measured.
- Release tests 4/4 passed including exact stage-video allowlist and rejection of unapproved video filenames. Real optimized guest archive and check-package.py passed (packaging-only rehearsal). EC2 deployment and long campaign playthrough pending.

## Abyss package validator consistency hotfix — 2026-12-03 Eastern
- EC2 reported 5/5 game tests passed and a completed build; the independent archive validator rejected the newly approved level MP4s before activation.
- Both build-time and archive-time validators now share the exact same media policy, including only stage1.mp4 through stage5.mp4 in Levels. Existing regular-file and media restrictions remain enforced.
- Release tests 4/4 passed. The Abyss fixture now creates all five stage videos, runs actual tar packaging and the exact production check-package.py subprocess successfully, then repackages an unapproved video with a correct checksum and verifies rejection. Python compilation passed. Live EC2 retry remains pending.

## Owner mobile acceptance follow-up — 2026-12-03 Eastern
- Portal: login button opens an application chooser, accessible keyboard focus label replaces black-hole focus ring, direct CheaTSheeT dashboard launch, default owner-provided YouTube Short 6FOUe6u3dUA plus direct fallback link. Creator Corner and existing configured content preserved. Portal/creator tests 5/5 passed (generated HTML, links, embedded ID, registry).
- OndaSheeT: rebuilt all 42 static output files successfully from reconstructed repository source. Updated public landing and scoped workspace styles; existing real-data endpoints, controls, light/dark theme and app navigation preserved. No simulated prices added.
- CheaTSheeT: dashboard source remains intact and authenticated; landing now defaults to dashboard with explicit guest practice, and auth prompt is mobile-scrollable. Full Next production build not run in this session; deployment pipeline will run it.
- Abyss: Web Audio mocked rapid-fire regression passed (one decode per effect, same-effect throttle, voice cap); targeted actual AAC media HTTP/CSP test passed using a minimal fixture guest entry. JS syntax passed. Full game production build and real Safari rapid-fire profiling remain pending. Original audio assets preserved.
- OAuth: new read-only --diagnose command prints actual public client ID and expected callback without sensitive state; five Python config tests and four release tests passed. Google Cloud authorized redirect registration and consent are external owner actions; no live login claimed.
- Local browser smoke attempted, blocked by missing Chromium executable after workspace cleanup. Actual mobile/desktop render and YouTube playback remain unverified.

## SheeT ID and saved Abyss ship — 2026-12-04
- Implemented central Google sign-in from Choose Your Experience, return to portal, boolean credentialed session status limited to approved origins, fixed per-product launch destinations and PKCE-bound short-lived one-use identity handoffs. Dedicated host-only cookies; no browser-supplied account identity.
- Abyss cosmetic profile persists in dedicated tables using verified subject; a new session retrieves the saved ship. Legacy wallet/claim routes remain disabled. Guest scores and rewards remain unverified and separate.
- Two broker fixture tests and one Abyss handoff fixture test passed (wrong app/verifier, code replay, account isolation, same-origin mutation, sign-out, status privacy). Portal generated HTML and release suite passed; Onda static build passed. PostgreSQL/Google live flows, Next production build and full Abyss production build pending managed deployment. No browser or physical iPhone end-to-end claim.
- Additive migration compatibility and schema checksum against the prior main schema passed. CheaTSheeT fixed broker origin configuration checked with Node type stripping; a full mocked Next route regression was added for the deployment test suite (local TypeScript dependencies unavailable).


## Native mobile UI revision — 2026-12-04
- Production frontend build passed. Nine available tests passed (native UI, portal, creator, SheeT ID). Full local suite could not complete: scratch copy lacks server/admin.js imported by Google OAuth test; not a new UI failure.
- Browser visual review of 390px phone preview: compact market list, net-worth overview, portfolio partial quote coverage, intelligence controls and asset detail modal opening/closing. Desktop navigation rendered after switching to desktop. Preview values are explicit offline fixtures; no live provider, Google account or EC2 validation performed.
- No database migrations, new provider usage or paid services.


## 2026-12-05 — Splash flash and CheaTSheeT mobile/branding correction
- Portal build tests: four passed, including configured video excluding legacy procedural artwork and no-video retaining fallback. Browser preview with synthetic local MP4 confirmed playback, no procedural DOM nodes, Skip entrance and Choose your experience with Login. Real approved media and EC2 not retested here.
- CheaTSheeT: two source regression tests passed; browser layout fixture using repository CSS and landing markup confirmed no clipped header links, buttons, heading, copy or XP cards at 320, 390 and 430 CSS pixels. Full Next.js application build and authenticated dashboard require the full checkout and deployment environment. Legacy auth, database, learning mechanics, purchased assets and payment configuration unchanged. Updated the pinned CheaTSheeT source.


## 2026-12-05 — Public-facing cleanup and horizon loading
- 14 targeted Node tests passed, covering the authenticated portal display-name response and origin isolation, existing single-use handoffs, portal build/loader and no-video fallback, native.css server allowlist and intrinsic nav icon dimensions, and customer quiz/merch text. Frontend build passed; Python deployment/navigation syntax and footer injection checked.
- Supplied emblem packaged as a compact SVG with embedded original raster; portal CSP permits same-origin image. Branded loader is bounded by a 6.5-second timeout and reduced-motion/skip/error handling. Video reveal expands from one pixel. Portal status no longer returns only a boolean; display name is session-derived and no email is sent. No new paid providers or database migration.
- Full Next.js/Abyss builds, approved real-video playback, actual Google login and iPhone Safari remain deployment verification gates. Missing educational pools are intentionally not populated with fabricated questions; user-facing copy says coming soon.

- Final HTTP smoke check: fixed a static-route syntax defect before delivery, verified the corrected portal serves the icon as image/svg+xml with same-origin CSP, loads the branded loader and serves the video with byte-range support. Added syntax regression coverage.


## Repeat deployment ACL correction
- Six release regression tests passed, including mixed deployment/service-owned subscription JSON files left unchanged, rejection of foreign owners and symlinks before ACL mutation, package checks, portal fallback and rollback. Python compilation passed. Real EC2 ownership and POSIX ACL execution remain pending rerun (the local fixture mocks ACL commands).


## 2026-12-05 — Condensed Universe services and $SheeT disclaimer
- Four portal tests passed: three customer-facing expandable services, no redundant SheeT ID service, exact owner-provided disclaimer visible outside the token disclosure, contract-address Coming soon state with no fabricated address/link, copyright footer, login and application launch links, and video/no-video build behavior. Mobile service links stack and footer has safe-area padding. No token launch, wallet connection, payment, or provider changes.


## 2026-12-05 — Cinematic loader motion and translucent experience cards
- Four portal regression tests passed. Configured-video build includes decorative orbital rings, pulse rings and loading indicator; reduced-motion rule preserved, no-video fallback unchanged. Experience card tint reduced from 88% to 40% and lower dark fill from 90% to 62%; removed backdrop blur, reduced video overlay and added local text contrast. Existing timeout, skip, and video reveal logic unchanged. Actual approved-video appearance on iPhone remains a post-deployment visual check.


## 2026-12-05 — Warm Universe video during splash
- Five portal tests passed, including source guards for early preload after splash playback, preload at entrance activation, first decoded frame visibility, save-data/reduced-motion checks and no offscreen playback. JavaScript syntax check passed. Existing splash animation and skip timing unchanged. No extra media assets or provider costs. Safari's actual buffering behavior depends on device/network and remains to be checked on the deployed phone.


## 2026-12-05 — Abyss menu and soundtrack, portal transitions, OndaSheeT prelaunch
- Ten targeted tests passed: portal build/preview and return state, public prelaunch guard, signed-in cosmetic ship picker, menu backdrop eligibility, and bounded existing sound effects. Onda frontend build and relevant JS syntax checks passed. Abyss full media build and real-browser playback/Google session not run because complete original assets are unavailable in this local checkout.
- Abyss uses all 15 existing cosmetic variants for signed-in selection; save remains server-authorized and scores remain local. Old soundtrack files are excluded by build, server and release checks without deleting repository history. No change to claims/rewards or gameplay mechanics.
- Onda public HTML is held behind a static Coming Soon preview by default; account and authorized operations paths and backend APIs/identity broker remain available. Explicit environment ONDA_PUBLIC_WORKSPACE=true restores public workspace when release readiness is established. No database migration or paid service changes.

- Desktop loader timing (2026-12-05): eight portal/prelaunch tests passed, including desktop minimum 1.5s splash dwell, 1.2s transit, mobile timings, reduced-motion and skip guards, and warm video preparation. Node syntax check passed. Timing assertions are source-level; real desktop/iPhone playback and EC2 release remain unverified.

- Creator Corner redesign (2026-12-05): nine portal/prelaunch tests passed, including Arc Raiders categorization, single embed, two additional operator-configured public profiles, unsafe link and duplicate-name rejection. Live YouTube playback, Google-to-creator linking and mobile visual checks not verified.

- OndaSheeT cinematic prelaunch and portal sign-out: build completed; 12 portal/prelaunch tests passed, including sampled hypothetical replay arithmetic, missing cache rejection, authorized logout origin and session revocation source assertions, favicon and scoped media CSP. Live EC2 playback, Google logout and latest market snapshot require deployment verification. Historical points end on 2025-12-31 unless current authorized cached data exists; early samples are not genesis quotes.

- Smooth OndaSheeT prelaunch replay: build and 13 portal/prelaunch tests passed, including interpolation, endpoint fidelity, drawdowns, cash reservation and six illustrative feature panels. Browser smoke unavailable: local Chromium executable missing. Actual mobile/desktop visual and animation timing verification remains pending deployment.

- Customer update: Onda/portal build succeeded, 15 automated portal/prelaunch tests passed, and 2 Abyss customer source tests passed. First-visit loader waits for visible document; signed-in ship roll stored and confirmed server-side under row lock; paid rerolls/rewards disabled. Dated market/research cards use referenced observations, editorial risk checklist, red sample alert, and styled return link. Actual database migration/concurrency, live provider, Safari playback and EC2 smoke not verified.

- Abyss practice history: 18 Onda/portal unit and fixture tests and 4 Abyss source/proxy tests passed. Account and session binding, duplicate finish, abandoned runs, rejected reward fields and cross-origin requests covered. Schema append is additive. Test fixtures are not PostgreSQL integration; live DB migration, game package build and EC2 gameplay verification pending. No verified scores or awards enabled.

- Abyss authoritative staging: 9 focused simulation, sequencing, DB fixture, strict input and proxy tests passed. 50 simulation-only instances processed 232,036 ticks in ~150 ms, heap ~11 MiB in local Node process; excludes network, DB and browser. Both stage and production gate tests pass. Actual PostgreSQL migration, browser rendering, stage parity, full campaign and EC2 capacity remain unverified.

- Abyss run lifecycle and rarity: 18 focused unit/DB contract fixture/source tests passed; changed JS syntax checks passed and server/client loadout tables match. Unique request-bound IDs, abandon, heartbeat, retention SQL, independent daily limiter, rarity caps and staging gate exercised. No live PostgreSQL, Safari or EC2 validation; full package deployment remains pending.

- EC2 deployment regression: the old sheet-id fixture expected the pre-roll profile response and direct browser-selected ship claim. Updated it to assert the full secure profile response, pending roll persistence, rejection of direct claims, confirm, reroll restriction, account isolation and scoped session revocation. 20 focused identity, practice, authority and proxy tests passed locally. The owner's prior full EC2 suite passed 69/70; full EC2 rerun remains pending.

- First-visit splash playback repair: eight portal tests passed; JS/Python syntax passed, and a local synthetic MP4 produced a poster via optional ffmpeg. Loader waits for decoded frame events, explicit muted/inline playback, bounded fallback, and tap-to-play when autoplay fails. Actual iPhone Safari/Low Power Mode playback and EC2 poster availability are unverified; no ffmpeg installation required.

- Abyss startup repair: nine targeted tests passed (cached/synchronous/delayed image loader, timeout and failure, launch ordering, session and staging gates, compact menu and unavailable wallet display). Live iPhone startup, full game build and production wallet balance remain unverified. No artificial points balance is returned.

- Abyss menu: 24 focused tests passed for account display-name isolation, expanded legend, no wallet-coming-soon copy, startup and previous session/security behavior. Live EC2/mobile verification pending.

- Splash cleanup: 8 portal tests passed, including no visible play or Skip Entrance controls, muted autoplay and separate still-frame fallback. iPhone Safari playback still subject to OS autoplay policy; actual iPhone verification pending. Choose Universe skip-on-return preference is unchanged.

- Abyss startup root cause reproduced on actual module graph with a minimal DOM/canvas fixture: ReferenceError Cannot access canvas before initialization. Removed player module's top-level state dependency; saved Uncommon ship then started and drew first frame. Explicit sign-in and post-logout account selection route use existing OAuth select_account prompt, PKCE and ordinary SSO preserved. Seven focused tests passed. Live browser/Google and EC2 remain unverified.
