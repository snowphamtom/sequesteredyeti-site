// SNOW Mind — pure ES module (zero DOM, runs in browser, Web Worker, and Node headless).
// Original retrieval: stemming-lite, TF-IDF overlap, co-occurrence expansion,
// two-brain merge (public + optional device-local imported brain), and serializable index.

export const NO_DATA_REPLY = "The site has no data on that.";

const STOPWORDS = new Set([
  "a","an","and","are","as","at","be","been","being","but","by","can","could",
  "did","do","does","doing","for","from","had","has","have","having","he","her",
  "here","hers","him","his","how","i","if","in","into","is","it","its","just",
  "me","more","most","my","no","nor","not","now","of","on","or","other","our",
  "out","over","own","same","she","should","so","some","such","than","that","the",
  "their","theirs","them","then","there","these","they","this","those","through",
  "to","too","under","until","up","very","was","we","were","what","when","where",
  "which","while","who","whom","why","will","with","would","you","your","yours",
  "about","tell","show","give","find","site","page","pages","please","hello","hi"
]);

export function stemLite(word) {
  let w = word;
  if (w.length > 5 && w.endsWith("tions")) w = w.slice(0, -4);
  else if (w.length > 5 && w.endsWith("tion")) w = w.slice(0, -3);
  else if (w.length > 5 && w.endsWith("ment")) w = w.slice(0, -4);
  else if (w.length > 4 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 3 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("es")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("ly")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  return w;
}

export function tokenize(text) {
  if (!text || typeof text !== "string") return [];
  const raw = text.toLowerCase().match(/[a-z0-9][a-z0-9_-]{1,}/g) || [];
  const out = [];
  for (const tok of raw) {
    if (STOPWORDS.has(tok)) continue;
    const st = stemLite(tok);
    if (st.length >= 2 && !STOPWORDS.has(st)) out.push(st);
  }
  return out;
}

function purposeToText(p) {
  if (!p) return "";
  if (typeof p === "string") return p;
  if (typeof p === "object") {
    const parts = [];
    if (typeof p.goal === "string" && p.goal.trim()) parts.push("goal: " + p.goal.trim());
    if (typeof p.moves === "string" && p.moves.trim()) parts.push("moves: " + p.moves.trim());
    return parts.join("; ");
  }
  return "";
}

function itemToPassage(item, idx, sectionName, brainId, version) {
  if (!item || typeof item !== "object") return null;
  const titleKeys = ["title", "notebook_title", "name", "folder_name", "finding", "id", "kind", "label"];
  let title = "";
  for (const k of titleKeys) {
    if (typeof item[k] === "string" && item[k].trim()) {
      title = item[k].trim();
      break;
    }
  }
  const bits = [];
  for (const [k, v] of Object.entries(item)) {
    if (k === "purpose") {
      const pt = purposeToText(v);
      if (pt) bits.push(pt);
    } else if (typeof v === "string" && v.trim()) {
      bits.push(k + ": " + v.trim());
    } else if (typeof v === "number") {
      bits.push(k + "=" + v);
    }
  }
  const text = bits.join(" · ").slice(0, 520);
  if (text.length < 4) return null;
  return {
    id: brainId + ":" + sectionName + ":" + idx,
    title: (title || sectionName).slice(0, 140),
    url: typeof item.url === "string" ? item.url : "",
    source: sectionName,
    section: sectionName,
    brain: brainId,
    version,
    text,
  };
}

function hasBrainItemShape(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  return typeof obj.label === "string" || obj.purpose !== undefined || typeof obj.text === "string";
}

function collectGenericSections(container, brainId, version, out) {
  let foundSections = 0;
  for (const [secName, val] of Object.entries(container)) {
    if (Array.isArray(val)) {
      const items = val.filter(hasBrainItemShape);
      if (items.length > 0) {
        foundSections++;
        items.forEach((it, i) => {
          const p = itemToPassage(it, i, secName, brainId, version);
          if (p) out.push(p);
        });
      }
    } else if (val && typeof val === "object") {
      let subMatched = 0;
      for (const subVal of Object.values(val)) {
        if (Array.isArray(subVal)) {
          const items = subVal.filter(hasBrainItemShape);
          if (items.length > 0) {
            subMatched++;
            items.forEach((it, i) => {
              const p = itemToPassage(it, i, secName, brainId, version);
              if (p) out.push(p);
            });
          }
        } else if (hasBrainItemShape(subVal)) {
          subMatched++;
          const p = itemToPassage(subVal, 0, secName, brainId, version);
          if (p) out.push(p);
        }
      }
      if (subMatched > 0) foundSections++;
    }
  }
  return foundSections;
}

export function normalizeBrain(rawDoc, brainId = "public", fallbackVersion = "00000000") {
  if (!rawDoc || typeof rawDoc !== "object" || Array.isArray(rawDoc)) {
    return { ok: false, error: "Brain file must be a JSON object." };
  }
  const declaredVer =
    (typeof rawDoc.version_hash === "string" && rawDoc.version_hash.trim()) ||
    (typeof rawDoc.version === "string" && rawDoc.version.trim()) ||
    fallbackVersion;
  const version = String(declaredVer).slice(0, 8);

  if (Array.isArray(rawDoc.passages)) {
    const passages = [];
    rawDoc.passages.forEach((p, i) => {
      if (p && typeof p === "object" && typeof p.text === "string" && p.text.trim()) {
        passages.push({
          id: p.id || (brainId + ":p" + (i + 1)),
          title: typeof p.title === "string" && p.title.trim() ? p.title.trim() : "Passage",
          url: typeof p.url === "string" ? p.url : "",
          source: typeof p.source === "string" ? p.source : brainId,
          section: typeof p.section === "string" ? p.section : "",
          brain: brainId,
          version,
          text: p.text.trim(),
        });
      }
    });
    if (passages.length === 0) {
      return { ok: false, error: "Brain passages array has no readable text entries." };
    }
    return { ok: true, brainId, version, passages };
  }

  const container =
    rawDoc.sections && typeof rawDoc.sections === "object" && !Array.isArray(rawDoc.sections)
      ? rawDoc.sections
      : rawDoc;
  const passages = [];
  const secCount = collectGenericSections(container, brainId, version, passages);
  if (secCount === 0 || passages.length === 0) {
    return {
      ok: false,
      error: "Unrecognized brain JSON. Expected { passages: [...] } or sectioned arrays of { label, purpose } items.",
    };
  }
  return { ok: true, brainId, version, passages };
}

export function extractLivingPassages(sources = {}, version = "live") {
  const out = [];
  if (sources.certainty && typeof sources.certainty === "object") {
    const c = sources.certainty;
    const ptrs = Array.isArray(c.pointers) ? c.pointers : [];
    const top = ptrs.slice(0, 10).map(p => p.name + "=" + p.value + " (" + p.certainty + ")").join("; ");
    const persp = c.perspective || {};
    out.push({
      id: "live:certainty",
      title: "Living Certainty (live JSON)",
      url: "/living/",
      source: "living-live",
      section: "",
      brain: "public",
      version,
      text: "Live certainty (" + (persp.outer || "E6") + "/" + (persp.inner || "E3") + "): " + (persp.relation || "") + " Pointers: " + top + ".",
    });
  }
  if (sources.cycles && typeof sources.cycles === "object") {
    const cy = sources.cycles;
    const names = (Array.isArray(cy.cycles) ? cy.cycles : []).slice(0, 10).map(x => x.id + " (" + x.periodMs + "ms)").join(", ");
    out.push({
      id: "live:cycles",
      title: "Living 48-Beat Cycles (live JSON)",
      url: "/living/",
      source: "living-live",
      section: "",
      brain: "public",
      version,
      text: "Live cycles: beat " + cy.beatMs + "ms, master " + cy.masterBeats + " beats (" + cy.masterMs + "ms), " + cy.cells + " cells, ratio " + cy.ratio + ". " + (cy.law || "") + " Active cycles: " + names + ".",
    });
  }
  if (sources.light && typeof sources.light === "object") {
    const lg = sources.light.light || {};
    out.push({
      id: "live:light",
      title: "Living Fold Light (live JSON)",
      url: "/living/fold/",
      source: "living-live",
      section: "",
      brain: "public",
      version,
      text: "Shared fold light: color " + lg.color + ", position (" + lg.x + ", " + lg.y + "), intensity " + lg.i + ", fall " + lg.fall + ". " + (sources.light.role || ""),
    });
  }
  if (sources.heimdall && typeof sources.heimdall === "object") {
    const h = sources.heimdall;
    const ents = Array.isArray(h.entities) ? h.entities : [];
    const top = ents.slice(0, 8).map(e => e.name + " (energy " + e.energy + ", docs " + e.docs + ")").join(", ");
    out.push({
      id: "live:heimdall",
      title: "Heimdall Live Entities (live JSON)",
      url: "/heimdall-live/",
      source: "living-live",
      section: "",
      brain: "public",
      version,
      text: "Heimdall Live generation " + h.gen + " with " + ents.length + " entities: " + top + ".",
    });
  }
  if (sources.board && typeof sources.board === "object") {
    const b = sources.board;
    const lanes = Array.isArray(b.lanes) ? b.lanes : [];
    const waves = (Array.isArray(b.waves) ? b.waves : []).map(w => w.wave + ":" + w.wave_status).join(", ");
    const counts = b.counts || {};
    out.push({
      id: "live:hive-board",
      title: "The Hive Board (live JSON)",
      url: "/hive/",
      source: "hive-live",
      section: "",
      brain: "public",
      version,
      text: "Hive board live: " + lanes.length + " lanes (" + lanes.map(l => l.lane).join(", ") + "), " + (counts.EXISTS ?? 0) + " EXISTS, " + (counts.ABSENT ?? 0) + " ABSENT. Waves: " + waves + ". Updated " + (b.updated_at || "now") + ".",
    });
  }
  return out;
}

export function buildIndex(passages) {
  const docs = [];
  const df = new Map();
  const cooc = new Map();

  for (const p of passages) {
    const titleToks = tokenize(p.title || "");
    const bodyToks = tokenize(p.text || "");
    const tf = new Map();
    for (const t of titleToks) tf.set(t, (tf.get(t) || 0) + 2.2);
    for (const t of bodyToks) tf.set(t, (tf.get(t) || 0) + 1.0);
    const uniq = Array.from(tf.keys());
    for (const t of uniq) df.set(t, (df.get(t) || 0) + 1);

    const topUniq = uniq.slice(0, 18);
    for (let i = 0; i < topUniq.length; i++) {
      const a = topUniq[i];
      let mapA = cooc.get(a);
      if (!mapA) { mapA = new Map(); cooc.set(a, mapA); }
      for (let j = i + 1; j < topUniq.length; j++) {
        const b = topUniq[j];
        mapA.set(b, (mapA.get(b) || 0) + 1);
        let mapB = cooc.get(b);
        if (!mapB) { mapB = new Map(); cooc.set(b, mapB); }
        mapB.set(a, (mapB.get(a) || 0) + 1);
      }
    }
    docs.push({ passage: p, tf, norm: Math.sqrt(uniq.length || 1) });
  }

  const N = Math.max(docs.length, 1);
  const idf = new Map();
  for (const [t, c] of df.entries()) {
    idf.set(t, Math.log((N + 1) / (c + 1)) + 1.0);
  }
  return { docs, idf, cooc, count: docs.length };
}

export function serializeIndex(index) {
  return {
    count: index.count,
    idf: Array.from(index.idf.entries()),
    cooc: Array.from(index.cooc.entries()).map(([k, m]) => [k, Array.from(m.entries())]),
    docs: index.docs.map(d => ({ passage: d.passage, tf: Array.from(d.tf.entries()), norm: d.norm })),
  };
}

export function deserializeIndex(raw) {
  if (!raw || !Array.isArray(raw.docs)) return null;
  return {
    count: raw.count || raw.docs.length,
    idf: new Map(raw.idf || []),
    cooc: new Map((raw.cooc || []).map(([k, arr]) => [k, new Map(arr)])),
    docs: raw.docs.map(d => ({ passage: d.passage, tf: new Map(d.tf || []), norm: d.norm || 1 })),
  };
}

export function queryIndex(index, question, options = {}) {
  const topK = options.topK ?? 3;
  const minScore = options.minScore ?? 2.2;
  const weights = options.weights || {};
  const terms = Array.from(new Set(tokenize(question)));

  if (!index || !index.docs || index.docs.length === 0 || terms.length === 0) {
    return { found: false, answer: NO_DATA_REPLY, brain: null, version: null, section: null, sources: [], terms };
  }

  const expanded = new Map();
  for (const t of terms) {
    expanded.set(t, 1.0);
    const neighbors = index.cooc.get(t);
    if (neighbors) {
      const ranked = Array.from(neighbors.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);
      for (const [nb, cnt] of ranked) {
        if (cnt >= 2 && !expanded.has(nb)) expanded.set(nb, 0.25);
      }
    }
  }

  const scored = [];
  for (const d of index.docs) {
    let directHits = 0;
    let score = 0;
    for (const [tok, qWeight] of expanded.entries()) {
      const tfVal = d.tf.get(tok);
      if (!tfVal) continue;
      const idfVal = index.idf.get(tok) || 1.0;
      if (qWeight === 1.0) directHits++;
      const termBoost = Math.max(0.4, Math.min(2.2, 1 + (weights["t:" + tok] || 0)));
      score += qWeight * (1 + Math.log(tfVal)) * idfVal * termBoost;
    }
    if (directHits === 0) continue;
    if (terms.length >= 3 && directHits / terms.length < 0.34) continue;
    score = score / Math.pow(d.norm, 0.45);
    const docBoost = Math.max(0.35, Math.min(2.5, 1 + (weights["p:" + d.passage.id] || 0)));
    score *= docBoost;
    scored.push({ passage: d.passage, score, directHits });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0 || scored[0].score < minScore) {
    return { found: false, answer: NO_DATA_REPLY, brain: null, version: null, section: null, sources: [], terms };
  }

  const chosen = [];
  const seenKey = new Set();
  for (const item of scored) {
    const key = (item.passage.url || item.passage.id) + "|" + item.passage.title;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    chosen.push(item);
    if (chosen.length >= topK) break;
  }

  const lead = chosen[0].passage;
  const answer = chosen.map(c => c.passage.text).join(" ");
  return {
    found: true,
    answer: answer.slice(0, 680),
    brain: lead.brain || "public",
    version: lead.version || "00000000",
    section: lead.section || "",
    sources: chosen.map(c => ({
      id: c.passage.id,
      title: c.passage.title,
      url: c.passage.url,
      brain: c.passage.brain || "public",
      version: c.passage.version || "00000000",
      section: c.passage.section || "",
      score: Number(c.score.toFixed(2)),
    })),
    terms,
  };
}

export function applyFeedback(weights, passageId, terms = [], delta = 0.2) {
  const next = { ...(weights || {}) };
  if (passageId) {
    next["p:" + passageId] = Math.max(-0.6, Math.min(1.2, (next["p:" + passageId] || 0) + delta));
  }
  for (const t of terms.slice(0, 8)) {
    next["t:" + t] = Math.max(-0.4, Math.min(0.8, (next["t:" + t] || 0) + delta * 0.4));
  }
  return next;
}

export function buildIssueUrl(terms = [], repoSlug = "snowphamtom/sequesteredyeti-site") {
  const clean = (terms || []).filter(t => /^[a-z0-9_-]{2,32}$/.test(t)).slice(0, 10);
  const label = clean.length ? clean.join(", ") : "general";
  const title = "SNOW topic signal: " + label;
  const body = [
    "Anonymous question terms shared voluntarily by a visitor:",
    "",
    "Terms: " + label,
    "",
    "(Signal only — contains no personal data.)"
  ].join("\n");
  const params = new URLSearchParams({ labels: "hive:snow", title, body });
  return "https://github.com/" + repoSlug + "/issues/new?" + params.toString();
}
