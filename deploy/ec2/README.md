# Deploy OndaPulse alongside LevelUp Pro on EC2

This install targets systemd on Linux, system-wide Node.js 24 and npm, and a reachable PostgreSQL database dedicated to OndaPulse. It uses service account `ondapulse`, release directories under `/var/www/ondapulse`, and loopback port `3197`. Check that the port is free before the first install. Keep your existing web server and LevelUp Pro deployment in place during staging.

## Deploy the release

Copy the release archive to EC2, extract it into an empty directory, and run the installer from there. You can also run the installer from a clean checkout of the desired commit.

```bash
mkdir -p ~/ondapulse-release
tar -xzf ondapulse-ec2.tar.gz -C ~/ondapulse-release
cd ~/ondapulse-release
sudo bash deploy/ec2/deploy.sh
```

The first run creates `/etc/ondapulse/ondapulse.env` with root-only permissions and exits. Open it on EC2 using `sudoedit /etc/ondapulse/ondapulse.env`. Set `DATABASE_URL` to a dedicated PostgreSQL database and login with permission to create tables in its schema. Add Alpaca credentials and a `SEC_USER_AGENT` with organization and contact email for stock scans and EDGAR. Optional settings for AI, swap estimates and account sync are described in the [project README](../../README.md). Supply URL-encoded credentials in the database connection URI. Keep this file out of Git.

Rerun the same installer. It installs the locked dependencies, initializes the schema, starts OndaPulse, and checks its PostgreSQL connection. A failed startup attempts to restore the previous release. The installer keeps releases available under `/var/www/ondapulse/releases`.

```bash
curl -fsS http://127.0.0.1:3197/api/health
sudo systemctl start ondapulse-job@full.service
curl -fsS http://127.0.0.1:3197/api/market | head -c 500
sudo systemctl start ondapulse-job@intraday.service
sudo systemctl enable --now ondapulse-full.timer ondapulse-intraday.timer
sudo systemctl list-timers 'ondapulse-*'
```

Run the timer commands once the first full and intraday runs pass. The full job runs every six hours. The intraday job refreshes up to 100 ranked stocks every 15 minutes. The full job runs cached AI research after the scan when its credentials and budget are configured. Use a single scheduler for these jobs.

For troubleshooting, inspect `sudo journalctl -u ondapulse.service`, `sudo journalctl -u ondapulse-job@full.service`, or `sudo journalctl -u ondapulse-job@intraday.service`.

## Stage it before moving the domain

To inspect the loopback service without a public DNS or firewall change, start an SSH tunnel from your computer:

```bash
ssh -N -L 3197:127.0.0.1:3197 YOUR_EC2_LOGIN@YOUR_EC2_HOST
```

Open `http://127.0.0.1:3197`. Verify live snapshot labeling, discovery, filings, and the phone layout. The loopback test requires your existing EC2 SSH access.

For an externally reachable staging site, adapt the included Nginx template if the instance uses Nginx. Use a separate hostname and your existing HTTPS certificate issuance process. Add the hostname to DNS, validate the config with `sudo nginx -t`, then reload Nginx. If the instance uses a different web server, proxy the staging hostname to `127.0.0.1:3197` there. Only the HTTPS proxy should be publicly reachable.

The included proxy strips incoming account identity headers. Configure Google sign-in below to enable account sync and authenticated swap estimates. The bundled proxy removes identity headers supplied by clients.

Once staging passes, back up the existing web server config and LevelUp Pro data before changing the `sheethole.net` virtual host. Domain rollback consists of restoring its prior virtual host configuration and reloading the web server.

## Build a release from Git

```bash
bash deploy/ec2/package.sh /tmp/ondapulse-ec2.tar.gz
```

This packages the tracked application and deployment files at the current commit. The archive excludes credentials, Git metadata, and installed dependencies.

