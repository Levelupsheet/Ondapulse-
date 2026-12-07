# PayPal sandbox webhook staging ingress
Actual sandbox checkout was operator-verified: order creation, buyer approval, capture, 100 purchased SP history, replay returning the same capture and unchanged history. No live funds or production SP. The next gate is signature-verified real sandbox webhook delivery.

The harness remains loopback-only. Do not expose port 18549 in the EC2 security group, route operator endpoints, alter LevelUp Pro's existing webhook, or configure a live PayPal app. The example Nginx snippets in deploy/universe must be reviewed and included in an existing **dedicated staging HTTPS** virtual host only. They are not automatically installed and do not change production. If no staging hostname has a valid TLS certificate, provision that separately before continuing.

1. Check existing staging host(s) on EC2 (no secret dump):
```sh
sudo nginx -T 2>&1 | grep -E '^[[:space:]]*server_name[[:space:]].*staging'
```
2. With the correct staging HTTPS server confirmed, copy the zone file into an http-context include and add the location file to that staging server. Confirm no duplicate location directives. Back up the existing config first. Run sudo nginx -t before reload. Do not copy the location into the production virtual host.
3. Verify public HTTPS path: GET /api/payments/paypal/webhook must be denied; unsigned POST JSON must return 401 from the local harness; /api/payments/paypal/create, /capture and /history must return 404 externally. Check the existing production portal and LevelUp webhook remain unaffected.
4. Only then register Sandbox Default App webhook endpoint using the staging HTTPS hostname + /api/payments/paypal/webhook. Subscribe CHECKOUT.ORDER.APPROVED, PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.PENDING, PAYMENT.CAPTURE.DENIED, PAYMENT.CAPTURE.REFUNDED, PAYMENT.CAPTURE.REVERSED. Store the new sandbox webhook ID privately in PAYPAL_SANDBOX_WEBHOOK_ID, restart the isolated harness with the prior fixture path and credentials. Do not use the PayPal webhook simulator with postback verification; actual sandbox app events are required.
5. Create a fresh sandbox order ID, approve using the personal sandbox test buyer, then capture through the loopback API. Verify PayPal delivery in the Developer Dashboard, one fixture receipt only, and duplicate deliveries. Test refund/reversal review in a separate controlled sandbox transaction; no automatic SP reversal yet. Do not use live credentials.
6. Remove staging ingress and stop the fixture service after testing. Production checkout, shared user identity binding, actual refund/reversal settlement and independent review remain gated.

The nginx snippets are examples, not an installer. No HTTPS ingress or registered webhook has been deployed or authenticated from this workspace.
