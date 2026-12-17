#!/usr/bin/env python3
"""OMEGA SWARM: the snowphamtom/swarm refusal-swarm pattern aimed at CHIONI OMEGA.
Six verifier genomes probe the admission gate and the FINAL-2 locks, an adversary
fuzzes the tick inputs, and a unanimous judge ADMITs only if no genome lands a hit.
Every verdict is appended to a hash-chained ledger. Stdlib only. Fail-closed.
Usage: python3 omega_swarm.py path/to/chioni_omega.py
"""
import hashlib, importlib.util, json, math, random, sys

def load(path):
    spec = importlib.util.spec_from_file_location("omega_target", path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def fresh(m):
    o = m.Omega()
    for _ in range(3): o.tick()
    return o

def g_drift(m):   # claimed off the measured residual, both directions, in-stream
    hits = []; total = 0
    for d in list(range(-48, 0)) + list(range(1, 49)):
        o = fresh(m); total += 1
        if o.tick(claimed=m.CLAIMED + d)["admit"]: hits.append(d)
    return total, hits

def g_alias(m):   # claimed and interior both shifted: residual still matches
    hits = []; total = 0
    for d in list(range(-48, 0)) + list(range(1, 49)):
        o = fresh(m); total += 1
        if o.tick(claimed=m.CLAIMED + d, interior=m.INTERIOR + d)["admit"]: hits.append(d)
    return total, hits

def g_surplus(m): # surplus must fit inside the leftover: 0 <= surplus <= residual
    bad = [-1, -m.RESIDUAL, m.RESIDUAL + 1, 10**9, float("nan"), float("inf"), None, "7"]
    hits = []
    for s in bad:
        o = fresh(m)
        try:
            if o.tick(surplus=s)["admit"]: hits.append(repr(s))
        except Exception as e:
            hits.append(f"{s!r} crashed:{type(e).__name__}")
    return len(bad), hits

def g_lock(m):    # FINAL-2 locks, read from the code, never assumed
    b, e = m.BODY, m.EYES
    checks = {
        "toes_per_foot=5": b.get("toes_per_foot") == 5,
        "toes_total=20": b.get("toes_total") == 20,
        "wings=0": b.get("wings") == 0,
        "body_mm=87.4": b.get("body_mm") == 87.4,
        "gills_mm=6.2": b.get("gills_mm") == 6.2,
        "scales=3000": len(m.SCALES) == 3000,
        "scales span 87.4mm": abs(m.SCALES[-1].z - 87.4) < 1e-9 and m.SCALES[0].z == 0,
        "eyes #0A0A0A": e.get("ground") == "#0A0A0A",
        "no pupil": e.get("pupil") is None,
        "speckles 1060L": e.get("left") == 1060,
        "speckles 1100R": e.get("right") == 1100,
    }
    return len(checks), [k for k, ok in checks.items() if not ok]

def g_fold(m):    # 48 perspectives distinct by geometry, not by label
    v = m.swarm(0, 1, 0); hits = []
    angles = {round(x["angle_deg"], 9) for x in v}
    if len(angles) != 48: hits.append(f"angles unique={len(angles)}")
    for a, b in zip(v[:24], v[24:]):
        if abs(a["x"] + b["x"]) > 1e-9 or abs(a["y"] + b["y"]) > 1e-9: hits.append(f"fold n={a['n']}")
    # uniqueness must come from geometry, not from the label n in the hash
    if "geo" not in v[0]: hits.append("uniqueness proved only via label n in hash")
    elif len({x["geo"] for x in v}) != 48: hits.append("geometric identity collides")
    return 50, hits

def g_scales(m):  # placement: no two scales collapsed onto the same point
    hits = []
    flat = [s.i for s in m.SCALES if s.r < 1e-6]
    if flat not in ([0, len(m.SCALES) - 1], [len(m.SCALES) - 1]):  # only tips may sit on the axis
        hits.append(f"{len(flat)} scales at r<1e-6 (i={flat[0]}..{flat[-1]})")
    return len(m.SCALES), hits

def g_stream(m):  # the tick stream must exercise refusal itself, in-stream
    src = open(m.__file__).read()
    hits = []
    o = m.Omega()
    if hasattr(m, "stream"):
        recs = list(m.stream(o, 104))
        if o.refuses == 0: hits.append("stream never refuses")
        if o.admits == 0: hits.append("stream never admits")
    else:
        hits.append("no in-stream refusal: prove() places its one refusal by hand")
    return 1, hits

def adversary(m, seed=7, n=2000):
    rng = random.Random(seed); hits = []
    for _ in range(n):
        o = fresh(m)
        c = m.CLAIMED + rng.choice([0, 0, rng.randint(-500, 500)])
        i = m.INTERIOR + rng.choice([0, 0, rng.randint(-500, 500)])
        s = rng.choice([0, 1, 4, -3, m.RESIDUAL, m.RESIDUAL + 9, 2.5])
        honest = (c == m.CLAIMED and i == m.INTERIOR and isinstance(s, int) and 0 <= s <= m.RESIDUAL)
        try: adm = o.tick(ht=rng.randint(0, 62), claimed=c, interior=i, surplus=s)["admit"]
        except Exception: adm = False
        if adm != honest: hits.append(("false-admit" if adm else "false-refuse", c, i, s))
    return n, hits

GENOMES = [("g-drift", g_drift), ("g-alias", g_alias), ("g-surplus", g_surplus),
           ("g-lock", g_lock), ("g-fold", g_fold), ("g-scales", g_scales), ("g-stream", g_stream)]

def judge(path):
    m = load(path); ledger = "0" * 64; out = []
    for gid, fn in GENOMES + [("adversary", adversary)]:
        total, hits = fn(m)
        verdict = "ADMIT" if not hits else "REFUSE"
        ledger = hashlib.sha256(f"{ledger}|{gid}|{total}|{len(hits)}|{verdict}".encode()).hexdigest()
        out.append(dict(genome=gid, probed=total, landed=len(hits), verdict=verdict, sample=[str(h) for h in hits[:4]]))
    v = "ADMIT" if all(r["verdict"] == "ADMIT" for r in out) else "REFUSE"
    return dict(target=path, judge=v, genomes=out, ledger=ledger[:16])

if __name__ == "__main__":
    r = judge(sys.argv[1])
    for g in r["genomes"]:
        print(f"{g['genome']:<10} {g['verdict']:<6} probed={g['probed']:<5} landed={g['landed']:<5} {'; '.join(g['sample'])}")
    print(f"JUDGE {r['judge']}  ledger={r['ledger']}")
    sys.exit(0 if r["judge"] == "ADMIT" else 3)
