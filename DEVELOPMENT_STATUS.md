# OndaPulse development status

Source audit baseline is GitHub main at 7fe269f. The audit covered the route files and shared modules under src, the Node service, scanners and research job, auth and workspace handlers, swap integration, schema, build and EC2 scripts. No production host changes were made.

| Area | Source status and launch gap |
| --- | --- |
| UI and routing | Responsive start and dashboard, existing motion, research dialogs, and phone comparison. Desktop and mobile visual acceptance remains open. |
| Authentication | Google OIDC with state, nonce, PKCE and revocable PostgreSQL sessions. Set ONDAPULSE_REQUIRE_LOGIN=1 to protect dashboard and history. Live OAuth and HTTPS are unverified. |
| Stock discovery | Shared six-hour full scan and fifteen-minute top-100 refresh. The Listings view reports provider first-seen dates. An independently verified IPO calendar and catalyst feed remain open. |
| Token discovery | Recent DEX Screener profile discovery, Base and Solana filters, and provider venue metadata. Coverage is limited to returned profiles. Dedicated Virtuals, Base and Solana launch feeds remain open. |
| Scoring and risks | Turnover and price-move ranking for refresh, SEC forms and share-count history for selected stocks, and pool liquidity and age flags. Broader catalysts, verified supply changes, holder analysis and contract-risk ingestion remain open. |
| AI research | Background cache and conservative UTC monthly reservation cap. Provider quota and live cost verification remain open. |
| Portfolio and sync | Paper orders, profile trade history, realized results and if-held values. Users can manually sync market-snapshot fills, notes and watchlists with optimistic revision checks. Brokerage holdings and on-chain transaction history remain open. |
| Alerts | Browser-local price thresholds evaluated against cached market snapshots. Server-side evaluation, cross-device alerts and notification delivery remain open. |
| Wallet | Browser-injected connector and optional Magic email onboarding. Live onboarding and supported-wallet coverage need verification. |
| Swaps | Authenticated rate-limited 0x indicative prices when configured. The executable third-party widget was removed pending transaction-security and regulatory validation. |
| OndaPro | Billing, verified webhooks, server entitlements and administration remain open. |
| Brokerage | Daily read-only account synchronization remains open. Requires provider selection and consent design. |
| Operations | Isolated EC2 release, systemd jobs, PostgreSQL schema and staging proxy. Added staged HTTP acceptance checks. Admin monitoring, real staging, backup restore and cutover rehearsal remain open. |

## Verification

Local frontend build and Node syntax checks, and fixture-backed PostgreSQL tests for full and intraday scans, SEC share observations, cached AI research, account isolation, concurrent workspace writes, backward-compatible paper sync, Google redirect PKCE, dashboard gating, database session revocation and quote limits. Fixtures do not establish real provider or wallet availability.

## Deployment gate

Follow the [EC2 guide](deploy/ec2/README.md). Stage on an isolated HTTPS origin with OndaPulse-specific roles and services. Production www.sheethole.net cutover remains gated on real staging acceptance and rehearsed rollback. Keep LevelUp Pro files, database and virtual host intact.

## Portfolio and deployment batch

The launch-readiness branch is the base for this batch. Manual holdings use a separate PostgreSQL ledger scoped by the verified account, with bounded quantities and costs and optimistic revision checks. CSV import requires an active OndaPro or OndaPro Connect entitlement and accepts the documented OndaPulse holdings format. The tier prices are configured in the backend. Entitlements are provisioned in PostgreSQL for staging, with Stripe billing and automated brokerage connections still pending. Paper fills remain available through the existing trade history and sync features.

The EC2 installer now targets /var/www/ondapulse. The on-host rollback helper switches between installed OndaPulse releases and restores the starting release on a failed health check. The environment template now specifies a $5 monthly AI reservation budget. The key remains unset until approved and provisioned. The live domain and LevelUp Pro data have not been modified.

Provider boundaries for the next integration batch are documented in [the EC2 guide](deploy/ec2/README.md). Items still missing include an authenticated admin interface, internal research credits, the education and legal pages, independent IPO dates, pre-DEX and Virtuals feeds, sector and 10x research views, portfolio performance across providers, and broker and wallet transaction reconciliation. Existing research dialogs and the responsive preview remain the visual baseline.

## Scanner monitoring

Full and intraday scanner runs now record start, finish, outcome and last successful execution in PostgreSQL. The status API exposes timestamps and outcomes without exposing provider responses. Failed runs preserve the previous successful snapshot. The isolated staging verifier checks both job records as well as the freshness of the cached data and account gating.

## Responsive workspace and asset research

The existing dashboard now uses collapsible desktop navigation, a touch-scrollable mobile bottom bar and priority strip, global asset search, an account menu, and a notification dialog for met browser-local alerts. Research dialogs have shareable asset URLs, keyboard and touch chart controls, and full-screen mobile layout. Price history records successful scanner observations with a 30-day retention window. A chart appears after two distinct observations. The score describes market activity and is not a return forecast. Executable brokerage and swap integrations, independent news, confirmed upcoming launches, and verified token supply analysis remain unavailable. Paper orders and indicative crypto quotes retain their existing controls.

## Checkpoints 3–16 continuation

