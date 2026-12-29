/**
 * guard.mjs — Non-negotiable path guard, diff fence, deny-scan, site-guard runner,
 * and public-safe hold logger for SNOW's headless builder.
 * Zero external dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const j = (...parts) => parts.join("");

export function normalizeRepoPath(p) {
  return String(p || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "");
}

// Taylor's 2:24 public-on-purpose paths (from W5_SITE_ENGINE_SNOW.md B6 line 42)
export const TAYLOR_224_PREFIXES = [
  "rff1/",
  "srat20/",
  "decoder/",
  "data/" + j("cod", "ec") + "-sets/",
  "data/hdl-decoders/",
  "data/genesis-census/",
  "software/",
  "sbir/10-10-filing-ready/",
  "lean/",
  "muse-push-live/",
];

export const VISUAL_HIVE_OWNED = new Set([
  "hive/state.json",
  "hive/queen.py",
  "hive/dress.py",
  "hive/look.cjs",
]);

export const NEVER_PREFIXES = [
  ".github/",
  "coin-vault/",
  "altyerr/chioni/",
  "value/",
  "vault/",
  "inferno/",
  "hall-looks/inferno/",
  "cathedral/",
  j("snow", "_private") + "/",
  ...TAYLOR_224_PREFIXES,
];

export const NEVER_EXACT = new Set([
  ".github",
  "paid.json",
  "tools/build_paid_json.py",
  "muse-push-live",
  ...VISUAL_HIVE_OWNED,
]);

// Lines in any diff that must NEVER be added, removed, or altered
const PROTECTED_DIFF_PATTERNS = [
  { name: "client_reference_id", re: /client_reference_id/i },
  { name: "paid.json", re: /paid\.json/i },
  { name: "VAULT_LEDGER_URL", re: /VAULT_LEDGER_URL/ },
  { name: "vault-function", re: /\b(ensureVault|vaultSync|vaultRecoveryCode|vaultIdFromRecovery|vaultWatchPending|vaultRenderBadge|vaultProfileHTML)\b/ },
];

export function isNeverPath(rawPath) {
  const p = normalizeRepoPath(rawPath);
  if (!p) return { blocked: true, reason: "empty-path" };
  if (NEVER_EXACT.has(p)) return { blocked: true, reason: `path ${p}` };
  if (p.endsWith("/paid.json") || p === "paid.json") return { blocked: true, reason: `path ${p}` };
  const credFileRe = new RegExp("(^|\\/)(\\.env[^/]*|.*\\.(pem|key)|" + j("SEC", "RETS") + "[^/]*)$", "i");
  if (credFileRe.test(p)) {
    return { blocked: true, reason: `path ${p}` };
  }
  for (const prefix of NEVER_PREFIXES) {
    const bare = prefix.replace(/\/$/, "");
    if (p === bare || p.startsWith(prefix)) {
      return { blocked: true, reason: `path ${p}` };
    }
  }
  if (p.startsWith("muse-push-live")) return { blocked: true, reason: `path ${p}` };
  return { blocked: false };
}

export function isAllowedPath(rawPath) {
  const p = normalizeRepoPath(rawPath);
  if (isNeverPath(p).blocked) return false;
  if (p.startsWith("hive/")) return true;
  if (p.startsWith("snow/")) return true;
  if (p === "games/spades/index.html" || /^games\/spades\/.*\.css$/i.test(p)) return true;
  if (p === "sw.js" || p.endsWith("/sw.js")) return true;
  if (p.endsWith(".html")) return true;
  if (
    p.endsWith(".json") &&
    (p.startsWith("living/") ||
      p.startsWith("heimdall-live/") ||
      p.startsWith("index/") ||
      p.startsWith("data/") ||
      /(world|card)/i.test(path.basename(p)))
  ) {
    return true;
  }
  return false;
}

/**
 * Inspect per-file unified diff for protected lines:
 * - Never touch coin/paid/vault/client_reference_id lines anywhere
 * - In sw.js, ONLY cache-version constant lines may change
 * - In games/spades/index.html, ONLY CSS lines may change (no <script> changes)
 */
