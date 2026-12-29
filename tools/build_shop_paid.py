#!/usr/bin/env python3
"""Build /shop/paid.json for the sequesteredyeti.art /shop/ storefront (static delivery ledger).

Pattern copied from tools/build_paid_json.py (Spades coin vault, fenced: not modified here).

Input: Stripe Checkout Sessions, either the raw list response {"object":"list","data":[...]}
from GET /v1/checkout/sessions (paginate with starting_after while has_more), or a bare array.
Sessions may carry expanded line_items.

A session is recorded only if ALL hold:
  - status == "complete" and payment_status == "paid"
  - livemode is true (unless --allow-test, for local tests with cs_test_ ids only)
  - it maps to a catalog item id:
      1. session.payment_link (plink_... id or buy.stripe.com URL) matches an item's
         price_link / payment_link / payment_link_id / plink in shop/catalog.json
      2. else session.metadata.shop_item (or metadata.item_id) names a catalog item
      3. else a line item's price.product or price.lookup_key names a catalog item
    Sessions that map to nothing (e.g. Spades coin packs) are ignored.

For each recorded session and item:
  wrap_key    = HKDF-SHA256(ikm=utf8(session_id), salt=utf8("sy-shop-v1"), info=utf8(item_id), L=32)
  iv          = HMAC-SHA256(wrap_key, "sy-shop-v1/iv")[:12]      (deterministic: reruns are byte-identical)
  wrapped_key = base64( AES-256-GCM(wrap_key, iv, file_key, aad=utf8(item_id)) )   (tag appended)
  entry key   = sha256-hex(utf8(session_id))

Output shop/paid.json (schema sy-shop/paid/v1):
  {"v": 1, "schema": "sy-shop/paid/v1",
   "entries": {"<sha256 hex>": {"item": "<item id>", "wrapped_key": "<b64>", "iv": "<b64>", "ts": "<ISO UTC>"}}}

Never written: raw session ids, emails, names, amounts, file keys. Merge is append-only and
idempotent (existing entries are kept as they are). Fails closed (exit 2, nothing written) on a
missing file key, a malformed existing ledger, a conflicting existing entry, or any raw session id
or email in the output.

Entitlement bundles: a catalog item may list "unlocks": [item ids]. The entry then also carries
  "unlocks": [{"item", "wrapped_key", "iv"}], one wrapped key per unlocked item, each wrapped under
  HKDF info = that unlocked item id. A bundle or license item with no file key of its own omits
  wrapped_key/iv at the top level. Unlocks added to the catalog later are appended on the next run.

Licenses (subscriptions: catalog item "license": true or "kind": "subscription", or session mode
"subscription"): license key = base32(HKDF-SHA256(utf8(session_id), salt "sy-license-v1",
  info utf8(item_id))[:10]), uppercase, groups of 4 joined by "-". The buyer derives it on the success
  page from ?session_id=. Published only as
  "licenses": {sha256-hex(normalized key): {"item", "tier", "expires"}}
  where normalized = uppercase alphanumerics only (dashes/spaces/case ignored), and expires is the
  Stripe subscription current_period_end (expanded subscription object) or null.

File keys live OUTSIDE this public repo (see tools/shop_keys.md): --keys PATH or env SHOP_KEYS.

Usage:
  python3 tools/build_shop_paid.py --sessions sessions.json --keys "$SHOP_KEYS" [--catalog shop/catalog.json] [--out shop/paid.json] [--check]
  python3 tools/build_shop_paid.py keygen  --item <item id> --keys "$SHOP_KEYS"
  python3 tools/build_shop_paid.py encrypt --item <item id> --keys "$SHOP_KEYS" --in plain.file --out cipher.bin
"""
import argparse, base64, datetime, hashlib, hmac, json, os, re, secrets, sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

SCHEMA = "sy-shop/paid/v1"
SALT = b"sy-shop-v1"
ITEM_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")
HEX64 = re.compile(r"^[0-9a-f]{64}$")
RAW_SID = re.compile(r"cs_(live|test)_")
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
REPO_ROOT = Path(__file__).resolve().parent.parent
LINK_FIELDS = ("price_link", "payment_link", "payment_link_id", "plink")


class Fail(Exception):
    pass


