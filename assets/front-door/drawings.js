// The four living drawings on the front door, as Taylor drew them. They draw only while they are on screen.
const clamp = (v        , lo        , hi        ) => Math.max(lo, Math.min(hi, v));
const lerp = (a        , b        , t        ) => a + (b - a) * t;

/* deterministic pseudo-random, so every system is the same filed work */
function rng(seed        ) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* DEPTH SYSTEM — shared by hero, Cathedral and every plate.           */
/* 7 layers, depth 0 (far) → 1 (near). t = 1 − depth is distance, so  */
/* alpha .92·exp(−2.1t)+.04, width 1.45−1.0t, perspective f/(f+520t)  */
/* and foreshorten 1−.22t all brighten / thicken / grow toward near.   */
/* Glow only on the nearest layers. One threshold light, inverse-      */
/* square falloff, halo + vignette, 3-pass shadows, floor mirror.      */
/* ------------------------------------------------------------------ */

const DEPTH_LAYERS = [0, 0.16, 0.32, 0.48, 0.64, 0.8, 1];
/* Colour extremes: near molten gold, one thin emerald band at mid-depth,
   far saturated ultraviolet sinking to violet-black. Duplicated stops
   compress the emerald transition so it stays a seam, not a field. */
const RAMP_DEPTH = [
  "#FFF3B0", "#FFC93C", "#FFC93C", "#D9A441",
  "#3CFFB0",
  "#7B2FFF", "#7B2FFF", "#4B2BB3", "#160A33",
];
const RAMP_GOLD = RAMP_DEPTH;
const RAMP_EMERALD = RAMP_DEPTH;
const RAMP_ULTRAVIOLET = ["#B07CFF", "#7B2FFF", "#4B2BB3", "#160A33"];
const GOLD_STOPS = ["#FFF3B0", "#FFC93C", "#D9A441"];
const ULTRAVIOLET_STOPS = ["#7B2FFF", "#4B2BB3", "#160A33"];

