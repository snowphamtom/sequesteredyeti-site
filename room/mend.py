"""Small repairs the keeper puts back whenever a generated page is written again without them. Run from the top of the site.

    python3 room/mend.py

Each repair looks only for its own mark, so running it twice changes nothing. It never changes words or figures.
"""
from pathlib import Path

MENDS = {   # page: (mark, what is added just before </head>)
    "vault/index.html": ("room-mend-narrow", "<style>/* room-mend-narrow: long values may wrap on a phone */@media (max-width:760px){.line{flex-wrap:wrap}.line .v,.line .target{white-space:normal;overflow-wrap:anywhere;min-width:0}}</style>\n"),
}
for page, (mark, add) in MENDS.items():
    p = Path(page); s = p.read_text(encoding="utf-8")
    if mark in s or s.count("</head>") != 1: continue
    p.write_text(s.replace("</head>", add + "</head>"), encoding="utf-8", newline="\n"); print("mended", page)

# The living site page is written by a generator that does not know the shop, so its way to the games goes back in above the first section.
p = Path("app/index.html"); s = p.read_text(encoding="utf-8")
DOOR = '<section id="room-mend-games"><h2>The games</h2>\n<p>Free to play in your browser. Own one for $5, or all nine for $25.</p>\n<p><a href="/games/" style="display:inline-block;padding:13px 22px;border:1px solid #c9a45c;border-radius:999px;color:#e8c87e;text-decoration:none">See the games</a></p></section>\n\n'
if "room-mend-games" not in s and "<section>" in s:
    p.write_text(s.replace("<section>", DOOR + "<section>", 1), encoding="utf-8", newline="\n"); print("mended app/index.html")
