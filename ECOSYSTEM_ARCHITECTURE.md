# SheeTy Universe
The standalone public portal in ecosystem/ needs only a static file server. Stage it on an isolated origin. The launcher currently points to the legacy production hostname. Before assigning that hostname to the portal, verify the new education origin and change the launcher to prevent a self-link.

Finance retains its existing Node/PostgreSQL service. Education retains its Next.js/Prisma app and independent data. Preserve existing OAuth subjects, cookie names, databases, service files and assets through staging. The portal requires no credentials or access to product databases. Proposed identity linking, membership, rewards and optional wallets remain pending. The combined recurring ceiling is $100 with a $5 finance AI limit. Actual combined bills and EC2 capacity still need verification.

Stage the standalone guest game static build on an isolated HTTPS origin for abyss.sheethole.net. The legacy API trusts browser identity. Keep it offline. Reserve server-issued run IDs, authenticated subjects and server-validated achievements for future rewards and rankings. Never import localStorage high scores into the points ledger.

## Cinematic portal V1.4

The portal builds from ecosystem/ into an independent loopback Node service. Product origins are allowlisted at build time. The release builder adds environment-specific Return to Universe links to disposable product builds. Creator media is embedded on demand through supported external players. Product data and authentication stay within each service.
