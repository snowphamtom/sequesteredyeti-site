#!/usr/bin/env python3
"""
CHIONI OMEGA — living measured world engine. Single file, stdlib only.
Exact arithmetic. 48 simultaneous perspectives. Half-tick frequency.
Residual admission. Star = interactional surplus, NOT multiplication.
Lock FINAL-2: 5 toes/foot, 20 total, 0 wings, 87.4mm, gills 6.2mm,
3000 scales, galaxy eyes #0A0A0A no pupil, speckles 1060L+1100R=2160.
Run: python CHIONI_OMEGA.py [ticks]
Swarm-adjusted 2026-12-17 (omega_swarm.py judge ADMIT, 7 genomes + adversary):
gate admits only the measured pair with surplus inside the leftover; the tick
stream refuses in-stream; tail scales taper to 87.4mm instead of stacking.
"""
import hashlib, math, sys, time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from fractions import Fraction as F

# ── exact constants ──────────────────────────────────────────────
F0=F(50,21); T_MS=F(420); HALF_MS=F(210); N=48
ALPHA=math.atan2(4,3)                      # 53.13010235415598 deg
PHI=(1+math.sqrt(5))/2; GOLD=2*math.pi/PHI**2
CLAIMED,INTERIOR,RESIDUAL,DEBT=8926,1475,7451,423
assert CLAIMED-INTERIOR==RESIDUAL and F0*T_MS==1000 and HALF_MS*2==T_MS
assert abs(math.degrees(ALPHA)-53.13010235415598)<1e-12

def H(*x): return hashlib.sha256("|".join(map(str,x)).encode()).hexdigest()
def star(a,b,Fx=lambda v:v*v):             # interactional surplus
    return Fx(a+b)-Fx(a)-Fx(b)             # =2ab, measured, never assumed
assert star(3,4)==24 and star(3,4)!=3*4

# ── Chioni body: 3000 scales, Fibonacci/golden-angle placement ──
# Taper u=t**0.9 keeps the old peak (t=0.4628 vs 0.5/1.08=0.4630) but reaches
# the tail tip at exactly 87.4mm. The old clamp min(1,1.08t) stacked scales
# 2777..2999 on the axis over the last 6.47mm.
TAPER_Q=math.log(0.5)/math.log(0.5/1.08)   # 0.9000: peak where the old one was
@dataclass(frozen=True)
class Scale: i:int; theta:float; z:float; r:float; hue:float
def build_scales(n=3000):
    out=[]
    for i in range(n):
        t=i/(n-1); theta=i*GOLD
        r=abs(math.sin(math.pi*t**TAPER_Q))**0.7   # serpent taper, tip to tip
        out.append(Scale(i,theta,t*87.4,r,(theta%(2*math.pi))/(2*math.pi)))
    return tuple(out)
SCALES=build_scales(); assert len(SCALES)==3000
assert SCALES[0].z==0 and abs(SCALES[-1].z-87.4)<1e-9
assert [s.i for s in SCALES if s.r<1e-6]==[0,2999]   # only the two tips sit on the axis
EYES={"left":1060,"right":1100,"ground":"#0A0A0A","pupil":None}
assert sum(v for k,v in EYES.items() if isinstance(v,int))==2160
assert EYES["ground"]=="#0A0A0A" and EYES["pupil"] is None
BODY=dict(toes_per_foot=5,toes_total=20,wings=0,body_mm=87.4,gills_mm=6.2,
          torus_cm=4.2,torus_g=182,torus_cm3=310,field_g=0.12)
assert BODY["toes_per_foot"]*4==BODY["toes_total"]==20 and BODY["wings"]==0
assert BODY["body_mm"]==87.4 and BODY["gills_mm"]==6.2

# ── 48 perspectives: one center, 48 rays, polar-opposite folds ──
def perspective(n,k,sigma,genome):
    a=ALPHA+2*math.pi*(n-1)/N
    x,y=math.cos(a),math.sin(a)
    fx,fy=-x,-y                              # fractal polar-opposite fold
    surplus=star(x,y)
    geo=H(round(x,12),round(y,12))           # identity from geometry, not the label n
    return dict(n=n,angle_deg=math.degrees(a)%360,x=x,y=y,fold=(fx,fy),
                surplus=surplus,half_ms=float(HALF_MS/n),freq=float(F0*n),
                sigma=sigma,genome=(genome+48*(n-1))%42000,geo=geo,
                hash=H(n,k,sigma,genome,geo,round(surplus,12)))
