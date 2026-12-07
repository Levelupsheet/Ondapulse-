# SheeTy Pay isolated PayPal sandbox runbook
This harness is not routed through the production portal. It runs on 127.0.0.1:18549 and uses a synthetic isolated PostgreSQL-compatible PGlite ledger. No real user SP, production database, transaction signing, refunds, or live credentials are allowed. Existing LevelUp Pro webhook/config remains unchanged. Stop the harness when not testing.
 
1. On the EC2 checkout, pull the current main. Install the pinned test-only package in a separate directory, not in the production deployment.
```sh
cd ~/deployments/Ondapulse-
git pull origin main
mkdir -p "$HOME/sheet-pay-sandbox-deps"
npm install --prefix "$HOME/sheet-pay-sandbox-deps" --no-audit --no-fund @electric-sql/pglite@0.3.14
export PGLITE_MODULE="$HOME/sheet-pay-sandbox-deps/node_modules/@electric-sql/pglite/dist/index.js"
node universe/pay/sandbox-checkout-harness.mjs
```
2. Set the sandbox credentials in an interactive shell without echoing the secret. The Client ID must be from the sandbox default app, not the new live app. The merchant ID refers to the sandbox business account. No webhook ID is required for checkout; webhooks fail closed until registered. Do not expose this shell output or commit secrets.
```sh
read -r -p 'Sandbox Client ID: ' PAYPAL_SANDBOX_CLIENT_ID
read -rs -p 'Sandbox Client Secret: ' PAYPAL_SANDBOX_CLIENT_SECRET; echo
read -r -p 'Sandbox merchant ID: ' PAYPAL_SANDBOX_MERCHANT_ID
export PAYPAL_SANDBOX_CLIENT_ID PAYPAL_SANDBOX_CLIENT_SECRET PAYPAL_SANDBOX_MERCHANT_ID
export SHEET_PAY_SANDBOX=1
export SHEET_PAY_SANDBOX_OPERATOR_TOKEN="$(openssl rand -hex 32)"
export SHEET_PAY_FIXTURE_PATH="$HOME/sheet-pay-sandbox-fixture"
node universe/pay/run-sandbox.mjs &
SANDBOX_PID=$!
trap 'kill "$SANDBOX_PID" 2>/dev/null || true' EXIT
```
3. In the same shell, use the generated operator token without printing or recording it. The operator-only API requires the Authorization bearer header; the webhook uses PayPal signature verification instead. Generate a random UUID for each checkout and reuse it when retrying the exact bundle. Example: create a 100 SP sandbox order:
```sh
REQUEST_ID="$(node -p 'crypto.randomUUID()')"
curl -sS http://127.0.0.1:18549/api/payments/paypal/create \
  -H "Authorization: Bearer $SHEET_PAY_SANDBOX_OPERATOR_TOKEN" \
  -H 'Content-Type: application/json' \
  --data "{\"requestId\":\"$REQUEST_ID\",\"points\":100}"
```
Open only the returned sandbox PayPal approval URL with a sandbox personal buyer account. Then request capture with the returned intentId (same UUID). The history route is GET and displays only fixture ledger records.
```sh
curl -sS http://127.0.0.1:18549/api/payments/paypal/capture \
  -H "Authorization: Bearer $SHEET_PAY_SANDBOX_OPERATOR_TOKEN" \
  -H 'Content-Type: application/json' \
  --data "{\"intentId\":\"$REQUEST_ID\"}"
curl -sS http://127.0.0.1:18549/api/payments/paypal/history \
  -H "Authorization: Bearer $SHEET_PAY_SANDBOX_OPERATOR_TOKEN"
```
4. PayPal cannot deliver to loopback. Do not create the new webhook until a dedicated HTTPS staging ingress is reviewed and deployed with rate limits, request limits and monitoring. Do not expose the operator routes to the internet. Event verification uses PayPal's sandbox verify-webhook-signature endpoint (real app events only, not the mock webhook simulator). Subscribe only the sandbox app to the six listed events in sandbox-api.js. Supply PAYPAL_SANDBOX_WEBHOOK_ID privately and restart. Verify real sandbox capture webhook, duplicates, and refund/reversal review. Refund reviews intentionally suspend further credit reconciliation rather than automatically remove spent points; no refund is initiated by this harness.
5. Production release remains disabled. Required: secure shared identity and isolated DB role, real sandbox checkout/webhook results, independent security review and separate live owner approval. Embedded wallet provider and custody architecture remain pending; do not generate or store users' private keys server-side.