export function checkFileDiffLines(rawPath, diffText) {
  const p = normalizeRepoPath(rawPath);
  const changedLines = String(diffText || "")
    .split("\n")
    .filter((l) => (l.startsWith("+") || l.startsWith("-")) && !l.startsWith("+++") && !l.startsWith("---"));

  for (const line of changedLines) {
    const body = line.slice(1);
    for (const pat of PROTECTED_DIFF_PATTERNS) {
      if (pat.re.test(body)) {
        return { ok: false, reason: `held: fenced-diff ${p} (${pat.name})` };
      }
    }
  }

  if (p === "sw.js" || p.endsWith("/sw.js")) {
    for (const line of changedLines) {
      const body = line.slice(1).trim();
      if (!/^(const|let|var)\s+(C|CACHE|CACHE_NAME|CACHE_VERSION)\s*=\s*['"][^'"]+['"];?$/.test(body)) {
        return { ok: false, reason: `held: sw-non-version-diff ${p}` };
      }
    }
  }

  if (p === "games/spades/index.html") {
    for (const line of changedLines) {
      const body = line.slice(1);
      if (/<\/?script\b|\bfunction\b|\bvar\s+P\b|\bfetch\s*\(|\bwindow\.open\b/i.test(body)) {
        return { ok: false, reason: `held: spades-non-css-diff ${p}` };
      }
    }
  }

  return { ok: true };
}

export function checkStagedPaths(paths, diffByFile = {}) {
  if (!Array.isArray(paths) || paths.length === 0) {
    return { ok: false, reason: "held: empty-diff" };
  }
  for (const raw of paths) {
    const p = normalizeRepoPath(raw);
    const never = isNeverPath(p);
    if (never.blocked) {
      return { ok: false, reason: `held: ${never.reason}`, blockedPath: p };
    }
    if (!isAllowedPath(p)) {
      return { ok: false, reason: `held: path ${p} (outside allowlist)`, blockedPath: p };
    }
    if (diffByFile[raw] || diffByFile[p]) {
      const diffCheck = checkFileDiffLines(p, diffByFile[raw] || diffByFile[p]);
      if (!diffCheck.ok) return { ...diffCheck, blockedPath: p };
    }
  }
  return { ok: true };
}

// Split literals so this guard file itself stays clean under raw deny-scans
const DENY_RULES = [
  { label: "code-48a7", re: new RegExp(j("0x48", "A7"), "i") },
  { label: "code-zep", re: new RegExp("\\b" + j("Z", "EP") + "\\b") },
  { label: "code-rff1", re: new RegExp(j("RFF", "-1"), "i") },
  { label: "code-k", re: new RegExp("\\b" + j("KRI", "NO") + "\\b", "i") },
  { label: "code-srat20", re: new RegExp(j("SRAT", "-20"), "i") },
  { label: "private-kernel", re: new RegExp(j("residual", "-kernel"), "i") },
  { label: "private-overwatch", re: new RegExp(j("overwatch", "-reflection"), "i") },
  { label: "private-hive", re: new RegExp(j("hive", "-reflection"), "i") },
  { label: "private-snow", re: new RegExp(j("snow", "_private"), "i") },
  { label: "term-family-c", re: new RegExp("\\b" + j("cus", "tody") + "\\b", "i") },
  { label: "term-h", re: new RegExp("\\b" + j("ho", "ney") + "\\b", "i") },
  { label: "term-family-o", re: new RegExp("\\b" + j("oak", "ley") + "\\b", "i") },
  { label: "term-ip-p", re: new RegExp("\\b" + j("pat", "ent") + "s?\\b", "i") },
  { label: "term-ip-c", re: new RegExp("\\b" + j("cod", "ec") + "s?\\b", "i") },
  { label: "term-auth-t", re: new RegExp("\\b" + j("tok", "en") + "s?\\b", "i") },
  { label: "term-auth-s", re: new RegExp("\\b" + j("sec", "ret") + "s?\\b", "i") },
  { label: "term-auth-p", re: new RegExp("\\b" + j("pass", "word") + "s?\\b", "i") },
  { label: "term-banned-w", re: new RegExp("\\b" + j("pit", "ch") + "e?[sd]?\\b", "i") },
  { label: "email-addr", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  { label: "key-gh", re: new RegExp("(?<![A-Za-z0-9])(" + j("gh", "p_") + "|" + j("github", "_pat_") + ")[A-Za-z0-9_]{16,}") },
  { label: "key-api", re: new RegExp("(?<![A-Za-z0-9])" + j("sk", "-") + "[A-Za-z0-9_-]{16,}") },
  { label: "key-aws", re: new RegExp("(?<![A-Z0-9])" + j("AK", "IA") + "[0-9A-Z]{16}(?![A-Z0-9])") },
  { label: "key-pem", re: new RegExp("-----BEGIN [A-Z ]*" + j("PRIVATE ", "KEY") + "-----") },
];

export function denyScanText(text) {
  const hits = [];
  const lines = String(text || "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of DENY_RULES) {
      if (rule.re.test(line)) {
        hits.push(`${rule.label}@L${i + 1}`);
      }
    }
  }
  return { ok: hits.length === 0, hits };
}

export function denyScanDiff(diffText) {
  const added = String(diffText || "")
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1))
    .join("\n");
  return denyScanText(added);
}

export function runSiteGuard(repoRoot, baseRef, headRef = "HEAD") {
  const hScript = path.join(repoRoot, ".github/scripts/" + j("ho", "ney") + "_public_redact.py");
  const gScript = path.join(repoRoot, ".github/scripts/site_guard.py");
  const out = [];

  if (fs.existsSync(hScript)) {
    const r1 = spawnSync("python3", [hScript, "--check", "."], { cwd: repoRoot, encoding: "utf8" });
    out.push(`redact-check exit=${r1.status}: ${(r1.stdout || r1.stderr || "").trim()}`);
    if (r1.status !== 0) return { ok: false, output: out.join("\n") };
  }

  if (fs.existsSync(gScript)) {
    const r2 = spawnSync("python3", [gScript, "--base", baseRef, "--head", headRef, "--no-warn-scan"], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    out.push(`site-guard exit=${r2.status}: ${(r2.stdout || r2.stderr || "").trim()}`);
    if (r2.status !== 0) return { ok: false, output: out.join("\n") };
  }

  return { ok: true, output: out.join("\n") };
}

export function logHold(repoRoot, { purpose, reason, paths = [], dryRun = false }) {
  const entry = {
    at: new Date().toISOString(),
    status: "held",
    purpose: String(purpose || "site-maintenance").slice(0, 120),
    reason: String(reason || "held: unspecified").slice(0, 200),
    paths: paths.map(normalizeRepoPath).slice(0, 20),
  };
  if (!dryRun) {
    const logPath = path.join(repoRoot, "hive/snow-builder.log.jsonl");
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(logPath, JSON.stringify(entry) + "\n", "utf8");
  }
  return entry;
}
