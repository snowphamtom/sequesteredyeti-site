const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];
const TIPS = [4, 8, 12, 16, 20];
const TIP_BONE = new Set(["3-4", "7-8", "11-12", "15-16", "19-20"]);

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
  paint.width = innerWidth;
  paint.height = innerHeight;
}
addEventListener("resize", fit);
fit();

function follow(lm) {
  if (!smooth || smooth.length !== lm.length) {
    smooth = lm.map((p) => ({ x: p.x, y: p.y }));
    return smooth;
  }
  for (let i = 0; i < lm.length; i++) {
    smooth[i].x += (lm[i].x - smooth[i].x) * 0.45;
    smooth[i].y += (lm[i].y - smooth[i].y) * 0.45;
  }
  return smooth;
}

function openness(lm) {
  const w = lm[0];
  let s = 0;
  for (const i of TIPS) s += Math.hypot(lm[i].x - w.x, lm[i].y - w.y);
  return Math.min(1, Math.max(0, (s / TIPS.length - 0.12) / 0.22));
}

function bone(x0, y0, x1, y1, pulse, tip) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 3) return;
  const r0 = Math.max(3.2, L * (tip ? 0.1 : 0.14));
  const r1 = Math.max(2, r0 * (tip ? 0.42 : 0.7));
  const n = Math.max(3, Math.round(L / ((r0 + r1) * 0.72)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = r0 + (r1 - r0) * t;
    const x = x0 + dx * t;
    const y = y0 + dy * t;
    ctx.beginPath();
    ctx.fillStyle = `rgba(31,138,98,${0.42 + 0.28 * pulse})`;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(232,200,126,${0.4 + 0.4 * pulse})`;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function place(lm) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.max(paint.width / vw, paint.height / vh);
  const ox = (paint.width - vw * scale) / 2;
  const oy = (paint.height - vh * scale) / 2;
  return lm.map((p) => [ox + (1 - p.x) * vw * scale, oy + p.y * vh * scale]);
}

function drawHand(lm) {
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() * 0.001 * 13.2 * Math.PI * 2);
  const pts = place(lm);
  ctx.clearRect(0, 0, paint.width, paint.height);
  ctx.save();
  ctx.shadowColor = "rgba(80,255,190,0.4)";
  ctx.shadowBlur = 14 * pulse;
  for (const [a, b] of BONES) {
    bone(pts[a][0], pts[a][1], pts[b][0], pts[b][1], pulse, TIP_BONE.has(a + "-" + b));
  }
  ctx.restore();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    ctx.fillStyle = i === 8 ? "#e8c87e" : "#d7ffe9";
    ctx.beginPath();
    ctx.arc(x, y, i === 0 ? 6 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drive(lm) {
  const env = window.__handEnv;
  if (!env) return;
  const tip = { x: 1 - lm[8].x, y: lm[8].y };
  if (prev) {
    const dx = (tip.x - prev.x) * paint.width;
    const dy = (tip.y - prev.y) * paint.height;
    if (dx * dx + dy * dy > 16) env.turn(dx, dy);
  }
  prev = tip;
  const open = openness(lm);
  env.reach(open);
  const opened = open > (openState ? 0.55 : 0.78);
  if (opened && !openState) {
    const palm = lm[9];
    env.ripple((0.5 - (1 - palm.x)) * 6, (palm.y - 0.55) * 6);
  }
  openState = opened;
}

function loseHand() {
  prev = null;
  smooth = null;
  openState = false;
  ctx.clearRect(0, 0, paint.width, paint.height);
}

async function start() {
  btn.disabled = true;
  btn.textContent = "Opening the camera";
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
  video.srcObject = stream;
  await video.play();
  const { HandLandmarker, FilesetResolver } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17");
  const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm");
  const options = {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    },
    runningMode: "VIDEO",
    numHands: 1,
  };
  try {
    landmarker = await HandLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
  } catch {
    landmarker = await HandLandmarker.createFromOptions(vision, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
  }
  btn.remove();
  requestAnimationFrame(tick);
}

function tick(t) {
  if (landmarker && video.readyState >= 2 && t !== lastStamp) {
    lastStamp = t;
    const result = landmarker.detectForVideo(video, t);
    const raw = result.landmarks && result.landmarks[0];
    if (raw) {
      const lm = follow(raw);
      drawHand(lm);
      drive(lm);
    } else {
      loseHand();
    }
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
