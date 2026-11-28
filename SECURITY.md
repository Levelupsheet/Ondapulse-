# Security and privacy

Google uses verified ID tokens, PKCE and revocable secure-cookie sessions. Operations requires an explicitly allowlisted verified email. Private SQL reads and mutations use the authenticated subject. Escape externally sourced text through DOM text nodes and allowlist source links. Proxy examples strip client identity headers. Keep origin loopback-only, enable HTTPS in staging, and keep secrets in the protected environment.

Fixture integration checks authorization, account isolation and session revocation. Live OAuth verification, full dependency/security review, data erasure/retention, encrypted provider-token lifecycle, signed webhooks and public-release legal review remain open. Never collect bank passwords, private keys or raw credit reports unnecessarily.
