# Account-bound sandbox checkout (not production)

The browser authenticates through staging SheeT ID. The staging Onda broker obtains the verified Google subject from its server session and calls the loopback sandbox through a dedicated secret. The isolated PGlite database maps each subject to a separate test wallet. No credit to production or shared production ledger is possible. Checkout returns to /pay.html and captures only an order owned by the signed-in subject. Refunds/reversals require review; test SP is not spendable on live rewards.

## EC2 setup

1. Confirm staging HTTPS DNS/certificates, separate staging Onda database, Google callback `https://onda-staging.sheethole.net/api/auth/google/callback`, and staging config `/opt/sheety-universe/staging/config/deployment.json`. Never reuse the production database. Check `sudo nginx -T 2>&1 | grep -E 'server_name.*staging'`.
2. Pull main. Deploy with `./deploy-all.sh --staging --all` only after staging is configured.
3. Generate `export SHEET_PAY_STAGING_BRIDGE_TOKEN="$(openssl rand -hex 32)"` in the EC2 shell. Put the same value and `SHEET_PAY_STAGING=1` in the staging Onda environment file (config/onda.env) using sudoedit or private shell input. Keep file permissions restricted. Never add these to production. Restart sheety-staging-onda.
4. Stop the old sandbox process cleanly, retaining the fixture directory. In the shell with the previous sandbox credentials, operator token, SHEET_PAY_SANDBOX=1, PGLITE_MODULE and SHEET_PAY_FIXTURE_PATH, run `node universe/pay/run-sandbox.mjs`. The bridge secret must also be exported in that shell; do not expose port 18549.
5. Visit https://www-staging.sheethole.net/pay.html. Signed-out checkout must be disabled. Sign in, purchase the 100 SP bundle with a PayPal sandbox buyer, return automatically to the marketplace, confirm 100 **test** SP and history; reload and check no duplicate. Sign into a second test identity and verify zero balance and no first-account history.
6. Register only a sandbox webhook following WEBHOOK_STAGING.md; the existing LevelUp Pro webhook is untouched. Test actual signed capture and refund events before production readiness review.

## DEX Screener

Existing scheduled discovery and batched token refresh now prioritize official SHEET (Base, exact contract). Public SHEET page uses a fixed server-side token-pair query, 5-minute in-memory cache, coalesced reads, strict token/chain matching and unavailable status on errors. No API key or new paid subscription is required for the documented public endpoints. Market data cannot authorize a payment, burn, settlement or swap. Verify provider terms and actual EC2 connectivity before declaring production data live.

## First-time staging provisioning
If staging does not exist, do not use the production installer. Create A records for www-staging and onda-staging pointing to the EC2 public IPv4 address; add the Onda staging callback to the existing Google OAuth client. Run `sudo python3 deploy/universe/install-pay-staging.py --public-ip YOUR_EC2_IPV4 --certificate-email YOUR_EMAIL`. Installs only Onda and portal, isolated DB and restore DB, private HTTPS, no scanners and no production ledger. Retrieve the existing staging bridge secret without printing it: `export SHEET_PAY_STAGING_BRIDGE_TOKEN="$(sudo sed -n 's/^SHEET_PAY_STAGING_BRIDGE_TOKEN=//p' /opt/sheety-universe/staging/config/onda.env)"`. Restart the isolated sandbox harness in the same shell. For subsequent updates deploy `--staging --onda` then `--staging --portal`, not --all. Actual EC2 provisioning is pending operator run; Python syntax and database name checks passed locally.
