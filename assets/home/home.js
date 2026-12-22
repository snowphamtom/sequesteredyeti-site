/* Sequestered Yeti — Ambient Starlit Obsidian & Ember Light Field */
(() => {
  const canvas = document.getElementById("ambient-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, dpr = 1;
  let pointer = { x: 0.72, y: 0.28, tx: 0.72, ty: 0.28 };

  const motes = [];
  const MOTE_COUNT = window.innerWidth < 720 ? 28 : 54;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    motes.length = 0;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const crimson = i % 3 === 0;
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: crimson ? 1.1 + Math.random() * 1.9 : 0.7 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.08 - Math.random() * 0.24,
        a: 0.18 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        crimson
      });
    }
  }

  function drawFrame(t) {
    ctx.clearRect(0, 0, w, h);

    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;

    // Subtle reactive crimson-gold halo
    const gx = pointer.x * w;
    const gy = pointer.y * h;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(w, h) * 0.42);
    grad.addColorStop(0, "rgba(158, 28, 52, 0.11)");
    grad.addColorStop(0.45, "rgba(214, 178, 104, 0.04)");
    grad.addColorStop(1, "rgba(6, 5, 9, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (const m of motes) {
      if (!reduced) {
        m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.08;
        m.y += m.vy;
        if (m.y < -12) { m.y = h + 12; m.x = Math.random() * w; }
        if (m.x < -12) m.x = w + 12;
        if (m.x > w + 12) m.x = -12;
      }
      const pulse = 0.65 + 0.35 * Math.sin(t * 0.0014 + m.phase);
      const alpha = m.a * pulse;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = m.crimson
        ? `rgba(199, 40, 70, ${alpha.toFixed(3)})`
        : `rgba(214, 178, 104, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    if (!reduced) requestAnimationFrame(drawFrame);
  }

  window.addEventListener("resize", () => { resize(); seed(); }, { passive: true });
  window.addEventListener("pointermove", (e) => {
    pointer.tx = e.clientX / Math.max(w, 1);
    pointer.ty = e.clientY / Math.max(h, 1);
  }, { passive: true });

  resize();
  seed();
  requestAnimationFrame(drawFrame);
})();
