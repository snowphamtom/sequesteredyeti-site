"""The dresser of the visual hive: one look for every reading page.

    python3 hive/dress.py            dress every page on the list that is not dressed yet
    python3 hive/dress.py --check    change nothing, name the pages that are not dressed (exit 1 if any)

The front page sets the standard: obsidian ground, pearl words, gold for lines and actions, green held, red broke, light from above.
Pages here were written at different times in white, navy, teal, brown and terminal black. For each one this reads the page's own style
rules, sorts every colour by the work it does (ground, words, line) and by its hue, and gives it the matching colour of the standard,
then links /assets/look.css for the lettering, the slabs and the light. Words, figures, scripts and layout are not touched.
A dressed page carries data-look on its <html> tag, so nothing is done twice, and a page its maker writes again is dressed again.
Games, toys, paintings, the children's pages and /inferno/ keep the art they were given and are not on the list.
"""
import math, re, sys
from pathlib import Path
ROOT = Path(__file__).parent.parent
LIGHT = """boards boards/data-biography boards/diu-status boards/full-fix boards/monetization-derivation boards/monetization-odds boards/position-examination
app corpus djinn index organism record census crossings decoder kimberling examine perspectives value lattice seraphim DRAWING_ROOM microsoft
matrixx rff1 srat20 swarm software/live-cycle""".split()
DARK = """data data/anchor data/codec-sets data/genesis-census data/hdl-decoders data/kimberling data/spectral data/v4-sidon data/verify
time swarm-ai glutton-ai prime twenty-one kimberling/perspectives kimberling/perspectives/showcase.html kimberling/walks pass lean working-copy
altyerr/tools/gather-cycle-organize enter forge vault relay forge-studio monetize sbir derivatives software/gate.html work/glass watch games living living/fold living/swarm yeti altyerr/calibrate.html horizon/calibrate.html""".split() + sorted(f"toy-universe-inception/{p.name}" for p in (ROOT / "toy-universe-inception").glob("*.html"))
ART = "enter forge yeti forge-studio monetize sbir derivatives living living/fold living/swarm".split()      # a picture or a program fills the page: colours only, the lettering of the body stays
PEARL, DIM, GOLD, BRIGHT, GREEN, RED, AMBER, VIOLET, NIGHT = "#eef2f5", "#aeb9c2", "#c9a45c", "#e8c87e", "#6ee7b7", "#f2a196", "#f5b04c", "#a78bfa", "#07080d"
LINK = '<link rel="stylesheet" href="/assets/look.css">'
COLOUR = re.compile(r"#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|\b(?:rgba?|oklch)\([^()]*(?:var\([^()]*\)[^()]*)?\)|(?<![-\w])(?:white|black)(?![-\w])")

def lch(r, g, b):
    r, g, b = (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (r, g, b))
    l, m, s = (.4122214708*r + .5363325363*g + .0514459929*b) ** (1/3), (.2119034982*r + .6806995451*g + .1073969566*b) ** (1/3), (.0883024619*r + .2817188376*g + .6299787005*b) ** (1/3)
    A, B = 1.9779984951*l - 2.4285922050*m + .4505937099*s, .0259040371*l + .7827717662*m - .8086757660*s
    return .2104542553*l + .7936177850*m - .0040720468*s, math.hypot(A, B), math.degrees(math.atan2(B, A)) % 360
def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
def read(c):
    """A colour as (lightness, chroma, hue, alpha), or None when it depends on something this cannot see."""
    if c in ("white", "black"): return (1, 0, 0, 1) if c == "white" else (0, 0, 0, 1)
    if c[0] == "#":
        h = c[1:]; h = "".join(x * 2 for x in h) if len(h) < 5 else h
        return (*lch(*rgb(h[:6])), int(h[6:], 16) / 255 if len(h) == 8 else 1)
    body = c[c.index("(") + 1:-1]; tw = re.search(r"/\s*var\([^()]*\)", body); body = body.replace(tw[0], "") if tw else body
    if "var" in body or "from" in body or "calc" in body: return None
    n = [x for x in re.split(r"[\s,/]+", body.strip()) if x]; f = lambda x, k=1: float(x[:-1]) / 100 if x.endswith("%") else float(x) / k
    try: a = f(n[3]) if len(n) > 3 else 1; return (f(n[0]), f(n[1]), float(n[2].replace("deg", "")), a) if c.startswith("oklch") else (*lch(*(f(x, 255) for x in n[:3])), a)
    except (ValueError, IndexError): return None
def write(h, a): return h if a >= .995 else "rgba(%d,%d,%d,%s)" % (*(round(x * 255) for x in rgb(h)), f"{a:.3f}".rstrip("0").rstrip("."))
def family(L, C, H):
    if C < .03 or (L < .3 and C < .06) or (200 < H < 290 and L < .5 and C < .055): return "plain"
    return "red" if H < 42 or H >= 350 else "amber" if H < 68 else "gold" if H < 112 else "green" if H < 172 else "blue" if H < 285 else "violet"
