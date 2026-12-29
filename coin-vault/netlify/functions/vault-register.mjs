import { UUID_RE, CODE_RE, store, json, cors, sha256hex, normalizeCode } from "./lib/vault.mjs";

export const config = { path: "/vault/register", method: ["POST", "OPTIONS"] };

// Binds a recovery code (generated on the player's device) to a vault id. First binding wins;
// a code can never be re-pointed at another vault, and a vault keeps its first code.
export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  let body;
  try { body = await req.json(); } catch { return json(req, 400, { error: "bad json" }); }
  const vault = String(body.vault || "").toLowerCase();
  const code = normalizeCode(body.code);
  if (!UUID_RE.test(vault) || !CODE_RE.test(code)) return json(req, 400, { error: "bad vault or code" });
  const s = store();
  const h = await sha256hex(code);
  const vkey = "vaultcode/" + vault;
  const existing = await s.get(vkey, { type: "json" });
  if (existing) return json(req, 200, { ok: existing.h === h, already: true });
  const taken = await s.get("code/" + h, { type: "json" });
  if (taken && taken.vault !== vault) return json(req, 409, { error: "code in use" });
  await s.setJSON("code/" + h, { vault, t: Date.now() });
  await s.setJSON(vkey, { h, t: Date.now() });
  return json(req, 200, { ok: true });
};
