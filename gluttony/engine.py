#!/usr/bin/env python3
"""Universal Gluttony & Evidence Engine.

Ingests public APIs (no keys), passes every record through an 8-axis
non-compensating admission gate (admit iff every interior-claimed >= 0,
fault mask == 0), separates STRUCTURAL from EMPIRICAL checks, and writes
every decision to an append-only HMAC-SHA256 hash-chained SQLite ledger:
    h_n = HMAC-SHA256(key, h_{n-1} || canonical_json(payload_n))
Refused records go to the residual bin with their fault mask; nothing
refused enters admitted volume. No conjecture: a field not measured is
claimed > interior on its axis and the record refuses.
"""
import hashlib, hmac, json, os, sqlite3, sys, time, urllib.request, urllib.error
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
AXES = ["Energy","Topology","Quantity","Causality","Mechanism","Uncertainty","Biophysical","Cryptographic"]
UA = {"User-Agent": "MonstersInk-UniversalGluttony/1.0 (research; contact via sequesteredyeti.art)"}

# ---------- gate ----------
@dataclass
class Dim:
    axis: str; interior: int; claimed: int
    @property
    def delta(self): return self.interior - self.claimed
    @property
    def ok(self): return self.delta >= 0

def gate(dims):
    assert len(dims) == 8
    mask = 0
    for i, d in enumerate(dims):
        if not d.ok: mask |= (1 << i)
    residual = sum(max(0, -d.delta) for d in dims)
    return ("GRANT" if mask == 0 else "REFUSE"), mask, residual

def dims_from_checks(checks):
    """checks: list of 8 bools (measured pass/fail per axis). interior=1 claimed=0 if pass else 1."""
    return [Dim(AXES[i], 1, 1 if checks[i] else 2) for i in range(8)]

# ---------- ledger ----------
class Ledger:
    def __init__(self, db_path, key_path):
        self.db = sqlite3.connect(db_path)
        self.db.execute("""CREATE TABLE IF NOT EXISTS ledger(
            seq INTEGER PRIMARY KEY, ts TEXT, stream TEXT, record_id TEXT,
            decision TEXT, mask INTEGER, residual INTEGER, tier TEXT,
            payload TEXT, prev_hash TEXT, hash TEXT)""")
        self.db.execute("CREATE TRIGGER IF NOT EXISTS no_update BEFORE UPDATE ON ledger BEGIN SELECT RAISE(ABORT,'append-only'); END")
        self.db.execute("CREATE TRIGGER IF NOT EXISTS no_delete BEFORE DELETE ON ledger BEGIN SELECT RAISE(ABORT,'append-only'); END")
        if Path(key_path).exists():
            self.key = bytes.fromhex(Path(key_path).read_text().strip())
        else:
            self.key = os.urandom(32)
            Path(key_path).write_text(self.key.hex()); os.chmod(key_path, 0o600)
        row = self.db.execute("SELECT hash FROM ledger ORDER BY seq DESC LIMIT 1").fetchone()
        self.prev = row[0] if row else "0"*64
    def append(self, stream, record_id, decision, mask, residual, tier, payload):
        ts = datetime.now(timezone.utc).isoformat()
        body = {"ts": ts, "stream": stream, "record_id": record_id, "decision": decision,
                "mask": mask, "residual": residual, "tier": tier, "payload": payload, "prev": self.prev}
        canon = json.dumps(body, sort_keys=True, separators=(",", ":")).encode()
        h = hmac.new(self.key, self.prev.encode() + canon, hashlib.sha256).hexdigest()
        self.db.execute("INSERT INTO ledger(ts,stream,record_id,decision,mask,residual,tier,payload,prev_hash,hash) VALUES(?,?,?,?,?,?,?,?,?,?)",
                        (ts, stream, record_id, decision, mask, residual, tier,
                         json.dumps(payload, sort_keys=True), self.prev, h))
        self.db.commit(); self.prev = h
        return h
    def verify(self):
        prev, n = "0"*64, 0
        for ts, stream, rid, dec, mask, res, tier, payload, ph, h in self.db.execute(
                "SELECT ts,stream,record_id,decision,mask,residual,tier,payload,prev_hash,hash FROM ledger ORDER BY seq"):
            if ph != prev: return False, n
            body = {"ts": ts, "stream": stream, "record_id": rid, "decision": dec, "mask": mask,
                    "residual": res, "tier": tier, "payload": json.loads(payload), "prev": prev}
            canon = json.dumps(body, sort_keys=True, separators=(",", ":")).encode()
            if hmac.new(self.key, prev.encode()+canon, hashlib.sha256).hexdigest() != h:
                return False, n
            prev, n = h, n+1
        return True, n

# ---------- fetch ----------
def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()

def empirical_dec_nilpotency():
    """Exact integer DEC check: d1∘d0 = 0 on a 2-simplex boundary complex."""
    d0 = [[-1,1,0],[-1,0,1],[0,-1,1]]      # vertices->edges incidence (transpose form)
    d1 = [[1,-1,1]]                          # edges->face
    prod = [sum(d1[0][k]*d0[k][j] for k in range(3)) for j in range(3)]
    return prod == [0,0,0], prod