HUES = {"red": RED, "amber": AMBER, "gold": BRIGHT, "green": GREEN, "blue": BRIGHT, "violet": VIOLET}
def words(L, C, H, a, light, sel):
    k = family(L, C, H)
    if k == "plain": h = (PEARL if L < .38 or L > .85 else DIM) if light else PEARL if L > .86 else DIM if L > .3 else NIGHT
    elif light and k == "violet": h = DIM
    elif k in ("blue", "violet") and C < (.075 if k == "blue" else .13) and L > .5: h = PEARL if L > .9 else DIM
    elif k == "gold" and L > .87 and C < .09: h = PEARL
    else: h = GOLD if k == "gold" and not light and .55 < L < .78 else HUES[k]
    return write(h, max(a, .62) if a < 1 else 1)
def ground(L, C, H, a, light, sel):
    k, action = family(L, C, H), re.search(r"button|btn|#accept\b|#enter\b|\.act\b", sel)
    if k == "plain" or (L < .42 and k in ("blue", "gold", "violet")):
        if light and L > .55: h = (NIGHT if re.search(r"(^|[\s,])(html|body|:root)\b|^--(bg|ground|paper)$", sel) else "#0c0e16") if L > .985 or sel == "--bg" else "#10131c" if L > .93 else "#1c202d"
        elif light: h = BRIGHT if action and a > .9 else "#12141f"
        elif L > .8: h = PEARL
        else: h = NIGHT if L < .17 else "#0c0e16" if L < .235 else "#12141f" if L < .34 else "#1c202d"
        return write(h, a)
    if L > .86 and light or L < .42: return write(HUES[k], min(a, .12))
    if a < .5: return write(GOLD if k in ("blue", "gold") else HUES[k], a * (.6 if k == "blue" else 1))
    return write(GOLD if k == "gold" and L < .8 else HUES[k], a)
def line(L, C, H, a, light, sel):
    k = family(L, C, H)
    if k == "plain" or (k == "blue" and C < .075): return write(PEARL, .14 if a > .3 else a)
    return write(GOLD if k in ("gold", "blue") else HUES[k], min(a, .55))
def glow(L, C, H, a, light, sel):
    k = family(L, C, H); return write("#000000" if L < .6 else PEARL, a) if k == "plain" else write(GOLD if k in ("gold", "blue") else HUES[k], a)
JOB = lambda p: ground if p.startswith("background") else line if re.match(r"border|outline|text-decoration", p) else glow if "shadow" in p or p == "filter" else words if re.match(r"color|fill|stroke|caret|accent-color|-webkit-text", p) else None
def turn(v, job, light, sel):
    keep = []; v = re.sub(r"url\([^)]*\)", lambda m: keep.append(m[0]) or f"\0{len(keep)-1}\0", v)
    v = COLOUR.sub(lambda m: job(*c, light, sel) if (c := read(m[0])) else m[0], v)
    return re.sub("\0(\\d+)\0", lambda m: keep[int(m[1])], v)
def lum(h): r, g, b = (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb(h)); return .2126*r + .7152*g + .0722*b
def contrast(a, b): x, y = sorted((lum(a), lum(b)), reverse=True); return (x + .05) / (y + .05)
DECL = re.compile(r"(?P<p>(?<![-\w])(?:--)?[a-zA-Z][-\w]*)\s*:\s*(?P<v>(?:[^;{}\"']|\"[^\"]*\"|'[^']*'|url\([^)]*\))+)")
def rules(css, light, var):
    def one(m):
        sel = re.sub(r"/\*.*?\*/", "", m[1], flags=re.S).strip()
        def decl(d):
            p, v = d["p"], d["v"]; job = var.get(p) if p.startswith("--") else JOB(p.lower())
            return d[0][:d.start("v") - d.start()] + turn(v, job, light, p if p.startswith("--") else sel) if job else d[0]
        body = DECL.sub(decl, m[2]); plain = lambda x: "#" + "".join(c * 2 for c in x[1:]) if x and len(x) == 4 else x
        now = {d["p"].lower(): d["v"].replace("!important", "").strip() for d in DECL.finditer(body)}
        flat = lambda v: plain(TABLE.get(v[4:-1].strip().split(",")[0], "") if v.startswith("var(") else v)
        bg, fg = flat(now.get("background", now.get("background-color", ""))), flat(now.get("color", ""))
        if re.fullmatch("#[0-9a-fA-F]{6}", bg or "") and re.fullmatch("#[0-9a-fA-F]{6}", fg or "") and contrast(bg, fg) < 4.5:
            body = re.sub(r"((?<![-\w])color\s*:\s*)[^;!}]+", lambda c: c[1] + max((NIGHT, PEARL), key=lambda x: contrast(x, bg)), body)
        return m[1] + "{" + body + "}"
    return re.sub(r"([^{}]*)\{([^{}]*)\}", one, css)
