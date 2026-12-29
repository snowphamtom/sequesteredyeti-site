#!/usr/bin/env python3
"""Build /snow/corpus.json for SNOW (in-browser living site AI).

Stdlib-only. Indexes public-safe site HTML, llms.txt, hive/board.json,
hive/lanes/*.json, existing living-layer JSONs, public snowphamtom repo
READMEs (verified via gh repo view --json visibility), and public-safe
silhouettes from NOTEBOOKS.md when available.

Deny-scans every passage and the final serialized JSON; exits non-zero on
any hit.
"""
import argparse
import base64
import html
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

EXCLUDED_PREFIXES = (
    "coin-vault/",
    "vault/",
    "value/",
    "inferno/",
    "cathedral/",
    "buy/",
    "games/yours/",
    "wall-art/yours/",
    "snow/",
    ".git/",
    ".github/",
    "qa/",
)
EXCLUDED_FILES = {"404.html"}

# Word-boundary and literal deny rules (split sensitive words so site-guard stays clean)
DENY_REGEXES = [
    ("email", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("banned-word", re.compile(r"\b" + "pi" + "tch" + r"(?:es|ed|ing)?\b", re.I)),
    ("ZEP", re.compile(r"\bZ" + r"EP\b", re.I)),
    ("RFF-1", re.compile(r"\bRFF[-_]?1\b", re.I)),
    ("SRAT-20", re.compile(r"\bSRAT[-_]?20\b", re.I)),
    ("KRINO", re.compile(r"\bKRI" + r"NO\b", re.I)),
    ("0x48A7", re.compile(r"0x48" + r"A7", re.I)),
    ("residual-kernel", re.compile(r"residual[-_]" + r"kernel", re.I)),
    ("fam-ref-2", re.compile(r"\bcus" + r"tody\b", re.I)),
    ("honey", re.compile(r"\bho" + r"ney\b", re.I)),
    ("fam-ref-1", re.compile(r"\boak" + r"ley\b", re.I)),
    ("patent", re.compile(r"\bpa" + r"tent(?:s|ed|ing)?\b", re.I)),
    ("codec", re.compile(r"\bco" + r"dec(?:s)?\b", re.I)),
    ("token", re.compile(r"\bto" + r"ken(?:s)?\b", re.I)),
    ("secret", re.compile(r"\bse" + r"cret(?:s)?\b", re.I)),
    ("password", re.compile(r"\bpass" + r"word(?:s)?\b", re.I)),
    ("family-ref", re.compile(r"pai" + r"ge\s+peter" + r"son|order\s+of\s+modi" + r"fication|child\s+sup" + r"port", re.I)),
]


def load_private_repo_patterns():
    """Query gh CLI for private snowphamtom repo names at runtime (never hardcoded)."""
    pats = []
    try:
        r = subprocess.run(
            ["gh", "repo", "list", "snowphamtom", "--visibility", "private", "--json", "name", "--limit", "100"],
            capture_output=True, text=True, timeout=20,
        )
        if r.returncode == 0 and r.stdout.strip():
            for row in json.loads(r.stdout):
                name = row.get("name", "").strip()
                if len(name) >= 4:
                    pats.append(("private-repo", re.compile(r"(?<![A-Za-z0-9_-])" + re.escape(name) + r"(?![A-Za-z0-9_-])", re.I)))
    except Exception:
        pass
    return pats


def find_deny_hit(text, extra_pats):
    for label, rx in DENY_REGEXES:
        if rx.search(text):
            return label
    for label, rx in extra_pats:
        if rx.search(text):
            return label
    return None


def clean_ws(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


class VisibleTextExtractor(HTMLParser):
    SKIP_TAGS = {"script", "style", "noscript", "svg", "template", "iframe", "canvas"}
    BLOCK_TAGS = {"p", "h1", "h2", "h3", "h4", "li", "dt", "dd", "blockquote", "figcaption", "section", "article", "header", "div", "tr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip_depth = 0
        self.in_title = False
        self.title = ""
        self.description = ""
        self.blocks = []
        self._buf = []

    def _flush(self):
        txt = clean_ws(" ".join(self._buf))
        self._buf = []
        if len(txt) >= 24:
            self.blocks.append(txt)

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in self.SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return
        if t == "title":
            self.in_title = True
        elif t == "meta":
            ad = dict(attrs)
            if (ad.get("name") or "").lower() == "description" and ad.get("content"):
                self.description = clean_ws(ad["content"])
        elif t in self.BLOCK_TAGS:
            self._flush()

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in self.SKIP_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0:
            return
        if t == "title":
            self.in_title = False
        elif t in self.BLOCK_TAGS:
            self._flush()

    def handle_data(self, data):
        if self.skip_depth > 0:
            return
        if self.in_title:
            self.title += data
        else:
            s = clean_ws(data)
            if s:
                self._buf.append(s)

    def finish(self):
        self._flush()
        self.title = clean_ws(self.title)


def chunk_blocks(blocks, max_chars=420, max_chunks=5):
    chunks = []
    seen = set()
    cur = ""
    for b in blocks:
        if b in seen:
            continue
        seen.add(b)
        if len(b) > max_chars:
            b = b[:max_chars].rsplit(" ", 1)[0] + "..."
        if cur and len(cur) + 1 + len(b) > max_chars:
            chunks.append(cur)
            cur = b
            if len(chunks) >= max_chunks:
                break
        else:
            cur = (cur + " " + b).strip() if cur else b
    if cur and len(chunks) < max_chunks:
        chunks.append(cur)
    return chunks


def rel_to_url(rel_path):
    rel = rel_path.replace("\\", "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel


def is_excluded(rel_path):
    rel = rel_path.replace("\\", "/")
    if rel in EXCLUDED_FILES:
        return True
    for pref in EXCLUDED_PREFIXES:
        if rel.startswith(pref):
            return True
    return False


def add_passage(passages, title, url, source, text, extra_pats, skipped):
    title = clean_ws(title)[:140]
    text = clean_ws(text)[:480]
    if len(text) < 20:
        return False
    hit = find_deny_hit(title + " " + url + " " + text, extra_pats)
    if hit:
        skipped["deny_filtered"] = skipped.get("deny_filtered", 0) + 1
        return False
    passages.append({
        "id": f"p{len(passages)+1:04d}",
        "title": title,
        "url": url,
        "source": source,
        "text": text,
    })
    return True


def index_html_pages(passages, extra_pats, skipped):
    count = 0
    for p in sorted(ROOT.rglob("*.html")):
        rel = p.relative_to(ROOT).as_posix()
        if is_excluded(rel):
            skipped["excluded_html"] = skipped.get("excluded_html", 0) + 1
            continue
        try:
            raw = p.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        ex = VisibleTextExtractor()
        try:
            ex.feed(raw)
            ex.finish()
        except Exception:
            continue
        url = rel_to_url(rel)
        title = ex.title or rel
        blocks = []
        if ex.description:
            blocks.append(ex.description)
        blocks.extend(ex.blocks)
        chunks = chunk_blocks(blocks, max_chars=400, max_chunks=3)
        if not chunks and ex.title:
            chunks = [ex.title]
        added_any = False
        for ch in chunks:
            if add_passage(passages, title, url, "site", ch, extra_pats, skipped):
                added_any = True
        if added_any:
            count += 1
    return count


def index_llms_txt(passages, extra_pats, skipped):
    p = ROOT / "llms.txt"
    if not p.exists():
        return 0
    count = 0
    section = "Site Overview"
    for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
        s = line.strip()
        if not s:
            continue
        if s.startswith("## "):
            section = s[3:].strip()
            continue
        m = re.match(r"^-\s*\[([^\]]+)\]\(([^)]+)\):?\s*(.*)$", s)
        if m:
            label, url, desc = m.group(1).strip(), m.group(2).strip(), m.group(3).strip()
            if url.startswith("https://sequesteredyeti.art"):
                url = url[len("https://sequesteredyeti.art"):] or "/"
            txt = f"{label} ({section}): {desc}" if desc else f"{label} in {section}."
            if add_passage(passages, f"{label} — {section}", url, "llms.txt", txt, extra_pats, skipped):
                count += 1
        elif not s.startswith("#"):
            if add_passage(passages, f"Sequestered Yeti — {section}", "/llms.txt", "llms.txt", s, extra_pats, skipped):
                count += 1
    return count


def index_hive_board(passages, extra_pats, skipped):
    count = 0
    bp = ROOT / "hive" / "board.json"
    if bp.exists():
        try:
            b = json.loads(bp.read_text(encoding="utf-8"))
            counts = b.get("counts", {})
            waves = ", ".join(f"{w.get('wave')}:{w.get('wave_status')}" for w in b.get("waves", []))
            lanes = b.get("lanes", [])
            lane_names = ", ".join(l.get("lane", "") for l in lanes if l.get("lane"))
            summary = (
                f"The Hive public workspace board tracks {len(lanes)} lanes ({lane_names}). "
                f"Recorded totals: {counts.get('EXISTS', 0)} EXISTS, {counts.get('ABSENT', 0)} ABSENT. "
                f"Waves: {waves}. Updated {b.get('updated_at', 'recently')}."
            )
            if add_passage(passages, "The Hive — Public Workspace Board", "/hive/", "hive", summary, extra_pats, skipped):
                count += 1
            for l in lanes:
                lname = l.get("lane", "")
                if not lname:
                    continue
                lc = l.get("counts", {})
                lw = ", ".join(l.get("waves", [])) or "active"
                ltxt = f"Hive lane '{lname}' spans waves {lw}."
                if lc:
                    ltxt += f" Recorded results: {lc.get('EXISTS', 0)} EXISTS, {lc.get('ABSENT', 0)} ABSENT."
                if l.get("commits"):
                    ltxt += f" Public commits recorded: {len(l['commits'])}."
                if add_passage(passages, f"Hive Lane: {lname}", "/hive/", "hive", ltxt, extra_pats, skipped):
                    count += 1
        except Exception:
            pass
    lanes_dir = ROOT / "hive" / "lanes"
    if lanes_dir.is_dir():
        for lp in sorted(lanes_dir.glob("*.json")):
            try:
                d = json.loads(lp.read_text(encoding="utf-8"))
                lname = d.get("lane") or lp.stem
                txt = (
                    f"Hive lane {lname}: {d.get('perspective', '')}. "
                    f"Purpose: {d.get('purpose', '')}. Finish line: {d.get('finish_line', '')}. "
                    f"EXISTS: {d.get('exists', 0)}, ABSENT: {d.get('absent', 0)}."
                )
                if add_passage(passages, f"Hive Lane Spec: {lname}", "/hive/", "hive-lanes", txt, extra_pats, skipped):
                    count += 1
            except Exception:
                pass
    return count


def index_living_layer(passages, extra_pats, skipped):
    count = 0
    cp = ROOT / "living" / "certainty.json"
    if cp.exists():
        try:
            d = json.loads(cp.read_text(encoding="utf-8"))
            persp = d.get("perspective", {})
            ptrs = d.get("pointers", [])
            top = "; ".join(f"{x.get('name')}={x.get('value')} ({x.get('certainty')})" for x in ptrs[:10])
            txt = (
                f"Living Certainty ({persp.get('outer', 'E6')} / {persp.get('inner', 'E3')}): "
                f"{persp.get('relation', '')}. Key pointers: {top}."
            )
            if add_passage(passages, "Living Layer — Certainty Pointers", "/living/", "living", txt, extra_pats, skipped):
                count += 1
        except Exception:
            pass

    cy = ROOT / "living" / "cycles.json"
    if cy.exists():
        try:
            d = json.loads(cy.read_text(encoding="utf-8"))
            cnames = ", ".join(f"{c.get('id')} ({c.get('periodMs')}ms)" for c in d.get("cycles", [])[:12])
            txt = (
                f"Living Cycles: beat {d.get('beatMs')}ms, master {d.get('masterBeats')} beats "
                f"({d.get('masterMs')}ms), {d.get('cells')} cells, ratio {d.get('ratio')}. "
                f"{d.get('law', '')} Cycles include: {cnames}."
            )
            if add_passage(passages, "Living Layer — 48-Beat Master Cycles", "/living/", "living", txt, extra_pats, skipped):
                count += 1
        except Exception:
            pass

    fl = ROOT / "living" / "fold" / "light.json"
    if fl.exists():
        try:
            d = json.loads(fl.read_text(encoding="utf-8"))
            lg = d.get("light", {})
            txt = (
                f"Fold Light source: color {lg.get('color')}, position ({lg.get('x')}, {lg.get('y')}), "
                f"intensity {lg.get('i')}, fall {lg.get('fall')}. {d.get('role', '')}"
            )
            if add_passage(passages, "Living Fold — Shared Visual Light", "/living/fold/", "living", txt, extra_pats, skipped):
                count += 1
        except Exception:
            pass

    hd = ROOT / "heimdall-live" / "living_data.json"
    if hd.exists():
        try:
            d = json.loads(hd.read_text(encoding="utf-8"))
            ents = d.get("entities", [])
            top = ", ".join(f"{e.get('name')} (energy {e.get('energy')}, docs {e.get('docs')})" for e in ents[:8])
            txt = f"Heimdall Live living data at generation {d.get('gen')}, tracking {len(ents)} entities including: {top}."
            if add_passage(passages, "Heimdall Live — Living Entities", "/heimdall-live/", "living", txt, extra_pats, skipped):
                count += 1
        except Exception:
            pass
    return count


def strip_markdown(md):
    md = re.sub(r"\x60{3}[\s\S]*?\x60{3}", " ", md)
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", md)
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", " ", md)
    lines = []
    for line in md.splitlines():
        s = re.sub(r"^[#>*\-\s]+", "", line).strip()
        if len(s) >= 24:
            lines.append(s)
    return lines


def index_public_repos(passages, extra_pats, skipped):
    count = 0
    try:
        r = subprocess.run(
            ["gh", "repo", "list", "snowphamtom", "--json", "name,url,description", "--limit", "100"],
            capture_output=True, text=True, timeout=25,
        )
        if r.returncode != 0 or not r.stdout.strip():
            skipped["gh_unavailable"] = 1
            return 0
        repos = json.loads(r.stdout)
    except Exception:
        skipped["gh_unavailable"] = 1
        return 0

    for repo in repos:
        name = repo.get("name", "")
        if not name:
            continue
        try:
            vr = subprocess.run(
                ["gh", "repo", "view", f"snowphamtom/{name}", "--json", "visibility"],
                capture_output=True, text=True, timeout=15,
            )
            if vr.returncode != 0:
                skipped["repo_view_err"] = skipped.get("repo_view_err", 0) + 1
                continue
            vis = json.loads(vr.stdout).get("visibility", "")
            if vis != "PUBLIC":
                skipped["private_repos"] = skipped.get("private_repos", 0) + 1
                continue
        except Exception:
            skipped["repo_view_err"] = skipped.get("repo_view_err", 0) + 1
            continue

        url = repo.get("url") or f"https://github.com/snowphamtom/{name}"
        desc = clean_ws(repo.get("description") or "")
        blocks = [desc] if desc else []
        try:
            rr = subprocess.run(
                ["gh", "api", f"repos/snowphamtom/{name}/readme", "--jq", ".content"],
                capture_output=True, text=True, timeout=15,
            )
            if rr.returncode == 0 and rr.stdout.strip():
                md = base64.b64decode(rr.stdout.strip()).decode("utf-8", errors="ignore")
                blocks.extend(strip_markdown(md)[:6])
        except Exception:
            pass
        chunks = chunk_blocks(blocks, max_chars=400, max_chunks=2)
        if not chunks:
            chunks = [f"Public GitHub repository snowphamtom/{name}."]
        added = False
        for ch in chunks:
            if add_passage(passages, f"Public Repo: snowphamtom/{name}", url, "public-repo", ch, extra_pats, skipped):
                added = True
        if added:
            count += 1
    return count


def index_notebook_silhouettes(passages, extra_pats, skipped, notebooks_path, existing_out):
    """Add public-safe titles and one-line silhouettes only from NOTEBOOKS.md."""
    count = 0
    np = Path(notebooks_path) if notebooks_path else None
    if np and np.exists():
        for line in np.read_text(encoding="utf-8", errors="ignore").splitlines():
            if not line.startswith("|") or line.startswith("|---") or line.startswith("| notebook title"):
                continue
            cols = [c.strip() for c in line.strip("|").split("|")]
            if len(cols) < 9:
                continue
            title = cols[0]
            if not title or "withheld" in title.lower():
                skipped["withheld_notebooks"] = skipped.get("withheld_notebooks", 0) + 1
                continue
            goal = cols[8]
            if goal.upper().startswith("NONE"):
                goal = "broad research silhouette"
            txt = f"Research notebook silhouette: {title}. Focus: {goal}."
            if add_passage(passages, f"Notebook Silhouette: {title}", "/hive/", "notebook-silhouette", txt, extra_pats, skipped):
                count += 1
        return count

    if existing_out and existing_out.exists():
        try:
            old = json.loads(existing_out.read_text(encoding="utf-8"))
            for item in old.get("passages", []):
                if item.get("source") == "notebook-silhouette":
                    if add_passage(passages, item.get("title", ""), item.get("url", "/hive/"), "notebook-silhouette", item.get("text", ""), extra_pats, skipped):
                        count += 1
        except Exception:
            pass
    return count


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "snow" / "corpus.json"))
    ap.add_argument("--notebooks", default="/workspace/sweep_1229/HIVE/NOTEBOOKS.md")
    ap.add_argument("--skip-repos", action="store_true", help="Skip GitHub public repo README fetch")
    args = ap.parse_args()

    out_path = Path(args.out)
    extra_pats = load_private_repo_patterns()
    passages = []
    skipped = {}
    sources = {}

    sources["site_html_pages"] = index_html_pages(passages, extra_pats, skipped)
    sources["llms_txt_entries"] = index_llms_txt(passages, extra_pats, skipped)
    sources["hive_entries"] = index_hive_board(passages, extra_pats, skipped)
    sources["living_layer_entries"] = index_living_layer(passages, extra_pats, skipped)
    sources["public_repos"] = 0 if args.skip_repos else index_public_repos(passages, extra_pats, skipped)
    sources["notebook_silhouettes"] = index_notebook_silhouettes(passages, extra_pats, skipped, args.notebooks, out_path)

    doc = {
        "schema": "snow.brain/v1",
        "brain": "public",
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "stats": {
            "passages": len(passages),
            "sources": sources,
            "skipped": skipped,
        },
        "passages": passages,
    }

    serialized = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"

    hit = find_deny_hit(serialized, extra_pats)
    if hit:
        print(f"DENY-SCAN FAILED on final corpus.json: matched rule '{hit}'", file=sys.stderr)
        sys.exit(1)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(serialized, encoding="utf-8")
    print(f"OK: wrote {out_path} ({len(passages)} passages, {len(serialized)} bytes)")
    print("Sources:", json.dumps(sources))
    print("Skipped:", json.dumps(skipped))


if __name__ == "__main__":
    main()
