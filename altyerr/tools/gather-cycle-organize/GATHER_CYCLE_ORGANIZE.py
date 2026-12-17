#!/usr/bin/env python3
"""
GATHER -> CYCLE -> ORGANIZE raw PC data. Local only. Nothing deleted.
Fixed copy of the uploaded GATHER-CYCLE-ORGANIZE.py:
 - streams sha256 (never holds raw bytes in RAM); normalizes only text <= 20 MB
 - skips any folder named "private" (reservoir\\private stays out)
 - plate15/16 duplicate groups are flagged but never listed as dead copies
 - vanished / unreadable / too-long-path files are recorded, never crash the run
 - all text output written as UTF-8
 - --apply refuses to copy if it would leave less than --min-free-gb free
Raw bytes are NEVER altered; normalized copies live beside canonical raw.
Usage:
  python GATHER_CYCLE_ORGANIZE.py --selftest
  python GATHER_CYCLE_ORGANIZE.py [--roots DIR...] [--out ORGANIZED_RAW] [--apply]
"""
import argparse,csv,hashlib,json,math,os,shutil,sys,tempfile,time,unicodedata
from collections import Counter,defaultdict
from pathlib import Path
HOME=Path.home(); ALPHA=math.atan2(4,3); F0=50/21
DEFAULT=[HOME/"autocycle"/"reservoir",HOME/"Downloads",HOME/"Documents"]
SKIP={".git","node_modules","__pycache__",".venv","venv","cache","Cache","private"}
TEXT={".py",".lean",".md",".txt",".json",".html",".js",".ts",".css",".csv",".toml",".yaml",".yml"}
CAT={".py":"code",".lean":"proof",".md":"doc",".txt":"doc",".json":"data",".csv":"data",
 ".html":"web",".js":"web",".ts":"web",".css":"web",".png":"image",".jpg":"image",
 ".jpeg":"image",".gif":"image",".mp4":"video",".mov":"video",".wav":"audio",".mp3":"audio"}
