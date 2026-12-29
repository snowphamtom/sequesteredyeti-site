#!/usr/bin/env python3
"""Weightless fractal expansion for sequesteredyeti.art (zero AI, stdlib only).

Subcommands (run from the repo root):
  plan     read hive/board.json + hive/seeds/index.json, write the frontier shards
           for the next generation and a matrix of shard ids.
  expand   verify one shard: fetch each frontier seed's target, hash the body,
           discover children (same-host links / public repos), write a result file.
  collect  merge shard results, write hive/seeds/gen-<N>.json + index.json,
           deny-scan, decide whether a next generation exists, list site errors.
  scan     deny-scan hive/seeds/*.json (fail closed).

A seed: {id, lane, perspective, purpose:{goal, moves}, target, parent, parent_sha,
generation, verified:{status, content_sha256, checked_at}}.
id = sha256(lane + "\n" + target). No purpose = no seed.
"""
import concurrent.futures as cf
import datetime as dt
import hashlib
import html.parser
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

SEEDS_DIR = "hive/seeds"
INDEX = os.path.join(SEEDS_DIR, "index.json")
BOARD = "hive/board.json"
SITE = "sequesteredyeti.art"
UA = "SNOW-expand/1.0 (+https://sequesteredyeti.art/hive/; deterministic public link check)"
TIMEOUT = 15
MAX_CONCURRENT = 5
SLEEP = 0.25
MAX_BODY = 5_000_000
SHARD_SIZE = 25
MAX_SHARDS = 64  # GitHub matrix holds 256 jobs; larger frontiers get bigger shards
GOALS = {"revenue", "kernel-truth", "site-face", "network-reach", "gov-capture", "fleet-health"}

# Hard no-touch paths (never seeded, never crawled into).
NO_TOUCH = [
    "/games/spades/", "/coin-vault/", "/altyerr/chioni/", "/value/", "/vault/", "/.github/",
]
NO_TOUCH_FILES = {"/sw.js", "/paid.json"}
# Taylor's deliberately public paths: do not seed or crawl into them.
PUBLIC_ON_PURPOSE = [
    "/rff1/", "/srat20/", "/decoder/", "/data/codec-sets/", "/data/hdl-decoders/",
    "/data/genesis-census/", "/software/", "/sbir/10-10-filing-ready/", "/lean/",
]
ROBOTS_DISALLOW = ["/inferno/"]

JUNK_CHARS = "*,;{}<>"" |"
BINARY_EXT = re.compile(
    r"\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|mp4|webm|mov|m4v|mp3|wav|ogg|m4a|flac|"
    r"woff2?|ttf|otf|eot|zip|gz|tgz|tar|7z|rar|pdf|glb|gltf|bin|wasm|apk|dmg|exe|"
    r"blend|fbx|obj|stl|usdz|hdr|exr|psd|ai|eps)$", re.I)

LANE_GOAL = {
    "kernel": "fleet-health",
    "site": "site-face",
    "visual": "site-face",
    "video": "site-face",
    "distribution": "network-reach",
    "data-intake": "fleet-health",
    "drive": "fleet-health",
}
LANE_PAGE = {
    "site": "https://sequesteredyeti.art/hive/",
    "visual": "https://sequesteredyeti.art/living/",
    "video": "https://sequesteredyeti.art/film/",
    "distribution": "https://github.com/snowphamtom",
    "data-intake": "https://sequesteredyeti.art/data/",
    "drive": "https://sequesteredyeti.art/corpus/",
    "kernel": "https://sequesteredyeti.art/hive/",
}


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def seed_id(lane, target):
    return sha(lane + "\n" + target)


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def dump_json(path, obj):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1, sort_keys=True, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, path)


# ---------------------------------------------------------------- URL policy
def norm_path(p):
    p = urllib.parse.unquote(p or "/")
    p = re.sub(r"/{2,}", "/", p)
    if not p.startswith("/"):
        p = "/" + p
    return p


def under(path, prefixes):
    low = path.lower()
    for pre in prefixes:
        if low == pre.rstrip("/") or low.startswith(pre):
            return True
    return False


