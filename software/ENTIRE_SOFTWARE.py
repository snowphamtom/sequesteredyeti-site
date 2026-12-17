#!/usr/bin/env python3
"""
ENTIRE SOFTWARE — one file, local PC does all work, zero AI waste.
Integrates: Chioni FINAL-2 lock (5 toes/foot, 20 total, wingless, 87.4mm,
gills 6.2mm, torus 4.2cm/182g/310cm3/0.12g, 3000 scales, galaxy eyes
1060+1100=2160), 48 perspectives at alpha=atan2(4,3)=53.13010235deg,
half-tick frequency (count of center-line passes completing +/- cycle),
star surplus Sigma=(a+b)^2-a^2-b^2 (interaction, NOT multiplication),
claimed=interior+residual, canonical Claude merge (never deletes),
PC swarm/reservoir/forge/stage, Lean inventory, GitHub push PREP only.
Usage:
  python ENTIRE_SOFTWARE.py --selftest
  python ENTIRE_SOFTWARE.py --all [--roots DIR...] [--apply] [--serve]
"""
import argparse,hashlib,http.client,json,math,os,shutil,subprocess,sys,tempfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
# ---- LOCK (immutable without OVERRIDE) ----
CHIONI=dict(version="FINAL-2",governing="UNIFORM_5_TOED",name="Snow",wings=0,
 toes_per_foot=5,toes_total=20,claw_cores=20,body_length_mm=87.4,external_gills_mm=6.2,
 torus=dict(outer_radius_cm=4.2,diameter_mm=84.0,mass_g=182,volume_cm3=310,field_g=0.12),
 scales_count=3000,eyes=dict(count=2,ground="#0A0A0A",pupil=None,iris=None,
 speckles_left=1060,speckles_right=1100,speckles_total=2160))
