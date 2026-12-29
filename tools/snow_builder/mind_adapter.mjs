/**
 * mind_adapter.mjs — Thin adapter for SNOW's DOM-free retrieval mind.
 * Imports ../../snow/mind.js when present; otherwise falls back to a minimal
 * deterministic overlap index over snow/corpus.json (with optional disk cache).
 * Zero external dependencies, zero network calls.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "are", "was",
  "were", "have", "has", "had", "not", "but", "you", "your", "our", "all",
  "can", "will", "just", "about", "what", "when", "where", "which", "how",
  "its", "out", "use", "site", "page"
]);

export function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP.has(w));
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

export function readLivingLayer(repoRoot) {
  const living = {
    certainty: readJsonSafe(path.join(repoRoot, "living/certainty.json")),
    cycles: readJsonSafe(path.join(repoRoot, "living/cycles.json")),
    light: readJsonSafe(path.join(repoRoot, "living/fold/light.json")) ||
           readJsonSafe(path.join(repoRoot, "fold/light.json")),
    heimdall: readJsonSafe(path.join(repoRoot, "heimdall-live/living_data.json")),
    board: readJsonSafe(path.join(repoRoot, "hive/board.json")),
    lanes: [],
    corpus: readJsonSafe(path.join(repoRoot, "snow/corpus.json")),
  };

  const lanesDir = path.join(repoRoot, "hive/lanes");
  if (fs.existsSync(lanesDir)) {
    const files = fs.readdirSync(lanesDir).filter((f) => f.endsWith(".json")).sort();
    for (const f of files) {
      const data = readJsonSafe(path.join(lanesDir, f));
      if (data) living.lanes.push({ file: `hive/lanes/${f}`, data });
    }
  }
  return living;
}

export function computeLivingHash(repoRoot) {
  const h = crypto.createHash("sha256");
  const candidates = [
    "snow/corpus.json",
    "living/certainty.json",
    "living/cycles.json",
    "living/fold/light.json",
    "fold/light.json",
    "heimdall-live/living_data.json",
    "hive/board.json",
  ];
  const lanesDir = path.join(repoRoot, "hive/lanes");
  if (fs.existsSync(lanesDir)) {
    for (const f of fs.readdirSync(lanesDir).filter((x) => x.endsWith(".json")).sort()) {
      candidates.push(`hive/lanes/${f}`);
    }
  }
  for (const rel of candidates) {
    const full = path.join(repoRoot, rel);
    if (fs.existsSync(full)) {
      h.update(rel);
      h.update("\0");
      h.update(fs.readFileSync(full));
      h.update("\0");
    }
  }
  return h.digest("hex").slice(0, 16);
}

function buildFallbackIndex(corpus) {
  const passages = Array.isArray(corpus?.passages) ? corpus.passages : [];
  const df = new Map();
  const docs = passages.map((p, idx) => {
    const terms = new Set(tokenize(`${p.title || ""} ${p.url || ""} ${p.text || ""}`));
    for (const t of terms) df.set(t, (df.get(t) || 0) + 1);
    return {
      idx,
      id: p.id || `p${idx}`,
      title: p.title || "",
      url: p.url || "",
      source: p.source || "site",
      terms: [...terms],
    };
  });
  return {
    schema: "snow.fallback-index/v1",
    docCount: docs.length,
    df: Object.fromEntries(df),
    docs,
  };
}

function queryFallbackIndex(index, text, limit = 5) {
  const qTerms = [...new Set(tokenize(text))];
  if (!qTerms.length || !index.docCount) return [];
  const scored = [];
  for (const d of index.docs) {
    const termSet = new Set(d.terms);
    let score = 0;
    for (const qt of qTerms) {
      if (termSet.has(qt)) {
        const freq = index.df[qt] || 1;
        score += 1 + Math.log((index.docCount + 1) / freq);
      }
    }
    if (score > 0) {
      scored.push({ id: d.id, title: d.title, url: d.url, source: d.source, score });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.slice(0, limit);
}

export async function loadMind(repoRoot, options = {}) {
  const cacheDir = options.cacheDir ? path.resolve(repoRoot, options.cacheDir) : null;
  const livingHash = computeLivingHash(repoRoot);
  const mindPath = path.join(repoRoot, "snow/mind.js");

  if (fs.existsSync(mindPath)) {
    try {
      const mod = await import(pathToFileURL(mindPath).href);
      // SNOW's mind.js exports plain functions (no createMind/default engine object).
      const required = ["normalizeBrain", "extractLivingPassages", "buildIndex", "queryIndex"];
      const missing = required.filter((k) => typeof mod[k] !== "function");
      if (missing.length) throw new Error("snow/mind.js missing exports: " + missing.join(", "));
      const corpus = readJsonSafe(path.join(repoRoot, "snow/corpus.json"));
      const norm = mod.normalizeBrain(corpus);
      if (!norm || !norm.ok) throw new Error("snow/mind.js could not normalize snow/corpus.json");
      const living = readLivingLayer(repoRoot);
      const livingPassages = mod.extractLivingPassages({
        certainty: living.certainty,
        cycles: living.cycles,
        light: living.light,
        heimdall: living.heimdall,
        board: living.board,
      }, norm.version) || [];
      const passages = [...norm.passages, ...livingPassages];
      const index = mod.buildIndex(passages);
      // Round-trip through the mind's own serializer to prove the index is the real one.
      if (typeof mod.serializeIndex === "function" && typeof mod.deserializeIndex === "function") {
        const rt = mod.deserializeIndex(JSON.parse(JSON.stringify(mod.serializeIndex(index))));
        if (!rt) throw new Error("snow/mind.js index round-trip failed");
      }
      return {
        mode: "snow/mind.js",
        livingHash,
        corpusCount: norm.passages.length,
        indexCount: index.count,
        livingPassages: livingPassages.length,
        query(q, limit = 5) {
          const res = mod.queryIndex(index, q, { topK: limit });
          return (res && Array.isArray(res.sources) ? res.sources : []).map((src) => ({
            id: src.id, title: src.title, url: src.url, score: src.score,
          }));
        },
        answer(q, limit = 3) {
          return mod.queryIndex(index, q, { topK: limit });
        },
      };
    } catch (err) {
      // Fall back cleanly if snow/mind.js is mid-edit or browser-coupled
      if (process.env.SNOW_ADAPTER_DEBUG) console.error("mind adapter fallback:", err && err.message);
    }
  }

  let index = null;
  const cacheFile = cacheDir ? path.join(cacheDir, "mind-index.json") : null;
  if (cacheFile && fs.existsSync(cacheFile)) {
    const cached = readJsonSafe(cacheFile);
    if (cached && cached.livingHash === livingHash && cached.index) {
      index = cached.index;
    }
  }
  if (!index) {
    const corpus = readJsonSafe(path.join(repoRoot, "snow/corpus.json"));
    index = buildFallbackIndex(corpus);
    if (cacheFile) {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify({ livingHash, index }, null, 2) + "\n", "utf8");
    }
  }

  return {
    mode: "fallback-corpus-index",
    livingHash,
    corpusCount: index.docCount,
    query(q, limit = 5) {
      return queryFallbackIndex(index, q, limit);
    },
  };
}
