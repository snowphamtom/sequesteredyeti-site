# Spades Coin Vault (server-side ledger) — NOT DEPLOYED YET

Status on 2026-12-29: backend code is written and syntax-checked, but it is not deployed.

- Netlify (site spades-sovereign-table, id 7a0311ee-beb2-4d94-a291-1fcdfae8570a): deploy 6b336e769f82f5b10152d68e was skipped with "Skipped due to account credit usage exceeded".
- Convex: creating a project or deployment fails with "Project cannot be created or modified while your team is Disabled" (team exceeded Free plan limits).

No Stripe webhook endpoint has been created, and the live Spades client still credits ?coin_pack=&order= returns as before.

## Endpoints (Netlify Functions)
- POST /stripe-webhook — verifies the Stripe-Signature HMAC with STRIPE_WEBHOOK_SECRET (5-minute tolerance); handles checkout.session.completed only when payment_status=paid and livemode; idempotent on the session id; credits coins from the server-side pack catalog, cross-checked against Payment Link metadata; vault id and pack come from client_reference_id=<vaultId>__<packId>.
- GET /balance?vault=<uuid> — purchased coins and ledger entries.
- POST /vault/register — binds a device-generated 16-character recovery code (stored as SHA-256) to a vault id; first binding wins.
- POST /vault/restore — recovery code to vault id, purchased coins and entries.

Storage: Netlify Blobs store spades-coin-vault (strong consistency).
Secret: set STRIPE_WEBHOOK_SECRET as a Netlify environment variable scoped to functions. Never commit it.

## Deploy once hosting is available
From coin-vault/, deploy to the Netlify site (functions in netlify/functions, publish public).
