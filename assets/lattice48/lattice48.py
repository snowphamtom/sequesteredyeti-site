#!/usr/bin/env python3
"""lattice48 — the 48-perspective 3D lattice for the organism/djinn editions.

Staged, not live. Taylor's Dec 8 direction: 48 unique three-dimensional
perspectives layered in harmony, never a flat tile; a mutually shared
centerpoint for gyroscopic observation; a pre-measured 12-measurement
3D lattice; one constant light with reflections, shadows, angles, and
motion from reality.

The 48 are the exact group action the house already holds (Halloween Web
Builder starting line: 6 permutations x 8 sign flips = 48, enumerated in
code). Each perspective is a signed permutation matrix: it permutes the
three axes and flips signs. Every perspective is individual and unique —
no two the same, ever — and each is verified here: 48 enumerated, 48
distinct, every determinant +1 or -1, every matrix orthogonal.

THE 12 MEASUREMENTS (the pre-measured lattice — named constants, not
tunable guesses; the lamp is the house lamp L from the Halloween build):
  centre (3): CX, CY, CZ — the shared centerpoint, origin of the lattice
  extents (3): EX, EY, EZ — half-extents of the lattice volume
  lamp (3): LX, LY, LZ — the ONE constant light vector (normalized)
  optics (3): FOCAL, FLOOR, NEAR — focal length, floor plane, near clip

ONE LIGHT: a single lamp vector drives every surface in every
perspective. No second light is ever added; the lamp angle is the one
tunable, and it moves for all 48 perspectives together.

Usage: python3 lattice48.py — enumerates, verifies, and writes
lattice48.json (the frozen spec) + checks lattice48.js parses.
"""
import itertools
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).parent

# The 12 measurements — named constants of the lattice.
LATTICE_12 = {
    # shared centerpoint (gyroscopic observation pivots here)
    "CX": 0.0, "CY": 0.0, "CZ": 0.0,
    # half-extents of the lattice volume
    "EX": 24.0, "EY": 16.0, "EZ": 12.0,
    # ONE constant light (Halloween lamp L = norm([-.55, .8, -.35]))
    "LX": -0.55, "LY": 0.8, "LZ": -0.35,
    # optics: focal length, floor plane, near clip
    "FOCAL": 4.6, "FLOOR": -1.25, "NEAR": 0.1,
}


def enumerate_48():
    """6 axis permutations x 8 sign flips = 48 signed permutation matrices."""
    perspectives = []
    for perm in itertools.permutations((0, 1, 2)):
        for signs in itertools.product((-1, 1), repeat=3):
            m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
            for row, axis in enumerate(perm):
                m[row][axis] = signs[row]
            perspectives.append({"perm": list(perm), "signs": list(signs),
                                 "matrix": m})
    return perspectives


def det3(m):
    return (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
            - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
            + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))


def main():
    p = enumerate_48()
    keys = [json.dumps(x["matrix"], separators=(",", ":")) for x in p]
    dets = [det3(x["matrix"]) for x in p]
    # orthogonality: M x M^T == I for every perspective
    orthogonal = all(
        all(sum(m[r][k] * m[c][k] for k in range(3)) == (1 if r == c else 0)
            for c in range(3)) for r in range(3)
        for m in (x["matrix"] for x in p))
    checks = {"count": len(p), "distinct": len(set(keys)),
              "determinants_pm1": all(d in (1, -1) for d in dets),
              "determinants_plus": dets.count(1),
              "determinants_minus": dets.count(-1),
              "orthogonal_all": orthogonal}
    assert checks["count"] == 48 and checks["distinct"] == 48
    assert checks["determinants_pm1"] and checks["orthogonal_all"]
    spec = {"lattice_12": LATTICE_12,
            "one_light": [LATTICE_12["LX"], LATTICE_12["LY"], LATTICE_12["LZ"]],
            "centerpoint": [LATTICE_12["CX"], LATTICE_12["CY"], LATTICE_12["CZ"]],
            "perspectives": p, "checks": checks}
    (HERE / "lattice48.json").write_text(json.dumps(spec, indent=2))
    js = HERE / "lattice48.js"
    r = subprocess.run(["node", "--check", str(js)], capture_output=True, text=True)
    print(json.dumps({"checks": checks, "spec_bytes": (HERE / "lattice48.json").stat().st_size,
                      "js_bytes": js.stat().st_size,
                      "js_parses": r.returncode == 0}, indent=2))


if __name__ == "__main__":
    main()
