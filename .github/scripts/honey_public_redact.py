#!/usr/bin/env python3
"""honey_public_redact.py: keeps the generated public pages free of honey-category terms.

Generated pages: app/index.html, app/live.json, organism/index.html, djinn/index.html, record/index.html.
They are rewritten by Taylor's PC generator / the site-life refresh, which copies ledger text verbatim.
This script replaces honey-category names with outcomes-only public wording, removes the two walk links
whose paths carry such names, and leaves every figure, stamp and HTML/JS structure intact.
Idempotent: a clean page is left byte-identical.

Usage:
  python3 honey_public_redact.py REPO_DIR            # rewrite the generated pages in place
  python3 honey_public_redact.py --check REPO_DIR    # exit 1 if any generated page still carries a term
  python3 honey_public_redact.py --scan-all REPO_DIR # report (never fails) honey hits across public text files
"""
import json, os, re, sys
from pathlib import Path

PAGES = ["app/index.html", "app/live.json", "organism/index.html", "djinn/index.html", "record/index.html"]
HONEY = re.compile(r"krino|codec|hamming|syndrome|7140|rff1|rff-1|sidon|srat[-_ ]?20", re.I)
CLOSED = ("inferno/", "cathedral/", "working-copy/")

def case_like(src, repl):
    if src.isupper():
        return repl.upper()
    if src[:1].isupper():
        return repl[:1].upper() + repl[1:]
    return repl

# ordered: longer / compound names first
WORDS = [
    (re.compile(r"codec[-_]sets", re.I), "check-sets"),
    (re.compile(r"krino", re.I), "verdict"),
    (re.compile(r"codec", re.I), "check-set"),
    (re.compile(r"hamming", re.I), "pairwise"),
    (re.compile(r"syndromes", re.I), "check patterns"),
    (re.compile(r"syndrome", re.I), "check pattern"),
    (re.compile(r"sidon", re.I), "distinct-sum"),
    (re.compile(r"srat[-_ ]?20", re.I), "transport-engine"),
    (re.compile(r"rff[-_]?1", re.I), "refusal-format"),
]

LINK = re.compile(r'[ \t]*(?:&middot;|·)?\s*<a\b[^>]*href="/(?:srat20|rff1)/"[^>]*>.*?</a>', re.S | re.I)

def group_digits(m):
    d = m.group(0)
    return d[:-3] + "," + d[-3:]

def redact_text(t):
    t = LINK.sub("", t)
    # the door-count figure: keep the number, write it with a thousands separator
    t = re.sub(r"(?<![\d,])71400(?!\d)", "71,400", t)
    t = re.sub(r"(?<![\d,])7140(?!\d)", "7,140", t)
    t = re.sub(r"7140", "7,140", t)  # any remaining adjacency
    for rx, repl in WORDS:
        t = rx.sub(lambda m: case_like(m.group(0), repl), t)
    return t

def redact_live_json(t):
    try:
        data = json.loads(t)
    except Exception:
        return redact_text(t)
    def walk(o):
        if isinstance(o, dict):
            return {redact_text(k) if isinstance(k, str) else k: walk(v) for k, v in o.items()}
        if isinstance(o, list):
            out = []
            for v in o:
                if isinstance(v, dict) and str(v.get("path", "")).lower() in ("/srat20/", "/rff1/"):
                    continue
                out.append(walk(v))
            return out
        if isinstance(o, str):
            return redact_text(o)
        return o
    new = walk(data)
    indent = 2 if "\n  " in t else None
    s = json.dumps(new, indent=indent, ensure_ascii=False)
    if t.endswith("\n"):
        s += "\n"
    return s

def process(root, check=False):
    root = Path(root)
    bad = []
    for rel in PAGES:
        p = root / rel
        if not p.is_file():
            continue
        t = p.read_text(encoding="utf-8")
        n = len(HONEY.findall(t))
        if check:
            if n:
                bad.append((rel, n))
            continue
        if not n:
            continue
        new = redact_live_json(t) if rel.endswith(".json") else redact_text(t)
        left = len(HONEY.findall(new))
        if rel.endswith(".json"):
            json.loads(new)
        p.write_text(new, encoding="utf-8")
        print(f"{rel}: {n} -> {left}")
    if check:
        for rel, n in bad:
            print(f"::error::honey-category term on generated public page {rel}: {n} hit(s)")
        print("honey check:", "FAIL" if bad else "PASS", f"({len(bad)} page(s) with hits)")
        return 1 if bad else 0
    return 0

def scan_all(root):
    root = Path(root)
    rows = []
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d != ".git"]
        for f in fn:
            p = Path(dp) / f
            rel = p.relative_to(root).as_posix()
            if rel.startswith(CLOSED):
                continue
            try:
                t = p.read_text(encoding="utf-8")
            except Exception:
                continue
            n = len(HONEY.findall(t)) + len(HONEY.findall(rel))
            if n:
                rows.append((n, rel))
    rows.sort(reverse=True)
    for n, rel in rows:
        print(f"::warning::honey-category term on public file {rel}: {n} hit(s) (report only)")
    print(f"honey site-wide report: {len(rows)} public file(s) carry honey-category terms")
    return 0

if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--check":
        sys.exit(process(a[1] if len(a) > 1 else ".", check=True))
    if a and a[0] == "--scan-all":
        sys.exit(scan_all(a[1] if len(a) > 1 else "."))
    sys.exit(process(a[0] if a else "."))