def site_path_allowed(path):
    p = norm_path(path)
    low = p.lower()
    if under(p, NO_TOUCH + PUBLIC_ON_PURPOSE + ROBOTS_DISALLOW):
        return False
    if low in NO_TOUCH_FILES or low.endswith("/sw.js") or low.endswith("/paid.json"):
        return False
    if "checkout" in low or "/coin" in low:
        return False
    if BINARY_EXT.search(low):
        return False
    if any(ch in p for ch in JUNK_CHARS) or ".." in p or any(ch.isspace() for ch in p):
        return False
    last = low.rsplit("/", 1)[-1]
    if "." in last and not re.search(r"\.(html?|json|txt|xml|md)$", last):
        return False  # other files (js, css, csv...) are not pages
    return True


def canonical(url):
    """Return a canonical allowed URL or None."""
    try:
        u = urllib.parse.urlsplit(url.strip())
    except ValueError:
        return None
    if u.scheme != "https" or u.query or u.username or u.password:
        return None
    host = (u.hostname or "").lower()
    path = norm_path(u.path)
    if host == SITE or host == "www." + SITE:
        if not site_path_allowed(path):
            return None
        last = path.rsplit("/", 1)[-1]
        if "." not in last and not path.endswith("/"):
            path += "/"
        return "https://%s%s" % (SITE, urllib.parse.quote(path, safe="/:@!$&'()*+,;=-._~"))
    if host == "snowphamtom.github.io":
        return None  # retired: no Pages site there
    if host == "github.com":
        parts = [x for x in path.split("/") if x]
        if not parts or parts[0].lower() != "snowphamtom":
            return None
        if len(parts) == 1:
            return "https://github.com/snowphamtom"
        repo = parts[1]
        if not re.fullmatch(r"[A-Za-z0-9._-]+", repo):
            return None
        return "https://github.com/snowphamtom/" + repo
    if host == "raw.githubusercontent.com":
        parts = [x for x in path.split("/") if x]
        if len(parts) < 4 or parts[0].lower() != "snowphamtom":
            return None
        if BINARY_EXT.search(path):
            return None
        return "https://raw.githubusercontent.com/" + "/".join(parts)
    return None


# ---------------------------------------------------------------- fetching
_sem = threading.BoundedSemaphore(MAX_CONCURRENT)
_public_repos = None
_repo_lock = threading.Lock()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_opener = urllib.request.build_opener(_NoRedirect)


def http_get(url):
    """GET with manual redirect following (max 3), each hop re-checked against policy."""
    cur = url
    for _ in range(4):
        req = urllib.request.Request(cur, headers={"User-Agent": UA, "Accept": "*/*"})
        try:
            with _sem:
                time.sleep(SLEEP)
                try:
                    resp = _opener.open(req, timeout=TIMEOUT)
                    status = resp.status
                    headers = resp.headers
                    body = resp.read(MAX_BODY)
                except urllib.error.HTTPError as e:
                    status = e.code
                    headers = e.headers
                    body = e.read(MAX_BODY) if e.fp else b""
        except Exception as e:  # timeout, DNS, TLS
            return {"status": 0, "final": cur, "body": b"", "ctype": "", "error": type(e).__name__}
        if status in (301, 302, 303, 307, 308):
            loc = headers.get("Location")
            if not loc:
                return {"status": status, "final": cur, "body": b"", "ctype": ""}
            nxt = urllib.parse.urljoin(cur, loc)
            nu = urllib.parse.urlsplit(nxt)
            if nu.query:
                nxt = urllib.parse.urlunsplit((nu.scheme, nu.netloc, nu.path, "", ""))
            c = canonical(nxt)
            if c is None:
                # redirected off the allowed set (e.g. into a skipped path): do not follow
                return {"status": status, "final": cur, "body": b"", "ctype": "", "redirect_skipped": nxt}
            cur = nxt
            continue
        return {"status": status, "final": cur, "body": body, "ctype": headers.get("Content-Type", "") or ""}
    return {"status": 310, "final": cur, "body": b"", "ctype": ""}