def b64e(b):
    return base64.b64encode(b).decode("ascii")


def b64d(s):
    return base64.b64decode(s, validate=True)


def load_sessions(path):
    raw = json.loads(Path(path).read_text())
    if isinstance(raw, dict):
        raw = raw.get("data", [])
    if not isinstance(raw, list):
        raise Fail("sessions file must be a list or a Stripe list object")
    return raw


def load_catalog(path):
    """Return (link -> item id, set of item ids, item id -> meta). Missing catalog: empty."""
    links, ids, meta = {}, set(), {}
    p = Path(path) if path else None
    if not p or not p.exists():
        return links, ids, meta
    d = json.loads(p.read_text())
    items = d.get("items", d) if isinstance(d, dict) else d
    if isinstance(items, dict):
        items = [dict(v, id=v.get("id", k)) if isinstance(v, dict) else {"id": k} for k, v in items.items()]
    for it in items or []:
        if not isinstance(it, dict):
            continue
        iid = it.get("id") or it.get("slug") or it.get("sku")
        if not isinstance(iid, str) or not ITEM_RE.match(iid):
            continue
        ids.add(iid)
        un = it.get("unlocks") or []
        if not isinstance(un, list) or not all(isinstance(u, str) and ITEM_RE.match(u) for u in un):
            raise Fail("catalog item %s has a bad unlocks list" % iid)
        meta[iid] = {"unlocks": list(dict.fromkeys(un)),
                     "license": it.get("license") is True or it.get("kind") in ("license", "subscription"),
                     "tier": it.get("tier") if isinstance(it.get("tier"), str) else None}
        for f in LINK_FIELDS:
            v = it.get(f)
            if isinstance(v, dict):
                v = v.get("id") or v.get("url")
            if isinstance(v, str) and v.strip():
                links[v.strip().rstrip("/")] = iid
        for f in ("stripe_product", "product_id"):
            v = it.get(f)
            if isinstance(v, str) and v.strip():
                links["product:" + v.strip()] = iid
    return links, ids, meta


def _id(v):
    if isinstance(v, dict):
        return v.get("id")
    return v if isinstance(v, str) else None


def map_item(s, links, ids):
    pl = _id(s.get("payment_link"))
    if pl:
        pl = pl.rstrip("/")
        if pl in links:
            return links[pl]
        tail = pl.rsplit("/", 1)[-1]
        for k, v in links.items():
            if k.rsplit("/", 1)[-1] == tail and "buy.stripe.com" in (k + pl):
                return v
    md = s.get("metadata") or {}
    for f in ("shop_item", "item_id"):
        v = md.get(f)
        if isinstance(v, str) and v in ids:
            return v
    li = s.get("line_items") or {}
    data = li.get("data", []) if isinstance(li, dict) else (li if isinstance(li, list) else [])
    for row in data:
        price = (row or {}).get("price") or {}
        prod = _id(price.get("product"))
        if prod and prod in ids:
            return prod
        if prod and "product:" + prod in links:
            return links["product:" + prod]
        lk = price.get("lookup_key")
        if isinstance(lk, str) and lk in ids:
            return lk
    return None


def wrap_key(session_id, item):
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=SALT, info=item.encode("utf-8")).derive(session_id.encode("utf-8"))


def wrap_iv(wk):
    return hmac.new(wk, b"sy-shop-v1/iv", hashlib.sha256).digest()[:12]


def wrap(session_id, item, file_key):
    wk = wrap_key(session_id, item)
    iv = wrap_iv(wk)
    ct = AESGCM(wk).encrypt(iv, file_key, item.encode("utf-8"))
    return b64e(ct), b64e(iv)


def unwrap(session_id, item, wrapped_b64, iv_b64):
    return AESGCM(wrap_key(session_id, item)).decrypt(b64d(iv_b64), b64d(wrapped_b64), item.encode("utf-8"))


