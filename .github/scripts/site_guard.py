#!/usr/bin/env python3
"""site-guard: fence check for snowphamtom/snowphamtom.github.io.

Fails (exit 1) when the change between --base and --head:
  1. touches inferno/**
  2. touches cathedral/** in a commit whose message lacks the tag [kiln]
  3. adds lines containing custody/family terms
  4. adds lines containing secret patterns, or adds .env* / SECRETS* files
  5. leaves honey-category terms on the generated public pages app/, organism/, djinn/, record/
     (checked on the head tree; see honey_public_redact.py)
Warns only (never fails) for:
  - honey-category terms elsewhere on the site (report only; review zone per AGENTS.md)
  - HTML problems and broken internal links across the site
Usage:
  python3 .github/scripts/site_guard.py --base <sha> [--head HEAD]
  (local)  python3 .github/scripts/site_guard.py            # base = origin/main
Reports file and line only; never prints a matched secret value.
"""
import argparse, os, re, subprocess, sys
from html.parser import HTMLParser
from urllib.parse import unquote

ROOT = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip()

CUSTODY = re.compile("|".join([r"oak" + r"ley", r"\b15[-\u2010\u2011\u2012\u2013\u2014_ ]?15" + r"60\b", r"pai" + r"ge\s+peter" + r"son", r"order\s+of\s+modi" + r"fication", r"visit" + r"ation", r"child\s+sup" + r"port"]), re.I)
SECRETS = [
    ("openai/anthropic-style key", re.compile(r"(?<![A-Za-z0-9])sk-[A-Za-z0-9_\-]{16,}")),
    ("github token", re.compile(r"(?<![A-Za-z0-9])(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}")),
    ("aws access key id", re.compile(r"(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![A-Z0-9])")),
    ("slack token", re.compile(r"(?<![A-Za-z0-9])xox[abprs]-[A-Za-z0-9\-]{10,}")),
    ("private key block", re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----")),
]
SECRET_FILE = re.compile(r"(^|/)(\.env[^/]*|SECRETS[^/]*)$", re.I)
SKIP_DIRS = {".git", "inferno"}   # inferno is closed: never read it


def git(*a):
    return subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True, errors="replace").stdout


def resolve(ref):
    r = subprocess.run(["git", "-C", ROOT, "rev-parse", "--verify", "-q", ref + "^{commit}"], capture_output=True, text=True).stdout.strip()
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="origin/main")
    ap.add_argument("--head", default="HEAD")
    ap.add_argument("--no-warn-scan", action="store_true")
    a = ap.parse_args()
    head = resolve(a.head) or resolve("HEAD")
    base = resolve(a.base)
    if not base or set(a.base) == {"0"}:
        base = resolve(head + "~1") or head
    fails, warns = [], []

    # changed files (status, path) base..head
    changes = []
    for line in git("diff", "--name-status", "-M", base, head).splitlines():
        parts = line.split("\t")
        changes.append((parts[0], parts[-1], parts[1] if len(parts) > 2 else None))
    touched = set()
    for st, p, old in changes:
        touched.add(p)
        if old:
            touched.add(old)

    # 1. inferno
    for p in sorted(touched):
        if p == "inferno" or p.startswith("inferno/"):
            fails.append("inferno/** changed: %s (inferno is closed to everyone)" % p)

    # 2. cathedral, per commit
    commits = git("rev-list", base + ".." + head).split()
    for c in commits:
        files = git("diff-tree", "--no-commit-id", "-r", "--name-only", "-M", c).splitlines()
        if any(f == "cathedral" or f.startswith("cathedral/") for f in files):
            msg = git("log", "-1", "--format=%B", c)
            if "[kiln]" not in msg.lower():
                fails.append("cathedral/** changed in commit %s without the [kiln] tag" % c[:10])

    # 3 & 4. added lines + added secret files
    for st, p, old in changes:
        if st.startswith("A") and SECRET_FILE.search(p):
            fails.append("secret-type file added: %s" % p)
    cur = None
    lineno = 0
    for line in git("diff", "--no-color", "-U0", "--no-renames", base, head).splitlines():
        if line.startswith("+++ "):
            cur = line[6:] if line.startswith("+++ b/") else line[4:]
            continue
        if line.startswith("@@"):
            m = re.search(r"\+(\d+)", line)
            lineno = int(m.group(1)) if m else 0
            continue
        if line.startswith("+") and not line.startswith("+++"):
            text = line[1:]
            if cur and (cur == "inferno" or cur.startswith("inferno/")):
                lineno += 1
                continue  # already failed above; do not read/print inferno content
            if CUSTODY.search(text):
                fails.append("custody/family term added: %s:%d" % (cur, lineno))
            for name, rx in SECRETS:
                if rx.search(text):
                    fails.append("possible secret (%s) added: %s:%d" % (name, cur, lineno))
            lineno += 1

    # 5. honey fence on the generated pages, read from the head commit (never reads inferno)
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import honey_public_redact as hpr
        for rel in hpr.PAGES:
            blob = subprocess.run(["git", "-C", ROOT, "show", f"{head}:{rel}"], capture_output=True).stdout.decode("utf-8", "replace")
            n = len(hpr.HONEY.findall(blob))
            if n:
                fails.append("honey-category term on generated page %s: %d hit(s) (run .github/scripts/honey_public_redact.py .)" % (rel, n))
    except ImportError:
        fails.append("honey_public_redact.py missing beside site_guard.py")

    # warnings: html + internal links
    if not a.no_warn_scan:
        warns += site_warnings()

    for w in warns:
        print("::warning::" + w)
    for f in fails:
        print("::error::" + f)
    print("site-guard: base %s head %s | changed files %d | failures %d | warnings %d" % (base[:10], head[:10], len(touched), len(fails), len(warns)))
    return 1 if fails else 0


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.ids = set()
        self.has_title = False
        self.html_lang = None
        self.saw_html = False

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "html":
            self.saw_html = True
            self.html_lang = d.get("lang")
        if tag == "title":
            self.has_title = True
        if "id" in d and d["id"]:
            self.ids.add(d["id"])
        if tag == "a" and d.get("name"):
            self.ids.add(d["name"])
        for k in ("href", "src"):
            if d.get(k):
                self.links.append((d[k], self.getpos()[0]))
        if d.get("srcset") and not d["srcset"].startswith("data:"):
            for part in d["srcset"].split(","):
                u = part.strip().split(" ")[0]
                if u:
                    self.links.append((u, self.getpos()[0]))