def public_repos():
    """Public repos of snowphamtom via the API (never private)."""
    global _public_repos
    with _repo_lock:
        if _public_repos is not None:
            return _public_repos
        names = []
        page = 1
        while page < 10:
            url = "https://api.github.com/users/snowphamtom/repos?per_page=100&type=owner&page=%d" % page
            headers = {"User-Agent": UA, "Accept": "application/vnd.github+json"}
            tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
            if tok:
                headers["Authorization"] = "Bearer " + tok
            req = urllib.request.Request(url, headers=headers)
            try:
                with _sem:
                    time.sleep(SLEEP)
                    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                        data = json.loads(r.read(MAX_BODY))
            except Exception as e:
                print("repo listing failed:", type(e).__name__, file=sys.stderr)
                break
            if not isinstance(data, list) or not data:
                break
            for r in data:
                if r.get("private") is False and (r.get("owner") or {}).get("login", "").lower() == "snowphamtom":
                    names.append(r["name"])
            if len(data) < 100:
                break
            page += 1
        _public_repos = sorted(set(names))
        return _public_repos



_repo_meta = {}


def github_stable(url, html_res):
    """GitHub HTML carries per-request nonces, so verify GitHub targets by their
    stable public API record instead (repo metadata, or the public repo list)."""
    parts = [x for x in urllib.parse.urlsplit(url).path.split("/") if x]
    if len(parts) == 1:
        repos = public_repos()
        if not repos:
            return {"status": 0, "final": url, "body": b"", "ctype": "", "error": "RepoListUnavailable"}
        return {"status": 200, "final": url, "body": json.dumps(repos).encode(), "ctype": "application/json",
                "links_from": html_res}
    name = parts[1]
    with _repo_lock:
        meta = _repo_meta.get(name)
    if meta is None:
        api = "https://api.github.com/repos/snowphamtom/" + name
        headers = {"User-Agent": UA, "Accept": "application/vnd.github+json"}
        tok = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
        if tok:
            headers["Authorization"] = "Bearer " + tok
        try:
            with _sem:
                time.sleep(SLEEP)
                with urllib.request.urlopen(urllib.request.Request(api, headers=headers), timeout=TIMEOUT) as r:
                    meta = json.loads(r.read(MAX_BODY))
        except urllib.error.HTTPError as e:
            return {"status": e.code, "final": url, "body": b"", "ctype": ""}
        except Exception as e:
            return {"status": 0, "final": url, "body": b"", "ctype": "", "error": type(e).__name__}
        if meta.get("private") is not False:
            return {"status": 404, "final": url, "body": b"", "ctype": ""}
        with _repo_lock:
            _repo_meta[name] = meta
    stable = {k: meta.get(k) for k in ("full_name", "description", "homepage", "pushed_at", "default_branch",
                                        "topics", "archived", "language", "has_pages")}
    return {"status": 200, "final": url, "body": json.dumps(stable, sort_keys=True).encode(),
            "ctype": "application/json"}


# Fetch cache (actions/cache, keyed on the hive/seeds/index.json hash): a target
# fetched once under the same index is not fetched again by a retry or rerun.
CACHE_DIR = os.environ.get("EXPAND_CACHE", "")
CACHE_MAX_AGE = 6 * 3600


def _cache_path(url):
    return os.path.join(CACHE_DIR, hashlib.sha256(url.encode()).hexdigest() + ".json")


def cached_get(url):
    if CACHE_DIR:
        try:
            with open(_cache_path(url), encoding="utf-8") as f:
                c = json.load(f)
            if time.time() - c["t"] < CACHE_MAX_AGE:
                c["body"] = c["body"].encode("utf-8")
                if "stable_body" in c:
                    c["stable_body"] = c["stable_body"].encode("utf-8")
                return c
        except (OSError, ValueError, KeyError):
            pass
    res = http_get(url)
    if res["status"] == 0:
        time.sleep(2)
        res = http_get(url)
    return res


def cache_put(url, res):
    if not CACHE_DIR or res.get("status") != 200:
        return
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        c = dict(res)
        c["body"] = res["body"].decode("utf-8", "replace")
        if "stable_body" in res:
            c["stable_body"] = res["stable_body"].decode("utf-8", "replace")
        c["t"] = time.time()
        with open(_cache_path(url), "w", encoding="utf-8") as f:
            json.dump(c, f)
    except OSError:
        pass

