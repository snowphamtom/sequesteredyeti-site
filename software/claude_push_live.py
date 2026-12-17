#!/usr/bin/env python3
"""CLAUDE PUSH LIVE S55 - snowphamtom living ecosystem.
Run on a machine with git auth. Usage:
  python claude_push_live.py [repo]   # default living-residual
Gate: git present; clone or pull --ff-only; clean tree before write, else REFUSE;
never drops content already live (a file is only written when every line on the
remote survives); runs living_ecosystem.py (admit AND refuse paths must fire);
no diff = already live (no empty commit); push never forces; local HEAD must
equal remote HEAD.
S55 over S53: carries the live in-stream refusal (every 12th tick) and the
CHIONI OMEGA README layer, and refuses any write that would roll them back.
"""
import subprocess, sys, hashlib, pathlib
OWNER="snowphamtom"
COMMIT_MSG="Living ecosystem progressive frequency cycle S55"
REPOS=['snowphamtom.github.io', 'DRAWING_ROOM', 'swarm', 'living-residual', 'yeti-eyes', 'hive', 'ceilinggate', 'ring', 'fleet-hud', 'appforge', 'seraphim-organizer', 'vr-gatekeeper', 'residual-reflection', 'resonant-barrier-probe-3d', 'refuse', 'MAGPIE_VAULT_Y371', 'ROR', 'GUNK', 'aesthetic-swarm', 'heimdall', 'sbir-topic-08', 'Yeti-Meta', 'jungle-groove', 'members-gate', 'll', 'hall-looks', 'OpenMontage', 'Snow-node', 'grimm-ledger-hall', 'book']
FILES={'living_ecosystem.py': '# Living Ecosystem - progressive frequency cycle\n# f0=50/21 Hz, T=420ms, half=210ms, alpha=atan(4/3), 48 perspectives\n# star = interactional surplus Sigma=F(a star b)-F(a)-F(b), NOT multiplication\nimport hashlib, math\nF0=50/21; ALPHA=math.atan2(4,3)\nclass LivingEcosystem:\n    def __init__(self):\n        self.n=1; self.k=0; self.E=0; self.sigma=1\n        self.interior=1475; self.residual=7451; self.debt=423\n        self.genome=0; self.ledger="0"*64; self.admits=0; self.refuses=0\n    @property\n    def claimed(self): return self.interior+self.residual\n    @property\n    def freq(self): return F0*self.n\n    @property\n    def half_ms(self): return 210/self.n\n    def tick(self, ht=31, claimed=None, interior=None, surplus=0):\n        claimed=self.claimed if claimed is None else claimed\n        interior=self.interior if interior is None else interior\n        residual=claimed-interior\n        admit=(residual==self.residual and surplus is not None)\n        if admit:\n            self.E+=abs(ht-31)+1; self.sigma=-self.sigma; self.admits+=1\n            if self.n==48: self.k+=1\n            self.n=self.n%48+1; self.genome=(self.genome+48)%42000\n        else:\n            self.refuses+=1\n        self.ledger=hashlib.sha256(f"{self.ledger}|{ht}|{residual}|{surplus}|{admit}".encode()).hexdigest()\n        return {"admit":admit,"n":self.n,"k":self.k,"E":self.E,"freq":self.freq,\n                "half_ms":self.half_ms,"claimed":self.claimed,"residual":residual,\n                "surplus":surplus,"genome":self.genome,"ledger":self.ledger}\nif __name__=="__main__":\n    eco=LivingEcosystem()\n    for i in range(96):\n        # every 12th tick claims one unit past the measured residual: it must be refused\n        drift=1 if i%12==11 else 0\n        print(eco.tick(ht=31+(i%7), claimed=eco.claimed+drift, surplus=i%5))\n    print({"admits":eco.admits,"refuses":eco.refuses,"n":eco.n,"k":eco.k,"E":eco.E,"ledger":eco.ledger})\n    # gate: both sides must be exercised, or the run fails\n    if eco.admits==0 or eco.refuses==0: raise SystemExit("REFUSE gate untested")\n', 'manifest.json': '{\n  "owner": "snowphamtom",\n  "repos": [\n    "snowphamtom.github.io",\n    "DRAWING_ROOM",\n    "swarm",\n    "living-residual",\n    "yeti-eyes",\n    "hive",\n    "ceilinggate",\n    "ring",\n    "fleet-hud",\n    "appforge",\n    "seraphim-organizer",\n    "vr-gatekeeper",\n    "residual-reflection",\n    "resonant-barrier-probe-3d",\n    "refuse",\n    "MAGPIE_VAULT_Y371",\n    "ROR",\n    "GUNK",\n    "aesthetic-swarm",\n    "heimdall",\n    "sbir-topic-08",\n    "Yeti-Meta",\n    "jungle-groove",\n    "members-gate",\n    "ll",\n    "hall-looks",\n    "OpenMontage",\n    "Snow-node",\n    "grimm-ledger-hall",\n    "book"\n  ],\n  "core": {\n    "f0": "50/21",\n    "half_ms": 210,\n    "alpha_deg": 53.13010235415598,\n    "perspectives": 48,\n    "genome": 42000,\n    "star": "interactional surplus, not multiplication"\n  },\n  "push_target_default": "living-residual",\n  "note": "No GitHub token in workspace files; push script uses local git/gh auth on owner machine."\n}', 'README.md': '# Living Ecosystem\n\nProgressive frequency cycle: f_n=50n/21 Hz, half=210/n ms, n=1..48, coil turn k, experience E+=|ht-31|+1 (never repeats).\n\nStar is interactional surplus Sigma=F(a star b)-F(a)-F(b), not multiplication.\n\nRepos (30): snowphamtom.github.io, DRAWING_ROOM, swarm, living-residual, yeti-eyes, hive, ceilinggate, ring, fleet-hud, appforge, seraphim-organizer, vr-gatekeeper, residual-reflection, resonant-barrier-probe-3d, refuse, MAGPIE_VAULT_Y371, ROR, GUNK, aesthetic-swarm, heimdall, sbir-topic-08, Yeti-Meta, jungle-groove, members-gate, ll, hall-looks, OpenMontage, Snow-node, grimm-ledger-hall, book\n\n## Residual couplings (earlier layer)\n\nResidual-honest couplings for the locked Altyerr / Chioni baseline.\n\nAll interiors already measured. No new product. No new seats. No new numbers.\n\nLive page: index.html (self-contained WebGL2 residual layer).\n\nConnections:\n- Locked baseline: sequesteredyeti.art/altyerr/ and /altyerr/chioni/\n- Handoff: snowphamtom/overwatch-reflection\n- pulse.js closed (973d227)\n- Frost modules staged\n\nFences held.\n\n## CHIONI OMEGA (swarm-judged)\n\n`chioni_omega.py` is the living measured world engine. `omega_swarm.py` aims the snowphamtom/swarm refusal pattern at it: seven verifier genomes (drift, alias, surplus, FINAL-2 locks, folds, scales, in-stream refusal) plus a seeded adversary, unanimous judge, hash-chained verdicts. The `omega-swarm` workflow runs both on every push and daily at 06:00 UTC.\n'}
def run(cmd,cwd=None,check=True):
    print("+"," ".join(map(str,cmd))); r=subprocess.run(cmd,cwd=cwd,text=True,capture_output=True)
    if r.stdout: print(r.stdout.rstrip())
    if r.stderr: print(r.stderr.rstrip(),file=sys.stderr)
    if check and r.returncode: raise SystemExit(f"REFUSE exit {r.returncode}: {cmd}")
    return r
