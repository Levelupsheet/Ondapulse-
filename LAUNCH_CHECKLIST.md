# Launch checklist

1. Review and merge the tested PR. Build with npm ci and npm run build, then package the selected commit using deploy/ec2/package.sh.
2. Verify EC2 capacity, isolated PostgreSQL ownership, database backup restore, HTTPS staging, loopback port 3197, and the existing LevelUp Pro backup and virtual-host configuration.
3. Fill /etc/ondapulse/ondapulse.env using ENVIRONMENT_VARIABLES.md. Install on staging with sudo bash deploy/ec2/deploy.sh. The installer applies server/schema.sql via the OndaPulse migration job.
4. Run an authenticated browser session and check full and intraday scanner runs plus optional tracked-crypto coverage. Enable the crypto timer only after its staging check and provider allowance approval. Run deploy/ec2/verify.mjs against staging.
5. Verify desktop, mobile, accessibility, market licensing, costs, privacy docs, and isolated reset/rollback. Record the prior OndaPulse release SHA. Rehearse deploy/ec2/rollback.sh on staging.
6. Stage the candidate Nginx mapping for www.sheethole.net while saving the existing LevelUp Pro mapping. Validate Nginx. Wait for explicit cutover approval before installing the new mapping or reloading production.
7. On domain rollback, restore the archived LevelUp Pro mapping and validate before proxy reload. On OndaPulse software rollback, run the rollback helper with the previous installed SHA. Restore backups through the isolated OndaPulse database procedure only when data recovery is needed.

Unified release: verify immutable artifacts and checksums; confirm fresh restore tests for both DBs and education file data; rehearse rollback; verify vhost TLS and renewals, OAuth callbacks, restricted routes, job timers, private data isolation and aggregate spend. Confirm launch rights for every enabled product and explicitly approve live routing.

## Cinematic portal V1.4

Verify each enabled project opens its actual HTTPS service and returns to the configured portal. Test fallback and licensed video on iPhone, check reduced motion and keyboard entry, verify curated creator embeds, then rehearse rollback before approving public routing.

## OndaAI V2.2

For V2.2 deploy the pinned OndaSheeT release through the existing pipeline and verify /intelligence.html on HTTPS with two distinct accounts. Confirm market data and freshness labels and verify private scope isolation, warning visibility, research links, and manual symbol fallback. Validate native image extraction on actual target devices before advertising screenshot support.

## Abyss deployment correction

Include Abyss in the all-app build and verify guest health, six stage backdrop files, ship selection, start, flight, audio, return navigation and HTTP 410 for legacy /api routes. Provision the isolated abyss-staging and abyss hostnames, TLS and corresponding systemd units.

## Automated EC2 installer

- Verify the four DNS records resolve to the approved EC2 public IP.
- Run the privileged install command from the updated private repository. No separate manual dry run is required.
- Review installer status for all four services, applied and rehearsed migrations, private backups, Nginx configuration, HTTPS and renewal rehearsal.
- Check the portal links, original purchased Abyss media, disabled legacy APIs, and optional integrations.
- Verify live Google callbacks after the owner supplies OAuth credentials. Keep unconfigured financial and billing integrations disabled.
- Use the exact legacy target options only when authorizing PM2 retirement.


## SheeTy Pay
- [x] Register official mainnet token in public preview; retain pinned RPC audit.
- [x] Fail closed; no production transaction signing or live PayPal.
- [ ] Exact source/bytecode match, full factory/hook/liquidity privilege audit.
- [ ] Owner decision on unsupported native burn; no dead-address substitution without approval.
- [ ] Sepolia and mainnet fork transfer/route and database/provider concurrency tests; mobile end-to-end checkout.
- [ ] Dedicated custody, account-bound checkout, reconciliation/refunds, payment history, restricted administration, safe quote and executable pool route.
- [ ] Confirm operating costs within $100/month; legal/provider approval; independent security review.
- [ ] Explicit owner authorization for each financial production capability. Paid-SP sweepstakes remains disabled.

- [x] Isolated sandbox checkout and PayPal webhook handler implemented and provider-mocked fixture tested.
- [x] Uniswap API key tested read-only; liquid Base control quote succeeds, SHEET route rejected.
- [ ] Real sandbox OAuth and checkout using private secret/merchant ID, signed webhooks via reviewed HTTPS staging ingress, reconciliation and refund workflow.
- [ ] Embedded user wallet integration, live identity binding, full router fork and independent security review.

- [x] 0x indicative Base SHEET/USDC prices confirmed in both directions; read-only adapter tested.
- [ ] Verify exact pool, current independent prices, fees, gas-adjusted net proceeds and complete fork execution before any settlement authorization.

- [x] Actual sandbox OAuth, order creation, buyer approval, capture, test SP history and duplicate capture replay verified by operator.
- [ ] Validate checkout return on a new sandbox order; dedicated staging HTTPS webhook ingress and real delivery, refund review, production identity and security gates remain.

- [x] Staging checkout account binding, automatic return capture, history and account isolation coded; 66 available local Node tests and isolated provider-mocked checkout harness passed.
- [x] DEX Screener SHEET indicative market panel and scanner prioritization coded; mocked cache and exact token/chain tests passed.
- [ ] Deploy staging, run real signed-in sandbox checkout and second-account isolation, signed webhook delivery and EC2 DEX Screener availability checks.

- [x] Community counter and basic free-entry engine extension implemented; 109 complete Onda Node tests, 103 CheaTSheeT tests and both production builds and disposable PostgreSQL-compatible migration/lifecycle harness passed.
- [x] Chromium preview checked at 390 and 1440 CSS pixels (paused state, mock aggregate endpoint).
- [ ] Run read-only legacy audit, review historical paid entries and member exclusions; deploy after review. Secure notification, alternate winner and person-level eligibility review unresolved. Do not activate pending legal and owner approval.