class _Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag in ("a", "area", "link"):
            for k, v in attrs:
                if k == "href" and v:
                    self.links.append(v)


URL_RE = re.compile(r"https://[^\s\"'<>)\]\\]+")


def extract_links(base, body, ctype):
    text = body.decode("utf-8", "replace")
    raw = []
    if "html" in ctype or "<html" in text[:2000].lower() or "<a " in text.lower():
        p = _Links()
        try:
            p.feed(text)
        except Exception:
            pass
        raw.extend(p.links)
    if "json" in ctype or "text/plain" in ctype or "markdown" in ctype or base.endswith((".json", ".txt", ".md")):
        raw.extend(URL_RE.findall(text))
        if "json" in ctype or base.endswith(".json"):
            raw.extend(re.findall(r"\"(/[A-Za-z0-9_\-./]*)\"", text))
    out = []
    for h in raw:
        h = h.strip()
        if not h or h.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
            continue
        full = urllib.parse.urljoin(base, h)
        fu = urllib.parse.urlsplit(full)
        if fu.query or fu.scheme != "https":
            continue
        # same host only
        if (fu.hostname or "").lower().removeprefix("www.") != (urllib.parse.urlsplit(base).hostname or "").lower():
            continue
        c = canonical(full.split("#", 1)[0])
        if c:
            out.append(c)
    return sorted(set(out))


# ---------------------------------------------------------------- seeds
def make_seed(lane, target, goal, moves, parent, parent_sha, generation, perspective):
    if goal not in GOALS or not moves:
        return None
    return {
        "id": seed_id(lane, target),
        "lane": lane,
        "perspective": perspective,
        "purpose": {"goal": goal, "moves": moves},
        "target": target,
        "parent": parent,
        "parent_sha": parent_sha,
        "generation": generation,
        "verified": {"status": None, "content_sha256": None, "checked_at": None},
    }


def target_label(target):
    u = urllib.parse.urlsplit(target)
    if u.hostname == SITE:
        return u.path or "/"
    return (u.hostname or "") + (u.path or "")


def assign_perspectives(seeds, taken):
    """perspective = '<lane> via <path>'; collisions get the next distinguishing segment."""
    used = set(taken)
    for s in sorted(seeds, key=lambda x: (x["lane"], x["target"])):
        label = target_label(s["target"])
        base = "%s via %s" % (s["lane"], label)
        cand = base
        if cand in used:
            parent = s.get("_parent_target")
            extra = []
            if parent:
                extra = [seg for seg in target_label(parent).split("/") if seg]
            n = 1
            while cand in used:
                cand = base + " from " + "/".join(extra[:n]) if extra and n <= len(extra) else base + " #%d" % n
                n += 1
        s["perspective"] = cand
        used.add(cand)
    return seeds


def gen0(parent_sha):
    board = load_json(BOARD, {}) or {}
    lanes = board.get("lanes", [])
    seeds = []
    for ln in lanes:
        name = ln.get("lane") if isinstance(ln, dict) else str(ln)
        if not name:
            continue
        goal = LANE_GOAL.get(name, "fleet-health")
        target = None
        # explicit page link on the lane, if the board ever carries one
        for key in ("page", "pages", "url"):
            v = ln.get(key) if isinstance(ln, dict) else None
            if isinstance(v, list):
                v = v[0] if v else None
            if isinstance(v, str) and v.startswith("https://sequesteredyeti.art"):
                target = canonical(v)
                break
        if not target:
            target = canonical(LANE_PAGE.get(name, "https://sequesteredyeti.art/hive/"))
        if not target:
            target = "https://sequesteredyeti.art/hive/"
        commits = ln.get("commits", []) if isinstance(ln, dict) else []
        moves = "verify %s" % target
        if commits:
            moves += "; lane commits on record: %d" % len(commits)
        s = make_seed(name, target, goal, moves, None, parent_sha, 0, "")
        if s:
            seeds.append(s)
    # one seed per lane; drop duplicate ids
    uniq = {}
    for s in seeds:
        uniq.setdefault(s["id"], s)
    return assign_perspectives(list(uniq.values()), set())


