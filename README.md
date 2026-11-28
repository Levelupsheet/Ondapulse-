# OndaPulse

OndaPulse is a stock and crypto research workspace with asset details, market filters, SEC filing metadata, local notes and watchlists, and a simulated portfolio. The private static Site uses sample data. The standalone Node service serves the same UI and uses PostgreSQL snapshots for market data. Desktop and phone can be viewed together in `dist/compare.html`.

## Service setup

Use Node 24 and a PostgreSQL database. Install dependencies with `npm ci`. Configure these environment variables through your deployment environment or a protected environment file.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `ALPACA_KEY_ID`, `ALPACA_SECRET_KEY` | Server-side asset directory and stock quotes |
| `ALPACA_FEED` | Alpaca feed enabled for the account. Defaults to `iex` |
| `SEC_USER_AGENT` | Organization and contact email for EDGAR requests |
| `PORT`, `BIND_ADDRESS` | HTTP listener. Defaults to `127.0.0.1:3000` |

Run `npm run scan -- full` to initialize the schema and write the first snapshot. Run `npm run scan -- intraday` for the follow-up refresh. Run `npm run build` before running the scans or starting the UI with `npm start`. Put it behind an HTTPS reverse proxy and use a staging hostname for validation before switching traffic.

Use one shared scheduler for the application. Set its timezone to UTC and provide the environment variables to both jobs. Example cron entries for an installation in `/srv/ondapulse` with Node/npm in PATH:

```cron
0 */6 * * * cd /srv/ondapulse && npm run scan -- full
5,20,35,50 * * * * cd /srv/ondapulse && npm run scan -- intraday
```

A PostgreSQL advisory lock prevents overlapping scans. The full job uses the provider's active US exchange-listed coverage and batches stock quotes. Crypto coverage is limited to the latest 40 distinct DEX Screener profiles and each token's highest-liquidity matching pool. EDGAR coverage samples up to 25 recently discovered and 25 highly ranked equities. The first observed date indicates when OndaPulse first saw the ticker. Exchange listing dates and an IPO calendar require a separate data source. Each intraday update refreshes the top 100 stocks from the latest full snapshot. The API reads the database only. It shows a full snapshot timestamp and provides an intraday timestamp in the payload. Failed crypto or filing refreshes retain the previous data and are surfaced in the footer.

Provider references: [Alpaca assets](https://docs.alpaca.markets/us/reference/get-v2-assets-1), [Alpaca snapshots](https://docs.alpaca.markets/us/reference/stocksnapshots-1), [DEX Screener](https://docs.dexscreener.com/api/reference), and [EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces).

## Preview and remaining launch work

Paper trades use snapshot prices and local browser storage. Sample and provider-data paper accounts are independent. The wallet connection requests a public EVM address from an injected provider and stores it in page memory.

Production launch still requires provider credentials and feed coverage validation, PostgreSQL hosting and scheduled runs, staging verification, and access to the existing host and DNS for the domain cutover. See [development status](DEVELOPMENT_STATUS.md) for the current integration and validation gaps.

## Research, account sync, and swap estimates

Run `npm run research` after a full scan. Set `OPENAI_API_KEY` and `AI_MONTHLY_BUDGET_USD` to enable the background job. It processes up to 10 changed briefs per run, reserves $0.01 per attempted request against the UTC monthly application budget, and keeps reservations for failed or ambiguous requests. Use a dedicated OpenAI project and verify current provider pricing and usage before launch. The read API serves cached briefs. The browser always has an evidence checklist and does not call OpenAI.

Google-authenticated accounts can sync watchlists, notes, and market-snapshot paper fills. For installations using an external identity gateway, place the Node service behind an authentication gateway that verifies your identity provider's sessions. Have the gateway strip incoming `X-OndaPulse-User` and `X-OndaPulse-Proxy-Secret` headers, then inject a stable issuer-scoped subject and a shared random secret of at least 32 characters into authenticated requests to the private origin. Set the same secret as `WORKSPACE_PROXY_SECRET` on the Node service. Keep the origin on loopback or a private network reachable only by that gateway. Account writes require JSON and a matching revision. Sample paper fills stay local.

Set `ZEROX_API_KEY` for authenticated indicative EVM prices. Estimates use token contract addresses and base units, with per-account and global daily limits. Embedded wallet onboarding, Solana estimates, transaction assembly, approvals, and swap execution remain pending.

| Endpoint | Method | Access |
| --- | --- | --- |
| `/api/health` | GET | Service and database availability |
| `/api/market` | GET | Cached PostgreSQL market snapshot |
| `/api/research?id=...` | GET | Cached research brief |
| `/api/workspace` | GET, PUT | Verified Google or gateway account |
| `/api/swap/price` | GET | Verified account and 0x server credentials |

The EDGAR scanner also reads reported common shares outstanding when available from Company Facts. It displays two dated observations and flags an increase as a research lead. Splits and other corporate actions may affect the comparison. Data coverage varies by issuer.

## EC2 deployment

See [the EC2 deployment guide](deploy/ec2/README.md) for the release installer, systemd services and timers, and a staging reverse proxy example.

## Wallet access

Open Wallet → Open email wallet and swaps. To enable email sign-in, set MAGIC_PUBLISHABLE_KEY in the service environment and allow your HTTPS origin in the Magic dashboard. Email wallet authentication and workspace account sync use separate sessions. The wallet page links to indicative swap estimates in the market workspace.

## Site structure

OndaPulse follows LevelUp Pro’s page-first layout. The root and /start serve the start page, and /dashboard serves the market workspace. Route source files live under src/app and shared market and research modules live under src/lib. Run npm run build to generate dist before starting the Node service locally. The EC2 release scripts build the frontend from source.