def iso(ts):
    try:
        return datetime.datetime.fromtimestamp(int(ts), datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return None


def license_key(session_id, item):
    """Deterministic license key: HKDF-SHA256(session_id, salt sy-license-v1, info item)[:10] as base32, grouped."""
    raw = HKDF(algorithm=hashes.SHA256(), length=32, salt=b"sy-license-v1", info=item.encode("utf-8")).derive(
        session_id.encode("utf-8"))[:10]
    t = base64.b32encode(raw).decode("ascii").rstrip("=")
    return "-".join(t[i:i + 4] for i in range(0, len(t), 4))


def norm_license(k):
    return "".join(c for c in k.upper() if c.isalnum())


def license_hash(k):
    return hashlib.sha256(norm_license(k).encode("ascii")).hexdigest()


def period_end(s):
    sub = s.get("subscription")
    cands = []
    if isinstance(sub, dict):
        cands.append(sub.get("current_period_end"))
        items = (sub.get("items") or {}).get("data") if isinstance(sub.get("items"), dict) else None
        for it in items or []:
            if isinstance(it, dict):
                cands.append(it.get("current_period_end"))
    cands.append(s.get("current_period_end"))
    vals = [int(c) for c in cands if isinstance(c, (int, float)) and not isinstance(c, bool)]
    return iso(max(vals)) if vals else None


def is_license(s, item, meta):
    return bool(meta.get(item, {}).get("license")) or s.get("mode") == "subscription"


# ---------- private key store ----------

def keys_path(arg):
    p = arg or os.environ.get("SHOP_KEYS")
    if not p:
        raise Fail("no key store: pass --keys PATH or set SHOP_KEYS (see tools/shop_keys.md)")
    rp = Path(p).expanduser().resolve()
    try:
        rp.relative_to(REPO_ROOT)
        raise Fail("refusing a key store inside the public site repo")
    except ValueError:
        pass
    return rp


def load_keys(p):
    if not p.exists():
        return {"v": 1, "keys": {}}
    d = json.loads(p.read_text())
    keys = d.get("keys", d) if isinstance(d, dict) else {}
    out = {}
    for k, v in keys.items():
        if isinstance(v, dict):
            v = v.get("key")
        if isinstance(v, str):
            out[k] = v
    return {"v": 1, "keys": out, "_raw": d}


def save_keys(p, store):
    p.parent.mkdir(parents=True, exist_ok=True)
    raw = store.get("_raw")
    if isinstance(raw, dict) and isinstance(raw.get("keys"), dict):
        raw["keys"].update({k: (v if isinstance(raw["keys"].get(k), dict) else v) for k, v in store["keys"].items()})
        for k, v in store["keys"].items():
            if isinstance(raw["keys"].get(k), dict):
                raw["keys"][k]["key"] = v
            else:
                raw["keys"][k] = v
        d = raw
    else:
        d = {"v": 1, "keys": dict(sorted(store["keys"].items()))}
    tmp = p.with_suffix(p.suffix + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(json.dumps(d, indent=2, sort_keys=True) + "\n")
    os.replace(tmp, p)
    os.chmod(p, 0o600)


def file_key_bytes(store, item):
    v = store["keys"].get(item)
    if not v:
        raise Fail("missing file key for item %s" % item)
    k = b64d(v)
    if len(k) != 32:
        raise Fail("file key for item %s is not 256-bit" % item)
    return k


# ---------- ledger ----------

def check_wrapped(e):
    if not isinstance(e, dict) or set(e) - {"item", "wrapped_key", "iv"} or not {"item", "wrapped_key", "iv"} <= set(e):
        raise Fail("existing unlock entry has unexpected fields")
    if not isinstance(e["item"], str) or not ITEM_RE.match(e["item"]):
        raise Fail("existing ledger entry has a bad item id")


def check_entry(h, e):
    if not HEX64.match(h) or not isinstance(e, dict):
        raise Fail("malformed existing ledger entry")
    if set(e) - {"item", "wrapped_key", "iv", "ts", "unlocks"} or not {"item"} <= set(e):
        raise Fail("existing ledger entry has unexpected fields")
    if ("wrapped_key" in e) != ("iv" in e):
        raise Fail("existing ledger entry has half a wrapped key")
    if not isinstance(e["item"], str) or not ITEM_RE.match(e["item"]):
        raise Fail("existing ledger entry has a bad item id")
    if "unlocks" in e:
        if not isinstance(e["unlocks"], list):
            raise Fail("existing ledger unlocks is not a list")
        for u in e["unlocks"]:
            check_wrapped(u)


def check_license(h, e):
    if not HEX64.match(h) or not isinstance(e, dict):
        raise Fail("malformed existing license entry")
    if set(e) - {"item", "tier", "expires"} or "item" not in e:
        raise Fail("existing license entry has unexpected fields")
    if not isinstance(e["item"], str) or not ITEM_RE.match(e["item"]):
        raise Fail("existing license entry has a bad item id")


def scan_output(text, sessions):
    if RAW_SID.search(text):
        raise Fail("raw session id pattern in output")
    if EMAIL.search(text):
        raise Fail("email in output")
    for s in sessions:
        sid = s.get("id") if isinstance(s, dict) else None
        if isinstance(sid, str) and len(sid) >= 8 and sid in text:
            raise Fail("raw session id in output")
        for f in ("customer_email", "customer_details"):
            v = s.get(f) if isinstance(s, dict) else None
            if isinstance(v, dict):
                v = v.get("email")
            if isinstance(v, str) and len(v) >= 5 and v in text:
                raise Fail("customer data in output")


def build(a):
    sessions = load_sessions(a.sessions)
    links, ids, meta = load_catalog(a.catalog)
    out = Path(a.out)
    current = {"v": 1, "schema": SCHEMA, "entries": {}}
    if out.exists():
        current = json.loads(out.read_text())
        if not isinstance(current, dict) or not isinstance(current.get("entries"), dict):
            raise Fail("existing ledger is not sy-shop/paid/v1")
        for h, e in current["entries"].items():
            check_entry(h, e)
        if "licenses" in current and not isinstance(current["licenses"], dict):
            raise Fail("existing ledger licenses is not an object")
        for h, e in (current.get("licenses") or {}).items():
            check_license(h, e)
    entries = {h: json.loads(json.dumps(e)) for h, e in current["entries"].items()}
    licenses = {h: dict(e) for h, e in (current.get("licenses") or {}).items()}

    store = None

    def keys():
        nonlocal store
        if store is None:
            store = load_keys(keys_path(a.keys))
        return store

    added = lic_added = ignored = unpaid = 0
    for s in sessions:
        if not isinstance(s, dict):
            continue
        sid = s.get("id")
        if not isinstance(sid, str) or not sid.startswith("cs_"):
            continue
        if s.get("status") != "complete" or s.get("payment_status") != "paid":
            unpaid += 1
            continue
        if s.get("livemode") is False and not a.allow_test:
            ignored += 1
            continue
        item = map_item(s, links, ids)
        if not item:
            ignored += 1
            continue
        h = hashlib.sha256(sid.encode("utf-8")).hexdigest()
        m = meta.get(item, {"unlocks": [], "license": False, "tier": None})
        lic = is_license(s, item, meta)
        targets = []
        own_optional = lic or bool(m["unlocks"])
        if not own_optional or ((a.keys or os.environ.get("SHOP_KEYS")) and item in keys()["keys"]):
            targets.append(item)
        targets += [u for u in m["unlocks"] if u != item]

        if lic:
            lh = license_hash(license_key(sid, item))
            exp = period_end(s)
            tier = m["tier"] or (s.get("metadata") or {}).get("tier")
            if not isinstance(tier, str) or not ITEM_RE.match(tier):
                tier = "standard"
            if lh not in licenses:
                licenses[lh] = {"item": item, "tier": tier, "expires": exp}
                lic_added += 1
            else:
                if licenses[lh]["item"] != item:
                    raise Fail("existing license maps to a different item")
                old = licenses[lh].get("expires")
                if exp and (not old or exp > old):
                    licenses[lh]["expires"] = exp

        if h in entries:
            if entries[h]["item"] != item:
                raise Fail("existing entry for a session maps to a different item")
            e = entries[h]
        elif not targets and lic:
            e = None
        else:
            e = {"item": item, "ts": iso(s.get("created"))}
            entries[h] = e
            added += 1
        if e is None:
            continue
        have = set()
        if "wrapped_key" in e:
            have.add(e["item"])
        for u in e.get("unlocks", []):
            have.add(u["item"])
        for t in targets:
            if t in have:
                continue
            fk = file_key_bytes(keys(), t)
            wk_b64, iv_b64 = wrap(sid, t, fk)
            if t == item and "wrapped_key" not in e:
                e["wrapped_key"], e["iv"] = wk_b64, iv_b64
            else:
                e.setdefault("unlocks", []).append({"item": t, "wrapped_key": wk_b64, "iv": iv_b64})
            have.add(t)
        if "unlocks" in e:
            e["unlocks"].sort(key=lambda u: u["item"])

    result = {"v": 1, "schema": SCHEMA, "entries": {h: entries[h] for h in sorted(entries)}}
    if licenses or "licenses" in current:
        result["licenses"] = {h: licenses[h] for h in sorted(licenses)}
    text = json.dumps(result, indent=2, sort_keys=True) + "\n"
    scan_output(text, sessions)
    for s in sessions:
        sid = s.get("id") if isinstance(s, dict) else None
        if isinstance(sid, str) and sid.startswith("cs_"):
            for iid in ids:
                if norm_license(license_key(sid, iid)) in text.replace("-", ""):
                    raise Fail("raw license key in output")
    for h, e in result["entries"].items():
        check_entry(h, e)
    changed = (not out.exists()) or any(
        json.loads(out.read_text()).get(k) != result.get(k) for k in ("entries", "licenses"))
    print(json.dumps({"sessions_read": len(sessions), "added": added, "licenses_added": lic_added,
                      "not_paid_or_incomplete": unpaid, "ignored_unmapped_or_test": ignored,
                      "total": len(entries), "licenses_total": len(licenses), "changed": changed}))
    if a.check:
        return 1 if changed else 0
    if changed:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
    return 0


def keygen(a):
    if not ITEM_RE.match(a.item):
        raise Fail("bad item id")
    p = keys_path(a.keys)
    store = load_keys(p)
    if a.item in store["keys"]:
        print(json.dumps({"item": a.item, "created": False, "note": "key already exists; not rotated"}))
        return 0
    store["keys"][a.item] = b64e(secrets.token_bytes(32))
    save_keys(p, store)
    print(json.dumps({"item": a.item, "created": True}))
    return 0


def encrypt(a):
    if not ITEM_RE.match(a.item):
        raise Fail("bad item id")
    p = keys_path(a.keys)
    store = load_keys(p)
    created = False
    if a.item not in store["keys"]:
        store["keys"][a.item] = b64e(secrets.token_bytes(32))
        save_keys(p, store)
        created = True
    fk = file_key_bytes(store, a.item)
    iv = secrets.token_bytes(12)
    ct = AESGCM(fk).encrypt(iv, Path(a.infile).read_bytes(), a.item.encode("utf-8"))
    Path(a.outfile).parent.mkdir(parents=True, exist_ok=True)
    Path(a.outfile).write_bytes(ct)
    # Public values only: the file iv goes in catalog.json; the key stays in the private store.
    print(json.dumps({"item": a.item, "key_created": created, "file_iv": b64e(iv),
                      "cipher_sha256": hashlib.sha256(ct).hexdigest(), "cipher_bytes": len(ct)}))
    return 0


def main():
    argv = sys.argv[1:]
    sub = argv[0] if argv and argv[0] in ("keygen", "encrypt") else "build"
    if sub != "build":
        argv = argv[1:]
    ap = argparse.ArgumentParser(prog="build_shop_paid.py " + ("" if sub == "build" else sub))
    ap.add_argument("--keys")
    if sub == "build":
        ap.add_argument("--sessions", required=True)
        ap.add_argument("--catalog", default=str(REPO_ROOT / "shop" / "catalog.json"))
        ap.add_argument("--out", default=str(REPO_ROOT / "shop" / "paid.json"))
        ap.add_argument("--check", action="store_true")
        ap.add_argument("--allow-test", action="store_true", help="accept livemode:false sessions (local tests only)")
    else:
        ap.add_argument("--item", required=True)
        if sub == "encrypt":
            ap.add_argument("--in", dest="infile", required=True)
            ap.add_argument("--out", dest="outfile", required=True)
    a = ap.parse_args(argv)
    try:
        return {"build": build, "keygen": keygen, "encrypt": encrypt}[sub](a)
    except Fail as e:
        print("FAIL: %s" % e, file=sys.stderr)
        return 2
    except (OSError, ValueError, KeyError) as e:
        print("FAIL: %s" % type(e).__name__, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