PR #1 is the integration branch. The shared engine now has an opt-in five-minute tracked-crypto timer, an Alpaca identity catalog with observed symbol/exchange/feed changes, quote spreads and DEX valuation metadata where supplied. OndaRadar serves cached SEC registration evidence with explicit unverified listing status. Versioned OndaScore records evidence-based dimensions for 90 days. Missing fundamentals, long-term evidence and verified listing dates remain unavailable. In-app price alerts are now persisted per account and evaluated inside the scan transaction with crossing deduplication and a one-hour cooldown. See the [remaining backlog](IMPLEMENTATION_BACKLOG.md), [test results](TEST_RESULTS.md) and [launch checklist](LAUNCH_CHECKLIST.md).

### Investment transactions

Accounts can record purchases, partial sales, dividends and fees in the PostgreSQL investment ledger and view open lots, realized results and cached if-held comparisons. Oversells roll back and duplicate retries are idempotent. Transactions do not modify imported or manually entered holdings. Corrections, broker imports, transfers, corporate actions and historical comparison charts remain open.

### Account data portability

Signed-in users can download the PostgreSQL account data from Account. The JSON includes synced workspace, holdings, investment transactions, price targets, notifications and membership. Session tokens and credentials are excluded. Browser-only unsynced data, account deletion and retention workflows remain separate.

Audited investment corrections now record the prior entry, reject stale revisions, and rerun FIFO before committing. Corrections that would invalidate a later sale roll back. The account export includes correction history.

Checkpoint 13 now has a public Investing Academy with six searchable lessons, quizzes and browser-local progress. Expanded content, synced progress, onboarding and the help center remain open.

The public help center includes searchable workflow guidance and direct links to the existing routes. Account now links to a membership comparison with proposed prices and current entitlement limits. Checkout, feedback intake and automated brokerage connections remain pending.

Manual investment transfers now record incoming basis and remove FIFO basis for outgoing quantities without recognizing sale proceeds. Transfer entries are records of external activity and do not move assets. Automatic matching, transfer fees, split adjustments and broker imports remain open. Further checkpoint development targets main.

### Checkpoints 12 and 13

Paper Lab now shows simulated realized and unrealized results, return, sell-fill win rate, average gains and losses, and profit factor. Historical strategy backtests and benchmark comparisons remain open. Signed-in users can sync Academy completions across devices or explicitly add their browser progress to their account. The account data download includes Academy progress. Onboarding and expanded curriculum remain open.

### Checkpoints 14–16

The admin status endpoint and read-only Operations page expose scan outcomes, source status, market coverage, active membership count and the AI reservation total. Admin access uses a database allowlist and returns aggregate operational data only. The service sends same-origin framing and a restrictive permissions policy. The EC2 preflight script reports host resource and service information before installation. Live staging, browser acceptance and the cutover remain outstanding.

### Checkpoint 3 market engine verification

The shared market engine retains full, intraday and optional tracked-crypto snapshots. Intraday stock refresh can use the Alpaca market clock to skip closures. Provider requests have host-specific pacing and bounded exponential retry. Optional fast discovery adds DEX Screener profile candidates to the five-minute crypto overlay, which is still post-DEX evidence. Optional Nasdaq Trader directory enrichment distinguishes flagged ETFs and name-classified common, preferred and warrant securities. Unknown types remain unclassified. The market workspace now filters type, price, cap, sector, reported volume, change, observed risk and score, and labels stale and delayed data. Live workspace failure leaves market quotes unavailable. Explicit comparison preview may use sample quotes.

Unverified: actual account feed coverage and public redistribution rights; comprehensive security classification and official listing, ticker, merger and delisting events; corporate-action-adjusted comparisons; comparable relative volume, volatility, sector strength and breadth; sector and equity market-cap enrichment; verified pre-DEX launchpad signals. Stock change still uses the provider prior-session close and has not been independently validated for corporate actions.

### Expanded financial hub

The product plan and provider evaluation are tracked in PRODUCT_ROADMAP.md. Signed-in Morning Pulse displays manual USD bank, brokerage, exchange, wallet, retirement and debt balances, net worth with debt deducted, history with per-date coverage requirements, and synced-watchlist moves and SEC filings from the cached scan. Account data download includes the new balances. Removing a tracked account deletes its recorded balances. The optional tracked-crypto timer is now fifteen minutes. News, authorized social ingestion, actual account connectors, CSV transaction imports, PWA, theme switching and full mobile acceptance remain open.

### All-day refresh and operating ceiling

Visible market views check cached PostgreSQL snapshots without invoking providers. The administrative cost view reports configured fixed commitments, request reservations, linear estimated month-end usage and persisted threshold notices. Existing OpenAI reservations now respect the centralized ceiling as well as the AI sublimit and a request cap. Additional provider metering, ledger reconciliation, streaming, alternative providers and external notifications remain open. No subscriptions were activated.

Financial Health adds manual FICO or VantageScore histories, debt terms, utilization, tracked DTI and payoff simulations. Credit records and terms are included in account export. Credit reporting integrations and additional roadmap features remain open. The Operations page and cost API now require a verified Google email allowlist. Existing deployments must update the environment and sign in again.

Pulse now uses the device clock to select Morning before noon, Afternoon from noon to 6 p.m., and Evening from 6 p.m. onward. Labels and the page title refresh while open. All periods use the same cached briefing.

## Cinematic portal V1.4

V1.4 replaces the original static launcher with the cinematic entrance and Creator Corner. Build and browser results are in TEST_RESULTS.md. Restricted staging and live cutover remain outstanding.
