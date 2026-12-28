/* The picture of the camera stays off the screen. The pose of the visible person places a jade lattice:
   a skull on the face points, seven cervical joints from the ears to the shoulders,
   twelve thoracic and five lumbar joints spaced on the measured torso,
   twelve rib pairs bowed out to the measured shoulder width.
   Those joint counts are the adult numbers. The tracker does not see each bone. */
const btn = document.createElement("button");
btn.type = "button";
btn.textContent = "Allow";
btn.style.cssText = "position:fixed;z-index:6;left:16px;bottom:16px;background:#0c3d2e;color:#b8ffe0;border:1px solid #e8c87e;border-radius:999px;padding:8px 14px;font:13px Georgia,serif;letter-spacing:.08em;cursor:pointer";
document.body.appendChild(btn);

const paint = document.createElement("canvas");
paint.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:4;pointer-events:none";
document.body.appendChild(paint);
const ctx = paint.getContext("2d");

const video = document.createElement("video");
video.playsInline = true;
video.muted = true;
video.autoplay = true;
video.setAttribute("aria-hidden", "true");
video.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-10px;top:-10px";

let landmarker = null;
let prev = null;
let smooth = null;
let openState = false;
let lastStamp = -1;

function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  paint.width = Math.floor(innerWidth * dpr);
  paint.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", fit);
fit();

function follow(lm) {
  if (!smooth || smooth.length !== lm.length) {
    smooth = lm.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility }));
    return smooth;
  }
  for (let i = 0; i < lm.length; i++) {
    smooth[i].x += (lm[i].x - smooth[i].x) * 0.45;
    smooth[i].y += (lm[i].y - smooth[i].y) * 0.45;
    smooth[i].visibility = lm[i].visibility;
  }
  return smooth;
}

function jadeBone(x0, y0, x1, y1, width, pulse) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 4) return;
  const w = width;
  const s = w * 0.62;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath();
  ctx.moveTo(0, -w / 2);
  ctx.lineTo(L, -w / 2);
  ctx.arc(L, 0, w / 2, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, w / 2);
  ctx.arc(0, 0, w / 2, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  const body = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  body.addColorStop(0, "rgba(10,36,28,0.72)");
  body.addColorStop(0.42, "rgba(120,210,168,0.78)");
  body.addColorStop(0.5, "rgba(226,255,238,0.92)");
  body.addColorStop(0.58, "rgba(90,180,140,0.8)");
  body.addColorStop(1, "rgba(6,22,18,0.78)");
  ctx.fillStyle = body;
  ctx.shadowColor = "rgba(90,255,190,0.5)";
  ctx.shadowBlur = 8 + 16 * pulse;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(186,240,214,0.42)";
  ctx.lineWidth = 0.7;
  const rows = Math.ceil(L / s) + 2;
  for (let row = -1; row <= rows; row++) {
    for (let col = -2; col <= 2; col++) {
      const ox = (row + (col & 1) * 0.5) * s;
      const oy = col * s * 0.8660254;
      ctx.beginPath();
      ctx.arc(ox, oy, s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(36,78,190,0.9)";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(1.1, w * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(210,230,255,0.85)";
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(0.4, w * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalCompositeOperation = "lighter";
  const fringe = [
    [1.4, "rgba(255,48,32,0.45)"],
    [0, "rgba(80,255,170,0.18)"],
    [-1.4, "rgba(48,72,255,0.45)"],
  ];
  ctx.lineWidth = 1.1;
  for (const [off, color] of fringe) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -w / 2 + off);
    ctx.lineTo(L, -w / 2 + off);
    ctx.moveTo(0, w / 2 + off);
    ctx.lineTo(L, w / 2 + off);
    ctx.stroke();
  }
  ctx.restore();
}


function seen(p) {
  return !!p && (p.visibility == null || p.visibility >= 0.5);
}

function place(lm) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.max(innerWidth / vw, innerHeight / vh);
  const ox = (innerWidth - vw * scale) / 2;
  const oy = (innerHeight - vh * scale) / 2;
  return lm.map((p) => [ox + (1 - p.x) * vw * scale, oy + p.y * vh * scale]);
}

function mid(a, b, t = 0.5) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function dir(a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  return { x: dx / L, y: dy / L, L };
}

function go(p, d, s) {
  return [p[0] + d.x * s, p[1] + d.y * s];
}

function chain(a, b, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(mid(a, b, n === 1 ? 0 : i / (n - 1)));
  return out;
}

function qbez(a, c, b, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    ]);
  }
  return out;
}

