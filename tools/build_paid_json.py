#!/usr/bin/env python3
"""Build /coin-vault/paid.json for the Spades coin vault (static ledger).

Input: a JSON file holding Stripe Checkout Sessions, either the raw list response
{"object":"list","data":[...]} from

    GET /v1/checkout/sessions?status=complete&limit=100      (live mode, acct_1Ukzlt1N6I6spQC2)

(follow pagination with starting_after=<last id> while has_more is true), or a bare array of
session objects. Sessions may be expanded with line_items if metadata is missing.

A session is recorded only if ALL hold:
  - livemode is true
  - status == "complete"
  - payment_status == "paid"
  - client_reference_id matches <vault uuid>__<pack id>, pack id is a known coin pack
  - metadata.coin_pack, when present, equals that pack id

Output paid.json (schema spades-coin-vault/paid/v1):
  {
    "schema": "spades-coin-vault/paid/v1",
    "hash": "sha256-hex(utf8(checkout_session_id))",
    "updated": "<ISO 8601 UTC>",
    "paid": [ {"h": "<sha256 hex of session id>", "pack": "cp-7500", "vault": "<uuid>"} ]
  }

Only hashes are written: never raw session ids, emails, names or amounts.
Existing entries are kept (merge, de-duplicated by h), so a partial Stripe page never drops a credit.
Refunds/disputes are not removed automatically.

Usage:
  python3 build_paid_json.py --sessions sessions.json --out coin-vault/paid.json
  python3 build_paid_json.py --sessions sessions.json --out coin-vault/paid.json --check   # exit 1 if out would change
"""
import argparse, datetime, hashlib, json, re, sys
from pathlib import Path

PACKS = {"cp-7500", "cp-20000", "cp-60000", "cp-175000"}
REF = re.compile(r"^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})__(cp-\d{1,7})$")
SCHEMA = "spades-coin-vault/paid/v1"


def load_sessions(path):
    raw = json.loads(Path(path).read_text())
    if isinstance(raw, dict):
        raw = raw.get("data", [])
    if not isinstance(raw, list):
        sys.exit("sessions file must be a list or a Stripe list object")
    return raw


def eligible(s):
    if s.get("object") not in (None, "checkout.session"):
        return None
    if s.get("livemode") is not True or s.get("status") != "complete" or s.get("payment_status") != "paid":
        return None
    sid = s.get("id")
    if not isinstance(sid, str) or not sid.startswith("cs_live_"):
        return None
    m = REF.match(str(s.get("client_reference_id") or ""))
    if not m or m.group(2) not in PACKS:
        return None
    md = s.get("metadata") or {}
    if md.get("coin_pack") and md.get("coin_pack") != m.group(2):
        return None
    return {"h": hashlib.sha256(sid.encode("utf-8")).hexdigest(), "pack": m.group(2), "vault": m.group(1)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sessions", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()

    out = Path(a.out)
    current = {"schema": SCHEMA, "hash": "sha256-hex(utf8(checkout_session_id))", "updated": None, "paid": []}
    if out.exists():
        current = json.loads(out.read_text())
    by_h = {e["h"]: {"h": e["h"], "pack": e["pack"], "vault": e["vault"]} for e in current.get("paid", [])}

    sessions = load_sessions(a.sessions)
    added = 0
    for s in sessions:
        e = eligible(s)
        if e and e["h"] not in by_h:
            by_h[e["h"]] = e
            added += 1

    paid = sorted(by_h.values(), key=lambda e: e["h"])
    changed = paid != sorted(current.get("paid", []), key=lambda e: e["h"])
    print(json.dumps({"sessions_read": len(sessions), "added": added, "total": len(paid), "changed": changed}))
    if a.check:
        sys.exit(1 if changed else 0)
    if changed or not out.exists():
        result = {
            "schema": SCHEMA,
            "hash": "sha256-hex(utf8(checkout_session_id))",
            "updated": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
            "paid": paid,
        }
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
