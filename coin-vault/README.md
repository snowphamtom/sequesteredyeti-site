# Spades Coin Vault — static paid ledger

Live ledger: https://sequesteredyeti.art/coin-vault/paid.json

Why static: on 2026-12-29 no connected host could deploy a webhook function.
- Netlify deploy 6b336e769f82f5b10152d68e was skipped: "Skipped due to account credit usage exceeded".
- Convex refused new projects and deployments: team Disabled (Free plan limits exceeded).
- Vercel (both connectors): list_teams returned no teams; project listing and deployment creation returned 403 for scope "monstersink", and 403 "Not authorized" for the personal user id.

## Flow
1. Buy opens the pack's Stripe Payment Link with client_reference_id=<vaultId>__<packId>.
2. Stripe redirects back to /games/spades/?coin_pack=<packId>&session_id={CHECKOUT_SESSION_ID}.
3. The client computes SHA-256(session_id) and credits the pack only if that hash is listed in paid.json for this profile's vault. It polls paid.json (cache-busted) for about 3 minutes, showing "Payment confirming…".
4. Legacy ?coin_pack=&order= returns never credit.

## Identity
- vaultId: crypto.randomUUID(), stored in the profile (localStorage sovereignTable.profile.v2, field vaultId).
- Recovery code: Crockford base32 of the vault id (26 chars), shown in Profile > COIN VAULT. Entering it on another device restores the vault id, and the next ledger sync credits that vault's purchases.
- Credited hashes are stored in profile field vaultCredited, so each purchase credits once per profile.

## paid.json schema (spades-coin-vault/paid/v1)
    {
      "schema": "spades-coin-vault/paid/v1",
      "hash": "sha256-hex(utf8(checkout_session_id))",
      "updated": "<ISO 8601 UTC or null>",
      "paid": [ {"h": "<sha256 hex of session id>", "pack": "<cp-...>", "vault": "<uuid>"} ]
    }
Hashes only. No raw session ids, emails, names or amounts.

## Writer (owned by Overwatch routine, runs when a Stripe payment email arrives)
Stripe query, live mode, connector user-Stripe, stripe_context acct_1Ukzlt1N6I6spQC2:
    stripe_api_read GetCheckoutSessions {"status":"complete","limit":100}
    (paginate with "starting_after": "<last session id>" while has_more is true)
Save the response JSON, then:
    python3 tools/build_paid_json.py --sessions sessions.json --out coin-vault/paid.json
    python3 tools/build_paid_json.py --sessions sessions.json --out coin-vault/paid.json --check   # exit 1 if changed
Commit and push coin-vault/paid.json as Overwatch if it changed.

The unused Netlify function draft from the earlier attempt is kept under coin-vault/netlify/.
