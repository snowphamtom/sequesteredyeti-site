"""The queen of the visual hive: gathers what the cells saw, keeps one record, and makes the repairs that are safe for a machine.

    python3 hive/queen.py DIR        DIR holds cell-*.json and cards/

hive/state.json keeps the last look at every page. Four repairs, each with its own mark, so none is made twice:
a page with no picture for when its link is shared gets one, made from the page itself; a page wider than a phone is folded to fit;
a page its maker writes again is dressed again in the one look (hive/dress.py); a page with no way out gets a small arrow home in a corner that both screens showed empty. Everything else a judge finds is written down and left for a person or a Claude session: a machine does not restyle Taylor's work by guess.
"""
import datetime, html, json, re, subprocess, sys
from pathlib import Path
root, seen = Path(__file__).parent.parent, Path(sys.argv[1]); book = root / "hive/state.json"; site = "https://sequesteredyeti.art"
state = json.loads(book.read_text()) if book.exists() else {"pages": {}}; now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
GENERATED = ("/app/", "/organism/", "/djinn/", "/record/", "/inferno/")      # written over by their own makers
CHILD = ("/chameleon-pavilion/", "/games/sound-garden/", "/sound-garden/", "/alphabet-garden/")      # small hands: nothing here may lead away by accident
FOLD = "<style>/* hive-fold */@media(max-width:760px){html,body{max-width:100%}body{overflow-wrap:anywhere}main{max-width:100%;box-sizing:border-box}main,section,article,div,p,li{min-width:0}table{display:block;max-width:100%;overflow-x:auto}td,th{min-width:6ch;overflow-wrap:break-word!important;word-break:normal!important}pre{max-width:100%;overflow-x:auto}img,video,svg,canvas{max-width:100%}}</style>\n"
made = {"share pictures": 0, "folded to fit a phone": 0, "ways home": 0}
def put(page, before, add):
    s = page.read_text(encoding="utf-8"); at = s.rfind(before)
    if at < 0 or add in s: return False
    page.write_text(s[:at] + add + s[at:], encoding="utf-8", newline="\n"); return True
for f in sorted(seen.rglob("cell-*.json")):
    for r in json.loads(f.read_text()):
        at, page = r["at"], root / r["at"].strip("/") / "index.html"
        if not page.exists(): continue
        shot = next(iter(seen.rglob(f"cards/{re.sub(r'[^0-9A-Za-z_]+', '-', at).strip('-') or 'home'}.computer.jpg")), None)
        if not r["card"] and not r["hidden"] and shot and r.get("shades", 0) >= 40 and not at.startswith(GENERATED):
            s = page.read_text(encoding="utf-8"); name = shot.name.replace(".computer", "")
            title = html.unescape((re.search(r"<title>([^<]*)</title>", s, re.I) or [0, ""])[1]).strip()
            if s.count("</head>") == 1 and title:
                (root / "hive/cards").mkdir(exist_ok=True); (root / "hive/cards" / name).write_bytes(shot.read_bytes())
                tags = "" if 'property="og:title"' in s else f'<meta property="og:title" content="{html.escape(title)}">'
                tags += f'<meta property="og:image" content="{site}/hive/cards/{name}">' + ("" if 'name="twitter:card"' in s else '<meta name="twitter:card" content="summary_large_image">')
                page.write_text(s.replace("</head>", tags + "</head>"), encoding="utf-8", newline="\n"); made["share pictures"] += 1
        if "Frame" in r["wrong"] and "/* hive-fold */" not in page.read_text(encoding="utf-8") and put(page, "</head>", FOLD): made["folded to fit a phone"] += 1
        if "no way out" in r["wrong"].get("Door", {}) and r.get("free") and not r["hidden"] and at not in CHILD and "hive-home" not in page.read_text(encoding="utf-8"):
            y, x = r["free"][0].split()
            home = f'<a id="hive-home" href="/" aria-label="Sequestered Yeti, home" style="position:fixed;z-index:2147483000;{y}:max(10px,env(safe-area-inset-{y}));{x}:max(10px,env(safe-area-inset-{x}));width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:#07080db3;color:#e8c87e;border:1px solid #c9a45c80;font:20px/1 system-ui,sans-serif;text-decoration:none">←</a>'
            if put(page, "</body>", home): made["ways home"] += 1
        state["pages"][at] = {"looked": now, **({"heavy": r["note"]} if r.get("heavy") else {}), **({"wrong": r["wrong"]} if r["wrong"] else {})}
state["pages"] = {k: v for k, v in sorted(state["pages"].items()) if (root / k.strip("/") / "index.html").exists()}
judges = {}
for v in state["pages"].values():
    for j in v.get("wrong", {}): judges[j] = judges.get(j, 0) + 1
state = {"at": now, "pages_looked_at": len(state["pages"]), "pages_each_judge_would_change": judges, "pages": state["pages"]}
subprocess.run([sys.executable, str(root / "hive/dress.py")], check=True, stdout=sys.stderr)      # a page its maker wrote again gets the site's one look back
book.write_text(json.dumps(state, indent=1, ensure_ascii=False) + "\n")
print(f"{len(state['pages'])} pages known, {', '.join(f'{n} {k}' for k, n in made.items())}; still to change: {judges}")
for k, v in state["pages"].items():
    if v["looked"] == now and v.get("wrong"): print(f"- {k} " + "; ".join(f"{j}: {t} ({', '.join(o)})" for j, l in v["wrong"].items() for t, o in l.items()))
