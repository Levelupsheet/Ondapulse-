# V2 progress and audit evidence

Audited GitHub main at af36678 against the existing checkout and reviewed source entry points, schema, scanner worker and timer configuration, providers, current routes, tests and deployment files. Main remains the delivery branch. See [roadmap](ROADMAP.md) for checkpoint mapping.

- **Implemented and verified with fixtures:** cached market snapshots, failure recovery, recorded charts, Google session controls with fixture sessions, scoped account storage/export, manual balances, investment ledger, Financial Health models, Academy sync, in-app price targets, budget reservations and private admin access.
- **Implemented but unverified live:** OAuth callback, data-provider permissions and coverage, optional wallet onboarding, staging timers and operations on the target host.
- **Partially implemented:** Radar and scoring, account finance, Pulse, alerts, admin controls, mobile parity and production deployment. This batch adds Intelligence backed by cached evidence with stored read/saved state.
- **Missing:** authorized news/social, verified Virtuals graduations and IPO calendar, historical strategy testing, cash-flow CSV imports and budgets, PWA and email/push delivery.
- **Externally blocked:** proprietary financial, broker, credit, licensed market and social connectors pending access, rights and commercial terms.
- **Requires owner approval:** provider purchases, financial execution, and production domain cutover.

The manual cash-flow batch adds account-scoped income, expenses and paired transfers, exact-cent monthly totals and expense categories, and account export. Internal transfers are excluded from income and expenses. Rows are independent of the dated balance ledger. The history view displays the latest 100 items per month and totals cover all entries.

The approved design baseline now powers a shared palette and navigation shell, with persistent light/dark/system appearance and a Pulse net-worth chart and category cards based on account data. Chromium rendering passed at 390px and 1440px using local HTTP and fixture data. See DESIGN_SYSTEM.md.

Cash Flow supports an OndaPulse-format CSV import for up to 200 transactions per file. The importer is atomic and retries with stable transaction UUIDs are idempotent. Category overrides are scoped to the account, feed monthly summaries, and preserve original import data so the same file can be retried safely after recategorization. No external provider is required.

The public portal uses a build-time application registry, three expandable product rows, and six shared-service descriptions. Product and service disclosures work without JavaScript. Shared services are still in development.

Verified the authoritative fork at 05b9fce. Inspected Vite/TypeScript and canvas modules, original assets, Express/PostgreSQL users and claims, and browser-only high scores. Local guest play starts on desktop and emulated mobile. Physical devices, a full campaign and server-backed ranking remain unverified.

V1.3 adds a centralized build and release runner with app selection, immutable source pins, restricted artifacts, local health verification, backup checks and generation rollback. PostgreSQL, TLS and system service activation on the owner's EC2 instance remain unverified.

## Cinematic portal V1.4

The cinematic entrance, four themed product cards, launch transitions, Creator Corner, origin validation and return links are implemented. Product availability remains configuration-dependent. Shared ID, rewards and entitlements remain separate integration work.
