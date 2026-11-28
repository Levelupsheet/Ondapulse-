# Database

`server/schema.sql` is the current idempotent additive schema. The deploy migration job applies it before starting a release. Run it against a backed-up isolated OndaPulse database and test twice in staging. Migration history is not yet versioned.

Shared tables include market snapshots, price and score history, stock catalog, scan health and research briefs. Private tables scope sessions, workspace JSON, portfolios, investment transactions, financial accounts, credit and debt, alerts, learning and feed state by subject. Account financial amounts use cents and historical quantities use fixed integer units where exact arithmetic is required. Intelligence event state uses a subject plus deterministic event hash key. Saved evidence persists outside the current scan window. Retention and full account deletion are open.
