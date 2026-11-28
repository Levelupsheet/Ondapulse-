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

No connector is configured by this change. Keep paid integrations disabled pending approval. Preserve the existing five-dollar AI reservation and confirm all added provider costs against the total sub-$25 target before enabling.
