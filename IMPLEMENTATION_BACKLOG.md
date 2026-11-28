# Implementation backlog

Resume on PR #1, branch ondapulse/launch-readiness-batch. Build with npm ci and npm run build. Apply the additive schema only to an isolated OndaPulse database. Retest changes using TEST_RESULTS.md before updating the PR. Main and production are separate from the integration branch.

| Checkpoint | State | Remaining implementation and acceptance |
| --- | --- | --- |
| 3 Market engine | Partial | Verify provider feed licensing and compare the Alpaca universe against exchange listings. Add explicit security-type reference data, verified corporate actions and delist dates, sector metadata, history-aware analytics, provider-specific throttling, market calendar and expanded filters. Validate crypto refresh timing with real data. |
| 4 Radar | Partial | Select a licensed listing calendar and verified launchpad/event sources. Store evidence and event lifecycles. Build verified countdowns, filter ranges, launch analytics and paid monitoring. |
| 5 Research | Partial | Add financial and on-chain fundamentals, calibrated catalyst weighting, score history access, sector and scenario workspaces, and actual AI usage accounting. Score snapshots and evidence-based cached summaries already exist. |
| 6 Risk | Partial | Add source-linked, versioned findings with independent severity and confidence. Parse offerings and corporate actions, run supply scenario tests, and validate licensed on-chain security inputs. |
| 7 Portfolio | Partial | Add audited corrections, transfers, split handling, broker transaction imports, exports and account erasure. FIFO purchases, partial sales, fees and dividends are implemented. Connect verified price history and compare actual and hypothetical investment returns. Manual holdings and paper history already work. |
| 8 Alerts | Partial | Add preference and unsubscribe flows, event-based targets, channels and delivery retry jobs. Account price alerts and in-app read state are working. |
| 9 Wallet | Partial, credentials and approval required | Verify existing Magic and injected flow on test accounts. Add provider-hosted recovery/export, additional connectors and read-only public wallet positions. Implement sandbox transaction previews, signature approvals and expiry controls before security review. |
| 10 Auth and brokerage | Partial, credentials required | Verify OAuth and staging cookies on HTTPS. Add account deletion/export and role management. Select authorized brokerage asset-link routes and a read-only connection provider, then implement synchronization and revocation. |
| 11 Monetization | Partial, credentials required | Add sandbox Stripe checkout, signed idempotent event ingestion and reconciliation with expiring entitlements. Add billing portal and configurable feature limits. Existing CSV/alert permissions use verified server entitlements. |
| 12 Performance | Partial | Add configurable simulation accounts, order constraints, benchmark series and reproducible point-in-time backtests. Existing paper orders and fills are simulated. |
| 13 Education | Not implemented beyond landing/account entry | Add approved marketing copy, tier comparison, optional settings onboarding, lessons, quizzes and progress persistence, glossary and searchable support. |
| 14 Admin | Partial | Add privileged roles, audit trail, user and provider health controls, AI usage/cost summaries, job review and rate-limited enqueue operations. |
| 15 QA | Partial | Build, database and fixture tests pass. Add visual and accessibility E2E, dependency and licensing reviews, privacy workflows and legal review of drafts. |
| 16 Deployment | Partial, environment access required | Complete capacity and isolation checks, staging, backup restore and rollback rehearsal. Obtain explicit approval before any domain cutover. |