TABLE = {}
def dress(page, at):
    s = page.read_text(encoding="utf-8"); light = at in LIGHT
    styles = list(re.finditer(r"(<style[^>]*>)(.*?)(</style>)", s, re.S | re.I)); every = "\n".join(m[2] for m in styles) + "\n" + "\n".join(re.findall(r'style="([^"]*)"', s))
    use = {}
    for d in DECL.finditer(every):
        for n in re.findall(r"var\((--[\w-]+)", d["v"]): use.setdefault(n, set()).add(JOB(d["p"].lower()))
    var = {}
    for n in set(re.findall(r"(--[\w-]+)\s*:", every)):
        u = use.get(n, set()) - {None}
        var[n] = (ground if re.search(r"bg|paper|surface|panel|ground|field|deep|void|blue|navy|alt|wall|tint|ink-[0-3]$", n) else words) if ground in u and words in u else ground if ground in u else words if words in u else line if line in u else glow if glow in u else None
        if var[n] is None and re.search(r"bg|panel|surface|ink-[0-3]$", n): var[n] = ground
        elif var[n] is None and re.search(r"ink|gold|fg|mut|dim", n): var[n] = words
    TABLE.clear(); TABLE.update({d["p"]: v for d in DECL.finditer(every) if d["p"].startswith("--") and var.get(d["p"]) and (v := turn(d["v"].strip(), var[d["p"]], light, d["p"]))})
    s = re.sub(r"(<style[^>]*>)(.*?)(</style>)", lambda m: m[1] + rules(m[2], light, var) + m[3], s, flags=re.S | re.I)
    parts = re.split(r"(<script\b.*?</script>|<style\b.*?</style>)", s, flags=re.S | re.I)
    for i in range(0, len(parts), 2):
        parts[i] = re.sub(r'(<(\w+)[^>]*?\sstyle=")([^"]*)(")', lambda m: m[0] if "hive-home" in m[0] else m[1] + rules(m[2] + "{" + m[3] + "}", light, var)[len(m[2]) + 1:-1] + m[4], parts[i])
        if light: parts[i] = re.sub(r"<(text|tspan|rect|circle|path|line|polyline|polygon|ellipse|g)\b[^>]*>", lambda m: re.sub(r'\b(fill|stroke)="([^"]+)"', lambda a: f'{a[1]}="{turn(a[2], words if a[1] == "stroke" or m[1] in ("text", "tspan") else ground, light, "svg")}"', m[0]), parts[i])
        parts[i] = re.sub(r'(<meta name="theme-color" content=")[^"]*', rf"\g<1>{NIGHT}", parts[i])
    if at in ("kimberling", "seraphim"):      # these two draw their figures in ink on white
        ink = lambda L, *c: (ground if L > .86 else words)(L, *c)
        for i in range(1, len(parts), 2):
            if parts[i].lower().startswith("<script"): parts[i] = re.sub(r"(?<=['\"])#[0-9a-fA-F]{6}(?=['\"])", lambda m: turn(m[0], ink, True, "figure"), parts[i])
    if at in ART:      # a built app keeps its palette and its page-wide pictures inside its script
        for i in range(1, len(parts), 2):
            if not parts[i].lower().startswith("<script"): continue
            own = lambda n: ground if re.search(r"bg|surface", n) else line if "border" in n else words if re.search(r"text|accent|glow|success|warning|ice|gold", n) else None
            parts[i] = re.sub(r":root\s*\{[^{}]*\}", lambda m: DECL.sub(lambda d: f"{d['p']}: {turn(d['v'], own(d['p']), False, d['p'])}" if own(d["p"]) else d[0], m[0]), parts[i])
            parts[i] = re.sub(r'(\bbackground(?:Image|Color)?:\s*")([^"]*)(")', lambda m: m[1] + turn(m[2], ground, False, "") + m[3], parts[i])
    s = "".join(parts)
    def policy(m):
        t = m[0]
        if "style-src" in t and "'self'" not in re.search(r"style-src[^;\"]*", t)[0]: t = t.replace("style-src", "style-src 'self'", 1)
        if "font-src" not in t and "default-src 'none'" in t: t = t.replace("default-src 'none'", "default-src 'none'; font-src 'self'", 1)
        return t
    s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', policy, s)
    s = re.sub(r'<link rel="preload"[^>]*InterVariable[^>]*>\n?', "", s)
    look = "colour" if at in ART else "light" if at in LIGHT else "dark"
    if s.count("</head>") != 1 or not re.search(r"<html\b", s): return False
    s = re.sub(r"<html\b", f'<html data-look="{look}"', s, count=1).replace("</head>", LINK + "</head>")
    page.write_text(s, encoding="utf-8", newline="\n"); return True
if __name__ == "__main__":
    waiting = []
    for at in LIGHT + DARK:
        page = ROOT / at if at.endswith(".html") else ROOT / at / "index.html"
        if page.exists() and not re.search(r"<html\b[^>]*data-look=", page.read_text(encoding="utf-8")): waiting.append((page, at))
    if "--check" in sys.argv: print("\n".join(a for _, a in waiting) or "every page is dressed"); sys.exit(bool(waiting))
    for page, at in waiting: print(("dressed " if dress(page, at) else "CANNOT DRESS ") + at)
    print(f"{len(waiting)} pages were waiting")
