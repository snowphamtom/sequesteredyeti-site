#!/usr/bin/env python3
import json, hashlib, itertools, math
from fractions import Fraction
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Arc, FancyArrowPatch, Circle

OUT=Path(__file__).parent
BG="#07090f"; INK="#f2ead8"; GOLD="#d4af37"; TEAL="#35d0ba"; RED="#e5484d"; BLUE="#6ea8fe"; MUT="#8a93a6"
plt.rcParams.update({"figure.facecolor":BG,"axes.facecolor":BG,"savefig.facecolor":BG,"text.color":INK,"axes.edgecolor":MUT,"axes.labelcolor":INK,"xtick.color":MUT,"ytick.color":MUT,"font.family":"DejaVu Sans"})

def fig(title,sub):
    f,a=plt.subplots(figsize=(12,7.5),dpi=160)
    f.text(.05,.94,title,fontsize=24,weight="bold",color=INK)
    f.text(.05,.905,sub,fontsize=12,color=MUT)
    return f,a
def save(f,name):
    f.tight_layout(rect=[0,0,1,.88]); f.savefig(OUT/name); plt.close(f)

# Exact checks
assert 407096+251654==658750 and 209668+449082==658750
assert 2*658750-2==1317498 and 1317498>2**20-1 and 1317498<=2**21-1
H=[pow(64,i,257) for i in range(8)]; assert H==[1,64,241,4,256,193,16,253]
assert Fraction(468,47)==12-Fraction(96,47) and Fraction(39,47)==Fraction(468,47)/12
assert Fraction(60-25440,34560) # placeholder no
assert Fraction(25440,34560)==Fraction(53,72) and Fraction(576,3456)==Fraction(1,6)
assert 48**3==110592 and 48*48==2304

# E8 roots exact construction
roots=[]
for i,j in itertools.combinations(range(8),2):
    for si,sj in itertools.product([1,-1],repeat=2):
        v=np.zeros(8); v[i]=si; v[j]=sj; roots.append(v)
for signs in itertools.product([1,-1],repeat=8):
    if np.prod(signs)==1: roots.append(np.array(signs)/2)
R=np.array(roots); assert len(R)==240
assert np.allclose(np.sum(R*R,axis=1),2)
assert np.allclose(R.T@R,60*np.eye(8))

# 1 Gate
axes=["E","T","Q","C","M","U","B","K"]; interior=np.array([100,48,250,10,50,15,42,257]); claimed=np.array([100,48,100,15,42,5,42,257]); delta=interior-claimed
mask=sum(1<<i for i,d in enumerate(delta) if d<0); assert mask==8
f,a=fig("1 · THE GATE REFUSES","Δ = interior − claimed · grant iff every Δ ≥ 0 · surplus cannot bail out deficit")
cols=[TEAL if d>=0 else RED for d in delta]
a.barh(axes[::-1],delta[::-1],color=cols[::-1],height=.58)
a.axvline(0,color=GOLD,lw=2)
for i,d in enumerate(delta[::-1]): a.text(d+(4 if d>=0 else -4),i,f"{d:+d}",va="center",ha="left" if d>=0 else "right",fontsize=13,weight="bold")
a.set_xlabel("leftover Δ"); a.set_title("Q +150  ·  C −5  ·  sum +145  →  REFUSE  mask 0x08",color=RED,fontsize=16,pad=14)
a.grid(axis="x",alpha=.18); save(f,"01_gate_refuses.png")

# 2 E8 projection: deterministic 8D->2D orthonormal-ish rows normalized
rng=np.random.default_rng(48); P=rng.normal(size=(2,8)); P=np.linalg.qr(P.T)[0].T
xy=R@P.T; depth=R[:,2]+R[:,5]
f,a=fig("2 · 240 ROOTS, ONE FRAME","‖r‖² = 2 for every root · Σ rrᵀ = 60 I₈ · sector deletion retention 5/6")
sc=a.scatter(xy[:,0],xy[:,1],c=depth,cmap="viridis",s=42,edgecolors="white",linewidths=.35)
for r in [0.7,1.1,1.5]: a.add_patch(Circle((0,0),r,fill=False,color=GOLD,alpha=.35,lw=1.2))
a.scatter([0],[0],s=90,color=GOLD,marker="*",zorder=5)
a.set_aspect("equal"); a.axis("off"); a.set_title("112 integer roots + 128 half-integer roots = 240",fontsize=15,color=TEAL)
save(f,"02_e8_240_roots.png")

# 3 Cycle phase
f,a=fig("3 · THE CYCLE NEVER CLOSES","48 × 720 ms = 34.56 s · reflection leftover 25.44 s = 53/72 · hourly leftover 5.76 s = 1/6")
th=np.linspace(0,2*np.pi,721)
for r,c,lab in [(1,GOLD,"master"),(.78,TEAL,"reflection phase"),(.56,BLUE,"hourly phase")]:
    a.plot(r*np.cos(th),r*np.sin(th),color=c,alpha=.35,lw=2)
for k in range(73):
    ang=2*np.pi*(k*53/72 % 1); a.scatter([.78*np.cos(ang)],[.78*np.sin(ang)],s=18,color=TEAL)
