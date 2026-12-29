import { CODE_RE, store, json, cors, sha256hex, normalizeCode, readVault } from "./lib/vault.mjs";

export const config = { path: "/vault/restore", method: ["POST", "OPTIONS"] };

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  let body;
  try { body = await req.json(); } catch { return json(req, 400, { error: "bad json" }); }
  const code = normalizeCode(body.code);
  if (!CODE_RE.test(code)) return json(req, 400, { error: "bad code" });
  const s = store();
  const hit = await s.get("code/" + (await sha256hex(code)), { type: "json" });
  if (!hit) return json(req, 404, { error: "unknown code" });
  const { purchased, entries } = await readVault(s, hit.vault);
  return json(req, 200, { vault: hit.vault, purchased, entries: entries.map((e) => ({ session: e.session, pack: e.pack, coins: e.coins, t: e.t })) });
};