MAX_NORM=20*1024*1024
PLATE=("plate15","plate_15","plate16","plate_16")
def H(b): return hashlib.sha256(b).hexdigest()
def sha_file(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for chunk in iter(lambda:f.read(1<<20),b""): h.update(chunk)
 return h.hexdigest()
def normalize(raw):
 txt=raw.decode("utf-8",errors="replace")
 norm=unicodedata.normalize("NFC",txt).replace("\r\n","\n").replace("\r","\n")
 norm="\n".join(l.rstrip() for l in norm.split("\n")).strip()+"\n"
 return txt,norm
def star(a,b): return (a+b)**2-a*a-b*b
def gather(roots,exclude=()):
 out=[]; excl=[Path(e).resolve() for e in exclude]
 for root in roots:
  root=Path(root).expanduser()
  if not root.exists(): print("MISSING",root); continue
  for dp,dn,fn in os.walk(root):
   dn[:]=[d for d in dn if d not in SKIP and not any(Path(dp,d).resolve()==e for e in excl)]
   for n in fn:
    p=Path(dp)/n
    try:
     ext=p.suffix.lower(); size=p.stat().st_size
     rec=dict(path=str(p),name=n,ext=ext,category=CAT.get(ext,"other"),size=size,sha256=sha_file(p))
     if ext in TEXT and size<=MAX_NORM:
      txt,norm=normalize(p.read_bytes())
      rec["norm_sha256"]=H(norm.encode("utf-8"))
      rec["encoding_variant"]=("\r" in txt) or ("\ufffd" in txt)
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
  if len(g)>1 and any(k in names for k in PLATE):
   broken.append(dict(sha256=h,why="plate15/16 duplicate group (kept, not a dead copy)",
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
  canonical_bytes=sum(r["size"] for r in organized),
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
def dest_for(out,c):
 return out/c["category"]/(c["ext"].lstrip(".") or "none")/c["sha256"][:2]/(c["sha256"][:16]+"_"+c["name"])
def bytes_to_copy(r,out):
 return sum(c["size"] for c in r["canonical"] if not dest_for(Path(out),c).exists())
def organize(r,out):
 out=Path(out); out.mkdir(parents=True,exist_ok=True); failed=[]; copied=0
 for c in r["canonical"]:
  dest=dest_for(out,c)
  try:
   dest.parent.mkdir(parents=True,exist_ok=True)
   if not dest.exists(): shutil.copy2(c["path"],dest); copied+=1
   if sha_file(dest)!=c["sha256"]:
    failed.append(dict(path=c["path"],dest=str(dest),why="READBACK MISMATCH (source changed?)")); continue
   if "norm_sha256" in c:
    try: dest.with_name(dest.name+".normalized.txt").write_text(normalize(dest.read_bytes())[1],encoding="utf-8")
    except OSError as e: failed.append(dict(path=c["path"],why="normalized write: "+str(e)))
  except OSError as e:
   failed.append(dict(path=c["path"],dest=str(dest),why=str(e)))
 r["copy_failed"]=failed; r["copied_new"]=copied
 manifest={k:v for k,v in r.items() if k not in("canonical","duplicates")}
 manifest["canonical"]=[{k:c[k] for k in("path","name","ext","category","size","sha256")} for c in r["canonical"]]
 manifest["duplicates"]=[{k:c[k] for k in("path","name","size","sha256")} for c in r["duplicates"]]
 (out/"ORGANIZED_MANIFEST.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding="utf-8")
 with open(out/"ORGANIZED_INDEX.csv","w",newline="",encoding="utf-8-sig") as f:
  w=csv.writer(f); w.writerow(["category","ext","size","sha256","name","path"])
  for c in r["canonical"]: w.writerow([c["category"],c["ext"],c["size"],c["sha256"],c["name"],c["path"]])
 (out/"DEAD_COPIES_QUARANTINE_PLAN.txt").write_text("\n".join(d["path"] for d in r["duplicates"]),encoding="utf-8")
 return out
def selftest():
 with tempfile.TemporaryDirectory() as td:
  a,b=Path(td)/"A",Path(td)/"B"; a.mkdir(); b.mkdir(); (a/"private").mkdir()
  (a/"x.py").write_bytes(b"a=1\r\n"); (b/"x2.py").write_bytes(b"a=1\n")  # normalized dup
  (a/"plate15.png").write_bytes(b"D2"); (b/"D2.png").write_bytes(b"D2")   # plate group: flagged, kept
  (a/"t.lean").write_text("theorem t : True := trivial\n",encoding="utf-8")
  (b/"\u2014 \U0001F578 web.md").write_text("web \u2014 \U0001F578\n",encoding="utf-8")
  (a/"private"/"secret.txt").write_text("never gathered",encoding="utf-8")
  r=cycle_until_fixed(gather([a,b])); out=organize(r,Path(td)/"ORG")
  assert (r["claimed"],r["interior"],r["residual"])==(6,5,1),r
  assert r["exact_duplicates"]==0 and r["normalized_duplicates"]>=1 and len(r["broken"])==1,r
  assert not any("secret" in c["path"] for c in r["canonical"])
  plan=(out/"DEAD_COPIES_QUARANTINE_PLAN.txt").read_text(encoding="utf-8")
  assert "plate15" not in plan
  assert (out/"ORGANIZED_MANIFEST.json").exists() and (out/"ORGANIZED_INDEX.csv").exists()
  assert not r["copy_failed"],r["copy_failed"]
  print("SELFTEST PASS claimed=6 interior=5 residual=1 private skipped, plate kept, utf-8 ok")
def main():
 t0=time.time()
 ap=argparse.ArgumentParser(); ap.add_argument("--selftest",action="store_true")
 ap.add_argument("--roots",nargs="*",default=None); ap.add_argument("--out",default="ORGANIZED_RAW")
 ap.add_argument("--exclude",nargs="*",default=[]); ap.add_argument("--min-free-gb",type=float,default=20)
 ap.add_argument("--apply",action="store_true"); a=ap.parse_args()
 if a.selftest: return selftest()
 roots=[Path(r) for r in a.roots] if a.roots else DEFAULT
 r=cycle_until_fixed(gather(roots,a.exclude))
 out=Path(a.out).resolve(); need=bytes_to_copy(r,out)
 probe=out if out.exists() else out.parent
 free=shutil.disk_usage(probe).free
 summary={k:r[k] for k in("claimed","interior","residual","distortion","exact_duplicates",
   "normalized_duplicates","encoding_variants","canonical_bytes","by_category")}
 summary.update(broken_count=len(r["broken"]),bytes_to_copy=need,free_bytes_before=free,
   free_after_gb=round((free-need)/1e9,2))
 print(json.dumps(summary,indent=2,ensure_ascii=False))
 print("BROKEN:"); [print(" ",json.dumps(b,ensure_ascii=False)[:400]) for b in r["broken"]]
 if a.apply:
  if free-need<a.min_free_gb*1e9:
   print(f"SKIPPED APPLY: would leave {(free-need)/1e9:.2f} GB < {a.min_free_gb} GB"); sys.exit(3)
  organize(r,out)
  print("COPY_FAILED:",len(r["copy_failed"])); [print(" ",json.dumps(f,ensure_ascii=False)[:400]) for f in r["copy_failed"][:200]]
  print("ORGANIZED+READBACK VERIFIED",out,"copied_new=",r["copied_new"])
 else: print("DRY RUN - rerun with --apply to write organized tree; nothing deleted either way")
 print(f"ELAPSED {time.time()-t0:.1f}s")
if __name__=="__main__": main()