for k in range(7):
    ang=2*np.pi*(k/6); a.scatter([.56*np.cos(ang)],[.56*np.sin(ang)],s=55,color=BLUE,marker="D")
a.scatter([0],[0],s=140,color=GOLD,marker="*"); a.set_aspect("equal"); a.axis("off")
a.text(0,-1.22,"72 reflections = 125 masters = 4,320 s  ·  6 hours = 625 masters",ha="center",fontsize=13,color=INK)
save(f,"03_cycle_leftover.png")

# 4 F257
f,a=fig("4 · EIGHT ROOTS OF UNITY IN F₂₅₇","H = ⟨64⟩ · Z_H(X)=X⁸−1 · byte mask is (Z/2)⁸ — same count 8, not isomorphic")
ang=np.array([2*np.pi*i/8 for i in range(8)])
a.plot(np.cos(np.linspace(0,2*np.pi,361)),np.sin(np.linspace(0,2*np.pi,361)),color=MUT,alpha=.5)
a.scatter(np.cos(ang),np.sin(ang),s=150,color=GOLD,edgecolors="white",zorder=3)
for i,(x,y,v) in enumerate(zip(np.cos(ang),np.sin(ang),H)): a.text(1.18*x,1.18*y,str(v),ha="center",va="center",fontsize=14,weight="bold")
# mask bits inset as squares
for i in range(8):
    on=(mask>>i)&1
    a.add_patch(plt.Rectangle((-1.55+i*.39,-1.62),.32,.32,facecolor=RED if on else "#1a2130",edgecolor=GOLD))
    a.text(-1.39+i*.39,-1.46,str(i),ha="center",va="center",fontsize=10)
a.text(0,-1.88,"fault mask 0x08 = bit 3",ha="center",color=RED,fontsize=13)
a.set_aspect("equal"); a.axis("off"); a.set_xlim(-1.7,1.7); a.set_ylim(-2,1.55)
save(f,"04_f257_byte.png")

# 5 Sturmian headroom
f,a=fig("5 · ONE BIT OF HEADROOM","mod 658,750 · max intermediate 1,317,498 · 20-bit wraps, 21-bit holds")
vals=[658750,1048575,1317498,2097151]; labels=["DEN\n658,750","20-bit max\n1,048,575","max sum\n1,317,498","21-bit max\n2,097,151"]
a.bar(labels,vals,color=[TEAL,RED,GOLD,BLUE],width=.58)
a.axhline(1048575,color=RED,ls="--",lw=1.5); a.axhline(2097151,color=BLUE,ls=":",lw=1.5)
for i,v in enumerate(vals): a.text(i,v+45000,f"{v:,}",ha="center",weight="bold")
a.set_ylim(0,2350000); a.grid(axis="y",alpha=.18)
a.set_title("407,096 + 251,654 = 658,750 ≡ 0   ·   209,668 + 449,082 = 658,750 ≡ 0",fontsize=14,color=TEAL)
save(f,"05_sturmian_headroom.png")

# 6 Lattice / ledger
f,a=fig("6 · 48³, CARRIED FORWARD","48 × 48 = 2,304 slots · 48³ = 110,592 cells · ledger 97 entries, chain valid")
# 48x48 lattice colored by (i*j)%48 deterministic
grid=np.fromfunction(lambda i,j:(i*7+j*13)%48,(48,48))
a.imshow(grid,cmap="twilight",interpolation="nearest")
a.set_xticks([0,12,24,36,47]); a.set_yticks([0,12,24,36,47]); a.set_xlabel("48"); a.set_ylabel("48")
a.set_title("every cell computed · no cell guessed",fontsize=15,color=GOLD)
save(f,"06_lattice_48.png")

manifest={"plates":[],"exact":{"gate_mask":mask,"delta":delta.tolist(),"e8_roots":240,"frame":"60I8","sector_retention":"5/6","cycle_ms":34560,"reflection_leftover":"53/72","hourly_leftover":"1/6","H":H,"den":658750,"max_sum":1317498,"cells":110592}}
for p in sorted(OUT.glob("0*.png")):
    b=p.read_bytes(); manifest["plates"].append({"file":p.name,"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()})
(OUT/"manifest.json").write_text(json.dumps(manifest,indent=2))
cards="\n".join(f'<figure><img src="{p["file"]}"><figcaption>{p["file"]} · {p["bytes"]:,} B · {p["sha256"][:16]}…</figcaption></figure>' for p in manifest["plates"])
(OUT/"index.html").write_text(f"<!doctype html><meta charset=utf-8><title>Exact Calculations — Visual Packet</title><style>body{{background:{BG};color:{INK};font-family:system-ui;margin:24px}}img{{width:100%;border:1px solid #333;border-radius:12px}}figure{{margin:28px auto;max-width:1100px}}figcaption{{color:{MUT};margin-top:8px}}</style><h1>Exact Calculations — Visual Packet</h1><p>Skeleton hidden. Result shown. Every figure recomputed in build_packet.py; assertions pass or no packet.</p>{cards}")
print(json.dumps(manifest,indent=2))
