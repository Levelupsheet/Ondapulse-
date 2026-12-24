# Environment variables

Use the root-owned 0600 OndaPulse service environment file. Keep credentials out of Git, frontend code and support logs.

| Variable | Requirement and purpose |
| --- | --- |
| DATABASE_URL | Required for production, migrations and scanners. OndaPulse-only PostgreSQL role/database. |
| ALPACA_KEY_ID, ALPACA_SECRET_KEY | Required for stock scans. Use dedicated market-data credentials. |
| ALPACA_FEED | Default iex. Confirm entitlement and redistribution for any replacement. |
| SEC_USER_AGENT | Required for EDGAR requests. Organization and contact address. |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Required for Google login in authenticated staging/production. |
| ONDAPULSE_PUBLIC_ORIGIN | Exact external HTTPS origin for OAuth callback and cookie flow. |
| ONDAPULSE_SESSION_SECRET | Independent random secret of at least 32 characters. |
| ONDAPULSE_REQUIRE_LOGIN | Set 1 for restricted dashboard access. |
| WORKSPACE_PROXY_SECRET | Optional trusted gateway alternative. Keep loopback access and strip client identity headers. |
| OPENAI_API_KEY | Optional dedicated project key for cached research. Blank disables the scheduled research job. |
| AI_MONTHLY_BUDGET_USD | Set 5 for initial monthly reservation budget. |
| MAGIC_PUBLISHABLE_KEY | Optional public provider key for embedded wallet UI. Restrict allowed origins. |
| ZEROX_API_KEY | Optional authenticated indicative estimates. Execution remains disabled. |
| BIND_ADDRESS, PORT | Loopback and 3197 on EC2. |
| ONDAPULSE_NODE_BIN, ONDAPULSE_NPM_BIN | Installer overrides for absolute Node/npm paths. |
| ABYSS_HOLDS_V1 | Abyss solo-flight pauses. On unless set to 0. Three pauses of up to 90 seconds per flight, and 20 seconds for a stalled connection to return; 0 restores the two-second lease with no pause. |

Jupiter, Stripe, brokerage, email and browser push credentials are not consumed by current code. Add their exact keys and rotation instructions only when the integrations are implemented.

| Checkpoint 3 flag | Purpose |
| --- | --- |
| ONDAPULSE_SECURITY_DIRECTORY | Set 1 after Nasdaq Trader directory usage review to enrich classifications. |
| ONDAPULSE_MARKET_HOURS_ONLY | Set 1 to skip intraday equity scans when Alpaca reports the market closed. |
| ONDAPULSE_FAST_TOKEN_DISCOVERY | Set 1 after allowance review to check DEX profiles in the optional crypto refresh. |

| Cost policy key | Purpose |
| --- | --- |
| ONDAPULSE_MONTHLY_BUDGET_USD | Global UTC monthly ceiling in USD. Defaults to 100 and may be set lower. |
| ONDAPULSE_FIXED_MONTHLY_COST_USD | Confirmed hosting and subscription amounts included in the ceiling. Set explicitly to 0 when applicable. Blank blocks paid metered reservations. |
| ONDAPULSE_OPENAI_MONTHLY_REQUESTS | OpenAI requests reserved in a UTC month. Defaults to 500, in addition to the AI dollar sublimit. |

`ONDAPULSE_ADMIN_EMAILS` controls the verified Google email allowlist for the Operations page and cost API. Comparisons ignore case. Existing sessions must sign in again after enabling this option.


## SheeTy Pay (preview, no live credentials consumed)
Future isolated sandbox only: PAYPAL_SANDBOX_CLIENT_ID, PAYPAL_SANDBOX_CLIENT_SECRET, PAYPAL_SANDBOX_MERCHANT_ID, PAYPAL_SANDBOX_WEBHOOK_ID, BASE_SEPOLIA_RPC_URL, BASE_MAINNET_ARCHIVE_RPC_URL, BASE_MAINNET_SECONDARY_RPC_URL, BASESCAN_API_KEY. These are integration requirements, not production flags. Future public configuration: segregated TREASURY_ADDRESS, PAYMENT_COLLECTION_ADDRESS / uniquely reserved deposit derivation, USDC_SETTLEMENT_ADDRESS, GAS_FUNDING_ADDRESS, FOUNDER_EXCLUSION_ADDRESS. No signing key in application env. Do not set live payment flags; runtime marketplace is hard disabled. See SHEETY_PAY_READINESS.md.

### Isolated PayPal test harness
SHEET_PAY_SANDBOX=1, PGLITE_MODULE, SHEET_PAY_FIXTURE_PATH, SHEET_PAY_SANDBOX_OPERATOR_TOKEN (random test-only bearer), PAYPAL_SANDBOX_CLIENT_ID, PAYPAL_SANDBOX_CLIENT_SECRET, PAYPAL_SANDBOX_MERCHANT_ID, optional PAYPAL_SANDBOX_WEBHOOK_ID. Use only loopback standalone sandbox. UNISWAP_API_KEY is a server-side secret for the read-only route discovery adapter, not execution approval. See universe/pay/SANDBOX_RUNBOOK.md.

ZEROEX_API_KEY: server-side 0x API credential for bounded indicative Base SHEET/USDC route discovery. No live order or transaction authorization.

### Staging account-bound checkout
SHEET_PAY_STAGING=1 and SHEET_PAY_STAGING_BRIDGE_TOKEN (32+ characters, independent of operator token) are staging-only configuration. Both staging Onda and isolated loopback service must share the bridge token. DEX Screener public endpoints require no API key. See universe/pay/ACCOUNT_CHECKOUT_STAGING.md.

### Community free giveaway
The public verified-member counter requires only the existing broker database and additive schema; no API keys. Keep UNIVERSE_COMMUNITY_SWEEPSTAKES_ENABLED, UNIVERSE_COMMUNITY_LEGAL_APPROVED, UNIVERSE_COMMUNITY_OWNER_APPROVED, UNIVERSE_COMMUNITY_LEGACY_REVIEWED and UNIVERSE_COMMUNITY_FULFILLMENT_ENABLED unset. No X or gameplay award provider activated. See universe/COMMUNITY_RELEASE.md.

### Community experience V1.1
See universe/COMMUNITY_EXPERIENCE_V11.md. Optional shipping encryption key UNIVERSE_COMMUNITY_SHIPPING_KEY (64 hex chars, kept server-only) and UNIVERSE_COMMUNITY_FULFILLMENT_EMAILS (explicit verified admin allowlist) are not required for disabled preview. Keep UNIVERSE_COMMUNITY_FULFILLMENT_ENABLED and all four activation flags unset. No production messaging provider configured.

### Giveaway IP screening (entry only)
The existing production Nginx configuration overwrites X-Forwarded-For with its peer address. Verify that it still does so, that Onda is loopback-only, and that no CDN or other intermediary hides the true client IP before enabling `UNIVERSE_COMMUNITY_TRUST_NGINX=1`. Set `UNIVERSE_COMMUNITY_IPINFO_TOKEN` in the private Onda service environment only after approving a provider plan with the IPinfo Core lookup anonymity/hosting flags. `UNIVERSE_COMMUNITY_IPINFO_DAILY_LIMIT` defaults to 100 uncached lookups/day per service process (not a provider billing limit). Missing token, malformed provider response, exhausted limit or service outage closes entry; public pages, claims and waitlist remain available. No real API calls tested. Review provider costs, privacy disclosure and false-positive support before enabling. All existing legal/owner activation flags still apply.
