// SNOW DOM Glue — wires existing living layer JSONs, /snow/corpus.json (via jsDelivr -> raw -> origin),
// Web Worker compute + IndexedDB index cache, and optional device-local brain import.
// Zero external AI APIs, zero credentials, zero local-PC probes.

import { buildIndex, queryIndex, normalizeBrain, extractLivingPassages, applyFeedback, buildIssueUrl, serializeIndex, deserializeIndex } from "/snow/mind.js";

const WEIGHTS_KEY = "snow-weights-v1";
const IDB_NAME = "snow-brain-db";
const IDB_BRAINS = "brains";
const IDB_CACHE = "cache";
const IDB_IMPORT_KEY = "imported";
const CDN_BASE = "https://cdn.jsdelivr.net/gh/snowphamtom/sequesteredyeti-site@main/";
const RAW_BASE = "https://raw.githubusercontent.com/snowphamtom/sequesteredyeti-site/main/";

const IS_LOCAL = location.protocol === "http:" && location.port !== "";

const state = {
  publicPassages: [],
  livingPassages: [],
  importedPassages: [],
  publicVersion: "00000000",
  publicSource: "origin",
  importedVersion: null,
  indexCount: 0,
  fallbackIndex: null,
  worker: null,
  reqId: 0,
  pending: new Map(),
  weights: loadWeights(),
};

function loadWeights() {
  try {
    const raw = localStorage.getItem(WEIGHTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveWeights(w) {
  state.weights = w;
  try { localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w)); } catch {}
}

async function sha256Short(text) {
  try {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).slice(0, 4).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch { return "local000"; }
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_BRAINS)) db.createObjectStore(IDB_BRAINS);
      if (!db.objectStoreNames.contains(IDB_CACHE)) db.createObjectStore(IDB_CACHE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(store, key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const r = tx.objectStore(store).get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  } catch { return null; }
}

async function idbSet(store, key, val) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      tx.objectStore(store).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

