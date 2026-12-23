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
