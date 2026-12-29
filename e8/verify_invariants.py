#!/usr/bin/env python3
"""Exact verification of five claimed invariants. Integer/rational arithmetic only
for every asserted equality; floats appear only in subset-search eigenvalues,
which live in data.json and are labeled computed bounds, never exact claims.
"""
import itertools, json
from fractions import Fraction

out = {}

# ---- 1. F_257, order-8 subgroup, fault mask ----
p = 257
H = [pow(64, i, p) for i in range(8)]
assert pow(3, 32, p) == 64
assert H == [1, 64, 241, 4, 256, 193, 16, 253]
assert min(i for i in range(1, 300) if pow(3, i, p) == 1) == 256  # 3 primitive
assert min(i for i in range(1, 20) if pow(64, i, p) == 1) == 8
assert all((pow(x, 8, p) - 1) % p == 0 for x in H)
# quotient identity at z=218 is a definition, not a constraint:
z = 218
zH = (pow(z, 8, p) - 1) % p
lhs = 165
t = lhs * pow(zH, p - 2, p) % p
assert t == 87 and (t * zH) % p == lhs
# for ANY lhs value the same construction "verifies":
for any_lhs in range(p):
    assert ((any_lhs * pow(zH, p - 2, p) % p) * zH) % p == any_lhs
out["f257"] = {
    "H": H, "omega": 64, "z": z, "Z_H(z)": zH, "lhs": lhs, "t(z)": t,
    "isomorphism": "REFUTED: mask XOR group (Z/2)^8 has exponent 2 and 256 elements; "
                   "H is cyclic of order 8; F_257^* is cyclic of order 256 (element 3). "
                   "Neither is isomorphic to the mask group. Shared invariant is only the count 8 / 2^8.",
    "quotient_identity": "TAUTOLOGICAL at z not in H: t(z) is defined as lhs/Z_H(z), "
                         "so it holds for all 257 possible lhs values (checked exhaustively).",
}

# ---- 2. Sturmian modulo 658750, 20-bit vs 21-bit ----
DEN = 658750
assert 407096 + 251654 == DEN and 209668 + 449082 == DEN
assert 2 * DEN - 2 == 1317498
assert 2**20 - 1 == 1048575 and 2**21 - 1 == 2097151
assert 1317498 > 1048575 and 1317498 <= 2097151  # 21 bits necessary and sufficient for max sum
assert 1066108 % 2**20 == 17532  # truncation example arithmetic
out["sturmian"] = {"DEN": DEN, "max_sum": 2 * DEN - 2, "width20_max": 2**20 - 1,
                   "width21_max": 2**21 - 1, "verdict": "EXACT for operands in [0, DEN-1]"}

# ---- 3. E8 roots, frame, five-sector partition, deletion eigenvalues ----
roots = []  # scaled by 2: integer vectors, squared norm 8; actual root = v/2, norm^2 = 2
for i, j in itertools.combinations(range(8), 2):
    for si in (-2, 2):
        for sj in (-2, 2):
            v = [0] * 8; v[i] = si; v[j] = sj; roots.append(tuple(v))
for mask in range(256):
    if bin(mask).count("1") % 2:
        continue
    roots.append(tuple(-1 if mask >> i & 1 else 1 for i in range(8)))
assert len(roots) == 240
assert all(sum(x * x for x in r) == 8 for r in roots)
# full frame: sum (v/2)(v/2)^T = 60 I  <=>  sum v v^T = 240 I
S = [[sum(r[i] * r[j] for r in roots) for j in range(8)] for i in range(8)]
assert all(S[i][j] == (240 if i == j else 0) for i in range(8) for j in range(8))
# inner-product distribution against any root (scaled inner = 4 * actual inner)
from collections import Counter
for r0 in (roots[0], roots[112]):
    c = Counter(sum(a * b for a, b in zip(r0, r)) for r in roots)
    assert sorted(c.items()) == [(-8, 1), (-4, 56), (0, 126), (4, 56), (8, 1)]
# partition certificate: assignment of the 240 roots (in the order above) to 5 sectors
import os
assign_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sector_assignment.txt")
assign = [int(x) for x in open(assign_path)]
assert len(assign) == 240 and Counter(assign) == {s: 48 for s in range(5)}
for s in range(5):
    idx = [i for i, a in enumerate(assign) if a == s]
    Ss = [[sum(roots[k][i] * roots[k][j] for k in idx) for j in range(8)] for i in range(8)]
    # sector frame sum r r^T = 12 I  <=>  sum v v^T = 48 I
    assert all(Ss[i][j] == (48 if i == j else 0) for i in range(8) for j in range(8)), s
# single-root deletion, three normalizations (r norm^2 = 2):
lam_claimed = Fraction(12) - Fraction(48, 47) * 2      # 12I - (48/47) r r^T
lam_unweighted = Fraction(12) - 2                       # 12I - r r^T
lam_reweighted = Fraction(48, 47) * (12 - 2)            # (48/47)(12I - r r^T)
assert lam_claimed == Fraction(468, 47) and lam_claimed / 12 == Fraction(39, 47)
assert lam_unweighted == 10 and lam_unweighted / 12 == Fraction(5, 6)
assert lam_reweighted == Fraction(480, 47) and lam_reweighted / 12 == Fraction(40, 47)
# operator-average deletion curve: E over uniform k-subsets of a sector
avg = [str(Fraction(48 - k, 48)) for k in range(49)]
out["e8"] = {
    "roots": 240, "full_frame": "60 I_8", "sectors": "5 x 48 roots, each frame 12 I_8 (certificate verified)",
    "lambda_min_single_deletion": {
        "claimed_mixed_operator_12I-(48/47)rrT": str(lam_claimed),
        "claimed_retention": str(lam_claimed / 12),
        "unweighted_deletion_12I-rrT": str(lam_unweighted),
        "unweighted_retention": str(lam_unweighted / 12),
        "reweighted_remaining_(48/47)(12I-rrT)": str(lam_reweighted),
        "reweighted_retention": str(lam_reweighted / 12),
        "verdict": "39/47 is exact arithmetic for the mixed operator, but that operator is neither "
                   "unweighted deletion (5/6) nor reweighted remaining frame (40/47).",
    },
    "operator_average_retention_k0_to_48": avg,
    "average_note": "E[retained operator] = (1-k/48)*12 I exactly; lambda_min of the average, "
                    "not the average of lambda_min. Subset choice moves lambda_min off this line.",
}

# ---- 4. Disjoint candidate intervals ----
for v in range(8, 100000):
    istar = (v + 4) // 3
    I = istar + 1
    j = 2 * istar - 7 + 2 * ((v + 4) % 3)
    assert j >= 1
    assert I - 1 < I + 1  # interval endpoints: [1, I-1] lies strictly below [I+1, 2I-1]
out["intervals"] = {
    "disjoint": "EXACT (checked v=8..99999; trivially [1,I-1] and [I+1,2I-1] never meet)",
    "uniqueness_conclusion": "NOT IMPLIED: disjoint candidate ranges do not prove a state has at most "
                             "one parent; that needs the parent map itself proved injective / parity-classified. "
                             "The 1.7e28 branching figure is unheld (no derivation in the supplied text).",
}

# ---- 5. Non-compensation hyper-corner ----
assert 150 + (-5) == 145  # scalar sum masks the deficit; componentwise meet does not
out["noncompensation"] = {
    "admissible_set": "{v in R^8 : all I_i - C_i >= 0}, intersection of 8 half-spaces",
    "verdict": "EXACT: no surplus on one axis moves another axis boundary.",
}

print(json.dumps(out, indent=1))
print("ALL EXACT CHECKS PASS")
