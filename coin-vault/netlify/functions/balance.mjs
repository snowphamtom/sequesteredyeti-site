import { UUID_RE, store, json, cors, readVault } from "./lib/vault.mjs";

export const config = { path: "/balance", method: ["GET", "OPTIONS"] };

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const vault = (new URL(req.url).searchParams.get("vault") || "").toLowerCase();
  if (!UUID_RE.test(vault)) return json(req, 400, { error: "bad vault id" });
  const { purchased, entries } = await readVault(store(), vault);
  return json(req, 200, {
    vault,
    purchased,
    entries: entries.map((e) => ({ session: e.session, pack: e.pack, coins: e.coins, t: e.t })),
  });
};