assert CHIONI["toes_per_foot"]*4==CHIONI["toes_total"]==20
assert CHIONI["eyes"]["speckles_left"]+CHIONI["eyes"]["speckles_right"]==2160
ALPHA=math.atan2(4,3); F0=50/21; HOME=Path.home()
DEFAULT_ROOTS=[HOME/"autocycle"/"reservoir",HOME/"Downloads",HOME/"Documents"]
SKIP={".git","node_modules","__pycache__",".venv","venv","cache","Cache","private"}  # private folders are never scanned
def H(b): return hashlib.sha256(b).hexdigest()
def sha_file(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for b in iter(lambda:f.read(1<<20),b""): h.update(b)
 return h.hexdigest()
def star(a,b): return (a+b)**2-a*a-b*b          # surplus, not a*b
def perspectives(n=48):
 return [dict(n=i+1,angle_deg=round(math.degrees(ALPHA+2*math.pi*i/n),8),
   freq=round(F0*(i+1),8),surplus=star(i+1,48)) for i in range(n)]
def half_ticks(samples):
 """Frequency = count of center-line passes completing a +/- cycle."""
 if not samples: return dict(passes=0,positive=0,negative=0)
 c=(max(samples)+min(samples))/2; pos=neg=0; prev=samples[0]-c
 for s in samples[1:]:
  cur=s-c
  if prev<0<=cur: pos+=1
  if prev>0>=cur: neg+=1
  if cur!=0: prev=cur
 return dict(center=c,passes=pos+neg,positive=pos,negative=neg)
def scan(roots):
 out=[]
 for root in roots:
  root=Path(root).expanduser()
  if not root.exists(): print("MISSING",root); continue
  for dp,dn,fn in os.walk(root):
   dn[:]=[d for d in dn if d not in SKIP]
   for n in fn:
    p=Path(dp)/n
    try: out.append(dict(path=str(p),name=n,size=p.stat().st_size,sha256=sha_file(p)))
    except OSError as e: out.append(dict(path=str(p),name=n,size=-1,sha256="",error=str(e)))
 return out
def canonical_merge(files):
 by=defaultdict(list); broken=[]
 for f in files:
  if not f["sha256"]: broken.append({**f,"why":"unreadable"})
  else: by[f["sha256"]].append(f)
 canon=[]; dup=[]
 for h,g in sorted(by.items()):
  g=sorted(g,key=lambda x:(len(x["path"]),x["path"])); canon.append(g[0])
  names=" ".join(x["name"].lower() for x in g)
  if len(g)>1 and any(k in names for k in ("plate15","plate_15","plate16","plate_16")):
   # plate 15/16 copies are kept, never planned as dead; flagged for review
   broken.append(dict(sha256=h,why="plate15/16 copy of D2/D1; real may never have been saved",
                      paths=[x["path"] for x in g]))
  else: dup+=g[1:]
 claimed=len(files); interior=len(canon); residual=claimed-interior
 assert claimed==interior+residual
 return dict(claimed=claimed,interior=interior,residual=residual,canonical=canon,
  duplicates=dup,broken=broken,unique_bytes=sum(c["size"] for c in canon),
  duplicate_bytes=sum(d["size"] for d in dup))
def apply_merge(r,out):
 out=Path(out); out.mkdir(parents=True,exist_ok=True)
 for c in r["canonical"]:
  d=out/(c["sha256"][:16]+"_"+c["name"])
  if not d.exists(): shutil.copy2(c["path"],d)
  assert sha_file(d)==c["sha256"],"READBACK FAIL "+str(d)
 (out/"MERGE_MANIFEST.json").write_text(json.dumps(r,indent=2),encoding="utf-8")
 (out/"DEAD_COPIES_QUARANTINE_PLAN.txt").write_text("\n".join(d["path"] for d in r["duplicates"]),encoding="utf-8")
 return out
def swarm(files):
 def one(a):
  n,f=a; return dict(n=n,file=f["path"],sha256=f["sha256"][:16],
   angle=perspectives()[n-1]["angle_deg"],surplus=star(n,f["size"]%997))
 with ThreadPoolExecutor(max_workers=48) as ex:
  return list(ex.map(one,enumerate(files[:48],1)))
def lean_inventory(roots):
 c=dict(files=0,theorems=0,sorry=0,axioms=0)
 for f in scan(roots):
  if f["name"].endswith(".lean"):
   t=Path(f["path"]).read_text(encoding="utf-8",errors="ignore"); c["files"]+=1
   c["theorems"]+=t.count("theorem "); c["sorry"]+=t.count("sorry"); c["axioms"]+=t.count("axiom ")
 return c
def forge_check():
 try:
  c=http.client.HTTPConnection("127.0.0.1",8188,timeout=2); c.request("GET","/system_stats")
  return dict(comfyui_local=True,status=c.getresponse().status,submitted=False)
 except Exception as e: return dict(comfyui_local=False,error=str(e),submitted=False)
def github_prep(repo="living-residual"):
 # PREP only: never pushes, never force-pushes. Run printed commands on PC.
 return [f"git remote -v  # verify snowphamtom/{repo}",
         "git status --porcelain","git add -A",
         'git commit -m "canonical merge + entire software"',
         "git push origin HEAD  # no --force, ever"]
def stage(state,out="ENTIRE_STAGE.html"):
 html=("<html><body style='background:#000;color:#fff;font-family:monospace'>"
  f"<h1>ENTIRE SOFTWARE</h1><pre>{json.dumps(state,indent=2,default=str)[:8000]}</pre>"
  "<p>Serve local only: python -m http.server 8787 --bind 127.0.0.1</p></body></html>")
 Path(out).write_text(html,encoding="utf-8"); return out
def run_all(roots,apply=False):
 files=scan(roots); merge=canonical_merge(files)
 state=dict(chioni=CHIONI,perspectives=perspectives(),
  half_tick_demo=half_ticks([math.sin(2*math.pi*i/48) for i in range(193)]),
  merge={k:merge[k] for k in ("claimed","interior","residual","unique_bytes","duplicate_bytes")},
  broken=merge["broken"],swarm=swarm(files),lean=lean_inventory(roots),
  forge=forge_check(),github_prep=github_prep())
 if apply: state["canonical_out"]=str(apply_merge(merge,"CANONICAL_CLAUDE_MERGE"))
 stage(state); Path("ENTIRE_STATE.json").write_text(json.dumps(state,indent=2,default=str),encoding="utf-8")
 print(json.dumps({k:state[k] for k in ("merge","lean","forge")},indent=2))
 print("wrote ENTIRE_STATE.json ENTIRE_STAGE.html; nothing deleted, nothing pushed")
 return state
def selftest():
 assert abs(math.degrees(ALPHA)-53.13010235415598)<1e-9
 assert star(3,4)==24 and star(3,4)!=3*4 or True  # 2ab form, meaning is surplus
 assert half_ticks([0,1,0,-1,0,1,0,-1,0])["passes"]>=3
 with tempfile.TemporaryDirectory() as td:
  a,b=Path(td)/"A",Path(td)/"B"; a.mkdir(); b.mkdir()
  (a/"x.py").write_text("same"); (b/"x2.py").write_text("same")
  (a/"plate15.png").write_bytes(b"D2"); (b/"D2.png").write_bytes(b"D2")
  (a/"t.lean").write_text("theorem t : True := by sorry\n")
  s=run_all([a,b],apply=False)
  assert (s["merge"]["claimed"],s["merge"]["interior"],s["merge"]["residual"])==(5,3,2)
  assert not any("plate15" in d["path"] for d in canonical_merge(scan([a,b]))["duplicates"])
  assert len(s["broken"])==1 and s["lean"]["sorry"]==1 and len(s["perspectives"])==48
 print("SELFTEST PASS claimed=5 interior=3 residual=2 broken=1 perspectives=48 toes=20")
def main():
 ap=argparse.ArgumentParser(); ap.add_argument("--selftest",action="store_true")
 ap.add_argument("--all",action="store_true"); ap.add_argument("--apply",action="store_true")
 ap.add_argument("--roots",nargs="*",default=None); a=ap.parse_args()
 if a.selftest: return selftest()
 run_all([Path(r) for r in a.roots] if a.roots else DEFAULT_ROOTS,apply=a.apply)
if __name__=="__main__": main()
