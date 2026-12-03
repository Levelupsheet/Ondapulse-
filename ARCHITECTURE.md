# Architecture

The Node HTTP service serves an HTML/JS build and cached PostgreSQL-backed APIs. PostgreSQL stores full, equity intraday and tracked-crypto snapshots, timestamped prices, asset scores, catalog changes, account sessions, portfolios and alerts. Public search and Radar read cached snapshots. Shared scanners take one database advisory lock. Updated snapshot, observations, scores and in-app alert events commit in one transaction. Failed scans retain the prior snapshot. A new full generation invalidates intraday and crypto overlays tied to the preceding generation. The five-minute crypto refresh tracks up to 100 existing assets by volume and batches at most 30 addresses per chain request. Discovery remains a full-scan operation.

Workspaces and portfolios are scoped to a verified account and use optimistic revision checks. Price alerts are scoped by account, deduplicate continuous threshold matches and cap initial capacity at 10 free or 100 paid. Existing targets remain readable after expiration of a paid entitlement. Notification history displays up to 100 recent rows per account. Shared market scans never send email or push messages.

Market-evidence-v1 uses a momentum score of 50 plus twice the observed percentage move and a liquidity score of 12.5 times log10 of one plus turnover or pool liquidity. Both are rounded and bounded to 0–100. Opportunity is 55% momentum and 45% liquidity, with both required. Catalyst counts filing observations up to 100. Risk flags cover reported share growth, offering evidence and low pool liquidity, with different evidence thresholds for stocks and tokens. A low observed flag score says nothing about unmeasured risks. Confidence is a five-field completeness count, not a probability or validation of source accuracy. Long-term and fundamentals remain unavailable. Scanner score records expire after 90 days.

Account auth uses Google OAuth, PKCE and expiring opaque database sessions. The provider calls in scanner and research jobs have fixed service hosts. Wallet operations use user-controlled connections. Live execution is disabled. Deploy behind an HTTPS proxy and keep the Node service and database private.

The investment transaction ledger is separate from broker CSV holdings and simulated fills. It orders entries by trade date and recording order, matches sales to acquisition lots FIFO, includes purchase fees in basis, and subtracts sale fees from proceeds. Quantities use integer units at eight decimal places and money uses integer cents. Rounding allocates the remaining basis to the last units of each lot. The account-scoped request UUID prevents retry duplication. The hypothetical comparison uses the latest stored USD mark and excludes distributions and future costs. It is not a tax-lot statement.

The V2 Intelligence engine reads SEC filings and provider-observed listings from stored shared snapshots, and price-alert events from subject-scoped rows. Deterministic identities deduplicate evidence, while read and saved state is private. The server stores a copy of visible saved evidence for retrieval outside the current scan window. Feed requests never start scan or AI jobs.

## OndaAI V2.2

OndaAI adds POST /api/intelligence/scan backed by the existing stored market snapshot. Global and symbol filters are public. Watchlist and portfolio scopes resolve account records on the server and return no-store responses. No new ingestion, AI jobs, ledger charges or schema changes. Cards deep-link into existing asset research modals and the existing event feed remains on the Intelligence page. Browser OCR, where available, reads images locally and submits only the reviewed symbols.

## Abyss deployment correction

Abyss remains an independent guest service on staging loopback port 4313 and production port 4323, proxied respectively at abyss-staging.sheethole.net and abyss.sheethole.net. Its standard all-app package uses owner-authorized media and exposes no legacy account, wallet, or claim endpoints.