def read_index():
    return load_json(INDEX, None)


def frontier_for(index, parent_sha):
    """Return (generation, frontier seeds, recheck flag)."""
    if not index or not index.get("seeds"):
        return 0, gen0(parent_sha), False
    fr = index.get("frontier") or []
    byid = {s["id"]: s for s in index["seeds"]}
    if fr:
        g = index.get("next_generation", 1)
        return g, [byid[i] for i in fr if i in byid], False
    if index.get("stopped"):
        # stopped: an hourly/manual run re-checks known targets; only a changed
        # content hash or a new id counts as new verified output.
        seeds = [s for s in index["seeds"] if s["verified"].get("status") == 200]
        return index.get("next_generation", 1), seeds, True
    return index.get("next_generation", 1), [], False


# ---------------------------------------------------------------- commands
def cmd_plan(args):
    outdir = args.out
    os.makedirs(outdir, exist_ok=True)
    parent_sha = args.sha or os.environ.get("GITHUB_SHA", "")
    index = read_index()
    g, frontier, recheck = frontier_for(index, parent_sha)
    for old in os.listdir(outdir):
        if old.startswith("shard-") and old.endswith(".json"):
            os.remove(os.path.join(outdir, old))
    n = len(frontier)
    nshards = max(1, min(MAX_SHARDS, -(-n // SHARD_SIZE))) if n else 0
    shards = [[] for _ in range(nshards)]
    for i, s in enumerate(sorted(frontier, key=lambda x: x["id"])):
        shards[i % nshards].append(s)
    for i, sh in enumerate(shards):
        dump_json(os.path.join(outdir, "shard-%d.json" % i), {"generation": g, "recheck": recheck, "seeds": sh})
    matrix = list(range(nshards))
    plan = {"generation": g, "frontier": n, "shards": nshards, "recheck": recheck, "matrix": matrix}
    dump_json(os.path.join(outdir, "plan.json"), plan)
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write("matrix=%s\n" % json.dumps(matrix))
            f.write("count=%d\n" % n)
            f.write("generation=%d\n" % g)
            f.write("recheck=%s\n" % ("true" if recheck else "false"))
    print(json.dumps(plan))


def verify_one(seed, known_ids, known_targets, parent_sha, generation):
    s = dict(seed)
    s["purpose"] = dict(seed["purpose"])
    s["verified"] = dict(seed["verified"])
    target = s["target"]
    res = cached_get(target)
    link_res = res
    if urllib.parse.urlsplit(target).hostname == "github.com" and res["status"] == 200:
        st = github_stable(target, res)
        if st["status"] != 200:
            res = st
        else:
            res = dict(res)
            res["stable_body"] = st["body"]
    status = res["status"]
    checked = now()
    body = res["body"]
    ctype = res.get("ctype", "")
    old_hash = s["verified"].get("content_sha256")
    children = []
    errors = []
    binary = bool(BINARY_EXT.search(urllib.parse.urlsplit(target).path)) or re.match(
        r"^(image|audio|video|font)/|octet-stream", ctype or "")
    if status == 200 and not binary:
        h = hashlib.sha256(res.get("stable_body", body)).hexdigest()
        s["verified"] = {"status": 200, "content_sha256": h, "checked_at": checked if h != old_hash else (s["verified"].get("checked_at") or checked)}
        final = res["final"]
        goal = s["purpose"]["goal"]
        host = urllib.parse.urlsplit(final).hostname
        cand = []
        if goal == "network-reach" and host == "github.com":
            cand = ["https://github.com/snowphamtom/" + r for r in public_repos()]
        else:
            cand = extract_links(final, body, ctype) if urllib.parse.urlsplit(final).hostname != "github.com" else []
            if host == "github.com":
                pub = set(public_repos())
                cand = [c for c in cand if c == "https://github.com/snowphamtom" or c.rsplit("/", 1)[-1] in pub]
        child_goal = "site-face" if goal != "network-reach" or host != "github.com" else "network-reach"
        if host == SITE:
            child_goal = goal if goal in ("site-face", "revenue", "gov-capture") else "site-face"
        for c in cand:
            if c in known_targets or c == target:
                continue
            lane = s["lane"]
            cid = seed_id(lane, c)
            if cid in known_ids:
                continue
            ch = make_seed(lane, c, child_goal, "verify %s (linked from %s)" % (c, target), s["id"], parent_sha,
                           generation + 1, "")
            if ch:
                ch["_parent_target"] = target
                children.append(ch)
    else:
        s["verified"] = {"status": status if not binary else "binary", "content_sha256": None, "checked_at": checked}
        if urllib.parse.urlsplit(target).hostname == SITE and isinstance(status, int) and status >= 400:
            errors.append({"target": target, "status": status, "lane": s["lane"], "id": s["id"]})
        if res.get("error"):
            s["verified"]["error"] = res["error"]
    if status == 200 and not binary and "t" not in res:
        cache_put(target, res)
    new = status == 200 and not binary and s["verified"]["content_sha256"] != old_hash
    return s, children, errors, bool(new)


def cmd_expand(args):
    shard = load_json(args.shard)
    index = read_index() or {"seeds": []}
    known_ids = {s["id"] for s in index.get("seeds", [])}
    known_targets = {s["target"] for s in index.get("seeds", [])}
    g = shard["generation"]
    parent_sha = args.sha or os.environ.get("GITHUB_SHA", "")
    prior = {s["id"]: s for s in index.get("seeds", [])}
    todo = []
    for s in shard["seeds"]:
        s = dict(s)
        if s["id"] in prior:
            s["verified"] = dict(prior[s["id"]]["verified"])
        todo.append(s)
    results, kids, errs = [], [], []
    newcount = 0
    with cf.ThreadPoolExecutor(max_workers=MAX_CONCURRENT) as ex:
        futs = [ex.submit(verify_one, s, known_ids, known_targets, parent_sha, g) for s in todo]
        for f in futs:
            s, ch, er, new = f.result()
            s["_new"] = new
            results.append(s)
            kids.extend(ch)
            errs.extend(er)
            newcount += int(new)
    dump_json(args.out, {"generation": g, "recheck": shard.get("recheck", False), "seeds": results,
                         "children": kids, "errors": errs, "new_verified": newcount})
    print(json.dumps({"generation": g, "checked": len(results), "new_verified": newcount,
                      "children": len(kids), "errors": len(errs)}))


DENY_WORDS = ["0x48A7", "ZEP", "codec", "custody"]
DENY_PATTERNS = [
    re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),  # emails
    re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"xox[baprs]-"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*['\"]?[A-Za-z0-9_\-]{16,}"),
]


def deny_scan_text(text):
    hits = []
    for w in DENY_WORDS:
        if w.lower() in text.lower():
            hits.append(w)
    for p in DENY_PATTERNS:
        if p.search(text):
            hits.append(p.pattern[:30])
    return hits


def cmd_scan(args):
    bad = 0
    for root, _, files in os.walk(SEEDS_DIR):
        for fn in files:
            if not fn.endswith(".json"):
                continue
            p = os.path.join(root, fn)
            with open(p, encoding="utf-8") as f:
                hits = deny_scan_text(f.read())
            if hits:
                bad += 1
                print("DENY %s: %s" % (p, ", ".join(hits)))
    if bad:
        print("deny-scan failed closed")
        return 1
    print("deny-scan clean")
    return 0


def cmd_collect(args):
    indir = args.indir
    plan = load_json(os.path.join(indir, "plan.json"))
    g = plan["generation"]
    recheck = plan.get("recheck", False)
    index = read_index() or {"schema": "hive-seeds/1", "seeds": [], "frontier": [], "generations": {}}
    byid = {s["id"]: s for s in index["seeds"]}
    targets = {s["target"]: s["id"] for s in index["seeds"]}
    checked, kids, errs, new_ids = [], [], [], []
    new_verified = 0
    parts = sorted(f for f in os.listdir(args.results) if f.endswith(".json")) if os.path.isdir(args.results) else []
    for fn in parts:
        r = load_json(os.path.join(args.results, fn))
        for s in r["seeds"]:
            new = s.pop("_new", False)
            prev = byid.get(s["id"])
            if new:
                new_verified += 1
                if prev is None:
                    new_ids.append(s["id"])
            if prev is None or new or prev["verified"].get("status") != s["verified"].get("status"):
                byid[s["id"]] = s
                targets[s["target"]] = s["id"]
            checked.append(s)
        kids.extend(r["children"])
        errs.extend(r["errors"])
    # children: not yet seeded (by id or by target), deduped, purpose required
    taken = {s["perspective"] for s in byid.values()}
    fresh = {}
    for c in kids:
        c_parent_target = c.pop("_parent_target", None)
        if not c.get("purpose") or c["purpose"].get("goal") not in GOALS:
            continue
        if c["id"] in byid or c["target"] in targets:
            continue
        if c["id"] in fresh:
            continue
        c["_parent_target"] = c_parent_target
        fresh[c["id"]] = c
    children = assign_perspectives(list(fresh.values()), taken)
    for c in children:
        c.pop("_parent_target", None)
        byid[c["id"]] = c
        targets[c["target"]] = c["id"]
    frontier = sorted(c["id"] for c in children)
    # Stop when this generation yielded no new verified seed, or nothing is left to expand.
    stop = new_verified == 0 or not frontier
    gens = index.get("generations", {})
    if not recheck or new_verified:
        gens[str(g)] = {"checked": len(checked), "verified": sum(1 for s in checked if s["verified"].get("status") == 200),
                        "new_verified": new_verified, "children": len(children), "errors": len(errs),
                        "recheck": recheck}
        dump_json(os.path.join(SEEDS_DIR, "gen-%d.json" % g), {
            "generation": g, "recheck": recheck, "count": len(checked),
            "verified": sum(1 for s in checked if s["verified"].get("status") == 200),
            "new_verified": new_verified, "children": len(children),
            "seeds": sorted(checked, key=lambda s: (s["lane"], s["target"])),
        })
    if recheck and new_verified == 0:
        # nothing new: leave index.json byte-identical so the run commits nothing
        dump_json(args.summary, {"generation": g, "recheck": True, "checked": len(checked), "new_verified": 0,
                                 "children": 0, "continue": False, "errors": errs, "kernel_truth_new": [],
                                 "total_seeds": len(index["seeds"])})
        print(json.dumps({"generation": g, "recheck": True, "new_verified": 0, "continue": False}))
        return 0
    index["seeds"] = sorted(byid.values(), key=lambda s: (s["generation"], s["lane"], s["target"]))
    index["frontier"] = [] if stop else frontier
    index["next_generation"] = g + 1
    index["stopped"] = stop
    index["generations"] = gens
    index["schema"] = "hive-seeds/1"
    dump_json(INDEX, index)
    summary = {
        "generation": g, "recheck": recheck, "checked": len(checked), "new_verified": new_verified,
        "children": len(children), "continue": not stop, "errors": errs,
        "kernel_truth_new": [i for i in new_ids if byid[i]["purpose"]["goal"] == "kernel-truth"],
        "total_seeds": len(index["seeds"]),
    }
    dump_json(args.summary, summary)
    print(json.dumps({k: v for k, v in summary.items() if k != "errors"} | {"errors": len(errs)}))
    return 0


def main(argv):
    import argparse
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("plan")
    p.add_argument("--out", default="expand-work")
    p.add_argument("--sha", default="")
    e = sub.add_parser("expand")
    e.add_argument("--shard", required=True)
    e.add_argument("--out", required=True)
    e.add_argument("--sha", default="")
    c = sub.add_parser("collect")
    c.add_argument("--indir", default="expand-work")
    c.add_argument("--results", default="expand-results")
    c.add_argument("--summary", default="expand-work/summary.json")
    sub.add_parser("scan")
    a = ap.parse_args(argv)
    if a.cmd == "plan":
        return cmd_plan(a) or 0
    if a.cmd == "expand":
        return cmd_expand(a) or 0
    if a.cmd == "collect":
        return cmd_collect(a)
    if a.cmd == "scan":
        return cmd_scan(a)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
