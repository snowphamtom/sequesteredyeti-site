#!/usr/bin/env python3
"""Generate public marketing data for /shop/. No network unless --notify is given."""
import argparse, datetime, hashlib, io, json, re, sys, urllib.request
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from xml.sax.saxutils import escape

HOST = "sequesteredyeti.art"
SITE = "https://" + HOST
ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,119}")
EXT = {".jpg", ".jpeg", ".png", ".webp"}
CLOSED = {"inferno", "cathedral", "coin-vault", ".git"}
DENY = re.compile(
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"
    r"|cs_(?:live|test)_[A-Za-z0-9]+|session_id"
    r"|(?:sk|rk)_(?:live|test)_[A-Za-z0-9]+|whsec_[A-Za-z0-9]+"
    r"|plink_[A-Za-z0-9]+|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"
    r"|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|xox[baprs]-"
    r"|-----BEGIN [A-Z ]*PRIVATE KEY-----"
    r"|(?:api[_-]?key|secret|token|password|wrapped_key|file_key)\s*[\"']?\s*[:=]"
    r"|[a-fA-F0-9]{32,}"
    r"|codec|0x48A7|ZEP|custody",
    re.I,
)

README = r"""# Generated shop marketing

Frost's item pages can inline the JSON-LD and og:image by catalog item id.
Build these tags into the page's <head>, replacing any existing og:image and
Product JSON-LD. Social crawlers need the tags in the static HTML.

~~~python
from pathlib import Path

item_id = "wallart-walk-print"  # catalog item id
head = (
    '<script type="application/ld+json">'
    + Path(f"shop/_gen/{item_id}.jsonld").read_text(encoding="utf-8").strip()
    + "</script>\n"
    + f'<meta property="og:image" content="https://sequesteredyeti.art/shop/_gen/{item_id}.png">\n'
    + '<meta property="og:image:width" content="1200">\n'
    + '<meta property="og:image:height" content="630">\n'
)
~~~

Static HTML equivalent:

~~~html
<script type="application/ld+json">{paste the entire contents of shop/_gen/<id>.jsonld}</script>
<meta property="og:image" content="https://sequesteredyeti.art/shop/_gen/<id>.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
~~~
"""


def scan(text, where):
    if DENY.search(text):
        sys.exit("deny-scan failed: " + where)


def clean(value):
    return " ".join(str(value or "").split())