def site_warnings():
    out = []
    pages = []
    for dp, dn, fn in os.walk(ROOT):
        dn[:] = [x for x in dn if x not in SKIP_DIRS]
        for f in fn:
            if f.lower().endswith((".html", ".htm")):
                pages.append(os.path.join(dp, f))
    parsed = {}
    broken = 0
    for p in pages:
        try:
            t = open(p, encoding="utf-8", errors="replace").read()
        except Exception:
            continue
        lp = LinkParser()
        try:
            lp.feed(t)
        except Exception:
            out.append("HTML parse error: %s" % os.path.relpath(p, ROOT))
            continue
        parsed[os.path.realpath(p)] = lp
        rel = os.path.relpath(p, ROOT)
        if not lp.has_title:
            out.append("missing <title>: %s" % rel)
        if lp.saw_html and not lp.html_lang:
            out.append("missing lang on <html>: %s" % rel)
        if "<!doctype html" not in t[:300].lower():
            out.append("missing <!doctype html>: %s" % rel)
    for p in pages:
        lp = parsed.get(os.path.realpath(p))
        if not lp:
            continue
        rel = os.path.relpath(p, ROOT)
        for u, ln in lp.links:
            u = u.strip()
            if not u or re.match(r"^(https?:|//|mailto:|tel:|data:|javascript:|blob:|#|\{|\$)", u, re.I):
                continue
            if "${" in u or "{{" in u or " " in u:
                continue
            frag = None
            if "#" in u:
                u, frag = u.split("#", 1)
            u = unquote(u.split("?")[0])
            if not u:
                continue
            tgt = os.path.join(ROOT, u.lstrip("/")) if u.startswith("/") else os.path.normpath(os.path.join(os.path.dirname(p), u))
            if os.path.isdir(tgt):
                tgt2 = os.path.join(tgt, "index.html")
                if not os.path.exists(tgt2):
                    broken += 1
                    if broken <= 40:
                        out.append("broken internal link: %s:%d -> %s" % (rel, ln, u))
                    continue
                tgt = tgt2
            elif not os.path.exists(tgt):
                if os.path.exists(tgt + ".html"):
                    continue
                broken += 1
                if broken <= 40:
                    out.append("broken internal link: %s:%d -> %s" % (rel, ln, u))
    if broken > 40:
        out.append("broken internal links: %d total (first 40 listed)" % broken)
    return out


if __name__ == "__main__":
    sys.exit(main())