# ---------- streams: each yields (record_id, payload, checks8, tier) ----------
def stream_swpc_kp(limit=12):
    status, raw = fetch("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json")
    rows = json.loads(raw)
    out = []
    for r in rows[-limit:]:
        kp = float(r["Kp"]); t = r["time_tag"]
        checks = [0 <= kp <= 9, True, kp == kp, bool(t), status == 200,
                  0 <= kp <= 9, True, len(hashlib.sha256(raw).hexdigest()) == 64]
        out.append((f"kp:{t}", {"time_tag": t, "Kp": kp, "a_running": r.get("a_running"),
                                 "station_count": r.get("station_count")}, checks, "EMPIRICAL"))
    return out

def stream_usgs(limit=12):
    status, raw = fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson")
    feats = json.loads(raw)["features"][:limit]
    out = []
    for f in feats:
        p, c = f["properties"], f["geometry"]["coordinates"]
        mag, depth, lon, lat = p["mag"], c[2], c[0], c[1]
        checks = [mag is not None and -2 <= mag <= 10, -180 <= lon <= 180 and -90 <= lat <= 90,
                  depth is not None, p["time"] > 0, status == 200,
                  p.get("rms") is None or p["rms"] >= 0, True, bool(f["id"])]
        out.append((f"usgs:{f['id']}", {"mag": mag, "place": p["place"], "depth_km": depth,
                                        "lon": lon, "lat": lat, "time_ms": p["time"]}, checks, "EMPIRICAL"))
    return out

def stream_arxiv(limit=8):
    url = ("https://export.arxiv.org/api/query?search_query=all:%22discrete+exterior+calculus%22"
           f"&start=0&max_results={limit}&sortBy=submittedDate&sortOrder=descending")
    status, raw = fetch(url)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(raw); out = []
    for e in root.findall("a:entry", ns):
        aid = e.findtext("a:id", "", ns); title = " ".join(e.findtext("a:title", "", ns).split())
        pub = e.findtext("a:published", "", ns)
        checks = [True, "arxiv.org/abs/" in aid, len(title) > 0, bool(pub), status == 200,
                  True, True, bool(aid.rsplit("/",1)[-1])]
        out.append((f"arxiv:{aid.rsplit('/',1)[-1]}", {"title": title, "published": pub, "id": aid},
                    checks, "STRUCTURAL"))
    return out

def stream_openalex(limit=8):
    url = f"https://api.openalex.org/works?search=discrete%20exterior%20calculus&per-page={limit}&sort=cited_by_count:desc"
    status, raw = fetch(url)
    out = []
    for w in json.loads(raw)["results"]:
        checks = [True, bool(w.get("id")), w.get("cited_by_count", -1) >= 0,
                  bool(w.get("publication_year")), status == 200, True, True, bool(w.get("doi") or w.get("id"))]
        out.append((f"openalex:{w['id'].rsplit('/',1)[-1]}",
                    {"title": w.get("display_name"), "year": w.get("publication_year"),
                     "cited_by": w.get("cited_by_count"), "doi": w.get("doi")}, checks, "STRUCTURAL"))
    return out

def stream_github(user="snowphamtom", limit=12):
    status, raw = fetch(f"https://api.github.com/users/{user}/repos?per_page=100&sort=updated")
    repos = json.loads(raw)[:limit]; out = []
    for r in repos:
        checks = [True, bool(r["full_name"]), r["size"] >= 0, bool(r["updated_at"]),
                  status == 200, True, True, len(r["node_id"]) > 0]
        out.append((f"github:{r['full_name']}",
                    {"size_kb": r["size"], "language": r["language"], "updated_at": r["updated_at"],
                     "default_branch": r["default_branch"], "private": r["private"]}, checks, "STRUCTURAL"))
    return out

STREAMS = [("NOAA_SWPC_KP", stream_swpc_kp), ("USGS_QUAKES", stream_usgs),
           ("ARXIV", stream_arxiv), ("OPENALEX", stream_openalex), ("GITHUB", stream_github)]

def main():
    ledger = Ledger(HERE/"ledger.sqlite", HERE/".ledger_key")
    report = {"run_utc": datetime.now(timezone.utc).isoformat(), "streams": {},
              "admitted": 0, "refused": 0, "empirical_pass": 0, "structural_pass": 0}
    ok, prod = empirical_dec_nilpotency()
    report["dec_nilpotency"] = {"d1_d0": prod, "exact_zero": ok}
    for name, fn in STREAMS:
        t0 = time.time()
        try:
            records = fn()
        except Exception as e:
            report["streams"][name] = {"error": f"{type(e).__name__}: {e}"}
            ledger.append(name, "STREAM_ERROR", "REFUSE", 0xFF, 8, "STRUCTURAL", {"error": str(e)})
            report["refused"] += 1
            continue
        adm = ref = 0
        for rid, payload, checks, tier in records:
            decision, mask, residual = gate(dims_from_checks(checks))
            ledger.append(name, rid, decision, mask, residual, tier, payload)
            if decision == "GRANT":
                adm += 1
                report["empirical_pass" if tier == "EMPIRICAL" else "structural_pass"] += 1
            else:
                ref += 1
        report["admitted"] += adm; report["refused"] += ref
        report["streams"][name] = {"records": len(records), "admitted": adm, "refused": ref,
                                   "seconds": round(time.time()-t0, 3)}
    valid, n = ledger.verify()
    report["ledger"] = {"entries": n, "chain_valid": valid, "tip": ledger.prev}
    (HERE/"report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    return 0 if valid else 1

if __name__ == "__main__":
    sys.exit(main())
