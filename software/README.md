# Living software S55

Downloadable, self-contained tools. Python 3.10+, standard library only. Nothing here contacts the network except `claude_push_live.py` (git) and an optional local ComfyUI check in `ENTIRE_SOFTWARE.py`.

| File | What it does | Check |
|---|---|---|
| `living_ecosystem.py` | Progressive frequency cycle: f_n = 50n/21 Hz, 48 steps, residual admission gate, sha256 ledger | `python living_ecosystem.py` exits 0 |
| `chioni_omega.py` | Chioni OMEGA measured world engine | `python chioni_omega.py` |
| `omega_swarm.py` | 7 verifier genomes + adversary, unanimous judge | `python omega_swarm.py chioni_omega.py` |
| `claude_push_live.py` | Gated, never-force push; refuses to drop live lines | `python claude_push_live.py living-residual` |
| `ENTIRE_SOFTWARE.py` | Local scan, canonical merge (copies only, never deletes) | `python ENTIRE_SOFTWARE.py --selftest` |
| `GATHER_CYCLE_ORGANIZE.py` | Gather, cycle to a fixed point, organize (copies only) | `python GATHER_CYCLE_ORGANIZE.py --selftest` |
| `gate.html` | Origin → admission gate → live, running in the browser | open it |

Both scanners skip any folder named `private`, keep plate 15/16 copies (flagged for review, never planned as dead), stream their hashes, and write UTF-8. Their outputs are personal: keep ORGANIZED_RAW, CANONICAL_CLAUDE_MERGE, manifests and indexes on your own disk. Never commit them.

Verify a download: `sha256sum -c SHA256SUMS`.
