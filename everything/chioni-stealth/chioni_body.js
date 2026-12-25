/* chioni_body.js — Chioni, the 22 cm hatchling, as a set of ellipsoids for Chameleon Pavilion.
   Plain JS, no dependencies. Defines one global function chioniParts(t, gait, curl) and one global const CHIONI_LOOK.

   SOURCES (short names used in comments):
     BP    = chioni/BLUEPRINT.md (locked canon)
     CANON = vault Memory/"Canon for rendering.md" (numbers by what they drive; conflicts C1-C20). Canon beats code.
     EGG   = SNOW_exact_calculations (cited through CANON, by section)
     SW    = snow_full_software.py (cited through CANON, by line)
     CODE  = chioni/index.html (CORE block l.29-41, profile/limbs l.96-147, walking wave l.253-273, materials l.312-355)
     SCULPT= chioni/sculpt_data.json (head parts measured off master plate 12, metres at x192 -> divide by 192)

   FRAME: metres, +x forward (snout), +y up, +z = her right side, origin on the ground under her chest
     (chest = the sternum / manifold station, s = 5.5 cm from the snout: CODE l.372 "chest, s = 5.5 cm").
   PRIMITIVE: {kind:"ellipsoid", c:[x,y,z], r:[rx,ry,rz], yaw, pitch, mat}
     r[0] is the ellipsoid's long/forward axis. Orientation = Ry(yaw) * Rz(pitch) (three.js Euler order 'YZX'):
       axis0 = ( cos(pitch)cos(yaw),  sin(pitch), -cos(pitch)sin(yaw) )
       axis1 = (-sin(pitch)cos(yaw),  cos(pitch),  sin(pitch)sin(yaw) )
       axis2 = ( sin(yaw),            0,           cos(yaw)           )
     So yaw > 0 turns the forward axis toward -z (her left); pitch > 0 raises it.

   BODY PLAN (canon split, conflict C17 resolved as snout-vent): head 0-3.2 cm (head ellipsoid, BP), neck 3.2-4.0 (9 cervical),
     trunk 4.0-9.5 (18 dorsal + 2 sacral; 18 dorsal over 5.5 cm as CODE l.256), vent at 9.5 cm (BP "snout-vent 9.5 cm";
     EGG section 2 "head/neck 9.5 + body/tail 12.5"), tail 9.5-22.0 = 12.5 cm of 42 caudal (CODE l.500 "42 caudal over 12.5 cm"),
     gold tip the last 6.3 mm (EGG section 2). Fore girdle s 4.3, hind girdle s 9.0.
   MEAN BODY RADIUS: the radius profile is scaled at load so head ellipsoid + body tube = 40.00 cm3 (42 g at 1050 kg/m3, BP),
     i.e. the canon mean radius sqrt(40/(pi*22)) = 0.761 cm over 22 cm (CANON section 1).
*/
const CHIONI_LOOK = {
  skin: {
    // Pearl albedo (.80,.79,.82) [CANON colours, from Memory "Chioni measured form"; used linear in CODE] scaled to dorsal
    // reflectance 0.72 [SW l.30-32 via CANON "Reflectance"; CANON render-change item 5]: x 0.72/0.794 luminance.
    albedo: [0.7252, 0.7161, 0.7433],
    albedo_ventral: [0.6144, 0.6067, 0.6297],     // ventral reflectance 0.61 [SW l.30-32], same scaling
    reflectance: { dorsal: 0.72, ventral: 0.61, palm: 0.68 },   // SW l.30-32, SW-lock (CANON section 1)
    look: "pearl-white, glossy, wet-looking pebbled skin; lavender/opal sheen at grazing angles",   // BP Look (plates 01, 12)
    thickness_mm: 0.80,                            // layer sum 0.12+0.08+0.05+0.45+0.10 (EGG section 8); BP heading says 0.70 -> C10, use 0.80
    scale_mm: [1.10, 0.90, 0.08],                  // EGG section 8 / BP; render by size, not by count 3,000 (C4)
    scale_exposed_mm: [0.72, 0.78],                // (1.10-0.38) x (0.90-0.12), overlap 0.38 along / 0.12 across (BP; CANON)
    mucus_n: 1.34,                                 // CODE CORE l.39 (animal mucus 1.337-1.385)
    sss: {                                         // CODE CORE l.38: Jensen et al. 2001 pale skin, scattering x phi^4 by leucophores
      sigma_a_per_mm: [0.013, 0.070, 0.145],
      sigma_s_prime_per_mm: [1.09, 1.59, 1.79],
      sigma_s_scale: 6.854,                        // phi^4 (CODE l.38)
      eta: 1.3
    },
    roughness: 0.22,                               // CODE l.336 scale crown roughness .22 (between-scale .5)
    iridescence: {
      platelet_nm: 80,                             // CANON render item 8 / C11: d = 80 nm (canon range 80-120 nm, EGG section 8 / BP)
      platelet_range_nm: [80, 120],                // EGG section 8, BP skin layers
      n: 1.83,                                     // guanine, Memory "Chioni shell" via CANON
      peak_nm_normal: 585.6,                       // lambda = 4 d sqrt(n^2 - sin^2 th) at th=0 (CANON guanine section)
      peak_nm_35deg: 556.1,                        // = BP "peak 556 nm", reached at 35 deg (CANON C11)
      peak_nm_grazing: 490.4,                      // same formula at 90 deg
      shift: "structural colour, no pigment: warm pink-gold (586 nm) at normal incidence, through 556 nm yellow-green at 35 deg, " +
             "to cyan-green (490 nm) at grazing; reads as lavender/opal sheen at grazing over the pearl base (EGG section 8 'pink <-> green'; BP Look). " +
             "C11: a 556 nm peak at normal would need d = 76 nm, below the stated range; we keep 80 nm and let 556 nm fall at 35 deg."
    },
    manifold_glow: { hex: "#7FD8FF", linear: [0.2122, 0.6867, 1.0000], period_s: 2.88,   // ice-blue (Memory "Chioni shell"; CODE l.373); breath period (render choice, C16)
      organ_cm: [1.8, 1.2, 0.7], station_s_cm: 5.5 }   // EGG section 6 / BP (C13: not the code's 4.5 mm ring); CODE l.372 chest s
  },
  eye: {
    diameter_mm: 4.2,                              // BP "4.200 mm"; EGG section 7; CODE EYR=.0021 m (C7: SW's 4.2 cm is wrong)
    hex: "#0A0A0A", albedo: [0.0030, 0.0030, 0.0030],   // BP; sRGB 10/255 -> linear
    pupil: false,                                  // BP pupil-less dome; ATLAS shows iris+pupil -> C8, BP locked wins
    roughness: 0.05, F0: 0.035,                    // CODE l.347 (wet glossy dome)
    tear_film_mm: 0.008, cornea_mm: 0.12, membrane_mm: 0.02,   // BP Eyes; EGG section 7
    speckles: { colours_linear: [[1, 1, 1], [1, 0.8, 0.4], [0.75, 0.55, 1], [0.4, 1, 0.7]],   // white, gold, violet, emerald (BP; CODE l.962)
      count_per_eye: 720 },                        // hatchling stage count (EGG section 0.2; C9 chosen: 720 per stage)
    flash: { nm: 556, hex: "#A8FF00", linear: [0.3916, 1.0, 0.0],   // EGG section 10; hex by Bruton wavelength->RGB (CANON, approximate)
      cycle_s: 0.420, phases: 7, phase_ms: 60, emit_window_s: [0.180, 0.240], burst_W: 7.0 }   // EGG section 10 (C15: 7 phases; C12: 7.0 W burst)
  },
  gill: {
    hex: "#FF8AA8", albedo: [1.0, 0.2542, 0.3916],      // CODE l.349 "#FF8AA8" (no canon hex exists, CANON colours); BP "axolotl pink"
    albedo_tip_linear: [1.0, 0.70, 0.78],               // CODE l.349 (pink -> pinkish-white toward the filament tips; ATLAS p2 Fig 1)
    translucency: 0.55, roughness: 0.18,                // CODE l.349
    count: 6, filaments_each: 42, filament_diameter_mm: 0.08,   // EGG section 7; BP
    stalk_mm: [6.2, 1.1],                               // BP; ATLAS p2 Fig 1 (CODE's 14-18 mm stalks overruled by canon)
    flutter_hz: { rest: 0.8, excited: 2.4 },            // EGG section 5
    note: "in the curled master they read as white fan ear-fins (BP); red capillaries visible (ATLAS p2 Fig 1)"
  },
  claw: {
    albedo: [0.92, 0.86, 0.74],                         // CODE l.351 (pale amber keratin)
    translucency: 0.35, roughness: 0.2, F0: 0.05,       // CODE l.351
    note: "C6: BP plate 15 'translucent amber keratin with growth rings, bone core' chosen over ATLAS silvery-pearl (BP locked)"
  },
  crest: {
    albedo: [0.97, 0.95, 0.92],                         // CODE l.352 pearl barb
    albedo_root_tint: [1.0, 0.62, 0.72],                // CODE l.352 (pink toward the neck)
    translucency: 0.4, roughness: 0.42,                 // CODE l.352
    segments: 140, lies_flat: true, adult_lift_mm: 2.1, // EGG section 11 (ridge flat at hatchling size)
    glow: { mix_of: ["#7FD8FF", [0.72, 0.62, 1.0]], pulse_period_s: 2.88 },   // CODE l.379: manifold charge climbs the dorsal fins (BP kaiju reference)
    note: "translucent barbed dorsal crest (BP)"
  },
  tailtip: {
    length_mm: 6.3,                                     // EGG section 2 / section 14.2
    albedo: [0.25, 0.20, 0.105],                        // CODE l.354: (1,.80,.42) x .25 (metallic: colour lives in F0)
    F0: [0.95, 0.741, 0.323],                           // CODE l.354: (1,.78,.34) x .95
    roughness: 0.32, translucency: 0.15,                // CODE l.354
    note: "gold tail tip ending in a feathered fin (BP Dorsal, plate 01)"
  },
  whisker: {
    count: 2, length_cm: 3.2,                           // EGG section 2 (14.5% of body); CANON: no count in any source, render one pair
    albedo: [0.95, 0.93, 0.90],                         // CODE l.350
    translucency: 0.3, roughness: 0.25, F0: 0.05,       // CODE l.350
    note: "long, fine, translucent, curving out past her coils (BP; plates 09, 11, 12)"
  },
  palm: {
    hex: "#BFEBFC", linear: [0.5210, 0.8308, 0.9734],
    reflectance: 0.68,                                  // SW l.30-32
    nodes: 18,                                          // 3 rows x 5 + 3 heel (EGG section 9)
    note: "BP: the 18 palm nodes glow cyan-pearl. No source gives a hex; #BFEBFC = 50/50 mix of manifold ice-blue #7FD8FF and " +
          "key-light pearl #FFFDF8 (render choice). One 'palm' ellipsoid per foot stands for the node field; faint blue held-air ripple rings under it (BP Look)."
  },
  keylight: {
    hex: "#FFFDF8", linear: [1.0, 0.9823, 0.9387],      // SW l.29; BP (plate 11)
    elevation_deg: 45,                                  // SW l.27-28; BP "one key light at 45 deg"
    intensity: 80,                                      // SW l.27-29, unitless; gates the SW run (l.154)
    only_light: true,                                   // CANON render item 10
    beam: "visible volumetric beam from above, soft rim, deep calm shadows (BP; plates 13, 14)"
  }
};

