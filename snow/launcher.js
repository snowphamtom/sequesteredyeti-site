// SNOW shared launcher — one <script src="/snow/launcher.js" defer></script> include.
(function () {
  if (window.self !== window.top) return;
  if (location.pathname.startsWith("/snow")) return;
  if (document.getElementById("snow-launcher-root")) return;

  const style = document.createElement("style");
  style.textContent = [
    "#snow-launcher-root{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:9999;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;color:#eef2f5}",
    "#snow-launcher-btn{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid rgba(185,224,255,.45);background:rgba(7,8,13,.88);color:#cfe8ff;font:600 13px/1 inherit;cursor:pointer;backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,.5)}",
    "#snow-launcher-btn:hover{background:rgba(18,24,40,.95)}",
    "#snow-launcher-panel{position:fixed;right:14px;bottom:calc(62px + env(safe-area-inset-bottom));width:min(340px,calc(100vw - 28px));max-height:60dvh;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;border:1px solid rgba(185,224,255,.35);background:rgba(9,12,20,.95);backdrop-filter:blur(14px);box-shadow:0 16px 40px rgba(0,0,0,.7)}",
    "#snow-launcher-panel[hidden]{display:none}",
    ".sl-head{display:flex;align-items:center;justify-content:space-between;gap:8px}",
    ".sl-head strong{color:#cfe8ff;font-size:13px;letter-spacing:.04em}",
    ".sl-head a{color:#e8c87e;font-size:12px;text-decoration:none}",
    ".sl-form{display:flex;gap:6px}",
    ".sl-form input{flex:1;min-width:0;padding:7px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:#04050a;color:#eef2f5;font:13px inherit}",
    ".sl-form button{padding:7px 12px;border-radius:999px;border:0;background:#cfe8ff;color:#07080d;font:600 12px inherit;cursor:pointer}",
    ".sl-out{overflow:auto;font-size:13px;color:#eef2f5;max-height:34dvh}",
    ".sl-out a{color:#e8c87e;display:block;margin-top:4px;font-size:12px}"
  ].join("");
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "snow-launcher-root";
  root.innerHTML =
    '<div id="snow-launcher-panel" hidden>' +
      '<div class="sl-head"><strong>❄ SNOW</strong><a href="/snow/">Open full /snow/ →</a></div>' +
      '<form class="sl-form" id="sl-form">' +
        '<input id="sl-input" type="search" placeholder="Ask about this site…" autocomplete="off" required>' +
        '<button type="submit">Ask</button>' +
      '</form>' +
      '<div class="sl-out" id="sl-out">In-browser site guide. Zero API calls.</div>' +
    '</div>' +
    '<button id="snow-launcher-btn" type="button" aria-expanded="false" aria-controls="snow-launcher-panel">❄ SNOW</button>';
  document.body.appendChild(root);

  const btn = document.getElementById("snow-launcher-btn");
  const panel = document.getElementById("snow-launcher-panel");
  const form = document.getElementById("sl-form");
  const input = document.getElementById("sl-input");
  const out = document.getElementById("sl-out");

  let mindMod = null;
  let index = null;

  async function ensureLoaded() {
    if (index) return;
    out.textContent = "Loading SNOW…";
    const [mod, res] = await Promise.all([
      import("/snow/mind.js"),
      fetch("/snow/corpus.json").then(r => r.json()),
    ]);
    mindMod = mod;
    const norm = mod.normalizeBrain(res, "public", "public");
    index = mod.buildIndex(norm.ok ? norm.passages : []);
    out.textContent = "Ready. Ask a question about this site.";
  }

  btn.addEventListener("click", () => {
    const open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      ensureLoaded().catch(() => { out.textContent = "Open /snow/ to query SNOW."; });
      input.focus();
    }
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    try {
      await ensureLoaded();
      const ans = mindMod.queryIndex(index, q, { topK: 2 });
      out.textContent = "";
      const p = document.createElement("p");
      p.style.margin = "0 0 6px";
      p.textContent = ans.answer;
      out.appendChild(p);
      for (const s of ans.sources || []) {
        if (s.url) {
          const a = document.createElement("a");
          a.href = s.url;
          if (s.url.startsWith("http")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
          a.textContent = "→ " + s.title;
          out.appendChild(a);
        }
      }
      const full = document.createElement("a");
      full.href = "/snow/?q=" + encodeURIComponent(q);
      full.textContent = "Continue in /snow/ →";
      out.appendChild(full);
    } catch {
      out.textContent = "Could not load SNOW here. Open /snow/.";
    }
  });
})();
