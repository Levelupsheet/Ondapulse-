# Blockers and external dependencies

- EC2 and DNS access, capacity measurements, an isolated database, an HTTPS staging host, an OAuth callback, and verified LevelUp Pro backups are needed for staging. Existing production routing must remain intact until approval.
- Alpaca feed coverage, entitlement and redistribution permissions must be verified for the actual account. SEC publishes a shared fair-access ceiling of ten requests per second. DEX Screener documents a 300-request-per-minute ceiling and up to 30 addresses per batch on the token-pairs lookup. Confirm public redistribution and commercial terms before launch. References are in the deployment guide and below.
- GeckoTerminal/CoinGecko, BaseScan, Solscan, Virtuals, launchpads and financial news are candidates. Select actual endpoints and confirm rights, limits, authoritative timestamps and costs before ingestion. No verified pre-DEX or confirmed IPO source is configured.
- Stripe, read-only brokerage sync, email and push delivery require provider setup, documented fees and acceptance fixtures. Do not activate paid services until approved.
- Legal review remains open for market data, investing research, hypothetical performance, subscription terms, privacy and any future broker referral, swap execution or platform fees.
- The $5 AI reservation is within the $100 operating ceiling. The total remains unverified until EC2 capacity, provider licenses and commercial subscriptions are confirmed.

[SEC fair access](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data) · [DEX Screener API](https://docs.dexscreener.com/api/reference)

[Alpaca feed and plan coverage](https://docs.alpaca.markets/us/docs/about-market-data-api), [Nasdaq Trader symbol definitions](https://m.nasdaqtrader.com/Trader.aspx?id=SymbolDirDefs), and [GeckoTerminal API access](https://support.coingecko.com/articles/6867086195-does-geckoterminal-have-an-api) document feed details and candidate capabilities. This repository uses Alpaca, EDGAR and DEX Screener, plus opt-in directory enrichment. GeckoTerminal/CoinGecko and blockchain launch sources are not configured. Confirm account-specific contractual rights and pricing before public availability.

The Abyss source-upload and original-game authorization blockers are resolved. The owner confirmed purchase of the game assets. The guest release includes the original game media. Stage capacity, HTTPS and rollback require host access. Legacy identity and rewards APIs are unsuitable for exposure.

Unified activation requires EC2 inventory, isolated staging service accounts, private config, verified education file data and separate DB profiles with completed restore tests. No shared identity/rewards service is currently deployable. Abyss is included in the standard all-app release. Supply only discovery output, never secret env files, in chat.

## Cinematic portal V1.4

Resolved for the two named black-hole videos: owner confirmed public website usage rights on 2026-12-03. Actual EC2 deployment and HTTPS playback smoke checks remain pending. Supply official creator channel URLs and video or uploads-playlist IDs to populate Creator Corner. The Abyss guest build uses owner-confirmed purchased artwork and audio. EC2 capacity, staging TLS, private credentials and cross-product identity remain launch gates.

## OndaAI V2.2

V2.2 browser screenshot extraction currently depends on native TextDetector support. Manual symbol entry remains available. Cross-browser OCR and extraction of prices, quantities and cost basis are pending. Premium model orchestration remains gated on the shared budget and points integration and live provider authorization.

## Abyss deployment correction

Owner confirmed Abyss source ownership and distribution intent. The absence of a root license is no longer a release blocker. The owner confirmed legal purchase of game assets. Original game sprites, animated backgrounds, effects and soundtrack are included. Unrelated historical web media remains outside the guest package. Remaining Abyss gates are host capacity, isolated HTTPS and secure future shared account/rewards integration.

## Automated EC2 installation

The local installer tests and full application builds pass. Actual host execution remains pending. External prerequisites are the four DNS records pointing to the supplied IP, existing read-only GitHub access and HTTP/HTTPS certificate challenge reachability. The optional Google client must have both production callbacks registered before real sign-in. Market providers and paid features remain gated by their credentials and licensing. No shared identity or competitive rewards production activation is claimed.

- Creator Corner: additional public creator profiles can be configured in PORTAL_CREATOR_JSON.creators (up to two entries, name, optional youtube/tiktok, videos). Account-based creator approval, consent to publish profile, and YouTube channel authorization/sync still require implementation and owner-approved accounts; ordinary Google login is not channel authorization.

- Abyss: 500 SP reroll price is defined but charges disabled until a unified transactional ledger can atomically authorize and debit a reroll; browser score is forgeable, so game-end rewards remain disabled pending authoritative session validation, conversion rules and daily caps. No legacy account or wallet endpoints re-enabled. Market snapshot references dated Dec 5, 2026, cache can replace BTC/ETH only when newer; live feed and production licensing remain gates. Risk flags are a limited editorial checklist, not a calibrated OndaScore.

- Abyss database-backed practice history is implemented and strictly unverified. Current gameplay remains client simulated and cannot support trusted ranks or points. Next: extract six-stage simulation into deterministic server-owned fixed-step engine (including seeded spawns, collisions, health, timers, weapons, gravity, upgrades, boss), accept bounded input messages only, enforce server tick timing, and persist only server-derived verified results after parity/load/adversarial tests. Then connect idempotent ledger credit and paid rerolls. No browser-reported practice result can be promoted or spent.

- Abyss authoritative fixed-step v1: deterministic server rules, timing and transactional result persistence plus opt-in staging client implemented. Hard disabled on production even if flag set; staging requires ABYSS_AUTHORITATIVE_STAGING=1 and signed-in confirmed ship. Test URL /?authoritative=1 after signing in on staging. Layout uses fixed 720×1000 logical field; firing is bounded, snapshot renderer is experimental and lacks full legacy visual/audio parity. Validate migration, end-to-end campaign, cross-device latency, load, abuse and ledger accounting before enabling rewards or production. No production SP charges.

- Abyss: session history is intentionally limited to latest 10 combined practice/staging runs per account; expired/abandoned runs are closed without rewards. The sweeper closes silent disconnects on a 5-second cadence (30-second practice lease, 2-second staging lease). Daily counters use UTC day, independent of history. Rarity loadouts applied in practice and authoritative staging; validate production DB migration, browser unload behavior and staging parity before any SP redemption. Future ledger entries must be separate immutable records, never deleted with game history.