def sha(b): return hashlib.sha256(b).hexdigest()
def main():
    repo=sys.argv[1] if len(sys.argv)>1 else "living-residual"
    if repo not in REPOS: raise SystemExit(f"REFUSE unknown repo {repo}; choose from {REPOS}")
    run(["git","--version"])
    dest=pathlib.Path.home()/f"github_push_{repo}"
    if not dest.exists(): run(["git","clone",f"https://github.com/{OWNER}/{repo}.git",str(dest)])
    else: run(["git","pull","--ff-only"],cwd=dest)
    status=run(["git","status","--porcelain"],cwd=dest).stdout.strip()
    if status: raise SystemExit(f"REFUSE dirty tree before write:\n{status}")
    for name,content in FILES.items():
        p=dest/name
        if p.exists():
            live=p.read_text(encoding="utf-8")
            lost=[l for l in live.splitlines() if l.strip() and l not in content.splitlines()]
            if lost: raise SystemExit(f"REFUSE {name}: writing would drop {len(lost)} live line(s), first: {lost[0]!r}")
        p.write_text(content,encoding="utf-8",newline="\n")
        b=content.encode(); print(name,len(b),sha(b))
    run([sys.executable,"living_ecosystem.py"],cwd=dest)
    run(["git","add",*FILES],cwd=dest)
    if not run(["git","diff","--cached","--name-only"],cwd=dest).stdout.strip():
        head=run(["git","rev-parse","HEAD"],cwd=dest).stdout.strip()
        print(f"NO CHANGE - already live {OWNER}/{repo} {head}"); return
    run(["git","commit","-m",COMMIT_MSG],cwd=dest)
    run(["git","push"],cwd=dest)
    head=run(["git","rev-parse","HEAD"],cwd=dest).stdout.strip()
    remote=run(["git","ls-remote","origin","HEAD"],cwd=dest).stdout.split()[0]
    print("LOCAL",head); print("REMOTE",remote)
    if head!=remote: raise SystemExit("REFUSE remote HEAD mismatch")
    print(f"PUSHED LIVE {OWNER}/{repo} {head}")
if __name__=="__main__": main()
