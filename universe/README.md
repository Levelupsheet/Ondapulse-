# Shared identity and points

Use a dedicated PostgreSQL database and a migration owner distinct from application roles. Apply the numbered SQL migrations in order as the owner. For the resolver runtime role grant USAGE on schema universe and EXECUTE on universe.resolve_google(text,text). It needs no table grants or ledger write permission. Keep the resolver port bound to loopback. Do not proxy its path through the public reverse proxy.

Set UNIVERSE_IDENTITY_DATABASE_URL for that restricted role. Set UNIVERSE_IDENTITY_PORT when overriding 4320. For each enabled application supply SHEET_ID_<APP>_AUDIENCE with its registered Google OAuth client ID and SHEET_ID_<APP>_SECRET with a distinct random secret of at least 32 characters. Start with node universe/identity-service.mjs. Configure the corresponding OndaSheeT secret and port on the same host to bind a newly signed-in session after applying the application schema. Existing finance subjects and sessions do not migrate to shared storage.

The resolver verifies Google token signature and audience. Its service callers must validate OAuth state, nonce and PKCE at their own callback before forwarding a token. The resolver returns only the universal ID and keeps a first-link record per application. The current portal has no shared browser session. A resolver outage preserves OndaSheeT local sign-in.

Keep point functions inaccessible to product roles until a server-side service binds account IDs to verified sessions and prices to authorized features. All price and bundle rows start inactive. Execute the fixture against a disposable migrated database with UNIVERSE_TEST_DATABASE_URL.

Run node universe/models.mjs openai or node universe/models.mjs gemini to list available account models with OPENAI_API_KEY or GEMINI_API_KEY set on the server. Listing establishes catalog availability only. Verify price, capability, data handling and rate limits before enabling generation.
