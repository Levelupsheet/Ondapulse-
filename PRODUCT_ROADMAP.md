# OndaPulse financial hub roadmap

The phone-first goal is a two-to-five-minute review of finances and market developments. Keep the existing Node service, PostgreSQL, deployment isolation and LevelUp Pro preservation requirements.

| Order | Workstream | Delivery state and next dependency |
| --- | --- | --- |
| 1 | Private balances and Morning Pulse | Implemented manual USD account balances, dated observations, liabilities, a 30-day tracked net worth view, and watchlist-specific market moves and filings. Next add idempotent CSV import, transaction categorization, cash flow and per-card settings. |
| 2 | Portfolio and account sources | Preserve existing manual holdings and investment transaction ledger. Verify actual institution coverage, consent and read scopes, costs, and contractual rights. Add separate connector identities, amount/currency mapping, encrypted token storage, background ingestion, stale status, disconnect and deletion before enabling any paid provider. |
| 3 | Shared market coverage | Retain the six-hour global scan and 15-minute ranked equity and optional crypto refresh. Add independently verified IPO and Virtuals bonding events, global crypto rankings from a licensed source and explicit liquidity, supply and event evidence. |
| 4 | News and social | Add a source-attributed news inbox, authorized Reddit access, deduplication and mention-rate calculations. Measure manipulation signals against labeled evidence and distinguish speculation from announcements. |
| 5 | Daily personalization | Merge independently sourced cards for banks, allocation, alerts, listings, news and catalysts. Add optional saved card order, freshness labels, interest preferences and delivery controls. |
| 6 | Mobile and launch | Extend primary navigation across the product, add light theme and installable PWA with a private-data-safe cache policy, then test mobile and desktop, browser notifications, staging and rollback. |

## Provider evaluation and activation gates

| Source requested | Candidate and verification still needed |
| --- | --- |
| Chime, Navy Federal, Langley Federal | Plaid is a candidate for Balance and Transactions. Navy Federal appears in Plaid's OAuth examples. Check current US institution results for each specific product and account connection before showing support. |
| Fidelity and ADP retirement | Evaluate Plaid Investments and SnapTrade read-only connections. Verify account types, employer-plan coverage, position freshness, and support for each specific institution. Keep manual retirement balances available. |
| Coinbase | Evaluate provider OAuth with the minimum balances and transaction read scopes. Verify consent and scope behavior with a test user before enabling. |
| Crypto.com | The documented Exchange Institutional API describes a read-only key permission. Validate regional and retail-app coverage separately. Do not collect users' exchange credentials in the first release. |
| MetaMask and DeBank | Evaluate public-address monitoring through a scoped chain/balance adapter. DeBank documents multichain address balance queries. Verify supported chains and licensing. Wallet monitoring requires no signing or recovery secrets. |

Plaid [coverage explorer](https://plaid.com/docs/institutions/) and [product API](https://plaid.com/docs/api/institutions/). [Coinbase portfolio documentation](https://docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/guides/portfolios), [Crypto.com institutional API](https://exchange-docs.crypto.com/exchange/v1/rest-ws/index-insto-8556ea5c-4dbb-44d4-beb0-20a4d31f63a7.html) and [DeBank address data](https://docs.cloud.debank.com/en/readme/api-pro-reference/user).

No connector is configured by this change. Keep paid integrations disabled pending approval. Preserve the existing five-dollar AI reservation and confirm all added provider costs against the current approved operating ceiling before enabling.

## All-day product and budget amendment

The shared comprehensive scan remains six-hourly. The ranked stock and optional crypto refreshes target 15 minutes within configured market and provider limits. Market pages check the existing cached API every minute while visible on eligible views. The market-price engine still needs approved shared streaming, extended-hours coverage and independent index/ranking sources. The global intelligence engine still needs official Virtuals bonding, verified listing-calendar data and event-driven news. The personal finance engine owns private balances and watchlists. AI research remains a scheduled cached job. Social intelligence needs authorized source access. Notifications use shared snapshots and existing account price thresholds, with volume, catalyst, digest and evening summaries pending.

The approved initial ceiling is $100 USD/month including hosting, subscriptions, aggregation and AI. Enter confirmed fixed commitments before the first paid research request. PostgreSQL serializes metered provider reservations against the ceiling. The admin dashboard shows the month-to-date reservation total, request counts, a linear variable-cost forecast and checkpoints at 50%, 75%, 90% and 100%. These are admin dashboard notices. External billing reconciliation, estimates for unmetered providers, outbound notice delivery and a second provider fallback are still pending. Keep the existing $5 AI sublimit unless explicitly adjusted. Provider activation and purchasing require separate approval.

## Financial Health Engine

Manual scope is implemented for credit score histories by bureau, scoring model and version, debt terms linked to the balance ledger, card utilization, tracked debt-to-income ratio, and payoff scenarios. The calculator uses fixed APR and monthly interest assumptions and labels projected interest and payoff dates as estimates. It uses outstanding balances already counted by Morning Pulse.

Next add debt payment and inquiry history, lender and original principal fields, due-date reminders, debt and utilization charts, emergency-fund and savings goals, and privately scoped Pulse change events. Authorized report data is a separate integration. Credit Karma documents Equifax and TransUnion VantageScore 3.0 as a consumer product. Equifax Consumer Engagement and Experian Connect are integration candidates pending consent design, permissible-use review, product scope, sandbox access, retention policy and cost approval. Avoid credential collection and scraping.

[Credit Karma score sources](https://www.creditkarma.com/about/credit-score-faqs) · [Equifax monitoring developer product](https://developer.equifax.com/index.php/products/apiproducts/credit-report-monitoring) · [Experian Connect consumer consent API](https://connectapi.experian.com/api/doc/swagger/index.html)

Operations and budget views require an explicitly allowlisted verified Google session. Keep the $100 operating ceiling and approval gate for paid providers.
