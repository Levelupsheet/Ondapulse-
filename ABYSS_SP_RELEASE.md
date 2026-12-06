# Verified Abyss rewards
- 1 server-simulated terminal score point = 1 earned SP (assumption; review before enabling).
- Local/guest runs do not submit a score. Old practice rows remain isolated and are not converted to SP.
- Apply server/schema.sql on the Onda database and universe/migrations/004-abyss-rewards.sql on the separate Universe ledger. Grant only EXECUTE on universe.credit_abyss_flight(text,uuid,integer) and universe.abyss_balance(text) to the dedicated reward role; no direct table access.
- Set UNIVERSE_ABYSS_REWARDS_DATABASE_URL on Onda to that restricted role. Set ABYSS_SP_EARNING=1 on both Onda and Abyss only after testing on isolated staging with a separate ledger. Never reuse production ledger in staging.
- Terminal score + outbox commit together; posting to Universe uses session UUID as unique event key. Retry on restart and profile load; no reward on abandoned runs. The ledger verifies duplicate event identity and amount. Existing production gate remains closed by default.
- Before production activation: test real PostgreSQL migration/ledger ACL, concurrent duplicate claims, interrupted connections, full six-stage parity on mobile/desktop, load at 10 inputs/sec per user, and final SP balance against shared wallet.

## Managed EC2 activation

After deploying the latest production release, run from the Onda repository:

```bash
sudo python3 deploy/universe/activate-abyss-sp.py --activate
```

The script selects the existing production Universe ledger or provisions a dedicated one, backs up an existing ledger, applies migrations, provisions the restricted loopback reward role, and validates credits, duplicate retries, conflicting claims and balance in a rolled-back transaction. It enables Onda and Abyss via managed systemd overrides, checks health and unauthenticated authority rejection, and restores previous overrides if service activation fails. Existing ledger records and practice scores are not modified. If multiple production ledgers exist, review the names before selecting one explicitly with `--database`. Complete an authenticated flight to verify the end-to-end result. No credentials should be posted in chat.
