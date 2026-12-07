# Security and privacy

Google uses verified ID tokens, PKCE and revocable secure-cookie sessions. Operations requires an explicitly allowlisted verified email. Private SQL reads and mutations use the authenticated subject. Escape externally sourced text through DOM text nodes and allowlist source links. Proxy examples strip client identity headers. Keep origin loopback-only, enable HTTPS in staging, and keep secrets in the protected environment.

Fixture integration checks authorization, account isolation and session revocation. Live OAuth verification, full dependency/security review, data erasure/retention, encrypted provider-token lifecycle, signed webhooks and public-release legal review remain open. Never collect bank passwords, private keys or raw credit reports unnecessarily.


## SheeTy Pay
All payment routes, production crypto writes, live PayPal, native or alternative burns and automated treasury conversions remain disabled. Migration 009 defaults to emergency stop and grants no payment privileges to application roles. Never expose pay_credit to browser or existing rewards role. Verify the exact deployed token and pool hook, address control, finalized chain evidence, PayPal merchant/capture identity and replay protection, independently review custody, refund/chargeback and price integrity before activation. See SHEETY_PAY_READINESS.md.

Sandbox checkout is isolated from the live app: synthetic PGlite fixture, loopback-only operator routes, separate PayPal Sandbox API, verified webhook signatures with server-to-server postback, bounded request body, duplicate provider receipts and manual refund review. Do not expose operator routes, use prod database, or configure live credentials or legacy webhook. Uniswap quote response is never authorization for execution.

Account-bound sandbox checkout enforces exact staging origin and verified server session, per-subject isolated ledger ownership, separate bridge credential, and automatic verified return capture. Real account balance is never affected. No public checkout proxy to production. DEX Screener market display is fixed contract, cached, and never trusted for payment or treasury execution.

Community: public counter contains aggregate verified broker count only; legacy raffle entries preserved but new monetized awards and legacy draw paths retired. Campaign snapshots, budget and entry transaction locking, one free basic entry and authenticated admin controls. No real financial execution. See universe/COMMUNITY_RELEASE.md for unresolved gates; no production activation.
