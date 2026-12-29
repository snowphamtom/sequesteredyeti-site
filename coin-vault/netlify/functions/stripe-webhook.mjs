import { PACKS, UUID_RE, store, json } from "./lib/vault.mjs";

export const config = { path: "/stripe-webhook", method: "POST" };

const TOLERANCE_SEC = 300;

function parseSig(h) {
  const out = { t: null, v1: [] };
  for (const part of String(h || "").split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === "t") out.t = v;
    else if (k === "v1") out.v1.push(v);
  }
  return out;
}

function hexToBytes(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2) return null;
  const a = new Uint8Array(hex.length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return a;
}

function safeEq(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

async function verify(raw, header, secret) {
  const { t, v1 } = parseSig(header);
  if (!t || !/^\d+$/.test(t) || !v1.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_SEC) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(t + "." + raw)));
  return v1.some((sig) => safeEq(mac, hexToBytes(sig)));
}

export default async (req) => {
  const secret = (globalThis.Netlify && Netlify.env.get("STRIPE_WEBHOOK_SECRET")) || "";
  if (!secret) return json(req, 503, { error: "vault not configured" });
  const raw = await req.text();
  const ok = await verify(raw, req.headers.get("stripe-signature"), secret);
  if (!ok) return json(req, 400, { error: "invalid signature" });

  let event;
  try { event = JSON.parse(raw); } catch { return json(req, 400, { error: "invalid payload" }); }
  if (!event || event.type !== "checkout.session.completed") return json(req, 200, { received: true, ignored: "event type" });

  const cs = event.data && event.data.object;
  if (!cs || cs.object !== "checkout.session" || typeof cs.id !== "string") return json(req, 200, { received: true, ignored: "no session" });
  if (cs.payment_status !== "paid") return json(req, 200, { received: true, ignored: "not paid" });
  if (event.livemode !== true || cs.livemode !== true) return json(req, 200, { received: true, ignored: "not livemode" });

  const ref = String(cs.client_reference_id || "");
  const m = /^([0-9a-f-]{36})__(cp-\d{1,7})$/.exec(ref);
  if (!m || !UUID_RE.test(m[1]) || !(m[2] in PACKS)) return json(req, 200, { received: true, ignored: "no vault reference" });
  const vault = m[1], pack = m[2];

  // Coins come from the server-side catalog, cross-checked against the Payment Link metadata.
  const md = cs.metadata || {};
  if (md.coin_pack && md.coin_pack !== pack) return json(req, 200, { received: true, ignored: "pack mismatch" });
  if (md.coins && Number(md.coins) !== PACKS[pack]) return json(req, 200, { received: true, ignored: "coin mismatch" });
  if (cs.currency && cs.currency !== "usd") return json(req, 200, { received: true, ignored: "currency" });
  const coins = PACKS[pack];

  const s = store();
  const skey = "session/" + cs.id;
  if (await s.get(skey)) return json(req, 200, { received: true, duplicate: true });

  const entry = { session: cs.id, vault, pack, coins, t: Date.now(), amount_total: cs.amount_total ?? null, currency: cs.currency ?? null };
  await s.setJSON("vault/" + vault + "/p/" + cs.id, entry);
  await s.setJSON(skey, { vault, pack, coins, t: entry.t });
  return json(req, 200, { received: true, credited: coins });
};
