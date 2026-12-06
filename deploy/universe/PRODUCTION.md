# Automated production installation

Run from the private OndaSheeT repository on the Amazon Linux 2023 EC2 instance. The installer uses the existing invoking non-root account (normally ec2-user) for repository authentication, npm, build and release work. Systemd uses separate locked runtime accounts for each application. The production release root is `/opt/sheety-universe`.

## First installation

Update the deployment checkout to the reviewed main branch and run the new installer:

```bash
git pull --ff-only origin main
sudo ./deploy-all.sh --install --production --all --approve-production
```

There is no separate manual dry run. The installer checks disk space, ports, dependencies, DNS and database access. On the supplied server, the four DNS names below must resolve to 52.55.247.4. Add any missing A records in the domain's DNS provider. An alternate public address can be supplied with `--public-ip ADDRESS`. Network access from EC2 to GitHub and npm, authenticated read-only access to the private repositories, and inbound HTTP/HTTPS for the certificate challenge are required. The installer does not provision paid infrastructure.

| Service | Production URL | Loopback port |
| --- | --- | --- |
| SheeTy Universe and Sheet Gaming | https://www.sheethole.net | 4320 |
| OndaSheeT | https://onda.sheethole.net | 4321 |
| CheaTSheeT | https://cheat.sheethole.net | 4322 |
| SheeTy Abyss | https://abyss.sheethole.net | 4323 |

When the apex sheethole.net resolves to the same IP, the installer also provides its HTTPS redirect to www. An Nginx virtual host containing unrelated domains is retained and requires a targeted configuration review before replacing any mixed block. The script backs up existing managed virtual hosts, checks Nginx syntax, reuses valid certificates by hostname and requests missing certificates through the ACME webroot. It checks renewal with Certbot internally and preserves or enables the renewal schedule. Failed cutover restores the previous Nginx configuration.

Fresh database roles and database passwords are generated automatically. Dedicated databases are `sheety_onda_prod` and `sheety_cheat_prod`. Each also has a dedicated `sheety_restore_test_*` database. The installer provisions scoped SCRAM access over IPv4 loopback, creates private runtime env files, generates application-specific session secrets and installs systemd units and narrowly scoped restart/stop permissions. Existing unrelated PostgreSQL databases, roles and certificates stay intact. The script applies the pinned schema after restoring its backup to the separate test database. Build steps run sequentially with a bounded Node heap. The managed application source checkout and release data are separate.

Google login can be configured interactively during install; press Enter to defer it. Register both callback URLs with the existing Google OAuth client:

- https://onda.sheethole.net/api/auth/google/callback
- https://cheat.sheethole.net/api/auth/google/callback

The administrator allowlist uses the approved owner account. Market, brokerage, payment and AI integrations stay disabled by default when credentials or approvals are missing. After providing authorized Alpaca credentials and SEC identity in the private OndaSheeT env file, repeat installation with `--enable-market-scans` to activate the existing background timers. The $5 OpenAI application ceiling and $100 overall limit remain in force. Paid credentials are not provisioned automatically. Existing application content administration is available for importing authorized question banks into the fresh education database. Shared identity, points, verified achievements and competitive leaderboards remain pending.

## Repeat deployment, status, rollback

Run as the original non-root deploy account:

```bash
./deploy-all.sh --production --all --approve-production
./deploy-all.sh --production --status
./deploy-all.sh --production --rollback --approve-production
```

A regular production update fast-forwards a clean main checkout from the authorized GitHub origin, fetches pinned products, tests and builds them, verifies the archives, backs up configurations and persistent education data, rehearses database restore and migrations, switches the release pointer and tests local and public HTTPS health. For an existing release, managed writers are paused during backups and migrations. Failed service or HTTPS checks restore the preceding generation. Automatic schema updates accept compatible additions; rewrites and destructive migrations stop for an explicit recovery decision. Application rollback retains current database records. Database recovery is separate and uses the verified dumps in `/opt/sheety-universe/production/backups`.

The first installation report is at `/opt/sheety-universe/production/logs/installation.json` and subsequent release reports are at `logs/latest-release.json`. The deployment log records generation IDs. Each release includes its pinned source manifest and checksums. The supplied 40 GB disk needs enough free space to retain the previous release, backups, dependencies and temporary checkout. Monitor remaining disk space and retire old release archives only after verifying the current and rollback releases.

## Explicit legacy retirement

To retire the old PM2 application and remove its obsolete app tree from the original location, supply the exact PM2 name and its absolute working directory:

```bash
sudo ./deploy-all.sh --install --production --all --approve-production --fresh-install \
  --legacy-pm2-name EXACT_NAME --legacy-dir /absolute/legacy/app
```

The installer validates that the provided directory belongs solely to that named PM2 application, completes healthy HTTPS cutover, deletes that one PM2 entry and moves its directory into a private retired-legacy directory. It does not delete old database or certificate resources. The original deployment checkout and managed release directories are ineligible legacy targets.

## Verification boundary

The installer orchestration, migration sequence, package builds, loopback health and rollback have local tests. The actual privileged EC2 installation must still be run by the owner or an authorized host administrator. The installer reports a nonzero exit if a required preflight, backup, migration, service or HTTPS check fails.

## Google sign-in on existing installations

In Google Auth Platform, use an OAuth client of type Web application. Register these exact authorized redirect URIs:
- https://onda.sheethole.net/api/auth/google/callback
- https://cheat.sheethole.net/api/auth/google/callback