_POOL=None
def swarm(k,sigma,genome):                   # simultaneous, deterministic order
    global _POOL
    if _POOL is None: _POOL=ThreadPoolExecutor(max_workers=48)
    return list(_POOL.map(lambda n:perspective(n,k,sigma,genome),range(1,49)))

# ── living ecosystem: admission gate + progressive frequency ────
def admissible(ht,claimed,interior,surplus):
    """Admit only the measured pair, with surplus that fits inside the leftover."""
    whole=lambda v:isinstance(v,int) and not isinstance(v,bool)
    return (claimed==CLAIMED and interior==INTERIOR          # no shifted aliases
            and claimed-interior==RESIDUAL
            and whole(surplus) and 0<=surplus<=RESIDUAL       # fits the leftover
            and whole(ht))                                    # E stays exact

@dataclass
class Omega:
    n:int=1; k:int=0; E:int=0; sigma:int=1; genome:int=0
    admits:int=0; refuses:int=0; ledger:str="0"*64
    history:list=field(default_factory=list)
    def tick(self,ht=31,claimed=CLAIMED,interior=INTERIOR,surplus=0):
        residual=claimed-interior
        admit=admissible(ht,claimed,interior,surplus)
        views=swarm(self.k,self.sigma,self.genome) if admit else []
        if admit:
            self.E+=abs(ht-31)+1            # experience never repeats
            self.sigma=-self.sigma
            if self.n==N: self.k+=1         # coil turn
            self.n=self.n%N+1
            self.genome=(self.genome+48)%42000
            self.admits+=1
        else: self.refuses+=1
        self.ledger=H(self.ledger,ht,claimed,interior,residual,surplus,admit,self.E,self.k)
        rec=dict(admit=admit,n=self.n,k=self.k,E=self.E,sigma=self.sigma,
                 freq=float(F0*self.n),half_ms=float(HALF_MS/self.n),
                 residual=residual,surplus=surplus,genome=self.genome,
                 views=len(views),ledger=self.ledger[:16])
        self.history.append(rec); return rec

def stream(o,ticks,start=0):
    """The living tick stream. Every 13th tick claims one unit past the measured
    residual and must be refused in-stream, so both sides of the gate run live:
    104 ticks = 96 admits (two coil turns) + 8 refusals."""
    for i in range(start,start+ticks):
        drift=1 if i%13==12 else 0
        yield o.tick(ht=31+i%7,claimed=CLAIMED+drift,surplus=i%5)

def render(omega,views):
    lines=["CHIONI OMEGA  FINAL-2  5 toes/foot  0 wings  3000 scales"]
    for row in range(12):
        s=""
        for col in range(48):
            v=views[col]; y=int((v["y"]+1)/2*11)
            s+="*" if y==row else ("+" if 11-y==row else ".")
        lines.append(s)
    lines.append(f"n={omega.n} k={omega.k} E={omega.E} f={float(F0*omega.n):.4f}Hz "
                 f"half={float(HALF_MS/omega.n):.4f}ms genome={omega.genome} "
                 f"ledger={omega.ledger[:16]}")
    return "\n".join(lines)

def prove():
    o=Omega()
    recs=list(stream(o,104))
    assert all(r["admit"]==(i%13!=12) for i,r in enumerate(recs))  # gate decides, in-stream
    assert (o.k,o.admits,o.refuses)==(2,96,8) and o.E>96
    v=swarm(0,1,0); assert len(v)==48
    for a,b in zip(v[:24],v[24:]):          # polar opposites sum to center
        assert abs(a["x"]+b["x"])<1e-9 and abs(a["y"]+b["y"])<1e-9
    assert len({round(x["angle_deg"],9) for x in v})==48   # 48 distinct rays
    assert len({x["geo"] for x in v})==48   # unique by geometry, not by label
    return o,v

if __name__=="__main__":
    ticks=int(sys.argv[1]) if len(sys.argv)>1 else 104
    t0=time.perf_counter(); o,v=prove()
    for _ in stream(o,max(0,ticks-104),start=104): pass
    print(render(o,swarm(o.k,o.sigma,o.genome)))
    print(f"PROVED admits={o.admits} refuses={o.refuses} k={o.k} E={o.E} "
          f"scales={len(SCALES)} speckles=2160 toes=20 wings=0 "
          f"elapsed={time.perf_counter()-t0:.3f}s")
    print("star(3,4)=",star(3,4),"surplus, not multiplication (3*4=12)")
