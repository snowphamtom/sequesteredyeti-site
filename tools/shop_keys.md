# Shop file keys (documentation only — no key material here)

Owner: SEREPHIM (ledger writer `tools/build_shop_paid.py`). Frost owns the rest of `shop/`.

## Where keys live
- File keys are 256-bit AES-GCM keys, one per catalog item. They must NEVER be committed to
  `snowphamtom/sequesteredyeti-site` (public) or written anywhere under `shop/`.
- Default private store: private repo `snowphamtom/overwatch-reflection`, path
  `HIVE/shop_keys/keys.json` (box clone: `/workspace/overwatch_reflection/HIVE/shop_keys/keys.json`, mode 0600).
- The writer reads the store from `--keys PATH` or env `SHOP_KEYS`, and refuses a store path inside the site repo.
- Store format: `{"v": 1, "keys": {"<item id>": "<base64 32-byte key>"}}`.
- The Stripe sessions export used as input also stays outside the public repo (it holds customer data).

## Adding an item (Frost, expand.yml, or any generator)
    export SHOP_KEYS=/workspace/overwatch_reflection/HIVE/shop_keys/keys.json
    python3 tools/build_shop_paid.py encrypt --item <item id> --in <plain file> --out <shop/f/<random>.bin>
  - Creates the item key if it does not exist (never rotates an existing key).
  - Writes AES-256-GCM ciphertext (tag appended) with aad = utf8(item id) to --out, the file served publicly.
  - Prints only public values: `file_iv` (base64, put it in the catalog item as `file_iv`), `cipher_sha256`, `cipher_bytes`.
  - `keygen --item <item id>` creates a key without encrypting.
  - Use an unguessable ciphertext path; the ciphertext alone is useless without the key.

## Releasing keys to buyers
    python3 tools/build_shop_paid.py --sessions <stripe sessions.json> --keys "$SHOP_KEYS" --out shop/paid.json
  Each paid, complete session gets the item key wrapped under HKDF-SHA256(session_id, salt "sy-shop-v1", info item id).
  Only sha256(session_id) is published. Schema and client unwrap: see the ledger schema kept with SEREPHIM
  (/workspace/sweep_1229/SHOP_LEDGER_SCHEMA.md) and the module docstring.
