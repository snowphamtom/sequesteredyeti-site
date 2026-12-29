# hive/seeds — weightless fractal expansion

Deterministic, zero-AI expansion of the hive. Written only by `.github/workflows/expand.yml`
running `tools/expand.py`.

- `gen-<N>.json`: the seeds checked in generation N, with their verification.
- `index.json`: every seed, the frontier for the next generation, and per-generation counts.

A seed is `{id, lane, perspective, purpose: {goal, moves}, target, parent, parent_sha, generation, verified: {status, content_sha256, checked_at}}`.
`id` is sha256 of lane + target. A seed without a purpose is never written.

Generation 0 is one seed per lane in `hive/board.json`. A seed is verified when its target
answers HTTP 200; its children are same-host pages linked from it that are not seeded yet,
or, for the network-reach lane, the public repos of snowphamtom. Expansion stops at the first
generation that yields no new verified seed. Later scheduled runs re-check known targets and
commit only if a content hash changed or a new page appeared.

Never seeded or crawled: the no-touch paths (games/spades, sw.js, coin-vault, paid.json,
checkout/coin code, /altyerr/chioni/, /value/, /vault/, workflows), Taylor's deliberately public
paths, query strings, fragments, and binary or media files.