function link(points, w, bag, bone) {
  for (let i = 1; i < points.length; i++) bag.push([points[i - 1], points[i], w, bone]);
}

function ring(c, rx, ry, w, bag) {
  const n = 8;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry]);
  }
  link(pts, w, bag, false);
}

function strut(x0, y0, x1, y1, w) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 1.2) return;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(18,48,38,0.88)";
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(226,255,238,0.75)";
  ctx.lineWidth = Math.max(0.7, w * 0.34);
  ctx.stroke();
}

function node(x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "rgba(236,255,244,0.95)");
  g.addColorStop(0.55, "rgba(70,170,130,0.92)");
  g.addColorStop(1, "rgba(8,30,24,0.05)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBody(lm) {
  const pts = place(lm);
  const at = (i) => (seen(lm[i]) ? pts[i] : null);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  const bag = [];
  const knots = [];
  const ls = at(11);
  const rs = at(12);
  const sw = ls && rs ? dir(ls, rs).L : 140;
  const w = Math.max(2.4, Math.min(7, sw * 0.02));
  const nose = at(0);
  const le = at(2);
  const re = at(5);
  const lear = at(7);
  const rear = at(8);
  if (nose && le && re && lear && rear) {
    const eyeMid = mid(le, re);
    const earMid = mid(lear, rear);
    const up = dir(earMid, eyeMid);
    const earSpan = dir(lear, rear).L;
    const crown = go(eyeMid, up, earSpan * 0.7);
    const occiput = go(earMid, up, -earSpan * 0.22);
    link(qbez(lear, crown, rear, 8), w * 1.35, bag, true);
    link(qbez(lear, occiput, rear, 6), w * 1.05, bag, true);
    link([crown, eyeMid, nose], w, bag, true);
    link([lear, le, eyeMid, re, rear], w * 0.85, bag, false);
    ring(le, earSpan * 0.13, earSpan * 0.16, w * 0.7, bag);
    ring(re, earSpan * 0.13, earSpan * 0.16, w * 0.7, bag);
    const ml = at(9);
    const mr = at(10);
    const mouth = ml && mr ? mid(ml, mr) : go(nose, up, -earSpan * 0.26);
    link([eyeMid, nose, mouth], w * 0.75, bag, false);
    const jawL = ml || go(mouth, dir(rear, lear), earSpan * 0.16);
    const jawR = mr || go(mouth, dir(lear, rear), earSpan * 0.16);
    const chin = go(mouth, up, -earSpan * 0.2);
    link([lear, jawL, chin, jawR, rear], w * 0.95, bag, true);
    knots.push([crown, w * 1.3], [chin, w * 1.15], [le, w * 0.7], [re, w * 0.7], [nose, w * 0.8]);
  }
  let frame = null;
  if (ls && rs) {
    const shoulder = mid(ls, rs);
    const side = dir(ls, rs);
    let skullBase;
    let down;
    if (lear && rear) {
      skullBase = mid(lear, rear);
      down = dir(skullBase, shoulder);
    } else {
      const perp = { x: -side.y, y: side.x };
      const towardTop = perp.y > 0 ? { x: -perp.x, y: -perp.y } : perp;
      skullBase = go(shoulder, towardTop, sw * 0.38);
      down = dir(skullBase, shoulder);
    }
    const cervical = chain(skullBase, shoulder, 7);
    link(cervical, w * 1.7, bag, true);
    cervical.forEach((p) => knots.push([p, w * 0.85]));
    const lh = at(23);
    const rh = at(24);
    const hip = lh && rh ? mid(lh, rh) : null;
    const end = hip || go(shoulder, down, sw * 1.15);
    const ribEnd = hip ? mid(shoulder, hip, 12 / 17) : end;
    const thoracic = chain(shoulder, ribEnd, 12);
    link(thoracic, w * 1.85, bag, true);
    thoracic.forEach((p) => knots.push([p, w * 0.9]));
    if (hip) {
      const lumbar = chain(ribEnd, hip, 5);
      link(lumbar, w * 1.9, bag, true);
      lumbar.forEach((p) => knots.push([p, w]));
    }
    const sternums = [];
    for (let i = 0; i < 12; i++) {
      const vert = thoracic[i];
      const belly = Math.sin(Math.PI * Math.min(1, (i + 0.55) / 8.2));
      let half = sw * 0.5 * (0.28 + 0.68 * belly);
      if (i >= 10) half *= 0.55;
      const left = [vert[0] - side.x * half, vert[1] - side.y * half];
      const right = [vert[0] + side.x * half, vert[1] + side.y * half];
      const drop = sw * (i < 7 ? 0.018 * (i + 1) : 0.12);
      const stern = [vert[0] + down.x * drop, vert[1] + down.y * drop];
      if (i >= 10) {
        link([vert, left], w * 0.72, bag, false);
        link([vert, right], w * 0.72, bag, false);
      } else if (i >= 7) {
        link(qbez(vert, left, mid(left, stern, 0.62), 5), w * 0.72, bag, false);
        link(qbez(vert, right, mid(right, stern, 0.62), 5), w * 0.72, bag, false);
      } else {
        link(qbez(vert, left, stern, 5), w * 0.8, bag, false);
        link(qbez(vert, right, stern, 5), w * 0.8, bag, false);
        sternums.push(stern);
      }
    }
    if (sternums.length > 1) link(sternums, w * 0.95, bag, true);
    frame = true;
  }
  for (const [a, b, width, bone] of bag) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) >= 8;
    if (bone && long) jadeBone(a[0], a[1], b[0], b[1], Math.max(6, width * 2.1), 0.35);
    else strut(a[0], a[1], b[0], b[1], width);
  }
  for (const [p, r] of knots) node(p[0], p[1], Math.max(2.2, r));
  const wristLm = seen(lm[16]) ? 16 : seen(lm[15]) ? 15 : -1;
  if (wristLm >= 0) {
    const index = wristLm === 16 ? 20 : 19;
    const shoulderN = ls && rs ? Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y) : 0.25;
    let near = 0.4;
    if (seen(lm[index])) {
      const reach = Math.hypot(lm[index].x - lm[wristLm].x, lm[index].y - lm[wristLm].y) / (shoulderN || 0.25);
      near = Math.min(1, Math.max(0, (reach - 0.22) / 0.5));
    }
    window.__handShadow = { x: pts[wristLm][0], y: pts[wristLm][1], span: sw, near, on: true };
  } else if (window.__handShadow) window.__handShadow.on = false;
  return frame;
}