const hexCache = new Map                                  ();
function hexRgb(hex        )                           {
  let cached = hexCache.get(hex);
  if (!cached) {
    cached = [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    hexCache.set(hex, cached);
  }
  return cached;
}
/* depth 0 far = last (deepest) stop, depth 1 near = first (lit) stop */
function rampColor(stops          , depth        , alpha        ) {
  const x = clamp(1 - depth, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = hexRgb(stops[i]);
  const b = hexRgb(stops[i + 1]);
  return `rgba(${Math.round(lerp(a[0], b[0], f))},${Math.round(lerp(a[1], b[1], f))},${Math.round(lerp(a[2], b[2], f))},${clamp(alpha, 0, 1)})`;
}
/* Piecewise extreme for named architecture: tFar 0 = near molten gold,
   ~0.5 = the thin emerald band, 1 = far ultraviolet held at saturated
   #4B2BB3 so the farthest stroke still reads against violet-black. */
function extremeDepthColor(tFar        , alpha        ) {
  const t = clamp(tFar, 0, 1);
  if (t <= 0.36) return rampColor(GOLD_STOPS, 1 - (t / 0.36) * 0.55, alpha);
  if (t <= 0.54) return `rgba(60,255,176,${clamp(alpha, 0, 1)})`;
  return rampColor(ULTRAVIOLET_STOPS, 1 - ((t - 0.54) / 0.46) * 0.55, alpha);
}
function depthParams(depth        ) {
  const t = 1 - depth;
  return {
    t,
    alpha: 0.92 * Math.exp(-2.1 * t) + 0.04,
    width: 1.45 - 1.0 * t,
    scale: 520 / (520 + 520 * t),
    foreshorten: 1 - 0.22 * t,
    glow: depth >= 0.8,
  };
}
/* gyro / touch parallax: tan of angle clamped 18° / 14°, near moves most */
function parallaxShift(depth        , ox        , oy        , amount = 30) {
  const ax = (clamp(oy, -1, 1) * 18 * Math.PI) / 180;
  const ay = (clamp(ox, -1, 1) * 14 * Math.PI) / 180;
  const k = depth * depth;
  return { x: Math.tan(ax) * amount * k, y: Math.tan(ay) * amount * 0.72 * k };
}
/* one threshold light: inverse-square halo */
function drawThresholdLight(
  ctx                          ,
  x        ,
  y        ,
  r        ,
  rgb = "255,243,176",
  strength = 1,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const s of [0, 0.06, 0.14, 0.26, 0.44, 0.7, 1]) {
    const fall = 1 / (1 + Math.pow(s * 3.4, 2));
    g.addColorStop(s, `rgba(${rgb},${(0.52 * strength * fall).toFixed(3)})`);
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  /* hot core */
  const core = ctx.createRadialGradient(x, y, 0, x, y, r * 0.09);
  core.addColorStop(0, `rgba(255,243,176,${0.92 * strength})`);
  core.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
}
function drawVignette(ctx                          , w        , h        , strength = 0.52) {
  const g = ctx.createRadialGradient(
    w / 2, h * 0.44, Math.min(w, h) * 0.32,
    w / 2, h * 0.52, Math.max(w, h) * 0.78,
  );
  g.addColorStop(0, "rgba(22,10,51,0)");
  g.addColorStop(0.68, `rgba(22,10,51,${strength * 0.38})`);
  g.addColorStop(1, `rgba(10,4,28,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
/* 7 nested depth frames, far → near, ramped and parallax-shifted */
function drawDepthFrames(
  ctx                          ,
  w        ,
  h        ,
  stops          ,
  ox = 0,
  oy = 0,
  arch = false,
) {
  ctx.save();
  for (const depth of DEPTH_LAYERS) {
    const p = depthParams(depth);
    const inset = (1 - p.scale) * Math.min(w, h) * 0.62 + 4;
    const shift = parallaxShift(depth, ox, oy, 22);
    const x = inset + shift.x;
    const y = inset * 0.72 + shift.y;
    const fw = w - inset * 2;
    const fh = h - inset * 1.44;
    if (fw < 24 || fh < 24) continue;
    /* far ultraviolet frames lifted off violet-black; near gold glows */
    ctx.strokeStyle = rampColor(stops, depth, 0.2 + p.alpha * 0.58);
    ctx.lineWidth = p.width;
    if (depth >= 1) {
      ctx.shadowColor = rampColor(stops, depth, 0.85);
      ctx.shadowBlur = 10;
    } else ctx.shadowBlur = 0;
    ctx.beginPath();
    if (arch) {
      ctx.moveTo(x, y + fh);
      ctx.lineTo(x, y + fh * 0.34);
      ctx.quadraticCurveTo(x, y + fh * 0.06, x + fw / 2, y);
      ctx.quadraticCurveTo(x + fw, y + fh * 0.06, x + fw, y + fh * 0.34);
      ctx.lineTo(x + fw, y + fh);
    } else {
      ctx.rect(x, y, fw, fh);
    }
    ctx.stroke();
    /* corner ticks on the near frames */
    if (depth >= 0.64 && !arch) {
      ctx.shadowBlur = 0;
      const tick = 7 + depth * 7;
      ctx.beginPath();
      for (const [cx, cy, sx, sy] of [
        [x, y, 1, 1], [x + fw, y, -1, 1], [x, y + fh, 1, -1], [x + fw, y + fh, -1, -1],
      ]         ) {
        ctx.moveTo(cx + sx * tick, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * tick);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
/* Floor mirror: horizon 86.5%, reflection compressed .58, alpha .38→0,
   sine ripple, gold glints, marble tile lines to the vanishing point. */
function drawFloorMirror(
  ctx                          ,
  w        ,
  h        ,
  now        ,
  vpX = w / 2,
  dark = true,
) {
  const horizon = h * 0.865;
  const mirrorH = h - horizon;
  if (mirrorH < 8) return;
  const scale = ctx.canvas.width / Math.max(1, w);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizon, w, mirrorH);
  ctx.clip();
  ctx.fillStyle = dark ? "rgba(16,7,38,0.74)" : "rgba(244,242,236,0.72)";
  ctx.fillRect(0, horizon, w, mirrorH);
  const slice = 4;
  for (let d = 0; d < mirrorH; d += slice) {
    const srcY = horizon - (d + slice) / 0.58;
    if (srcY < 0) break;
    const ripple = Math.sin((horizon + d) * 0.32 + now / 620) * 1.7 * (d / mirrorH);
    ctx.globalAlpha = 0.38 * (1 - d / mirrorH);
    ctx.drawImage(
      ctx.canvas,
      0, srcY * scale, ctx.canvas.width, (slice / 0.58) * scale,
      ripple, horizon + d, w, slice + 0.6,
    );
  }
  ctx.globalAlpha = 1;
  /* marble tile lines converging on the vanishing point */
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.strokeStyle = dark
      ? i === 0
        ? "rgba(255,201,60,0.55)"
        : `rgba(123,47,255,${0.3 - Math.abs(i) * 0.018})`
      : `rgba(20,22,34,${i === 0 ? 0.34 : 0.14})`;
    ctx.beginPath();
    ctx.moveTo(vpX, horizon);
    ctx.lineTo(vpX + i * w * 0.17, h);
    ctx.stroke();
  }
  for (let i = 1; i <= 4; i++) {
    const y = horizon + mirrorH * Math.pow(i / 4, 1.7);
    ctx.strokeStyle = dark ? "rgba(255,243,176,0.2)" : "rgba(20,22,34,0.12)";
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  /* gold glints riding the ripple */
  const rand = rng(86558);
  for (let i = 0; i < 26; i++) {
    const gx = rand() * w;
    const gy = horizon + rand() * mirrorH;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 700 + i * 1.7));
    ctx.fillStyle = `rgba(255,243,176,${0.85 * tw * (1 - (gy - horizon) / mirrorH)})`;
    ctx.fillRect(gx, gy, 6 + tw * 13, 1.4);
  }
  /* horizon seam of light */
  const seam = ctx.createLinearGradient(0, 0, w, 0);
  seam.addColorStop(0, "rgba(123,47,255,0)");
  seam.addColorStop(0.5, "rgba(255,243,176,0.85)");
  seam.addColorStop(1, "rgba(123,47,255,0)");
  ctx.fillStyle = seam;
  ctx.fillRect(0, horizon - 0.5, w, 1);
  ctx.restore();
}

const PLONK_COLS = ["", "A", "B", "C", "qL", "qR", "qO", "qM", "qC"];
const MAPPING_STATES = [
  { n: "01", name: "SPIRAL", detail: "ARCHIMEDEAN · 6 TURNS" },
  { n: "02", name: "GRID", detail: "8 ROWS × 6 COLS · SQUARE CELLS" },
  { n: "03", name: "DIAMOND", detail: "6×8 · ROTATED 45°" },
  { n: "04", name: "SPHERE", detail: "FIBONACCI · 48 ON THE GLOBE" },
  { n: "05", name: "FOLD CASCADE", detail: "48 → 24 → 12 → 6 BARS" },
];

/* thermal ramp: violet → magenta → ember → gold → pale heat */
const THERMAL                             = [
  [52, 20, 110],
  [124, 44, 160],
  [205, 52, 110],
  [242, 112, 48],
  [248, 192, 72],
  [255, 242, 196],
];
function thermal(t        , alpha        ) {
  const x = clamp(t, 0, 1) * (THERMAL.length - 1);
  const i = Math.min(THERMAL.length - 2, Math.floor(x));
  const f = x - i;
  const a = THERMAL[i];
  const b = THERMAL[i + 1];
  const r = Math.round(lerp(a[0], b[0], f));
  const g = Math.round(lerp(a[1], b[1], f));
  const bl = Math.round(lerp(a[2], b[2], f));
  return `rgba(${r},${g},${bl},${alpha})`;
}

const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];

/* sharp on every screen, right after a turn of the phone, still for people who ask for less motion */
function live(type, label, draw) {
  const canvas = $('[data-type="' + type + '"]'), ctx = canvas.getContext("2d");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  let on = false, raf = 0, last = 0, w = 0, h = 0;
  const still = () => { if (w > 0) { ctx.textAlign = "left"; draw(ctx, w, h, 0, performance.now()); } };
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    draw(ctx, w, h, dt, now);
    if (on) raf = requestAnimationFrame(frame);
  };
  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), k = r.width < 480 ? 1.12 : 1.3; /* k: lettering large enough to read */
    canvas.width = Math.max(1, Math.round(r.width * d));
    canvas.height = Math.max(1, Math.round(r.height * d));
    ctx.setTransform(d * k, 0, 0, d * k, 0, 0);
    w = r.width / k;
    h = r.height / k;
    still();
  }).observe(canvas);
  if (!calm) new IntersectionObserver((e) => {
    const was = on;
    on = e[e.length - 1].isIntersecting;
    if (on && !was) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!on) cancelAnimationFrame(raf);
  }, { threshold: 0.04 }).observe(canvas);
  document.fonts?.ready.then(still);
  return { canvas, redraw: still };
}
/* a tap is a press that did not move, so scrolling past never changes a drawing */
function hand(canvas, { tap, drag }) {
  let p = null;
  canvas.addEventListener("pointerdown", (e) => { p = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; if (drag) canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) > 6) p.moved = true;
    if (p.moved && drag) { drag(e, dx, dy); p.x = e.clientX; p.y = e.clientY; }
  });
  canvas.addEventListener("pointerup", (e) => { if (p && !p.moved && performance.now() - p.t < 600) tap(e); p = null; });
  canvas.addEventListener("pointercancel", () => { p = null; });
}
const press = (box, n) => $$(box + " button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));

/* P-05 · the PLONK */
const stepRef = { current: 0 }, run = $("#run");
const plonk = live("plonk", "The PLONK check in five steps, ending 93 equals 93 mod 257, grant. Start it with Run verification.", (ctx, w, h, _dt, now) => {
    const s = stepRef.current;
    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    drawDepthFrames(ctx, w, h, RAMP_ULTRAVIOLET);
    drawDepthFrames(ctx, w, h, RAMP_GOLD, 0, 0, true);
    drawThresholdLight(ctx, w * 0.5, h * 0.4, Math.min(w, h) * 0.66, "87,215,232", 0.22 + s * 0.09);
    drawFloorMirror(ctx, w, h, now, w / 2);
    /* proof tree, top-right: branches light level by level with the steps */
    const treeX = w - 86;
    const treeY = 40;
    const branch = (x        , y        , spread        , level        ) => {
      const lit = level <= s;
      ctx.fillStyle = lit ? "#57d7e8" : "rgba(238,242,245,0.22)";
      if (lit) { ctx.shadowColor = "rgba(87,215,232,0.9)"; ctx.shadowBlur = 7; }
      ctx.beginPath();
      ctx.arc(x, y, level === 0 ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (level >= 4) return;
      for (const dir of [-1, 1]) {
        const nx = x + dir * spread;
        const ny = y + 17;
        ctx.strokeStyle = lit ? "rgba(87,215,232,0.65)" : "rgba(238,242,245,0.14)";
        ctx.lineWidth = depthParams(1 - level / 5).width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        branch(nx, ny, spread * 0.52, level + 1);
      }
    };
    if (w > 380) branch(treeX, treeY, 30, 0);
    /* hash ticks down the right edge, filling as verification closes */
    const hashRand = rng(257218);
    for (let hi = 0; hi < 36; hi++) {
      const hy = 34 + hi * ((h * 0.8) / 36);
      const len = 3 + hashRand() * 9;
      const lit = hi / 36 <= s / 5;
      ctx.fillStyle = lit
        ? hi % 5 === 0 ? "rgba(255,233,168,0.9)" : "rgba(87,215,232,0.75)"
        : "rgba(238,242,245,0.16)";
      ctx.fillRect(w - 8 - len, hy, len, 1.6);
    }
    drawVignette(ctx, w, h, 0.38);
    const pad = 16;
    ctx.font = "500 9px 'IBM Plex Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(238,242,245,0.5)";
    ctx.fillText("PLONK · mod 257", pad, 16);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(201,164,92,0.75)";
    ctx.fillText(s === 0 ? "AWAITING VERIFICATION" : `STEP ${s} / 5`, w - pad, 16);
    ctx.textAlign = "left";

    const lanes = ["COMPUTE", "MEMORY", "POWER", "THERMAL"];
    const laneY = h * 0.42;
    const laneGap = Math.min(92, (w - pad * 2) / 4);

    if (s <= 1) {
      lanes.forEach((lane, i) => {
        const x = pad + 8 + i * laneGap;
        const lit = s === 1;
        ctx.fillStyle = lit
          ? i % 2
            ? "rgba(167,139,250,0.95)"
            : "rgba(232,200,126,0.95)"
          : "rgba(238,242,245,0.18)";
        ctx.beginPath();
        ctx.arc(x + 3, laneY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 8.5px 'IBM Plex Mono', monospace";
        ctx.fillStyle = lit ? "rgba(238,242,245,0.9)" : "rgba(238,242,245,0.35)";
        ctx.fillText(lane, x + 12, laneY + 3);
      });
      ctx.font = "300 34px 'Fraunces', Georgia, serif";
      ctx.fillStyle = s === 1 ? "#e8c87e" : "rgba(238,242,245,0.25)";
      ctx.fillText("Δ = 5", pad, laneY + 52);
      ctx.font = "500 9px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(238,242,245,0.55)";
      ctx.fillText(
        s === 1 ? "ADMISSION 4 OR 0 — ALL FOUR OR NONE" : "FOUR LANES · DEFICIT UNBOUND",
        pad,
        laneY + 74,
      );
      if (s === 0) {
        const pulse = 0.55 + 0.45 * Math.sin(now / 380);
        ctx.fillStyle = `rgba(87,215,232,${pulse})`;
        ctx.fillText("TAP RUN VERIFICATION BELOW", pad, h - 14);
      }
      return;
    }

    if (s === 2) {
      const headH = 18;
      const eqH = 26;
      const gw = w - pad * 2;
      const gh = h - pad * 2 - headH - eqH;
      const cw = gw / 9;
      const rh = gh / 8;
      const gx = pad;
      const gy = pad + headH;
      ctx.font = "600 9px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      PLONK_COLS.forEach((label, c) => {
        if (!label) return;
        ctx.fillStyle = "rgba(238,242,245,0.5)";
        ctx.fillText(label, gx + (c + 0.5) * cw, gy - 6);
      });
      for (let r = 0; r < 8; r++) {
        const y = gy + r * rh;
        const sealed = r < 3;
        const bind = r === 6;
        if (sealed) {
          ctx.fillStyle = "rgba(2,3,6,0.9)";
          ctx.fillRect(gx, y, gw, rh);
        }
        if (bind) {
          ctx.fillStyle = "rgba(87,215,232,0.07)";
          ctx.fillRect(gx, y, gw, rh);
          ctx.strokeStyle = "rgba(87,215,232,0.65)";
          ctx.lineWidth = 1;
          ctx.strokeRect(gx + 0.5, y + 0.5, gw - 1, rh - 1);
        }
        ctx.strokeStyle = "rgba(238,242,245,0.08)";
        ctx.strokeRect(gx + 0.5, y + 0.5, gw - 1, rh - 1);
        ctx.font = "500 9px 'IBM Plex Mono', monospace";
        ctx.fillStyle = bind ? "#57d7e8" : "rgba(238,242,245,0.4)";
        ctx.fillText(String(r), gx + cw / 2, y + rh / 2 + 3);
        for (let c = 1; c < 9; c++) {
          const cx = gx + (c + 0.5) * cw;
          const cy = y + rh / 2;
          if (sealed) {
            ctx.fillStyle = "rgba(238,242,245,0.10)";
            ctx.beginPath();
            ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          } else if (bind && c === 1) {
            ctx.font = "600 12px 'IBM Plex Mono', monospace";
            ctx.fillStyle = "#e8c87e";
            ctx.fillText("5", cx, cy + 4);
          } else if (bind && c === 8) {
            ctx.font = "600 12px 'IBM Plex Mono', monospace";
            ctx.fillStyle = "#57d7e8";
            ctx.fillText("−5", cx, cy + 4);
          } else {
            ctx.fillStyle = bind ? "rgba(87,215,232,0.35)" : "rgba(238,242,245,0.16)";
            ctx.beginPath();
            ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.font = "500 9px 'IBM Plex Mono', monospace";
        }
      }
      ctx.font = "500 8px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(238,242,245,0.35)";
      ctx.textAlign = "left";
      ctx.fillText("WITNESS ROWS 0–2 SEALED — NEVER REVEALED", gx + cw, gy + 3 * rh + rh / 2 + 3);
      ctx.font = "600 12px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#57d7e8";
      ctx.fillText("A[6] − Δ = 0", w / 2, h - 10);
      ctx.textAlign = "left";
      return;
    }

    if (s === 3) {
      const top = 34;
      const bottom = h - 30;
      const mid = (top + bottom) / 2;
      const amp = (bottom - top) / 2 - 8;
      const zx = (z        ) => pad + (z / 257) * (w - pad * 2);
      const gateY = (z        ) => {
        const t = (z - 128) / 128;
        return mid - (t * t * t * 0.72 + t * 0.28) * amp;
      };
      ctx.strokeStyle = "rgba(238,242,245,0.14)";
      ctx.beginPath();
      ctx.moveTo(pad, mid);
      ctx.lineTo(w - pad, mid);
      ctx.stroke();
      ctx.strokeStyle = "rgba(167,139,250,0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let z = 0; z <= 257; z += 4) {
        const x = zx(z);
        const y = gateY(z);
        if (z === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      const mx = zx(218);
      const my = gateY(218);
      ctx.strokeStyle = "rgba(232,200,126,0.8)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, top);
      ctx.lineTo(mx, bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#e8c87e";
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "#e8c87e";
      ctx.fillText("Tgate(218)", Math.min(mx + 8, w - 86), my - 10);
      ctx.fillStyle = "rgba(238,242,245,0.5)";
      ctx.font = "500 9px 'IBM Plex Mono', monospace";
      ctx.fillText("CHALLENGE z = 218", pad, h - 12);
      return;
    }

    if (s === 4) {
      const rows = [
        { label: "t(z)", value: 116, colour: "rgba(232,200,126,0.9)" },
        { label: "Z_H(z)", value: 120, colour: "rgba(167,139,250,0.9)" },
      ];
      const labelW = 64;
      const maxW = w - pad * 2 - labelW - 44;
      rows.forEach((row, i) => {
        const y = h * 0.34 + i * 64;
        ctx.font = "600 10px 'IBM Plex Mono', monospace";
        ctx.fillStyle = "rgba(238,242,245,0.8)";
        ctx.fillText(row.label, pad, y + 4);
        const bw = (row.value / 257) * maxW;
        ctx.fillStyle = "rgba(238,242,245,0.06)";
        ctx.fillRect(pad + labelW, y - 8, maxW, 16);
        ctx.fillStyle = row.colour;
        ctx.fillRect(pad + labelW, y - 8, bw, 16);
        ctx.fillStyle = row.colour;
        ctx.fillText(String(row.value), pad + labelW + bw + 8, y + 4);
      });
      ctx.font = "500 9px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(238,242,245,0.45)";
      ctx.fillText("QUOTIENT EVALUATED AT z = 218 · MODULUS 257", pad, h - 12);
      return;
    }

    /* step 5 · terminal */
    ctx.font = "300 44px 'Fraunces', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#eef2f5";
    ctx.fillText("93 ≡ 93", w / 2, h * 0.44);
    ctx.font = "500 10px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(87,215,232,0.9)";
    ctx.fillText("LHS 93 ≡ RHS 42 + 51 = 93 (mod 257)", w / 2, h * 0.44 + 30);
    ctx.fillStyle = "rgba(238,242,245,0.65)";
    ctx.fillText("116 × 120 = 13920 · 13920 mod 257 = 42", w / 2, h * 0.44 + 50);
    ctx.fillStyle = "rgba(232,200,126,0.9)";
    ctx.fillText("OPENING TERMS 51 · GRANT", w / 2, h * 0.44 + 70);
    ctx.textAlign = "left";
  });
function step(k) {
  stepRef.current = k;
  $$("#steps li").forEach((li, i) => { li.className = i < k ? "done" : ""; li.children[1].textContent = i < k ? "Closed" : "Pending"; });
  if (calm) plonk.redraw();
  if (k < 5) setTimeout(step, calm ? 0 : k ? 1500 : 300, k + 1);
  else { run.disabled = false; run.textContent = "Granted. Run it again"; }
}
run.onclick = () => {
  const a = (116 * 120) % 257;
  if ((a + 51) % 257 !== 93) { run.textContent = "Refused"; return; }
  run.disabled = true;
  run.textContent = "Verifying";
  step(0);
};

/* P-06 · the 48 mappings: they turn by themselves until someone chooses a shape */
const stateRef = { current: 0 }, seenRef = { current: 0 }, age = { current: 0 }, rot = { current: { x: 0.38, y: -0.6 } };
const pos = { current: null }, trails = { current: Array.from({ length: 48 }, () => []) };
let chosen = false;
const show = (n) => { stateRef.current = n; age.current = 0; press("#shapes", n); if (calm) maps.redraw(); };
const pick = (n) => { chosen = true; show(n); };
const changeRef = { current: (n) => { if (!chosen) show(n); } };
const maps = live("mappings", "Exactly 48 points moving between five shapes: spiral, grid, diamond, sphere and fold. Tap for the next shape, drag to turn the sphere.", (ctx, w, h, dt, now) => {
    const s = stateRef.current;
    if (seenRef.current !== s) {
      seenRef.current = s;
      age.current = 0;
    }
    age.current += dt;
    if (dt > 0 && age.current >= 3) {
      age.current = 0;
      changeRef.current((s + 1) % 5);
    }
    rot.current.y += dt * (s === 3 ? 0.45 : 0.18);

    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    drawDepthFrames(ctx, w, h, RAMP_ULTRAVIOLET);
    drawDepthFrames(ctx, w, h, RAMP_GOLD, 0, 0, true);
    drawThresholdLight(ctx, w / 2, h / 2, Math.min(w, h) * 0.64, "255,233,168", 0.36);
    const pad = 16;
    const cx = w / 2;
    const cy = h / 2 + 8;
    const R = Math.min(w, h) * 0.35;
    const fade = clamp(age.current / 0.85, 0, 1);

    /* fold sub-stage: bars halve every 0.75s inside the fold state */
    const foldBars = [48, 24, 12, 6][Math.min(3, Math.floor(age.current / 0.75))];

    const targets        = [];
    for (let i = 0; i < 48; i++) {
      const t = i / 47;
      if (s === 0) {
        /* Archimedean spiral, 6 turns */
        const angle = -Math.PI / 2 + t * 6 * Math.PI * 2;
        const r = R * (0.05 + 0.95 * t);
        targets.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r, r: 5.2, a: 1 });
      } else if (s === 1) {
        /* grid, 8 rows × 6 cols, square cells */
        const cell = Math.min((w * 0.72) / 6, (h * 0.7) / 8);
        const col = i % 6;
        const row = Math.floor(i / 6);
        targets.push({ x: cx + (col - 2.5) * cell, y: cy + (row - 3.5) * cell, r: 5.6, a: 1 });
      } else if (s === 2) {
        /* the same 6×8 lattice rotated 45 degrees */
        const cell = Math.min((w * 0.72) / 6, (h * 0.7) / 8) * 0.72;
        const gx = (i % 6) - 2.5;
        const gy = Math.floor(i / 6) - 3.5;
        const c = Math.cos(Math.PI / 4);
        targets.push({
          x: cx + (gx * c - gy * c) * cell,
          y: cy + (gx * c + gy * c) * cell,
          r: 5.6,
          a: 1,
        });
      } else if (s === 3) {
        /* Fibonacci sphere, 48 on the globe */
        const y0 = 1 - t * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y0 * y0));
        const theta = i * 2.399963;
        const x0 = Math.cos(theta) * rad;
        const z0 = Math.sin(theta) * rad;
        const cosY = Math.cos(rot.current.y);
        const sinY = Math.sin(rot.current.y);
        const cosX = Math.cos(rot.current.x);
        const sinX = Math.sin(rot.current.x);
        const x1 = x0 * cosY + z0 * sinY;
        const z1 = -x0 * sinY + z0 * cosY;
        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;
        const depth = clamp(0.5 + z2 * 0.5, 0, 1);
        targets.push({
          x: cx + x1 * R,
          y: cy - y2 * R,
          r: 3 + depth * 3.6,
          a: 0.22 + depth * 0.78,
        });
      } else {
        /* fold cascade: adjacent bars merge, 48 → 24 → 12 → 6 */
        const per = 48 / foldBars;
        const bar = Math.floor(i / per);
        const stack = i % per;
        const dx = Math.min(foldBars === 48 ? 999 : foldBars === 24 ? 30 : foldBars === 12 ? 44 : 58, (w * 0.84) / Math.max(1, foldBars - 1));
        const dy = per > 1 ? Math.min(30, (h * 0.66) / (per - 1)) : 0;
        targets.push({
          x: cx + (bar - (foldBars - 1) / 2) * dx,
          y: cy + (stack - (per - 1) / 2) * dy,
          r: foldBars === 48 ? 3.6 : 5,
          a: 1,
        });
      }
    }

    /* guides for the state being entered */
    ctx.lineWidth = 1;
    if (s === 0) {
      ctx.strokeStyle = `rgba(201,164,92,${0.34 * fade})`;
      ctx.beginPath();
      targets.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    } else if (s === 1) {
      const cell = Math.min((w * 0.72) / 6, (h * 0.7) / 8);
      ctx.strokeStyle = `rgba(238,242,245,${0.13 * fade})`;
      for (const p of targets) ctx.strokeRect(p.x - cell / 2 + 0.5, p.y - cell / 2 + 0.5, cell - 1, cell - 1);
    } else if (s === 2) {
      const cell = Math.min((w * 0.72) / 6, (h * 0.7) / 8) * 0.72;
      const c = Math.cos(Math.PI / 4);
      const corner = (gx        , gy        ) => ({
        x: cx + (gx * c - gy * c) * cell,
        y: cy + (gx * c + gy * c) * cell,
      });
      const pts = [corner(-3, -4), corner(3, -4), corner(3, 4), corner(-3, 4)];
      ctx.strokeStyle = `rgba(201,164,92,${0.45 * fade})`;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.stroke();
    } else if (s === 3) {
      ctx.strokeStyle = `rgba(167,139,250,${0.5 * fade})`;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(238,242,245,${0.16 * fade})`;
      for (const phase of [0, Math.PI / 2]) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(2, R * Math.abs(Math.cos(rot.current.y + phase))), R, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(cx, cy, R, R * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const per = 48 / foldBars;
      const dy = per > 1 ? Math.min(30, (h * 0.66) / (per - 1)) : 0;
      const half = ((per - 1) / 2) * dy + 12;
      ctx.strokeStyle = `rgba(201,164,92,${0.4 * fade})`;
      for (let b = 0; b < foldBars; b++) {
        const x = targets[b * per].x;
        ctx.beginPath();
        ctx.moveTo(x, cy - half);
        ctx.lineTo(x, cy + half);
        ctx.stroke();
      }
    }

    /* morph: every point eases toward its new address */
    if (!pos.current) pos.current = targets.map((p) => ({ ...p }));
    const k = dt > 0 ? 1 - Math.exp(-dt * 4.6) : 1;
    const order = targets
      .map((_, i) => i)
      .sort((a, b) => targets[a].a - targets[b].a);
    for (let i = 0; i < 48; i++) {
      const p = pos.current[i];
      const tg = targets[i];
      p.x = lerp(p.x, tg.x, k);
      p.y = lerp(p.y, tg.y, k);
      p.r = lerp(p.r, tg.r, k);
      p.a = lerp(p.a, tg.a, k);
    }
    /* state trails: each point remembers where the last shape held it */
    pos.current.forEach((p, i) => {
      const trail = trails.current[i];
      const lastPt = trail[trail.length - 1];
      if (!lastPt || Math.hypot(p.x - lastPt.x, p.y - lastPt.y) > 2.2) {
        trail.push({ x: p.x, y: p.y });
        if (trail.length > 16) trail.shift();
      }
      if (trail.length > 1) {
        ctx.lineWidth = 1;
        for (let ti = 1; ti < trail.length; ti++) {
          ctx.strokeStyle = thermal(i / 47, 0.05 + (ti / trail.length) * 0.3);
          ctx.beginPath();
          ctx.moveTo(trail[ti - 1].x, trail[ti - 1].y);
          ctx.lineTo(trail[ti].x, trail[ti].y);
          ctx.stroke();
        }
      }
    });
    /* connecting hairlines: neighbours in sequence and across the lattice */
    ctx.lineWidth = 1;
    for (let i = 0; i < 48; i++) {
      const p = pos.current[i];
      for (const j of [i + 1, i + 6, i + 12]) {
        if (j >= 48) continue;
        const q = pos.current[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist > Math.min(w, h) * 0.52) continue;
        ctx.strokeStyle = thermal(i / 47, j === i + 1 ? 0.34 : 0.13);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      }
      /* hairline to the centre axis */
      ctx.strokeStyle = thermal(i / 47, 0.07);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(cx, cy);
      ctx.stroke();
    }
    for (const i of order) {
      const p = pos.current[i];
      const t = i / 47;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
      halo.addColorStop(0, thermal(t, 0.32 * p.a));
      halo.addColorStop(1, thermal(t, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = thermal(t, p.a);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.5 * p.a})`;
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, Math.max(0.8, p.r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }

    drawVignette(ctx, w, h, 0.42);
    drawFloorMirror(ctx, w, h, now, cx);

    /* state label, mono, updates each morph */
    const meta = MAPPING_STATES[s];
    ctx.font = "600 10px 'IBM Plex Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c87e";
    ctx.fillText(`${meta.n} · ${meta.name}`, pad, 20);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(238,242,245,0.55)";
    ctx.fillText("48 POINTS", w - pad, 20);
    ctx.textAlign = "left";
    ctx.font = "500 9px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(238,242,245,0.6)";
    ctx.fillText(
      s === 4 ? `FOLDING · ${foldBars} BARS` : meta.detail,
      pad,
      h - 12,
    );
    if (w > 520) {
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(238,242,245,0.4)";
      ctx.fillText(s === 3 ? "DRAG TO ROTATE" : "TAP TO MORPH", w - pad, h - 12);
      ctx.textAlign = "left";
    }
  });
hand(maps.canvas, {
  tap: () => pick((stateRef.current + 1) % 5),
  drag: (e, dx, dy) => { rot.current.y += dx * 0.012; rot.current.x = clamp(rot.current.x + dy * 0.008, -1.2, 1.2); if (calm) maps.redraw(); },
});
$$("#shapes button").forEach((b, i) => (b.onclick = () => pick(i)));

/* P-07 · the perspective */
const vp = { current: { x: 0.5, y: 0.42 } };
const persp = live("perspective", "A perspective drawing with one vanishing point on a dashed horizon. Circles on the floor flatten into ellipses as they recede. Drag to move the point.", (ctx, w, h, _dt, now) => {
    ctx.fillStyle = "#050a08";
    ctx.fillRect(0, 0, w, h);
    drawDepthFrames(ctx, w, h, RAMP_EMERALD);
    drawDepthFrames(ctx, w, h, RAMP_GOLD, 0, 0, true);
    const vx = vp.current.x * w;
    const vy = vp.current.y * h;
    const floorY = h * 0.94;
    const ceilY = h * 0.06;

    /* blueprint grid */
    ctx.strokeStyle = "rgba(52,211,153,0.07)";
    ctx.lineWidth = 1;
    for (let gx = 24; gx < w; gx += 24) {
      ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, h); ctx.stroke();
    }
    for (let gy = 24; gy < h; gy += 24) {
      ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(w, gy + 0.5); ctx.stroke();
    }

    /* horizon through the vanishing point */
    ctx.strokeStyle = "rgba(232,200,126,0.55)";
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(0, vy); ctx.lineTo(w, vy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "600 8.5px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(232,200,126,0.8)";
    ctx.fillText("HORIZON", 12, vy - 7);

    drawThresholdLight(ctx, vx, vy, Math.min(w, h) * 0.58, "255,233,168", 0.5);

    /* construction diagonals: plate corners crossed, VP to every corner,
       and the measured diagonals of the floor rectangle */
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(60,255,176,0.16)";
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, h);
    ctx.moveTo(w, 0); ctx.lineTo(0, h);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,233,168,0.3)";
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    for (const [cornerX, cornerY] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, 0], [w / 2, h]]         ) {
      ctx.moveTo(vx, vy);
      ctx.lineTo(cornerX, cornerY);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    /* diagonal vanishing checks at thirds */
    ctx.strokeStyle = "rgba(60,255,176,0.22)";
    ctx.beginPath();
    for (const fx of [0.25, 0.5, 0.75]) {
      ctx.moveTo(w * fx, ceilY);
      ctx.lineTo(vx, vy);
      ctx.lineTo(w * (1 - fx), floorY);
    }
    ctx.stroke();

    /* orthogonals converging on the VP */
    ctx.strokeStyle = "rgba(110,231,183,0.28)";
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(vx + i * w * 0.16, floorY);
      ctx.lineTo(vx, vy);
      ctx.lineTo(vx + i * w * 0.16, ceilY);
      ctx.stroke();
    }

    /* ellipses: floor rows foreshorten toward the horizon, ceiling mirrored */
    const rows = [0.14, 0.3, 0.48, 0.7, 0.96];
    for (const s of rows) {
      const spacing = 10 + w * 0.145 * s;
      const rx = spacing * 0.42;
      const ry = rx * (0.14 + 0.26 * s);
      const cyFloor = vy + (floorY - vy) * s;
      const cyCeil = vy - (vy - ceilY) * s;
      for (let col = -3; col <= 3; col++) {
        const cx = vx + col * spacing;
        const centre = col === 0;
        ctx.strokeStyle = centre
          ? "rgba(232,200,126,0.95)"
          : `rgba(110,231,183,${0.35 + s * 0.5})`;
        ctx.lineWidth = centre ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.ellipse(cx, cyFloor, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(110,231,183,${0.14 + s * 0.3})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cx, cyCeil, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = centre ? "#e8c87e" : "rgba(110,231,183,0.7)";
        ctx.beginPath();
        ctx.arc(cx, cyFloor, 1.8, 0, Math.PI * 2);
        ctx.fill();
        /* ellipse ticks: 12 measured marks around each floor ellipse,
           major / minor axes through the centre */
        ctx.strokeStyle = centre ? "rgba(255,233,168,0.75)" : "rgba(60,255,176,0.4)";
        ctx.lineWidth = 1;
        for (let ti = 0; ti < 12; ti++) {
          const ta = (ti / 12) * Math.PI * 2;
          const ex = cx + Math.cos(ta) * rx;
          const ey = cyFloor + Math.sin(ta) * ry;
          const tickLen = ti % 3 === 0 ? 5 : 2.6;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex + Math.cos(ta) * tickLen, ey + Math.sin(ta) * tickLen * 0.5);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(238,242,245,0.18)";
        ctx.beginPath();
        ctx.moveTo(cx - rx, cyFloor); ctx.lineTo(cx + rx, cyFloor);
        ctx.moveTo(cx, cyFloor - ry); ctx.lineTo(cx, cyFloor + ry);
        ctx.stroke();
        /* inner echo ellipse */
        ctx.strokeStyle = `rgba(60,255,176,${0.12 + s * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(cx, cyFloor, rx * 0.58, ry * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    /* the vanishing point itself */
    ctx.strokeStyle = "#e8c87e";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(vx, vy, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(vx - 18, vy); ctx.lineTo(vx - 5, vy);
    ctx.moveTo(vx + 5, vy); ctx.lineTo(vx + 18, vy);
    ctx.moveTo(vx, vy - 18); ctx.lineTo(vx, vy - 5);
    ctx.moveTo(vx, vy + 5); ctx.lineTo(vx, vy + 18);
    ctx.stroke();
    ctx.fillStyle = "#e8c87e";
    ctx.beginPath(); ctx.arc(vx, vy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = "600 9px 'IBM Plex Mono', monospace";
    ctx.fillText("VP", Math.min(vx + 22, w - 30), vy - 12);

    drawVignette(ctx, w, h, 0.42);
    drawFloorMirror(ctx, w, h, now, vx);
    ctx.font = "500 9px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(238,242,245,0.55)";
    ctx.fillText("DRAG THE VANISHING POINT", 12, h - 10);
    ctx.textAlign = "right";
    ctx.fillText("ELLIPSES FORESHORTEN", w - 12, h - 10);
    ctx.textAlign = "left";
  });
const aim = (e) => {
  const r = persp.canvas.getBoundingClientRect();
  vp.current = { x: clamp((e.clientX - r.left) / r.width, 0.06, 0.94), y: clamp((e.clientY - r.top) / r.height, 0.12, 0.82) };
  if (calm) persp.redraw();
};
hand(persp.canvas, { tap: aim, drag: aim });

/* P-08 · the complete graph */
const nRef = { current: 6 };
const graph = live("graph", "The complete graph: every point joined to every other. Tap to add a point, from K1 to K12.", (ctx, w, h, _dt, now) => {
    const count = nRef.current;
    const edges = (count * (count - 1)) / 2;
    ctx.fillStyle = "#050a08";
    ctx.fillRect(0, 0, w, h);
    drawDepthFrames(ctx, w, h, RAMP_EMERALD);
    drawDepthFrames(ctx, w, h, RAMP_GOLD, 0, 0, true);
    drawThresholdLight(ctx, w / 2, h / 2, Math.min(w, h) * 0.6, "60,255,176", 0.3);
    ctx.strokeStyle = "rgba(52,211,153,0.07)";
    ctx.lineWidth = 1;
    for (let gx = 24; gx < w; gx += 24) {
      ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, h); ctx.stroke();
    }
    for (let gy = 24; gy < h; gy += 24) {
      ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(w, gy + 0.5); ctx.stroke();
    }

    const cx = w / 2;
    const cy = h * 0.45;   /* every point stays above the mirror floor */
    const R = Math.min(w, h) * 0.36;
    const nodes = Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (i / Math.max(1, count)) * Math.PI * 2;
      return count === 1
        ? { x: cx, y: cy }
        : { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
    });

    ctx.strokeStyle = "rgba(110,231,183,0.16)";
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    /* edge glow: wide soft pass under a bright core, newest edges gold */
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          const newest = j === count - 1 && count > 1;
          const chord = Math.abs(j - i);
          const depth = clamp(chord / Math.max(1, count / 2), 0, 1);
          if (pass === 0) {
            ctx.strokeStyle = newest
              ? "rgba(255,233,168,0.16)"
              : rampColor(RAMP_EMERALD, depth, 0.1);
            ctx.lineWidth = 4.5;
            ctx.shadowBlur = 0;
          } else {
            ctx.strokeStyle = newest
              ? "rgba(255,233,168,0.95)"
              : rampColor(RAMP_EMERALD, depth, count > 8 ? 0.5 : 0.72);
            ctx.lineWidth = newest ? 1.7 : depthParams(depth).width;
            ctx.shadowBlur = newest ? 8 : 0;
            ctx.shadowColor = "rgba(255,233,168,0.9)";
          }
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }
    ctx.shadowBlur = 0;

    /* intersections: every interior crossing of two edges, lit */
    const segs                     = [];
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++) segs.push([i, j]);
    let crossings = 0;
    for (let a = 0; a < segs.length; a++) {
      for (let b = a + 1; b < segs.length; b++) {
        const [i1, j1] = segs[a];
        const [i2, j2] = segs[b];
        if (i1 === i2 || i1 === j2 || j1 === i2 || j1 === j2) continue;
        const p1 = nodes[i1], p2 = nodes[j1], p3 = nodes[i2], p4 = nodes[j2];
        const den = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
        if (Math.abs(den) < 0.001) continue;
        const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / den;
        const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / den;
        if (t <= 0.02 || t >= 0.98 || u <= 0.02 || u >= 0.98) continue;
        crossings++;
        const ix = p1.x + t * (p2.x - p1.x);
        const iy = p1.y + t * (p2.y - p1.y);
        const tw = 0.55 + 0.45 * Math.sin(now / 460 + crossings * 0.9);
        ctx.fillStyle = `rgba(255,233,168,${0.22 * tw})`;
        ctx.beginPath();
        ctx.arc(ix, iy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,233,168,${0.45 * tw})`;
        ctx.beginPath();
        ctx.arc(ix, iy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,250,230,0.95)";
        ctx.beginPath();
        ctx.arc(ix, iy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    nodes.forEach((node, i) => {
      const newest = i === count - 1 && count > 1;
      ctx.fillStyle = "#050a08";
      ctx.beginPath(); ctx.arc(node.x, node.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = newest ? "#e8c87e" : "#6ee7b7";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(node.x, node.y, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = newest ? "#e8c87e" : "#eef2f5";
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), node.x, node.y + 3.5);
    });
    const quiet = ctx.createRadialGradient(cx, cy + 8, 20, cx, cy + 8, 84);   /* a quiet place for the count */
    quiet.addColorStop(0, "rgba(5,10,8,.9)"); quiet.addColorStop(0.6, "rgba(5,10,8,.78)"); quiet.addColorStop(1, "rgba(5,10,8,0)");
    if (count > 3) { ctx.fillStyle = quiet; ctx.fillRect(cx - 84, cy - 76, 168, 168); }
    ctx.textAlign = "center";
    ctx.font = "300 40px 'Fraunces', Georgia, serif";
    ctx.fillStyle = "rgba(238,242,245,0.92)";
    ctx.fillText(`K${count}`, cx, cy + 2);
    ctx.font = "600 10px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#6ee7b7";
    ctx.fillText(`${edges} EDGES`, cx, cy + 24);
    ctx.font = "500 8.5px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(255,233,168,0.75)";
    ctx.fillText(`${crossings} CROSSING PAIRS LIT`, cx, cy + 40);
    drawVignette(ctx, w, h, 0.42);
    drawFloorMirror(ctx, w, h, now, cx);
    ctx.textAlign = "left";
    ctx.font = "500 9px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "rgba(238,242,245,0.55)";
    ctx.fillText("TAP TO ADD A VERTEX", 12, h - 10);
    ctx.textAlign = "right";
    ctx.fillText("n(n−1)/2", w - 12, h - 10);
    ctx.textAlign = "left";
  });
const setK = (n) => {
  nRef.current = n;
  press("#ks", n - 1);
  $("#edges").textContent = "K" + n + " EDGES " + (n * (n - 1)) / 2;
  if (calm) graph.redraw();
};
hand(graph.canvas, { tap: () => setK((nRef.current % 12) + 1), drag: null });
$$("#ks button").forEach((b, i) => (b.onclick = () => setK(i + 1)));
