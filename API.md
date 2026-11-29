# API inventory

The current JSON paths are unversioned. Identity comes from the existing Google session or trusted authenticated gateway. Financial and account responses are private and no-store. JSON mutations validate input and check browser request origin metadata.

| Paths | Access and purpose |
| --- | --- |
| /api/health, /api/market/status | Service and scan health |
| /api/market, /api/market/history, /api/radar, /api/research | Shared cached prices, evidence and research |
| /api/auth/session, /api/auth/google, /api/auth/google/callback, /api/auth/logout | Session and Google authentication |
| /api/workspace, /api/portfolio, /api/portfolio/import, /api/investments | Account watchlist, portfolio, entitled import, transaction history |
| /api/finance/accounts, /api/finance/pulse, /api/health-finance | Manual balances, Pulse, credit and debt. Score and debt writes use /scores and /debts. |
| /api/alerts, /api/notifications, /api/academy/progress, /api/account/export | Account alerts, learning and JSON export |
| /api/intelligence | GET returns cached events and collection time. PUT accepts id, read and saved, scoped to a visible account event. |
| /api/swap/price, /api/wallet/config | Indicative quote and public wallet configuration |
| /api/admin/status | Verified allowlisted Google admin only. Aggregates and operating budget. |

GET /api/finance/cash-flow?month=YYYY-MM returns exact cent totals, category totals and the most recent 100 entries. POST accepts an idempotency UUID, account UUID, date, kind, USD amount string and optional category and memo. Transfers also require an owned destination account UUID. Cash-flow entries do not revise balance observations.

POST /api/finance/cash-flow/import accepts a JSON csv string in OndaPulse format. Use id,account,destination,date,kind,amount,category,memo headers and stable UUIDs. A conflicting or inaccessible row rolls back the batch. PATCH /api/finance/cash-flow accepts id and category, with an empty category clearing an override. Transfers retain their dedicated category.
