# Shop paid ledger — `shop/paid.json`

Static delivery ledger for the `/shop/` storefront. It is separate from the Spades coin vault ledger
(`coin-vault/paid.json`), which this shop never reads or writes.

The writer is `tools/build_shop_paid.py`, owned by SEREPHIM. The authoritative schema is
`/workspace/sweep_1229/SHOP_LEDGER_SCHEMA.md` (sy-shop/paid/v1). This page records what the shop client
(`shop/shop.js`) reads, following that schema.

## Flow
1. A shop item's Stripe Payment Link (`price_link` in `shop/catalog.json`) sends the buyer back to
   `https://sequesteredyeti.art/shop/?session_id={CHECKOUT_SESSION_ID}`.
2. The client reads `session_id`, keeps it in sessionStorage, strips it from the address bar, computes
   `sha256(session_id)` as lowercase hex and looks it up in `entries`.
3. For each grant in that entry it derives the wrap key, unwraps the file key, fetches the item's
   ciphertext (`file` in the catalog) and decrypts it in the browser. A Download button then appears on that item.
4. The return URL alone never unlocks anything: without a matching ledger entry nothing opens.
   The client polls `shop/paid.json` (cache-busted, `no-store`) for about 3 minutes.

## Ledger shape read by the client
```json
{
  "v": 1,
  "schema": "sy-shop/paid/v1",
  "entries": {
    "<sha256-hex of utf8(checkout_session_id)>": {
      "item": "<catalog item id>",
      "wrapped_key": "<base64 AES-256-GCM ciphertext of the 32-byte file key, tag appended>",
      "iv": "<base64 12-byte wrap iv>",
      "ts": "<ISO 8601 UTC>"
    }
  }
}
```
Empty ledger as shipped: `{"v": 1, "schema": "sy-shop/paid/v1", "entries": {}}`.

Bundles: an entry may carry `"unlocks": [{"item": ..., "wrapped_key": ..., "iv": ...}, ...]`.
The client opens the entry's own `item` when it has `wrapped_key` and `iv`, plus every `unlocks` grant.
Each grant is unwrapped with HKDF info = that grant's item id and AES-GCM additional data = that item id.

## Crypto parameters
- Wrap key: HKDF-SHA-256, ikm = UTF-8 `session_id`, salt = UTF-8 `sy-shop-v1`, info = UTF-8 item id, 32 bytes.
- Wrap: AES-256-GCM with the entry's `iv`, additional data = UTF-8 item id.
- File: AES-256-GCM under the item's 32-byte file key, iv = base64 `file_iv` on the catalog item,
  additional data = UTF-8 item id. The stored file is ciphertext with the 16-byte tag appended, no IV prefix.
- Raw item file keys live only on the build box in `/workspace/shop_keys/<item_id>.key`
  (raw 32 bytes, mode 600), never in the repo.

## Catalog fields used for delivery
A deliverable item carries `"preview_only": false`, `"file"` (ciphertext path), `"file_iv"` (base64),
`"name"` (download filename) and optionally `"mime"`. Preview-only items have no `file` and never unlock.
