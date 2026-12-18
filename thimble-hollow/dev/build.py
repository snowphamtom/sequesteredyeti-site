"""Builds the playable page and the one-file download from the sources.  Run: npm run build
Sources: ../*.js and page.html.  Generated: ../index.html, ../thimble-hollow.html, ../sw.js, ../icon-*.png"""
import re, base64, hashlib, pathlib
from PIL import Image
V = pathlib.Path(__file__).resolve().parent; D = V.parent
JS = ['pets.js', 'pets_b.js', 'pets_c.js', 'packs.js', 'props.js', 'shop.js', 'loot.js', 'game.js']
h = (V/'page.html').read_text()
assert re.findall(r'<script src="([a-z_]+\.js)"', h) == JS, 'page.html and JS list differ'
h = re.sub(r'<link rel="stylesheet" href="https://fonts[^>]+>\n|<meta name="claude:search"[^>]+>\n', '', h)
head = '''<meta name="description" content="Grab coins, find the hidden snowcaps, sneak up on the thieves and get out before the bell.">
<meta name="theme-color" content="#5b4a9c">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Thimble Hollow">
'''
site = head + '''<link rel="canonical" href="https://sequesteredyeti.art/thimble-hollow/">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png">
<meta property="og:title" content="Thimble Hollow"><meta property="og:type" content="website"><meta property="og:url" content="https://sequesteredyeti.art/thimble-hollow/">
<meta property="og:description" content="A nonstop game of hide-and-seek, treasure and tiny creatures."><meta property="og:image" content="https://sequesteredyeti.art/thimble-hollow/icon-1024.png">
'''
font = '@font-face{font-family:"Baloo 2";src:url(%s) format("woff2");font-weight:400 800;font-display:swap}\n'
tag = re.search(r'<script src="https://cdn[^"]+three[^"]+"></script>', h).group(0)
# site page
s = h.replace('<style>', site + '<style>\n' + font % 'baloo-2.woff2', 1).replace(tag, '<script src="three.min.js"></script>')
s, n = re.subn(r'(work too</small>)(</div>)', r'\1<a href="thimble-hollow.html" download="Thimble Hollow.html">Download to play offline</a>\2', s); assert n == 1
s = s.replace('#start small{', '#start a{color:#fff;font-size:15px;padding:10px}#start small{', 1)
s = s.replace('</body>', "<script>if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});</script>\n</body>")
# every script address carries the build number, so a browser can never mix two versions
ver = hashlib.sha1(b''.join([s.encode(), *((D/f).read_bytes() for f in JS)])).hexdigest()[:10]
for f in JS: s = s.replace(f'src="{f}"', f'src="{f}?v={ver}"')
(D/'index.html').write_text(s)
# one-file download
safe = lambda t: t.replace('</script', '<\\/script')
o = h.replace('<style>', head + '<style>\n' + font % ('data:font/woff2;base64,' + base64.b64encode((D/'baloo-2.woff2').read_bytes()).decode()), 1)
o = o.replace(tag, '<script>' + safe((D/'three.min.js').read_text()) + '</script>')
for f in JS: o = o.replace(f'<script src="{f}"></script>', '<script>' + safe((D/f).read_text()) + '</script>')
assert '<script src' not in o
(D/'thimble-hollow.html').write_text(o)
# offline cache: the version follows the content, so phones always pick up a new build
files = ['./', 'index.html', 'manifest.webmanifest', 'three.min.js', *JS, 'baloo-2.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png']
w = (D/'sw.js').read_text()
w = re.sub(r"const VERSION = '[^']+'", f"const VERSION = 'thimble-hollow-{ver}'", w)
w = re.sub(r"const FILES = \[.*?\];", "const FILES = [" + ', '.join(f"'{f}'" for f in files) + "];", w)
w = w.replace('c.addAll(FILES)', "c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))")
(D/'sw.js').write_text(w)
for name, out, sizes in [('icon.png', 'icon', (180, 192, 512, 1024)), ('icon-maskable.png', 'icon-maskable', (192, 512))]:
    im = Image.open(V/name).convert('RGB')
    for z in sizes: im.resize((z, z), Image.LANCZOS).quantize(200).save(D/f'{out}-{z}.png')
print('built', ver)
