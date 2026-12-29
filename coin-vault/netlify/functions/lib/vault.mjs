import { getStore } from "@netlify/blobs";

export const PACKS = {
  "cp-7500": 7500,
  "cp-20000": 20000,
  "cp-60000": 60000,
  "cp-175000": 175000,
};
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32
export const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{16}$/;

const ALLOWED_ORIGINS = new Set([
  "https://sequesteredyeti.art",
  "https://www.sequesteredyeti.art",
  "https://snowphamtom.github.io",
]);

export function cors(req) {
  const o = req.headers.get("origin") || "";
  const h = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (ALLOWED_ORIGINS.has(o)) h["Access-Control-Allow-Origin"] = o;
  return h;
}

export function json(req, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

export function store() {
  return getStore({ name: "spades-coin-vault", consistency: "strong" });
}

export async function sha256hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function normalizeCode(c) {
  return String(c || "").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

// Sum a vault's purchase entries: vault/<id>/p/<session>
export async function readVault(s, vault) {
  const { blobs } = await s.list({ prefix: "vault/" + vault + "/p/" });
  const entries = [];
  for (const b of blobs) {
    const e = await s.get(b.key, { type: "json" });
    if (e) entries.push(e);
  }
  entries.sort((a, b) => (a.t || 0) - (b.t || 0));
  const purchased = entries.reduce((n, e) => n + (Number(e.coins) || 0), 0);
  return { purchased, entries };
}