def dump(value):
    return (json.dumps(value, ensure_ascii=False, indent=2)
            .replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026") + "\n")


def local_path(value):
    if not isinstance(value, str) or not value:
        return None
    u = urlsplit(value)
    if u.scheme or u.netloc:
        if u.scheme != "https" or u.netloc != HOST:
            return None
    if u.query or u.fragment:
        return None
    p = unquote(u.path).lstrip("/")
    parts = p.split("/")
    if not p or any(x in ("", ".", "..") or x.startswith(".") or x in CLOSED for x in parts):
        return None
    if "\\" in p or "\x00" in p:
        return None
    return p


def preview(root, value):
    """Resolve only existing public -m/-s previews; never open the original."""
    p = local_path(value)
    if not p:
        return None
    path = PurePosixPath(p)
    if path.suffix.lower() not in EXT:
        return None
    stem = path.stem
    if re.search(r"-[ms]$", stem):
        stems = [stem]
        if stem.endswith("-s"):
            stems.insert(0, stem[:-2] + "-m")
    else:
        stems = [stem + "-m", stem + "-s"]
    for s in stems:
        for ext in dict.fromkeys([path.suffix] + sorted(EXT)):
            rel = str(path.with_name(s + ext))
            f = root / rel
            if f.is_file() and f.resolve() == root.resolve() / rel:
                return f
    return None


def font(size, bold=False):
    from PIL import ImageFont
    name = "/usr/share/fonts/truetype/dejavu/DejaVuSans" + ("-Bold" if bold else "") + ".ttf"
    if Path(name).is_file():
        return ImageFont.truetype(name, size)
    return ImageFont.load_default(size=size)


def render(image_bytes, title, price):
    from PIL import Image, ImageDraw, ImageOps
    canvas = Image.new("RGB", (1200, 630), "#07080d")
    d = ImageDraw.Draw(canvas)
    with Image.open(io.BytesIO(image_bytes)) as im:
        # Refuse unexpectedly large images even if named like previews.
        if max(im.size) > 2400 or min(im.size) > 1400:
            raise ValueError("preview dimensions are too large")
        im = ImageOps.exif_transpose(im).convert("RGB")
        im = ImageOps.contain(im, (500, 550), Image.Resampling.LANCZOS)
        canvas.paste(im, (40 + (500 - im.width) // 2, (630 - im.height) // 2))

    x, width = 590, 555
    d.text((x, 75), "SEQUESTERED YETI", font=font(24, True), fill="#b9a6e8")
    for size in range(54, 25, -2):
        f = font(size, True)
        lines, line = [], ""
        for word in title.split():
            while d.textlength(word, font=f) > width and len(word) > 1:
                n = len(word) - 1
                while n > 1 and d.textlength(word[:n], font=f) > width:
                    n -= 1
                if line:
                    lines.append(line)
                    line = ""
                lines.append(word[:n])
                word = word[n:]
            trial = (line + " " + word).strip()
            if d.textlength(trial, font=f) <= width:
                line = trial
            else:
                lines.append(line)
                line = word
        if line:
            lines.append(line)
        if len(lines) * (size + 10) <= 300:
            break
    limit = 300 // (size + 10)
    if len(lines) > limit:
        lines = lines[:limit]
        last = lines[-1]
        while last and d.textlength(last + "…", font=f) > width:
            last = last[:-1]
        lines[-1] = last + "…"
    y = 145
    for line in lines:
        d.text((x, y), line, font=f, fill="#f5f3fa")
        y += size + 10
    d.text((x, 490), price, font=font(44, True), fill="#e8cf91")
    out = io.BytesIO()
    canvas.save(out, format="PNG")
    return out.getvalue()


def safe_output(root, rel):
    p = root / rel
    if p.resolve() != root.resolve() / rel:
        sys.exit("refusing linked output path: " + rel)
    return p


def gate(root):
    if not (root / "shop/RECEIPT_OK").is_file():
        print("held: no PULSE receipt")
        return False
    if not (root / "shop/catalog.json").is_file():
        print("held: no catalog")
        return False
    return True


def generate(root, changes_file):
    catalog = json.loads((root / "shop/catalog.json").read_text(encoding="utf-8"))
    items = catalog.get("items") if isinstance(catalog, dict) else catalog
    if not isinstance(items, list):
        sys.exit("invalid catalog: expected an items list")
    links = {}
    for link in json.loads((root / "shop/links.json").read_text(encoding="utf-8")):
        k = link["item"]
        amount, currency = link["price"]["unit_amount"], link["price"]["currency"]
        if not isinstance(k, str) or k in links:
            sys.exit("invalid or duplicate link item")
        if type(amount) is not int or amount < 0 or not re.fullmatch(r"[a-z]{3}", currency):
            sys.exit("invalid link price")
        if not re.fullmatch(r"https://buy\.stripe\.com/[A-Za-z0-9]+", link["url"]):
            sys.exit("invalid payment link URL")
        links[k] = link
    by_url = {v["url"]: v for v in links.values()}

    state_path = safe_output(root, "shop/_gen/state.json")
    previous = json.loads(state_path.read_text(encoding="utf-8"))["items"] if state_path.exists() else {}
    outputs, entries, seen = {}, {}, set()
    sitemap, llms = [SITE + "/shop/"], []
    skipped = 0

    for item in items:
        iid = item.get("id")
        if not isinstance(iid, str) or not ID.fullmatch(iid):
            sys.exit("invalid catalog item id")
        if iid in seen:
            sys.exit("duplicate catalog item id")
        seen.add(iid)
        alias = iid[5:] if iid.startswith("shop-") else None
        link = (links.get(iid) or links.get(item.get("shop_item"))
                or (links.get(alias) if alias else None)
                or by_url.get(item.get("price_link")))
        # Generated art variants are not offered for sale without their own catalog link.
        if (item.get("variant_of") or item.get("art_variant") or "variant" in str(item.get("kind", "")).lower()) and not item.get("price_link"):
            link = None
        if not link:
            skipped += 1
            continue

        title = clean(item.get("title")) or iid
        description = clean(item.get("description")) or title
        page = local_path(item.get("page") or item.get("og") or f"/shop/item/{iid}.html")
        if not page or not re.fullmatch(r"shop/[A-Za-z0-9_./-]+", page):
            sys.exit("invalid item page for " + iid)
        url = SITE + "/" + page
        amount, currency = link["price"]["unit_amount"], link["price"]["currency"]
        zero = currency in {"bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"}
        value = str(amount) if zero else f"{amount // 100}.{amount % 100:02d}"
        label = ("$" + value) if currency == "usd" else (value + " " + currency.upper())
        scan("\n".join([iid, title, description, page, str(item.get("preview") or "")]), "catalog item text")

        image = preview(root, item.get("preview"))
        if image is None:
            print("held item " + iid + ": no public -m/-s preview")
            continue
        if not (root / page).is_file():
            print("held item " + iid + ": item page does not exist")
            continue
        image_bytes = image.read_bytes()
        card = f"{SITE}/shop/_gen/{iid}.png"
        product = {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": title,
            "description": description,
            "sku": iid,
            "url": url,
            "image": [card],
            "brand": {"@type": "Brand", "name": "Sequestered Yeti"},
            "offers": {
                "@type": "Offer",
                "url": link["url"],
                "price": value,
                "priceCurrency": currency.upper(),
                "availability": "https://schema.org/" + ("OutOfStock" if item.get("preview_only", False) else "InStock"),
            },
        }
        data = dump(product).encode("utf-8")
        fingerprint = hashlib.sha256(data + image_bytes + label.encode() + b"card-v1").hexdigest()
        png_path = safe_output(root, f"shop/_gen/{iid}.png")
        if previous.get(iid, {}).get("hash") == fingerprint and png_path.is_file():
            png = png_path.read_bytes()
        else:
            png = render(image_bytes, title, label)
        outputs[f"shop/_gen/{iid}.jsonld"] = data
        outputs[f"shop/_gen/{iid}.png"] = png
        entries[iid] = {"url": url, "hash": fingerprint}
        if url not in sitemap:
            sitemap.append(url)
        llms.append(f"- {title.replace('[', '(').replace(']', ')')} | {url} | {label}")

    outputs["shop/sitemap.xml"] = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{escape(u)}</loc></url>\n" for u in sitemap)
        + "</urlset>\n"
    ).encode()
    outputs["shop/llms.txt"] = ("\n".join(llms) + ("\n" if llms else "")).encode()
    outputs["shop/_gen/README.md"] = README.encode()
    outputs["shop/_gen/state.json"] = (json.dumps({"items": entries}, indent=2, sort_keys=True) + "\n").encode()

    removed = []
    for iid in previous.keys() - entries.keys():
        if not ID.fullmatch(iid):
            sys.exit("invalid generated state")
        for suffix in (".jsonld", ".png"):
            rel = f"shop/_gen/{iid}{suffix}"
            if safe_output(root, rel).exists():
                removed.append(rel)

    for rel, content in outputs.items():
        safe_output(root, rel)
        if rel != "shop/_gen/state.json" and not rel.endswith(".png"):
            scan(content.decode("utf-8"), rel)

    changed = set()
    for iid in previous.keys() | entries.keys():
        before, after = previous.get(iid), entries.get(iid)
        rewritten = after and any(
            not (root / rel).is_file() or (root / rel).read_bytes() != outputs[rel]
            for rel in (f"shop/_gen/{iid}.jsonld", f"shop/_gen/{iid}.png")
        )
        if before != after or rewritten:
            for entry in (before, after):
                if entry:
                    changed.add(entry["url"])
            changed.add(SITE + "/shop/")

    for rel, content in outputs.items():
        p = root / rel
        if not p.is_file() or p.read_bytes() != content:
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(content)
    for rel in removed:
        (root / rel).unlink()
    if changes_file:
        p = Path(changes_file)
        prior = json.loads(p.read_text()) if p.exists() else []
        p.write_text(json.dumps(sorted(set(prior) | changed)) + "\n")
    print(f"shop marketing: {len(entries)} items, {len(changed)} changed URLs, {skipped} catalog items without a payment link")


def notify(root, changes_file):
    p = Path(changes_file)
    urls = json.loads(p.read_text()) if p.exists() else []
    if not urls:
        print("IndexNow: no changed URLs")
        return
    keys = [f.stem for f in root.glob("*.txt")
            if re.fullmatch(r"[0-9a-f]{32}", f.stem) and f.read_text().strip() == f.stem]
    if len(keys) != 1:
        sys.exit("expected one public IndexNow verification file")
    if any(not isinstance(u, str) or not u.startswith(SITE + "/shop/") for u in urls):
        sys.exit("invalid IndexNow URL")
    key = keys[0]
    payload = {"host": HOST, "key": key, "keyLocation": f"{SITE}/{key}.txt", "urlList": sorted(set(urls))}
    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as response:
        if response.status not in (200, 202):
            sys.exit(f"IndexNow failed: HTTP {response.status}")
        print(f"IndexNow: sent {len(payload['urlList'])} URLs (HTTP {response.status})")


def releases(root):
    cp = root / "shop/catalog.json"
    if not cp.is_file():
        print("held: no catalog")
        return
    catalog = json.loads(cp.read_text(encoding="utf-8"))
    items = catalog.get("items") if isinstance(catalog, dict) else catalog
    if not isinstance(items, list):
        sys.exit("invalid catalog: expected an items list")
    rp = safe_output(root, "hive/releases.json")
    notes = json.loads(rp.read_text(encoding="utf-8")) if rp.exists() else []
    if not isinstance(notes, list):
        sys.exit("invalid hive/releases.json")
    seen = {n["id"] for n in notes}
    added = 0
    date = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    for item in items:
        iid = item.get("id")
        if not isinstance(iid, str) or not ID.fullmatch(iid):
            sys.exit("invalid catalog item id")
        if iid in seen:
            continue
        page = local_path(item.get("page") or item.get("og") or f"/shop/item/{iid}.html")
        url = SITE + "/" + page if page and re.fullmatch(r"shop/[A-Za-z0-9_./-]+", page) and (root / page).is_file() else SITE + "/shop/"
        note = {"id": iid, "title": clean(item.get("title")) or iid, "url": url, "date": date}
        scan("\n".join(note.values()), "release note")
        notes.append(note)
        seen.add(iid)
        added += 1
    if added:
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(notes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"release notes: {added} new")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    ap.add_argument("--changes", help="write changed public URLs to this JSON file")
    ap.add_argument("--notify", help="send the changed URLs in this JSON file to IndexNow")
    ap.add_argument("--releases", action="store_true", help="append public release notes for new catalog items")
    args = ap.parse_args()
    root = args.root.resolve()
    if args.releases:
        releases(root)
        return
    if not gate(root):
        return
    if args.notify:
        notify(root, args.notify)
    else:
        generate(root, args.changes)


if __name__ == "__main__":
    main()