For a testing consent screen, add your Google account as a test user. No API key is needed for OAuth. Keep the client secret private. The two browser sessions remain host-specific; shared SSO and authenticated Abyss rewards are not enabled.

After fast-forwarding the deployment checkout, run as the original non-root deployment user:

```bash
python3 deploy/universe/configure-google.py
```

Supply the OAuth client ID and its hidden secret once. This updates the two existing private service environment files, preserves other configuration, and restarts only OndaSheeT and CheaTSheeT. It checks the public HTTPS authorization redirects without following them. If activation fails, the original files are restored and both affected services restarted. A real Google sign-in on both apps is still required to prove consent and token exchange. Initial install also accepts the pair once and reuses an existing complete pair when initializing missing credentials.

## SheeT ID: sign-in on Choose Your Experience
Enter the Universe first, then Log in → Continue with Google. OndaSheeT is the identity broker; the Google callback is unchanged: https://onda.sheethole.net/api/auth/google/callback. The browser returns to https://www.sheethole.net/#universe. With an active verified broker session, launching OndaSheeT opens its dashboard, CheaTSheeT exchanges a short-lived single-use code for its existing account session, and Abyss exchanges a code for a scoped game session. Each product uses its own host-only secure cookie; no cross-subdomain password/cookie sharing. Retain the existing CheaTSheeT Google callback for independent fallback. No Abyss Google callback or new vendor credential is required.
Deploy all four services together so the identity schema is migrated before the game and training clients are used. The managed database backup/restore rehearsal applies the additive identity tables. Guest scores remain local; saved ship is a cosmetic selection, not a verified achievement or economic reward. Sign-out is currently per-app; logging out of the broker does not invalidate already issued CheaTSheeT or Abyss sessions. Existing Google subjects are preserved; a pre-update broker session may require one Google login to populate verified identity attributes.


### Repeat deployment and persistent CheaTSheeT permissions
The release runner is deliberately non-root. CheaTSheeT can create its own subscription JSON files in the persistent `data/cheat` directory; the deployment user cannot modify ACLs on service-owned files. Before backups and migrations, the runner validates the persistent directory tree, modifies ACLs only on deployment-owned entries, and leaves service-owned entries intact when owner access and deployment read/traverse access are sufficient. Default ACLs on deployment-owned directories retain the two intended accounts for future entries. Unexpected owners, links or inaccessible files stop deployment; inspect ownership with `sudo stat -c '%U:%G %a %n' /opt/sheety-universe/production/data/cheat/user-subscriptions.json /opt/sheety-universe/production/data/cheat/user-subscription-meta.json` before any targeted repair. Do not delete subscription files, recursively change unrelated ownership, or run the release as root.

## Low disk space
When free storage drops below 5 GiB, the release runner automatically retires unreachable timestamped release generations, oldest first, aiming for 8 GiB free. It holds the deployment lock and protects both current and previous generations, including transitive app symlink dependencies. It never removes database dumps, backups, persistent data, TLS certificates, or the source checkout. If cleanup is insufficient or pointers are invalid, deployment remains blocked rather than bypassing the storage safeguard. Use df -h /opt/sheety-universe and sudo du -xhd1 /opt/sheety-universe/production to diagnose remaining space.


## Public whitepaper hostname

The normal portal release packages the whitepaper at `https://www.sheethole.net/whitepaper.html` and links it from the Choose Your Experience FAQ. No new runtime service or database is needed. The standalone hostname is optional until DNS and HTTPS are provisioned; existing application deployments do not depend on it.

1. In the DNS provider, create an A record for `whitepaper` targeting the current public EC2 address (52.55.247.4 in the original installation). Remove any stale conflicting records for **this hostname only**. If the server IP has changed, use the current address.
2. As the deploy user, pull main and deploy the updated portal (or include it in the next full release):

   ```bash
   git pull --ff-only origin main
   ./deploy-all.sh --production --portal --approve-production
   ```

3. Once DNS resolves and the main-domain whitepaper works, enable the separate host with the operator's certificate email:

   ```bash
   sudo python3 deploy/universe/whitepaper_host.py --approve-production --certificate-email YOUR_EMAIL
   ```

   Supply `--public-ip CURRENT_IP` if different from the original address. The helper uses the existing ACME webroot, reuses or obtains a dedicated certificate, checks Nginx, verifies HTTPS and rehearses renewal. It restores its previous configuration if activation fails. It exposes only the document and required styles/icon at https://whitepaper.sheethole.net/ and does not restart or rebuild any application. The existing Certbot renewal schedule and reload hook continue to apply.

The main-domain link stays usable independently of the dedicated hostname, including in staging. Verify both URLs after hostname setup.

### Whitepaper certificate mismatch immediately after activation
Nginx reloads gracefully, so old workers may still answer briefly. The whitepaper helper now waits for the correct certificate and document, using direct HTTPS checks without shell proxies. It reuses a valid certificate already issued for the hostname and does not accept invalid certificates. After pulling the updated checkout, rerun only the whitepaper helper; no full application deployment is needed. If the mismatch persists, the helper restores the previous configuration and reports whether a direct Nginx loopback HTTPS request succeeded. Inspect the output of `sudo journalctl -u nginx -n 40 --no-pager`, `sudo ss -ltnp 'sport = :443'` and `sudo certbot certificates` to identify the active listener and certificate names. Do not paste private keys or credentials.