async function idbDel(store, key) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function fetchWithTimeout(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-cache" });
    if (!r.ok) return null;
    const text = await r.text();
    return { text, data: JSON.parse(text) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Public trick B9: jsDelivr -> raw.githubusercontent -> same-origin (same-origin first in local preview).
async function fetchSiteJson(relPath, timeoutMs = 4000) {
  const clean = relPath.replace(/^\/+/, "");
  const chain = IS_LOCAL
    ? [{ label: "origin", url: "/" + clean }]
    : [
        { label: "jsdelivr", url: CDN_BASE + clean },
        { label: "raw", url: RAW_BASE + clean },
        { label: "origin", url: "/" + clean },
      ];
  for (const step of chain) {
    const res = await fetchWithTimeout(step.url, timeoutMs);
    if (res) return { ...res, via: step.label };
  }
  return null;
}

function initWorker() {
  try {
    const w = new Worker("/snow/worker.js", { type: "module" });
    w.onmessage = ev => {
      const msg = ev.data || {};
      const p = state.pending.get(msg.id);
      if (p) {
        state.pending.delete(msg.id);
        p.resolve(msg);
      }
    };
    w.onerror = () => {
      state.worker = null;
    };
    state.worker = w;
  } catch {
    state.worker = null;
  }
}

function callWorker(payload) {
  return new Promise(resolve => {
    const id = ++state.reqId;
    state.pending.set(id, { resolve });
    state.worker.postMessage({ ...payload, id });
  });
}

function applyFoldLight(lightDoc) {
  const lg = lightDoc && lightDoc.light;
  if (!lg) return;
  const root = document.documentElement;
  if (typeof lg.x === "number") root.style.setProperty("--light-x", Math.round(lg.x * 100) + "%");
  if (typeof lg.y === "number") root.style.setProperty("--light-y", Math.round(lg.y * 100) + "%");
  if (typeof lg.i === "number") root.style.setProperty("--light-i", String(lg.i));
  if (typeof lg.color === "string") root.style.setProperty("--light-color", lg.color);
}

async function rebuildIndex() {
  const cacheKey = "idx:" + state.publicVersion + ":" + (state.importedVersion || "none");
  const cached = await idbGet(IDB_CACHE, cacheKey);
  if (cached && Array.isArray(cached.docs)) {
    if (state.worker) {
      const r = await callWorker({ type: "restore", serialized: cached });
      if (r && r.ok) {
        state.indexCount = r.count;
        renderBrainBadge();
        return "cached";
      }
    } else {
      state.fallbackIndex = deserializeIndex(cached);
      state.indexCount = state.fallbackIndex ? state.fallbackIndex.count : 0;
      renderBrainBadge();
      return "cached";
    }
  }

  const all = [...state.publicPassages, ...state.livingPassages, ...state.importedPassages];
  if (state.worker) {
    const r = await callWorker({ type: "build", passages: all });
    if (r && r.ok) {
      state.indexCount = r.count;
      if (r.serialized) await idbSet(IDB_CACHE, cacheKey, r.serialized);
      renderBrainBadge();
      return "worker";
    }
  }
  state.fallbackIndex = buildIndex(all);
  state.indexCount = state.fallbackIndex.count;
  await idbSet(IDB_CACHE, cacheKey, serializeIndex(state.fallbackIndex));
  renderBrainBadge();
  return "main";
}

function renderBrainBadge() {
  const badge = document.getElementById("brain-badge");
  const removeBtn = document.getElementById("remove-brain-btn");
  if (!badge) return;
  const parts = ["public · " + state.publicVersion + " · " + state.publicSource];
  if (state.importedVersion && state.importedPassages.length > 0) {
    parts.push("imported · " + state.importedVersion);
  }
  badge.textContent = parts.join("  +  ");
  if (removeBtn) removeBtn.hidden = !state.importedVersion;
}

function setStatus(msg, isError = false) {
  const el = document.getElementById("snow-status");
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle("err", Boolean(isError));
}

function renderAnswer(question, res) {
  const thread = document.getElementById("snow-thread");
  if (!thread) return;
  const card = document.createElement("article");
  card.className = "snow-card";

  const qEl = document.createElement("p");
  qEl.className = "snow-q";
  qEl.textContent = question;
  card.appendChild(qEl);

  const meta = document.createElement("div");
  meta.className = "snow-meta";
  const bTag = document.createElement("span");
  bTag.className = "snow-tag" + (res.brain === "imported" ? " imported" : "");
  bTag.textContent = res.found
    ? (res.brain + " · " + res.version + (res.brain === "public" ? " · " + state.publicSource : ""))
    : ("public · " + state.publicVersion + " · " + state.publicSource);
  meta.appendChild(bTag);
  if (res.found && res.section) {
    const sTag = document.createElement("span");
    sTag.className = "snow-tag section";
    sTag.textContent = res.section;
    meta.appendChild(sTag);
  }
  card.appendChild(meta);

  const aEl = document.createElement("p");
  aEl.className = "snow-a";
  aEl.textContent = res.answer;
  card.appendChild(aEl);

  if (res.sources && res.sources.length > 0) {
    const ul = document.createElement("ul");
    ul.className = "snow-links";
    for (const s of res.sources) {
      const li = document.createElement("li");
      if (s.url) {
        const a = document.createElement("a");
        a.href = s.url;
        if (s.url.startsWith("http")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.textContent = s.title;
        a.addEventListener("click", () => { saveWeights(applyFeedback(state.weights, s.id, res.terms, 0.12)); });
        li.appendChild(a);
      } else {
        const sp = document.createElement("span");
        sp.textContent = s.title;
        li.appendChild(sp);
      }
      ul.appendChild(li);
    }
    card.appendChild(ul);
  }

  const actions = document.createElement("div");
  actions.className = "snow-actions";
  const leadId = res.sources && res.sources[0] ? res.sources[0].id : "";
  if (res.found && leadId) {
    const up = document.createElement("button");
    up.type = "button"; up.className = "snow-act"; up.textContent = "Helpful 👍";
    up.addEventListener("click", () => {
      saveWeights(applyFeedback(state.weights, leadId, res.terms, 0.25));
      up.textContent = "Saved 👍"; up.disabled = true;
    });
    const down = document.createElement("button");
    down.type = "button"; down.className = "snow-act"; down.textContent = "Off-mark 👎";
    down.addEventListener("click", () => {
      saveWeights(applyFeedback(state.weights, leadId, res.terms, -0.25));
      down.textContent = "Noted 👎"; down.disabled = true;
    });
    actions.append(up, down);
  }
  if (res.terms && res.terms.length > 0) {
    const issue = document.createElement("a");
    issue.className = "snow-act snow-issue";
    issue.href = buildIssueUrl(res.terms);
    issue.target = "_blank"; issue.rel = "noopener noreferrer";
    issue.textContent = "Share anonymous terms (GitHub issue)";
    actions.appendChild(issue);
  }
  card.appendChild(actions);
  thread.prepend(card);
}

async function ask(rawQ) {
  const q = (rawQ || "").trim();
  if (!q) return null;
  let res;
  if (state.worker) {
    const r = await callWorker({ type: "query", question: q, options: { weights: state.weights } });
    res = r && r.ok ? r.result : queryIndex(state.fallbackIndex, q, { weights: state.weights });
  } else {
    res = queryIndex(state.fallbackIndex, q, { weights: state.weights });
  }
  renderAnswer(q, res);
  return res;
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const raw = JSON.parse(text);
    const hash = await sha256Short(text);
    const norm = normalizeBrain(raw, "imported", hash);
    if (!norm.ok) {
      setStatus("Import failed: " + norm.error, true);
      return;
    }
    await idbSet(IDB_BRAINS, IDB_IMPORT_KEY, { version: norm.version, passages: norm.passages });
    state.importedVersion = norm.version;
    state.importedPassages = norm.passages;
    await rebuildIndex();
    setStatus("Imported local brain (" + norm.version + ", " + norm.passages.length + " entries). Stored on this device only.");
  } catch {
    setStatus("Import failed: file is not valid JSON.", true);
  }
}

async function handleRemoveBrain() {
  try {
    await idbDel(IDB_BRAINS, IDB_IMPORT_KEY);
    state.importedVersion = null;
    state.importedPassages = [];
    await rebuildIndex();
    setStatus("Imported brain removed from this device.");
  } catch {
    setStatus("Could not clear imported brain.", true);
  }
}

async function init() {
  initWorker();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/snow/sw.js", { scope: "/snow/" }).catch(() => {});
  }
  const [corpus, certainty, cycles, light, heimdall, board, savedImport] = await Promise.all([
    fetchSiteJson("snow/corpus.json"),
    fetchSiteJson("living/certainty.json"),
    fetchSiteJson("living/cycles.json"),
    fetchSiteJson("living/fold/light.json"),
    fetchSiteJson("heimdall-live/living_data.json"),
    fetchSiteJson("hive/board.json"),
    idbGet(IDB_BRAINS, IDB_IMPORT_KEY),
  ]);

  if (light && light.data) applyFoldLight(light.data);

  if (corpus && corpus.data) {
    const ver = await sha256Short(corpus.text);
    const norm = normalizeBrain(corpus.data, "public", ver);
    if (norm.ok) {
      state.publicVersion = norm.version;
      state.publicSource = corpus.via || "origin";
      state.publicPassages = norm.passages;
    }
  }

  state.livingPassages = extractLivingPassages({
    certainty: certainty && certainty.data,
    cycles: cycles && cycles.data,
    light: light && light.data,
    heimdall: heimdall && heimdall.data,
    board: board && board.data,
  }, state.publicVersion);

  if (savedImport && Array.isArray(savedImport.passages) && savedImport.passages.length > 0) {
    state.importedVersion = savedImport.version || "local000";
    state.importedPassages = savedImport.passages;
  }

  const mode = await rebuildIndex();
  setStatus("Ready · " + state.indexCount + " passages (" + mode + ", via " + state.publicSource + ").");

  const form = document.getElementById("snow-form");
  const input = document.getElementById("snow-input");
  if (form) form.addEventListener("submit", e => { e.preventDefault(); ask(input.value); input.value = ""; });

  document.querySelectorAll("[data-sample-q]").forEach(btn => {
    btn.addEventListener("click", () => {
      const q = btn.getAttribute("data-sample-q") || "";
      ask(q);
    });
  });

  const fileInput = document.getElementById("import-brain-file");
  const importBtn = document.getElementById("import-brain-btn");
  if (importBtn) importBtn.addEventListener("click", () => fileInput && fileInput.click());
  if (fileInput) fileInput.addEventListener("change", () => {
    const f = fileInput.files && fileInput.files[0];
    if (f) handleImportFile(f);
    fileInput.value = "";
  });

  const removeBtn = document.getElementById("remove-brain-btn");
  if (removeBtn) removeBtn.addEventListener("click", handleRemoveBrain);

  const bodyToggle = document.getElementById("toggle-body-btn");
  const bodyFrame = document.getElementById("snow-body-frame");
  if (bodyToggle && bodyFrame) bodyToggle.addEventListener("click", () => {
    const dim = bodyFrame.classList.toggle("is-dim");
    bodyToggle.textContent = dim ? "Show living body" : "Dim living body";
  });

  window.__SNOW__ = { ask, state, handleImportFile, handleRemoveBrain };

  const params = new URLSearchParams(location.search);
  const initialQ = params.get("q");
  if (initialQ) await ask(initialQ);
}

init();
