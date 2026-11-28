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
