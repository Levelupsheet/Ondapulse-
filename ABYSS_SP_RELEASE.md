# Verified Abyss rewards
- 1 server-simulated terminal score point = 1 earned SP (assumption; review before enabling).
- Local/guest runs do not submit a score. Old practice rows remain isolated and are not converted to SP.
- Apply server/schema.sql on the Onda database and universe/migrations/004-abyss-rewards.sql on the separate Universe ledger. Grant only EXECUTE on universe.credit_abyss_flight(text,uuid,integer) and universe.abyss_balance(text) to the dedicated reward role; no direct table access.
- Set UNIVERSE_ABYSS_REWARDS_DATABASE_URL on Onda to that restricted role. Set ABYSS_SP_EARNING=1 on both Onda and Abyss only after testing on isolated staging with a separate ledger. Never reuse production ledger in staging.
- Terminal score + outbox commit together; posting to Universe uses session UUID as unique event key. Retry on restart and profile load; no reward on abandoned runs. The ledger verifies duplicate event identity and amount. Existing production gate remains closed by default.
- Before production activation: test real PostgreSQL migration/ledger ACL, concurrent duplicate claims, interrupted connections, full six-stage parity on mobile/desktop, load at 10 inputs/sec per user, and final SP balance against shared wallet.
