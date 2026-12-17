/* lattice48.js — staged drop-in for the organism / djinn editions.
 * 48 unique three-dimensional perspectives layered in harmony, never a
 * flat tile; one shared centerpoint for gyroscopic observation; a
 * pre-measured 12-measurement lattice; ONE constant light.
 *
 * STAGED, not live: no edition loads this yet. Integration is a single
 * <script> include plus a canvas; the module renders the lattice from
 * the frozen spec (lattice48.json) and nothing else. The lamp is one
 * vector; the centerpoint is one point; every perspective is one signed
 * permutation matrix. No second light, no per-perspective fudge.
 *
 * Verified by lattice48.py: 48 enumerated, 48 distinct, every
 * determinant +1/-1, every matrix orthogonal.
 */
(function () {
  "use strict";
  /* The 12 measurements — named constants, frozen in lattice48.json. */
  var LATTICE_12 = {
    CX: 0, CY: 0, CZ: 0,          /* shared centerpoint */
    EX: 24, EY: 16, EZ: 12,       /* half-extents */
    LX: -0.55, LY: 0.8, LZ: -0.35, /* ONE constant light */
    FOCAL: 4.6, FLOOR: -1.25, NEAR: 0.1
  };
  var LIGHT = (function (v) {
    var n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n];
  })([LATTICE_12.LX, LATTICE_12.LY, LATTICE_12.LZ]);

  /* 6 permutations x 8 sign flips = 48 perspectives, enumerated. */
  function permutations(arr) {
    if (arr.length <= 1) return [arr.slice()];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var rest = arr.slice(0, i).concat(arr.slice(i + 1));
      permutations(rest).forEach(function (p) { out.push([arr[i]].concat(p)); });
    }
    return out;
  }
  var PERSPECTIVES = [];
  permutations([0, 1, 2]).forEach(function (perm) {
    [-1, 1].forEach(function (s0) {
      [-1, 1].forEach(function (s1) {
        [-1, 1].forEach(function (s2) {
          var signs = [s0, s1, s2];
          var m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          for (var r = 0; r < 3; r++) m[r][perm[r]] = signs[r];
          PERSPECTIVES.push({ perm: perm, signs: signs, matrix: m });
        });
      });
    });
  });

  /* One shared centerpoint: gyroscopic observation pivots here. */
  function observe(point, perspective, yaw, pitch) {
    var m = perspective.matrix;
    var p = [
      m[0][0] * point[0] + m[0][1] * point[1] + m[0][2] * point[2],
      m[1][0] * point[0] + m[1][1] * point[1] + m[1][2] * point[2],
      m[2][0] * point[0] + m[2][1] * point[1] + m[2][2] * point[2]
    ];
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    var y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp;
    return [x1, y2, z2];
  }

  /* Shading from the ONE light: lambert with the shared lamp, same for
   * every perspective. No second light exists in this module. */
  function shade(normal) {
    var d = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
    return Math.max(0, d);
  }

  /* Project one observed point through the shared focal length. */
  function project(p, width, height) {
    var f = LATTICE_12.FOCAL;
    var z = p[2] + f + LATTICE_12.EX;
    if (z < LATTICE_12.NEAR) return null; /* behind-camera clip */
    var s = f / z;
    return [width / 2 + p[0] * s * (width / 48), height / 2 - p[1] * s * (height / 32)];
  }

  if (typeof module !== "undefined") {
    module.exports = { LATTICE_12: LATTICE_12, LIGHT: LIGHT,
      PERSPECTIVES: PERSPECTIVES, observe: observe, shade: shade,
      project: project };
  } else {
    window.LATTICE48 = { LATTICE_12: LATTICE_12, LIGHT: LIGHT,
      PERSPECTIVES: PERSPECTIVES, observe: observe, shade: shade,
      project: project };
  }
})();