function drive(lm) {
  const env = window.__handEnv;
  const wrist = seen(lm[16]) ? lm[16] : seen(lm[15]) ? lm[15] : null;
  if (!env || !wrist) return;
  const tip = { x: 1 - wrist.x, y: wrist.y };
  const shoulder = seen(lm[11]) && seen(lm[12]) ? Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y) : 0.25;
  const index = seen(lm[20]) ? lm[20] : seen(lm[19]) ? lm[19] : null;
  let openAmt = 0.4;
  if (index) {
    const reach = Math.hypot(index.x - wrist.x, index.y - wrist.y) / (shoulder || 0.25);
    openAmt = Math.min(1, Math.max(0, (reach - 0.22) / 0.5));
  }
  const opened = openAmt > (openState ? 0.35 : 0.55);
  if (opened && prev) {
    const dx = (tip.x - prev.x) * innerWidth;
    const dy = (tip.y - prev.y) * innerHeight;
    if (dx * dx + dy * dy > 16) env.turn(dx, dy);
  }
  prev = tip;
  if (opened) env.reach(openAmt);
  else env.aim();
  if (opened && !openState) {
    env.release();
    env.ripple((0.5 - (1 - wrist.x)) * 6, (wrist.y - 0.55) * 6);
  }
  openState = opened;
}

function loseHand() {
  prev = null;
  smooth = null;
  openState = false;
  if (window.__handShadow) window.__handShadow.on = false;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
}

async function start() {
  btn.disabled = true;
  btn.textContent = "Opening the camera";
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
  video.srcObject = stream;
  await video.play();
  const { PoseLandmarker, FilesetResolver } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17");
  const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm");
  const options = {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
    },
    runningMode: "VIDEO",
    numPoses: 1,
  };
  try {
    landmarker = await PoseLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
  } catch {
    landmarker = await PoseLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
  }
  btn.remove();
  requestAnimationFrame(tick);
}

function tick(t) {
  if (landmarker && video.readyState >= 2 && t !== lastStamp) {
    lastStamp = t;
    const result = landmarker.detectForVideo(video, t);
    const raw = result.landmarks && result.landmarks[0];
    if (raw && raw.length >= 33) {
      const lm = follow(raw);
      drawBody(lm);
      drive(lm);
    } else loseHand();
  }
  requestAnimationFrame(tick);
}

btn.addEventListener("click", () => {
  start().catch((error) => {
    btn.disabled = false;
    btn.textContent = "Camera blocked";
    console.error(error);
  });
});