function chioniParts(t, gait, curl) {
  t = +t || 0; gait = +gait || 0; curl = Math.max(0, Math.min(1, +curl || 0));
  const CM = 0.01, PI = Math.PI;
  const S_CHEST = 5.5;                       // cm from snout: origin station (CODE l.372)
  const S_HEADC = 1.6, HEAD = [1.60, 0.93, 1.05];   // head ellipsoid 3.20 long x 1.86 tall x 2.10 wide (BP; SCULPT canon_semi F,N,U)
  const S_FORE = 4.3, S_HIND = 9.0, S_VENT = 9.5, S_TIPG = 22.0 - 0.63, LEN = 22.0;
  const CURL = 336 * PI / 180;               // 42 x 8 deg (EGG section 4)
  const BREATH = 2.88;                       // phi^4 x 0.420 s, render choice (C16; BP)
  const sst = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

  /* radius profile (cm), normalised once so head + tube = 40.00 cm3 (BP mass 42 g / 1.05 g/cm3) */
  const self = chioniParts;
  if (!self._R) {
    const K = [[2.6, .60], [3.2, .58], [4.0, .70], [4.3, .80], [5.5, .92], [7.0, .95], [8.5, .88], [9.0, .82], [9.5, .74],
               [12, .58], [15, .42], [18, .26], [20, .17], [21.37, .11], [22, .02]];
    const raw = s => { if (s <= K[0][0]) return K[0][1]; for (let i = 0; i < K.length - 1; i++) if (s <= K[i + 1][0]) {
      const u = (s - K[i][0]) / (K[i + 1][0] - K[i][0]); return K[i][1] + (K[i + 1][1] - K[i][1]) * u; } return K[K.length - 1][1]; };
    let V = 0; for (let s = 3.2; s < 22; s += .01) { const r = raw(s + .005); V += PI * r * r * .01; }
    const headV = 4 / 3 * PI * HEAD[0] * HEAD[1] * HEAD[2];          // 6.545 cm3
    const k = Math.sqrt((40.0 - headV) / V);
    self._R = s => raw(s) * k; self._k = k;
  }
  const R = self._R;
  const br = Math.sin(2 * PI * t / BREATH);
  const bw = s => sst(3.6, 4.6, s) * (1 - sst(8.8, 9.8, s));            // breath lives in the trunk
  const rz = s => R(s) * 1.08 * (1 + .010 * br * bw(s));                // 1% girth on the breath (CODE sculptXf l.1206)
  const ry = s => R(s) / 1.08 * (1 + .006 * br * bw(s));                // 0.6% height
  const yc = s => { const yb = ry(Math.max(s, S_FORE)); return s >= S_FORE ? yb : 0.98 + (yb - 0.98) * sst(S_HEADC, S_FORE, s); };

  /* walking wave (CODE l.253-270, re-derived on this body plan): standing wave in the trunk with nodes at the girdles,
     travelling wave down the tail, fading over the neck so the head holds still. Amplitude from 8 deg/joint / phi^2. */
  const PHI = (1 + Math.sqrt(5)) / 2, WL = S_HIND - S_FORE, WK = PI / WL, WJ = 8 * PI / 180 / (PHI * PHI);
  const WAW = WJ * WL * WL / (PI * PI * (5.5 / 18)), WAT = WJ / (WK * WK * (12.5 / 42));
  const wamp = gait === 0 ? 0 : 1;
  const waveD = s => { const c = -Math.sin(gait); let d;
    if (s < S_FORE) d = WAW * Math.sin(WK * (s - S_FORE)) * c * sst(3.2, S_FORE, s);
    else if (s < S_HIND) d = WAW * Math.sin(WK * (s - S_FORE)) * c;
    else d = WAT * Math.tanh(WK * (s - S_HIND) * WAW / WAT) * Math.sin(gait - WK * (s - S_HIND));
    return d * wamp; };

  /* spine: centreline curled in the ground plane (tail only, to her left), plus the wave along her left normal */
  const kap = curl * CURL / (LEN - S_VENT);
  const spine = s => {   // returns [x, z] in cm, and heading phi
    let x, z, ph;
    if (s <= S_VENT || kap < 1e-9) { x = S_CHEST - s; z = 0; ph = 0; }
    else { const u = s - S_VENT; ph = -kap * u; x = S_CHEST - S_VENT - Math.sin(kap * u) / kap; z = (Math.cos(kap * u) - 1) / kap; }
    const d = waveD(s); x += -Math.sin(ph) * d; z += -Math.cos(ph) * d;   // left = (-sin ph, 0, -cos ph)
    return [x, z];
  };
  // when curled, the last third of the tail rises up to 1.0 cm so the tip tucks over her hip instead of through it (render choice)
  const lift = s => curl * 1.0 * sst(.7, 1, (s - S_VENT) / (LEN - S_VENT));
  const P = s => { const q = spine(s); return [q[0], yc(s) + lift(s), q[1]]; };
  const frame = s => { const e = .02, a = P(s - e), b = P(s + e); const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    const h = Math.hypot(dx, dz); return { p: P(s), yaw: Math.atan2(-dz, dx), pitch: Math.atan2(dy, h) }; };

  const out = [];
  const push = (c, r, yaw, pitch, mat) => out.push({ kind: "ellipsoid", c: [c[0] * CM, c[1] * CM, c[2] * CM],
    r: [r[0] * CM, r[1] * CM, r[2] * CM], yaw: yaw || 0, pitch: pitch || 0, mat });
  const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const orient = D => ({ yaw: Math.atan2(-D[2], D[0]), pitch: Math.asin(Math.max(-1, Math.min(1, D[1]))) });
  const seg = (A, B, rad, over, mat) => { const D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(D[0], D[1], D[2]), o = orient(nrm(D));
    push(scl(add(A, B), .5), [L / 2 * over, rad, rad], o.yaw, o.pitch, mat); };

  /* ---------------- HEAD (7): cranium, cheeks, brows, eyes ---------------- */
  const turn = .04 * Math.sin(2 * PI * t / (BREATH * PHI));            // small head turns (BP pose), slow
  const hc = [S_CHEST - S_HEADC, 0.98, 0];
  const H = v => add(hc, rotY(v, turn));                                // head-local (f, u, n=right) -> frame
  push(hc, HEAD, turn, 0, "skin");
  // SCULPT parts (metres at x192 / 1.92 -> cm; n axis = her left in SCULPT, mirrored both sides). Snout overhang of the
  // SCULPT muzzle (tip at f 2.15 cm) is dropped: canon head length 3.20 cm wins (BP, EGG section 2).
  for (const sd of [-1, 1]) {
    push(H([0.880, -0.101, sd * 0.965]), [0.26, 0.26, 0.21], turn, 0, "skin");          // cheek pad (SCULPT cheek_L/R)
    push(H([1.096, 0.554, sd * 0.615]), [0.12, 0.04, 0.27], turn, 0, "skin");           // brow fold over the eye (SCULPT brow; f-semi widened .05->.12 to read)
    push(H([1.165, 0.333, sd * 0.612]), [0.21, 0.21, 0.21], turn, 0, "eye");            // 4.2 mm dome on the cranium surface (SCULPT eye; BP)
  }

  /* ---------------- GILLS (12): 3 per side, 6.2 x 1.1 mm stalks + filament fan (BP; EGG section 7) ---------------- */
  const groots = [[-0.95, 0.30], [-1.15, 0.05], [-1.35, -0.20]];        // head-local f,u (CODE GILLS stations s 3.4-3.8, on the skull's back)
  const gdirs = [[-.30, .78, .55], [-.55, .32, .75], [-.62, -.10, .78]];  // CODE l.107 directions (back, up, out)
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
    const [f, u] = groots[k], n = HEAD[2] * Math.sqrt(Math.max(0, 1 - (f / HEAD[0]) ** 2 - (u / HEAD[1]) ** 2));
    const root = H([f, u, sd * n]);
    const fl = .10 * Math.sin(2 * PI * 0.8 * t + (sd > 0 ? 3 + k : k) * 1.7);   // flutter 0.8 Hz at rest (EGG section 5); amplitude CODE l.293
    let D = nrm([gdirs[k][0], gdirs[k][1], sd * gdirs[k][2]]);
    const o = orient(D), yaw = o.yaw + turn + .5 * fl * sd, pitch = o.pitch + fl;
    D = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw)];
    push(add(root, scl(D, .31)), [.31, .055, .055], yaw, pitch, "gill");             // stalk 6.2 x 1.1 mm
    push(add(root, scl(D, .55)), [.36, .02, .30], yaw, pitch, "gill");               // 42 filaments x 0.08 mm read as one fan
  }

  /* ---------------- WHISKERS (12): one pair, 3.2 cm, 6 links each, from the muzzle sides ---------------- */
  for (const sd of [-1, 1]) {
    const f0 = 1.35, u0 = -0.05, n0 = HEAD[2] * Math.sqrt(1 - (f0 / HEAD[0]) ** 2 - (u0 / HEAD[1]) ** 2);
    let p = H([f0, u0, sd * n0]);
    const N = 6, Ls = 3.2 / N;
    for (let k = 0; k < N; k++) {
      const a = (60 + 100 * (k + .5) / N) * PI / 180 + .05 * Math.sin(2 * PI * t / BREATH + sd) * (k + 1) / N;
      const D = nrm(rotY([Math.cos(a), -0.10 + 0.06 * k / N, sd * Math.sin(a)], turn));
      const q = add(p, scl(D, Ls)), rr = .030 - .020 * (k + .5) / N, o = orient(D);
      push(scl(add(p, q), .5), [Ls / 2 * 1.08, rr, rr], o.yaw, o.pitch, "whisker");
      p = q;
    }
  }

  /* ---------------- BODY (27): neck + trunk (11), tail (13 skin + 1 skin + gold tip + gold fin) ---------------- */
  for (let i = 0; i < 11; i++) {
    const s = 3.0 + i * 0.6, F = frame(s);
    push(F.p, [0.50, ry(s), rz(s)], F.yaw, F.pitch, "skin");
  }
  const CH = 12.5 / 14;                                                // 3 caudal vertebrae a link (42 / 14)
  for (let i = 0; i < 13; i++) {
    const s = S_VENT + CH * (i + .5), F = frame(s);
    push(F.p, [CH * .65, ry(s), rz(s)], F.yaw, F.pitch, "skin");
  }
  { const s = (S_VENT + 13 * CH + S_TIPG) / 2, F = frame(s); push(F.p, [(S_TIPG - S_VENT - 13 * CH) / 2 + .05, ry(s), rz(s)], F.yaw, F.pitch, "skin"); }
  { const s = (S_TIPG + LEN) / 2, F = frame(s), sw = .15 * Math.sin(2.1 * t);          // gold tip 6.3 mm (EGG section 2), sway CODE l.297
    const ty = Math.max(ry(s), .10), base = [F.p[0], F.p[1] - ry(s), F.p[2]];          // stand on her own ground line
    push(add(base, [0, ty, 0]), [0.315, ty, Math.max(rz(s), .09)], F.yaw + sw * .3, F.pitch, "tailtip");
    push(add(base, [0, .24, 0]), [0.28, 0.22, 0.03], F.yaw + sw * .5, F.pitch, "tailtip"); }   // the feathered fin (BP; plate 01)

  /* ---------------- CREST (14): translucent barbs, lying flat at hatchling size (EGG section 11) ---------------- */
  for (let i = 0; i < 14; i++) {
    const s = 3.6 + i * (20.4 - 3.6) / 13, F = frame(s), h = Math.min(.14, .06 + .10 * R(s));
    push([F.p[0], F.p[1] + ry(s) - .02, F.p[2]], [.42, h, .02], F.yaw, F.pitch - .15, "crest");
  }

  /* ---------------- LIMBS (4 x 14): upper, lower, foot, palm, 5 digits, 5 claws ---------------- */
  // Hind = 1.12 x fore (EGG section 2). No absolute length in canon: proportions from CODE l.124-140 and forefoot
  // span 7.33 mm (EGG section 9). Digits: 5 (BP, and 18 palm nodes = 3 x 5 + 3, EGG section 9) -> conflict C5 (ATLAS says 4).
  const DIGITS = 5, SPLAY = [-.6, -.3, 0, .3, .6], DLEN = [.38, .48, .54, .50, .40];
  for (const [sd, hind] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
    const s = hind ? S_HIND : S_FORE, F = frame(s), g = hind ? 1.12 : 1;
    const ph = gait + ((sd < 0) !== !!hind ? 0 : PI);                 // diagonal trot: fore-left with hind-right
    let sw = .42 * Math.sin(ph) * wamp + curl * (hind ? -.35 : .35);   // CODE l.291 (swing .42 rad; coil tuck +-.35)
    const lift = .28 * Math.max(0, Math.cos(ph)) * wamp;               // CODE l.291 lift 2.8 mm
    const rr = ry(s), rw = rz(s);
    const Gl = [0, yc(s) - rr * .15, sd * rw * .74];                   // girdle (CODE LIMB P0: rx*.74, cy - ry*.15)
    const El = add(Gl, scl([hind ? -.10 : .15, -.25, sd * .80], g));
    const Wl = [El[0] + (hind ? .20 : .35) * g, .17 * g, El[2] + sd * .25 * g];
    const hd = (hind ? .45 : .25);                                     // foot heading outward (CODE l.128)
    const fdir = [Math.cos(hd), 0, sd * Math.sin(hd)];
    const Fl = add([Wl[0], .085 * g, Wl[2]], scl(fdir, .22 * g));
    const L = (v, w) => {                                              // limb-local -> frame: swing about girdle, lift, then body yaw
      let q = [v[0] - Gl[0], v[1] - Gl[1], v[2] - Gl[2]]; q = rotY(q, sd * sw); q[1] += lift * w;
      q = add(q, Gl); q = rotY(q, F.yaw); return [F.p[0] + q[0], q[1], F.p[2] + q[2]]; };
    const Lyaw = a => a + sd * sw + F.yaw;
    seg(L(Gl, 0), L(El, .4), .22 * g * (hind ? 1.08 : 1), 1.18, "skin");             // upper arm/thigh
    seg(L(El, .4), L(Wl, 1), .16 * g, 1.2, "skin");                                    // forearm/shank
    const fy = Math.atan2(-fdir[2], fdir[0]);
    push(L(Fl, 1), [.30 * g, .085 * g, .27 * g], Lyaw(fy), 0, "skin");                  // manus/pes pad (60% webbed digits merge into it)
    push(L([Fl[0], .016, Fl[2]], 1), [.24 * g, .016, .22 * g], Lyaw(fy), 0, "palm");    // 18 glowing palm nodes
    for (let k = 0; k < DIGITS; k++) {
      const a = hd + sd * SPLAY[k], d = [Math.cos(a), 0, sd * Math.sin(a)], Lk = DLEN[k] * g;
      const st = add(Fl, scl(d, .18 * g)), mid = add(st, scl(d, Lk / 2)), tip = add(st, scl(d, Lk));
      const dy = Math.atan2(-d[2], d[0]);
      push(L([mid[0], .06 * g, mid[2]], 1), [Lk / 2 * 1.05, .055 * g, .06 * g], Lyaw(dy), -.05, "skin");
      push(L([tip[0] + d[0] * .06 * g, .045 * g, tip[2] + d[2] * .06 * g], 1), [.08 * g, .03 * g, .035 * g], Lyaw(dy), -.6, "claw");
    }
  }
  return out;
}
chioniParts._R = null;
if (typeof module !== "undefined" && module.exports) module.exports = { chioniParts, CHIONI_LOOK };