### Google account login

Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the existing LevelUp Pro Google web OAuth client credentials. Use a separate random ONDAPULSE_SESSION_SECRET (generate with openssl rand -hex 32). Set ONDAPULSE_PUBLIC_ORIGIN to the exact externally served HTTPS origin with no trailing slash. In Google Cloud, add that origin followed by /api/auth/google/callback to the same client's authorized redirect URIs. Keep the existing LevelUp redirect entries. For example, https://sheethole.net/api/auth/google/callback serves the apex domain. Staging and www require their own matching entries when used. Enable HTTPS before testing. Restart the OndaPulse service after configuring its environment.

Set ONDAPULSE_REQUIRE_LOGIN=1 for authenticated dashboard access. Open Account, continue with Google, then check Sync from the workspace. Existing browser sessions require a fresh sign-in after upgrading to database sessions. Sign out from Account. OndaPulse uses a separate eight-hour session and identifies a Google account by its verified subject. Previously stored gateway workspaces are shared only when the gateway uses the same google:subject identifier. Google sign-in provides workspace access. Wallet authorization remains a separate step.

### Acceptance and rollback

Stage with an isolated OndaPulse PostgreSQL role and database, the OndaPulse environment file, and a staging HTTPS host. Record the output of `readlink /var/www/ondapulse/current` before installing a release. Record the LevelUp Pro virtual host path and verify its backup before any future cutover. Confirm the correct provider entitlements and spending limits before configuring service credentials.

After deploying OndaPulse, run `node deploy/ec2/verify.mjs https://staging.sheethole.net` from the checkout. Then verify a real Google login and logout, account isolation with two test users, a full scan and an intraday scan, successful stock and crypto drill-down, wallet onboarding if configured, and phone and desktop rendering. Review service and job logs. Keep the existing production virtual host in service until staging passes. Review the final configuration for https://www.sheethole.net separately, including the Google callback.

To restore the preceding OndaPulse release, verify the recorded release directory exists, stop any active deployment, then run `sudo bash deploy/ec2/rollback.sh RELEASE_COMMIT_SHA` to switch the release and restart only ondapulse.service. Verify the loopback health endpoint. During a domain rollback, restore the previous virtual host configuration and validate it before reloading the proxy. Rehearse both operations in staging.

For staging installations previously under /opt/ondapulse, record the old release and Nginx configuration before installing under /var/www/ondapulse. Retain the old directory until the new service passes acceptance. The rollback helper operates on releases installed in the new directory.

### Integration decisions

- [Privy wallet controls](https://docs.privy.io/security/wallet-infrastructure/policy-and-controls) are a candidate for a user-owned embedded wallet and provider-hosted export. Validate recovery and export on test accounts before selecting it over the existing Magic onboarding. Keep raw key material out of OndaPulse and email.
- [0x AllowanceHolder](https://docs.0x.org/docs/introduction/quickstart/swap-tokens-with-0x-swap-api) is the candidate for Ethereum and Base execution, with approval targets distinct from the transaction destination. Jupiter is the candidate for Solana. Both need quote-expiry, fee, slippage, balance, signing and route validation before enabling execution.
- [Stripe subscriptions](https://docs.stripe.com/api/subscriptions) can feed the local expiring membership table through signature-verified, idempotent webhooks. Checkout, cancellation and webhook processing are pending, and the OndaPulse app currently does not bill users.
- [SnapTrade daily sync](https://docs.snaptrade.com/docs/syncing) is the candidate for read-only brokerage connections on Connect. Account consent, connection revocation, duplicate transaction handling and commercial terms need review before activation.

### Operations and host review

Run `bash deploy/ec2/preflight.sh` on EC2 to report CPU, memory, filesystem capacity, port 3197 listeners and scanner timers. Review the output with the existing service load. Make a verified backup of both LevelUp Pro and the isolated OndaPulse database before staging changes. Use the existing rollback procedure and retain a copy of the current Nginx virtual host.

Operations and budget are available at /admin.html only to Google sessions whose verified email appears in ONDAPULSE_ADMIN_EMAILS. This variable is a comma-separated allowlist and an empty value denies access. Existing deployments must update the protected environment file and restart the OndaPulse service after applying the schema migration. Sign out and sign in again to record a verified Google email on the session. The legacy subject allowlist no longer grants Operations access.
