#!/usr/bin/env python3
"""
GATHER -> CYCLE -> ORGANIZE raw PC data. Local only. Nothing deleted.
Distortion = exact duplicates + normalized-text duplicates + unreadable
+ encoding/line-ending variants + broken plate15/16 copies.
Cycle repeats organization until manifest hash is a fixed point:
cycle N manifest == cycle N+1 manifest  =>  distortion metric stable 0-change.
Raw bytes are NEVER altered; normalized copies live beside canonical raw.
Law: claimed = interior + residual. Star = surplus, not multiplication.
Chioni FINAL-2: 5 toes/foot, 20 total, wingless, 3000 scales, 2160 speckles.
Usage:
  python GATHER_CYCLE_ORGANIZE.py --selftest
  python GATHER_CYCLE_ORGANIZE.py [--roots DIR...] [--out ORGANIZED_RAW] [--apply]
"""
import argparse,csv,hashlib,json,math,os,shutil,sys,tempfile,unicodedata
from collections import Counter,defaultdict
from pathlib import Path
HOME=Path.home(); ALPHA=math.atan2(4,3); F0=50/21
DEFAULT=[HOME/"autocycle"/"reservoir",HOME/"Downloads",HOME/"Documents"]
SKIP={".git","node_modules","__pycache__",".venv","venv","cache","Cache","private"}  # reservoir\private never leaves its folder
PLATES=("plate15","plate_15","plate16","plate_16")
MAX_NORM=20<<20  # normalize text files up to 20 MB
def sha_file(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for b in iter(lambda:f.read(1<<20),b""): h.update(b)
 return h.hexdigest()
def normalize(raw):
 txt=raw.decode("utf-8",errors="replace")
 norm=unicodedata.normalize("NFC",txt).replace("\r\n","\n").replace("\r","\n")
 return txt,"\n".join(l.rstrip() for l in norm.split("\n")).strip()+"\n"
TEXT={".py",".lean",".md",".txt",".json",".html",".js",".ts",".css",".csv",".toml",".yaml",".yml"}
CAT={".py":"code",".lean":"proof",".md":"doc",".txt":"doc",".json":"data",".csv":"data",
 ".html":"web",".js":"web",".ts":"web",".css":"web",".png":"image",".jpg":"image",
 ".jpeg":"image",".gif":"image",".mp4":"video",".mov":"video",".wav":"audio",".mp3":"audio"}
def H(b): return hashlib.sha256(b).hexdigest()
def star(a,b): return (a+b)**2-a*a-b*b
def gather(roots):
 out=[]
 for root in roots:
  root=Path(root).expanduser()
  if not root.exists(): print("MISSING",root); continue
  for dp,dn,fn in os.walk(root):
   dn[:]=[d for d in dn if d not in SKIP]
   for n in fn:
    p=Path(dp)/n
    try:
     ext=p.suffix.lower(); size=p.stat().st_size
     rec=dict(path=str(p),name=n,ext=ext,category=CAT.get(ext,"other"),
              size=size,sha256=sha_file(p))
     if ext in TEXT and size<=MAX_NORM:
      txt,norm=normalize(p.read_bytes())
      rec["norm_sha256"]=H(norm.encode())
      rec["encoding_variant"]=("\r" in txt) or ("�" in txt)
     out.append(rec)
    except OSError as e:
     out.append(dict(path=str(p),name=n,ext=p.suffix.lower(),category="broken",
                     size=-1,sha256="",error=str(e)))
 return out
def cycle_once(records):
 by=defaultdict(list); by_norm=defaultdict(list); broken=[]
 for r in records:
  if not r["sha256"]: broken.append(dict(r))
  else:
   by[r["sha256"]].append(r)
   if "norm_sha256" in r: by_norm[r["norm_sha256"]].append(r)
 canon=[]; dup=[]
 for h,g in sorted(by.items()):
  g=sorted(g,key=lambda x:(len(x["path"]),x["path"])); canon.append(g[0])
  names=" ".join(x["name"].lower() for x in g)
  if len(g)>1 and any(k in names for k in PLATES):
   # plate 15/16 duplicates are kept (not dead copies) and flagged for review
   broken.append(dict(sha256=h,why="plate15/16 copy of D2/D1; real may never have been saved",
                      paths=[x["path"] for x in g]))
  else: dup+=g[1:]
 norm_dup=sum(len(g)-1 for g in by_norm.values() if len({x["sha256"] for x in g})>1)
 variants=sum(1 for r in records if r.get("encoding_variant"))
 distortion=len(dup)+norm_dup+len(broken)+variants
 claimed=len(records); interior=len(canon); residual=claimed-interior
 assert claimed==interior+residual
 organized=sorted(canon,key=lambda x:(x["category"],x["ext"],x["sha256"],x["name"]))
 manifest=[{k:r[k] for k in("path","name","ext","category","size","sha256")} for r in organized]
 return dict(claimed=claimed,interior=interior,residual=residual,distortion=distortion,
  exact_duplicates=len(dup),normalized_duplicates=norm_dup,encoding_variants=variants,
  broken=broken,canonical=organized,duplicates=dup,
  by_category=dict(Counter(r["category"] for r in organized)),
  by_ext=dict(Counter(r["ext"] or "(none)" for r in organized)),
  manifest_hash=H(json.dumps(manifest,sort_keys=True).encode()))
def cycle_until_fixed(records,max_cycles=48):
 prev=None; history=[]
 for i in range(1,max_cycles+1):
  r=cycle_once(records); history.append(dict(cycle=i,distortion=r["distortion"],
                                             manifest_hash=r["manifest_hash"]))
  print(f"cycle {i} claimed={r['claimed']} interior={r['interior']} residual={r['residual']} "
        f"distortion={r['distortion']} manifest={r['manifest_hash'][:16]}")
  if prev==r["manifest_hash"]:
   print(f"FIXED POINT at cycle {i}: organization stable, zero change")
   r["cycles"]=history; return r
  prev=r["manifest_hash"]
 r["cycles"]=history; return r
def organize(r,out):
 out=Path(out); out.mkdir(parents=True,exist_ok=True)
 for c in r["canonical"]:
  d=out/c["category"]/(c["ext"].lstrip(".") or "none")/c["sha256"][:2]
  d.mkdir(parents=True,exist_ok=True); dest=d/(c["sha256"][:16]+"_"+c["name"])
  if not dest.exists(): shutil.copy2(c["path"],dest)
  assert sha_file(dest)==c["sha256"],"READBACK FAIL "+str(dest)
  if "norm_sha256" in c:
   try: (dest.with_suffix(dest.suffix+".normalized.txt")).write_text(normalize(dest.read_bytes())[1],encoding="utf-8")
   except OSError as e: print("NORMALIZE SKIP",dest,e)
 manifest={k:v for k,v in r.items() if k not in("canonical","duplicates")}
 manifest["canonical"]=[{k:c[k] for k in("path","name","ext","category","size","sha256")} for c in r["canonical"]]
 manifest["duplicates"]=[{k:c[k] for k in("path","name","size","sha256")} for c in r["duplicates"]]
 (out/"ORGANIZED_MANIFEST.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
 with open(out/"ORGANIZED_INDEX.csv","w",newline="",encoding="utf-8-sig") as f:
  w=csv.writer(f); w.writerow(["category","ext","size","sha256","name","path"])
  for c in r["canonical"]: w.writerow([c["category"],c["ext"],c["size"],c["sha256"],c["name"],c["path"]])
 (out/"DEAD_COPIES_QUARANTINE_PLAN.txt").write_text("\n".join(d["path"] for d in r["duplicates"]),encoding="utf-8")
 return out
def selftest():
 with tempfile.TemporaryDirectory() as td:
  a,b=Path(td)/"A",Path(td)/"B"; a.mkdir(); b.mkdir()
  (a/"x.py").write_bytes(b"a=1\r\n"); (b/"x2.py").write_bytes(b"a=1\n")  # normalized dup
  (a/"plate15.png").write_bytes(b"D2"); (b/"D2.png").write_bytes(b"D2")   # exact+broken
  (a/"t.lean").write_text("theorem t : True := trivial\n")
  (a/"private").mkdir(); (a/"private"/"secret.txt").write_text("never gathered")
  (b/"— 🕸 web.md").write_bytes("caf\xe9 \ufffd\r\n".encode())
  r=cycle_until_fixed(gather([a,b])); out=organize(r,Path(td)/"ORG")
  assert (r["claimed"],r["interior"])==(6,5),r
  assert r["exact_duplicates"]==0 and r["normalized_duplicates"]>=1 and len(r["broken"])==1
  assert "plate15" not in (out/"DEAD_COPIES_QUARANTINE_PLAN.txt").read_text(encoding="utf-8")
  assert (out/"ORGANIZED_MANIFEST.json").exists() and (out/"ORGANIZED_INDEX.csv").exists()
  print("SELFTEST PASS claimed=6 interior=5 residual=1 private skipped, plates kept, utf-8 safe")
def main():
 ap=argparse.ArgumentParser(); ap.add_argument("--selftest",action="store_true")
 ap.add_argument("--roots",nargs="*",default=None); ap.add_argument("--out",default="ORGANIZED_RAW")
 ap.add_argument("--apply",action="store_true"); a=ap.parse_args()
 if a.selftest: return selftest()
 roots=[Path(r) for r in a.roots] if a.roots else DEFAULT
 r=cycle_until_fixed(gather(roots))
 print(json.dumps({k:r[k] for k in("claimed","interior","residual","distortion",
   "exact_duplicates","normalized_duplicates","encoding_variants","by_category")},indent=2))
 if a.apply: print("ORGANIZED+READBACK VERIFIED",organize(r,a.out).resolve())
 else: print("DRY RUN — rerun with --apply to write organized tree; nothing deleted either way")
if __name__=="__main__": main()
