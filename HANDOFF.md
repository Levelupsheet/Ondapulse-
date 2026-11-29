# Handoff

Read MASTER_SPEC.md, PROGRESS.md, ROADMAP.md and this file before continuing. Main is the delivery branch. V2 reconciliation started at af36678. The first batch adds server/intelligence.js, intelligence event-state SQL, account export and service routing, the frontend under src/app/intelligence, navigation from Pulse and dashboard, a test, and an Eastern full-scan timer. The build maps these routes through scripts/build.mjs.

Run npm ci, npm run build and node --test. Apply schema and rerun HTTP fixtures against isolated PostgreSQL. Record browser and credentialed checks separately. Pending acceptance includes iPhone and desktop rendered tests, live provider coverage and HTTPS staging. Next implement private manual transactions and cash-flow summaries using finance account IDs and exact cents. Do not model transfers as income or spending. Then continue ROADMAP.md. Do not switch production routing without approval.

Manual cash flow is now implemented in server/cash-flow.js, the finance_transactions schema, /api/finance/cash-flow, src/app/cash-flow, the Pulse link and account export. Next implement an idempotent CSV import for this transaction ledger and add cash-flow categorization edits. Verify a bulk import against existing exact-cent calculations and account-scope restrictions.

Approved UI work adds DESIGN_SYSTEM.md, shared navigation in scripts/navigation.mjs, browser preference in src/app/shell.js, palette in src/app/globals.css and the net worth chart in src/app/pulse. Browser smoke passed at desktop and phone viewport sizes. PWA and live browser acceptance remain open.

Cash import and category edits are implemented in server/cash-import.js, server/cash-flow.js, the cash-flow API and src/app/cash-flow. Next priorities are budget categories and savings goals, and shared iPhone install navigation once the staging HTTPS origin is available. Keep licensed feed and live account validation separate. The $100 operating cap and admin permissions are unchanged.

## SheeTy Universe integration
CP0/1/2 partial. Public portal source is ecosystem/index.html and ecosystem/universe.css. Serve the directory separately for staging. Finance display branding has changed to OndaSheeT. Education main at 6565a60 includes a resumable interview simulator. Audit education progression, assets and deploy triggers before changing its public branding. Obtain original Abyss files for CP5. Next complete the portal registry and staged app origins, then prove identity linking against two fixture accounts before connecting any existing user. Continue finance budgets and savings goals independently. Shared services and public cutover remain pending.

CP2 registry implemented in ecosystem/registry.mjs. Run node ecosystem/build.mjs to regenerate the static portal from template.html. Set PORTAL_ORIGIN and EDUCATION_ORIGIN to the intended verified deployment origins when staging or cutting over. Publish only index.html and universe.css. Next compare both products' session and subject models and test verified linking with two isolated accounts. Finance budgets and goals and the education audit are independent open work. Await the original game archive for CP5.
