#!/usr/bin/env node
/**
 * builder.mjs — Headless SNOW site builder.
 * Deterministic, dependency-free Node ES module.
 *
 * Modes:
 *   --dry-run                       Plan + inspect all candidate changes without mutating repo
 *   --plan                          Emit candidate kinds JSON (for Actions matrix)
 *   --kind <k> --emit-patch <file>  Generate a single guarded patch artifact for kind <k>
 *   --apply-patches <dir>           Apply patch artifacts serially, guarding & committing each atomically
 *   --issue-fixture <file>          Load an issue JSON fixture for testing author filtering
 *   --self-test                     Run path-guard and issue-filter verification tests
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadMind, readLivingLayer } from "./mind_adapter.mjs";
import {
  normalizeRepoPath,
  isNeverPath,
  isAllowedPath,
  checkStagedPaths,
  denyScanDiff,
  runSiteGuard,
  logHold,
} from "./guard.mjs";
import { loadIssueSignalFromEnv, parseIssueSignal } from "./issues.mjs";

const SNOW_AUTHOR_NAME = "SNOW";
const SNOW_AUTHOR_EMAIL = "snowphamtom" + "@" + "users.noreply.github.com";
const PATCH_ORDER = ["board", "worldcards", "links", "spades-visual", "sw-version", "corpus"];

function git(repoRoot, args) {
  return spawnSync("git", ["-C", repoRoot, ...args], { encoding: "utf8" });
}

function parseArgs(argv) {
  const opts = {
    repo: process.cwd(),
    dryRun: false,
    plan: false,
    kind: null,
    emitPatch: null,
    metaOut: null,
    applyPatches: null,
    cacheDir: null,
    issueFixture: null,
    selfTest: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--plan") opts.plan = true;
    else if (a === "--self-test") opts.selfTest = true;
    else if (a === "--repo") opts.repo = path.resolve(argv[++i]);
    else if (a === "--kind") opts.kind = argv[++i];
    else if (a === "--emit-patch") opts.emitPatch = argv[++i];
    else if (a === "--meta-out") opts.metaOut = argv[++i];
    else if (a === "--apply-patches") opts.applyPatches = argv[++i];
    else if (a === "--cache-dir") opts.cacheDir = argv[++i];
    else if (a === "--issue-fixture") opts.issueFixture = argv[++i];
  }
  return opts;
}

function walkFiles(repoRoot, filterFn) {
  const results = [];
  const skip = new Set([".git", "node_modules", ".snow-cache", ".snow-patches"]);
  function visit(relDir) {
    const abs = path.join(repoRoot, relDir);
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (skip.has(ent.name)) continue;
      const rel = relDir ? `${relDir}/${ent.name}` : ent.name;
      if (isNeverPath(rel).blocked) continue;
      if (ent.isDirectory()) {
        visit(rel);
      } else if (ent.isFile() && filterFn(rel)) {
        results.push(rel);
      }
    }
  }
  visit("");
  return results.sort();
}

function resolveLocalTarget(repoRoot, fromFile, rawUrl) {
  if (!rawUrl || /^(https?:|mailto:|tel:|data:|blob:|javascript:|#)/i.test(rawUrl)) return null;
  if (rawUrl.includes("{") || rawUrl.includes("}")) return null;
  const clean = rawUrl.split("#")[0].split("?")[0].trim();
  if (!clean) return null;

  let relTarget;
  if (clean.startsWith("/")) {
    relTarget = clean.replace(/^\/+/, "");
  } else {
    relTarget = normalizeRepoPath(path.posix.join(path.posix.dirname(fromFile), clean));
  }
  if (!relTarget || relTarget.startsWith("..")) return null;

  const existsAsFile = (p) => fs.existsSync(path.join(repoRoot, p)) && fs.statSync(path.join(repoRoot, p)).isFile();
  const existsAsDirIndex = (p) => existsAsFile(path.posix.join(p.replace(/\/$/, ""), "index.html"));

  if (existsAsFile(relTarget) || existsAsDirIndex(relTarget)) {
    return { broken: false };
  }

  // Deterministic unambiguous repairs only:
  // 1. /foo.html -> /foo/ when /foo/index.html exists
  if (relTarget.endsWith(".html")) {
    const stem = relTarget.slice(0, -5);
    if (existsAsDirIndex(stem)) {
      const fixed = rawUrl.replace(/\.html([?#].*)?$/, "/$1");
      return { broken: true, fixed, reason: `${rawUrl} -> ${fixed}` };
    }
  }
  // 2. /foo -> /foo.html when /foo.html exists
  if (!relTarget.endsWith("/") && !path.posix.basename(relTarget).includes(".")) {
    if (existsAsFile(`${relTarget}.html`)) {
      const fixed = rawUrl.replace(/([?#].*)?$/, ".html$1");
      return { broken: true, fixed, reason: `${rawUrl} -> ${fixed}` };
    }
  }
  return { broken: true, fixed: null, reason: `missing target ${relTarget}` };
}

/** Candidate 1: broken internal links in allowed HTML files */
function findLinkFixes(repoRoot) {
  const htmlFiles = walkFiles(repoRoot, (rel) => rel.endsWith(".html") && isAllowedPath(rel));
  const fixes = [];
  const hrefRe = /\b(href|src)=(["'])([^"']+)\2/gi;

  for (const rel of htmlFiles) {
    // Skip Spades HTML for link-fixer (Spades is handled only by explicit owner visual signal)
    if (rel === "games/spades/index.html") continue;
    const abs = path.join(repoRoot, rel);
    const src = fs.readFileSync(abs, "utf8");
    let updated = src;
    const fileMoves = [];

    for (const m of src.matchAll(hrefRe)) {
      const [full, attr, quote, url] = m;
      const check = resolveLocalTarget(repoRoot, rel, url);
      if (check && check.broken && check.fixed && check.fixed !== url) {
        const replacement = `${attr}=${quote}${check.fixed}${quote}`;
        updated = updated.replace(full, replacement);
        fileMoves.push(check.reason);
      }
    }

    if (fileMoves.length > 0 && updated !== src) {
      fixes.push({
        file: rel,
        updated,
        moves: fileMoves,
      });
    }
  }
  return fixes;
}

/** Candidate 2: stale counts in hive/board.json refreshable from hive/lanes/*.json */
function findBoardRefresh(repoRoot, living) {
  if (!living.lanes.length || !living.board) return null;
  const board = structuredClone(living.board);
  const laneMap = new Map((board.lanes || []).map((l) => [l.lane, l]));
  let changed = false;
  const moves = [];

  for (const { data } of living.lanes) {
    if (!data || !data.lane) continue;
    let entry = laneMap.get(data.lane);
    if (!entry) {
      entry = { lane: data.lane };
      board.lanes = board.lanes || [];
      board.lanes.push(entry);
      laneMap.set(data.lane, entry);
      changed = true;
      moves.push(`added lane ${data.lane}`);
    }
    const existsCount = Array.isArray(data.exists) ? data.exists.length : Number(data.exists ?? NaN);
    const absentCount = Array.isArray(data.absent) ? data.absent.length : Number(data.absent ?? NaN);
    if (Number.isFinite(existsCount) && Number.isFinite(absentCount)) {
      const curE = entry.counts?.EXISTS;
      const curA = entry.counts?.ABSENT;
      if (curE !== existsCount || curA !== absentCount) {
        entry.counts = { EXISTS: existsCount, ABSENT: absentCount };
        changed = true;
        moves.push(`${data.lane} counts -> EXISTS:${existsCount}/ABSENT:${absentCount}`);
      }
    }
  }

  if (!changed) return null;
  return {
    file: "hive/board.json",
    updated: JSON.stringify(board, null, 2) + "\n",
    moves,
  };
}

/** Candidate 3: world-card data inconsistencies */
function findWorldCardFixes(repoRoot) {
  const jsonFiles = walkFiles(
    repoRoot,
    (rel) =>
      rel.endsWith(".json") &&
      isAllowedPath(rel) &&
      (rel.startsWith("living/") || rel.startsWith("heimdall-live/") || /(world|card)/i.test(path.basename(rel)))
  );
  const fixes = [];
  for (const rel of jsonFiles) {
    const abs = path.join(repoRoot, rel);
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(abs, "utf8"));
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.cards) ? parsed.cards : Array.isArray(parsed?.worlds) ? parsed.worlds : null);
    if (!arr) continue;
    let changed = false;
    const moves = [];
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      for (const key of ["url", "href", "path"]) {
        if (typeof item[key] === "string") {
          const trimmed = item[key].trim();
          if (trimmed !== item[key]) {
            item[key] = trimmed;
            changed = true;
            moves.push(`trimmed ${key} in ${rel}`);
          }
          const check = resolveLocalTarget(repoRoot, rel, item[key]);
          if (check && check.broken && check.fixed) {
            item[key] = check.fixed;
            changed = true;
            moves.push(`fixed ${key} ${check.reason}`);
          }
        }
      }
    }
    if (changed) {
      fixes.push({ file: rel, updated: JSON.stringify(parsed, null, 2) + "\n", moves });
    }
  }
  return fixes;
}

/** Candidate 4: corpus refresh via tools/snow_corpus.py when present and stale */
function checkCorpusRefresh(repoRoot) {
  const script = path.join(repoRoot, "tools/snow_corpus.py");
  if (!fs.existsSync(script)) return null;
  const corpusPath = path.join(repoRoot, "snow/corpus.json");
  if (!fs.existsSync(corpusPath)) {
    return { script: "tools/snow_corpus.py", reason: "snow/corpus.json missing" };
  }
  const corpusMtime = fs.statSync(corpusPath).mtimeMs;
  const inputs = [
    "hive/board.json",
    "living/certainty.json",
    "living/cycles.json",
    "living/fold/light.json",
    "heimdall-live/living_data.json",
    "llms.txt",
  ];
  for (const rel of inputs) {
    const full = path.join(repoRoot, rel);
    if (fs.existsSync(full) && fs.statSync(full).mtimeMs > corpusMtime) {
      return { script: "tools/snow_corpus.py", reason: `${rel} newer than snow/corpus.json` };
    }
  }
  return null;
}

/** Candidate 5: Spades visual/CSS polish ONLY when an OWNER/MEMBER/COLLABORATOR issue requests it */
function findSpadesVisualFix(repoRoot, issueSignal) {
  if (!issueSignal?.trusted || !issueSignal?.spadesCssRequested) return null;
  const rel = "games/spades/index.html";
  const abs = path.join(repoRoot, rel);
  if (!fs.existsSync(abs)) return null;
  const src = fs.readFileSync(abs, "utf8");
  const styleClose = src.indexOf("</style>");
  if (styleClose === -1) return null;
  const marker = "/* snow-mobile-status-wrap */";
  if (src.includes(marker)) return null;
  // Pure CSS polish inside <style> only: keep mobile status line inside viewport
  const cssRule = `\n${marker}\n@media (max-width: 480px) { .status-line, #statusLine { max-width: calc(100vw - 16px); overflow-wrap: anywhere; } }\n`;
  const updated = src.slice(0, styleClose) + cssRule + src.slice(styleClose);
  return {
    file: rel,
    updated,
    moves: ["added mobile status-line viewport wrap CSS rule inside <style>"],
  };
}

/** Candidate 6: sw cache-version bump whenever a client file in a sw.js directory changed */
function bumpSwVersionContent(src) {
  const re = /^((?:const|let|var)\s+(?:C|CACHE|CACHE_NAME|CACHE_VERSION)\s*=\s*['"])([^'"]*?v)(\d+)(['"];?)$/m;
  const m = src.match(re);
  if (!m) return null;
  const nextNum = Number(m[3]) + 1;
  const updated = src.replace(re, `$1$2${nextNum}$4`);
  return { updated, from: `${m[2]}${m[3]}`, to: `${m[2]}${nextNum}` };
}

function findSwVersionBumps(repoRoot, changedClientDirs = new Set()) {
  const bumps = [];
  for (const dir of changedClientDirs) {
    const swRel = dir ? `${dir}/sw.js` : "sw.js";
    if (!isAllowedPath(swRel)) continue;
    const abs = path.join(repoRoot, swRel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, "utf8");
    const res = bumpSwVersionContent(src);
    if (res) {
      bumps.push({ file: swRel, updated: res.updated, moves: [`bumped ${swRel} ${res.from} -> ${res.to}`] });
    }
  }
  return bumps;
}

function planCandidates(repoRoot, living, issueSignal) {
  const details = {
    board: findBoardRefresh(repoRoot, living),
    worldcards: findWorldCardFixes(repoRoot),
    links: findLinkFixes(repoRoot),
    "spades-visual": findSpadesVisualFix(repoRoot, issueSignal),
    corpus: checkCorpusRefresh(repoRoot),
    "sw-version": [],
  };

  // Detect any client dirs touched by planned changes
  const touchedDirs = new Set();
  for (const f of details.links) touchedDirs.add(path.posix.dirname(f.file));
  if (details["spades-visual"]) touchedDirs.add(path.posix.dirname(details["spades-visual"].file));
  details["sw-version"] = findSwVersionBumps(repoRoot, touchedDirs);

  const kinds = [];
  if (details.board) kinds.push("board");
  if (details.worldcards.length) kinds.push("worldcards");
  if (details.links.length) kinds.push("links");
  if (details["spades-visual"]) kinds.push("spades-visual");
  if (details["sw-version"].length) kinds.push("sw-version");
  if (details.corpus) kinds.push("corpus");

  return { kinds, details };
}

function buildUnifiedDiffByFile(repoRoot, files) {
  const map = {};
  for (const f of files) {
    const r = git(repoRoot, ["diff", "--cached", "--no-color", "--", f]);
    map[f] = r.stdout || "";
  }
  return map;
}

function commitAtomic(repoRoot, { files, purpose, moves, dryRun }) {
  if (dryRun) {
    return { status: "dry-run", files, purpose, moves };
  }

  const prevHead = git(repoRoot, ["rev-parse", "HEAD"]).stdout.trim();
  git(repoRoot, ["add", "--", ...files]);

  const staged = git(repoRoot, ["diff", "--cached", "--name-only"])
    .stdout.trim()
    .split("\n")
    .filter(Boolean);

  if (!staged.length) {
    return { status: "no-diff", files: [] };
  }

  const diffByFile = buildUnifiedDiffByFile(repoRoot, staged);
  const pathCheck = checkStagedPaths(staged, diffByFile);
  if (!pathCheck.ok) {
    git(repoRoot, ["reset", "--hard", prevHead]);
    git(repoRoot, ["clean", "-fd", "--", ...files]);
    const hold = logHold(repoRoot, { purpose, reason: pathCheck.reason, paths: staged });
    return { status: "held", hold };
  }

  const fullDiff = git(repoRoot, ["diff", "--cached", "--no-color"]).stdout || "";
  const scan = denyScanDiff(fullDiff);
  if (!scan.ok) {
    git(repoRoot, ["reset", "--hard", prevHead]);
    git(repoRoot, ["clean", "-fd", "--", ...files]);
    const reason = `held: deny-scan ${scan.hits.slice(0, 5).join(", ")}`;
    const hold = logHold(repoRoot, { purpose, reason, paths: staged });
    return { status: "held", hold };
  }

  const summary = `SNOW: ${purpose}`;
  const msg = `${summary}\n\nPurpose: ${purpose}\nMoves: ${moves.join("; ")}\n`;
  const cRes = git(repoRoot, [
    "-c", `user.name=${SNOW_AUTHOR_NAME}`,
    "-c", `user.email=${SNOW_AUTHOR_EMAIL}`,
    "commit", "-m", msg,
  ]);
  if (cRes.status !== 0) {
    git(repoRoot, ["reset", "--hard", prevHead]);
    const hold = logHold(repoRoot, { purpose, reason: "held: git-commit-failed", paths: staged });
    return { status: "held", hold };
  }

  const sg = runSiteGuard(repoRoot, prevHead, "HEAD");
  if (!sg.ok) {
    git(repoRoot, ["reset", "--hard", prevHead]);
    const hold = logHold(repoRoot, { purpose, reason: "held: site-guard", paths: staged });
    return { status: "held", hold };
  }

  const sha = git(repoRoot, ["rev-parse", "--short", "HEAD"]).stdout.trim();
  return { status: "committed", sha, files: staged, purpose, moves };
}

function applyKindToWorkingTree(repoRoot, kind, details) {
  if (kind === "board" && details.board) {
    fs.writeFileSync(path.join(repoRoot, details.board.file), details.board.updated, "utf8");
    return { files: [details.board.file], purpose: "refresh hive/board.json counts from lanes", moves: details.board.moves };
  }
  if (kind === "worldcards" && details.worldcards.length) {
    const files = [];
    const moves = [];
    for (const fx of details.worldcards) {
      fs.writeFileSync(path.join(repoRoot, fx.file), fx.updated, "utf8");
      files.push(fx.file);
      moves.push(...fx.moves);
    }
    return { files, purpose: "repair world-card data inconsistencies", moves };
  }
  if (kind === "links" && details.links.length) {
    const files = [];
    const moves = [];
    for (const fx of details.links) {
      fs.writeFileSync(path.join(repoRoot, fx.file), fx.updated, "utf8");
      files.push(fx.file);
      moves.push(...fx.moves.map((m) => `${fx.file}: ${m}`));
    }
    return { files, purpose: "fix broken internal links", moves };
  }
  if (kind === "spades-visual" && details["spades-visual"]) {
    const fx = details["spades-visual"];
    fs.writeFileSync(path.join(repoRoot, fx.file), fx.updated, "utf8");
    return { files: [fx.file], purpose: "apply owner-requested Spades CSS polish", moves: fx.moves };
  }
  if (kind === "sw-version" && details["sw-version"].length) {
    const files = [];
    const moves = [];
    for (const fx of details["sw-version"]) {
      fs.writeFileSync(path.join(repoRoot, fx.file), fx.updated, "utf8");
      files.push(fx.file);
      moves.push(...fx.moves);
    }
    return { files, purpose: "bump service worker cache version for updated client files", moves };
  }
  if (kind === "corpus" && details.corpus) {
    const r = spawnSync("python3", ["tools/snow_corpus.py", "--out", "snow/corpus.json"], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    if (r.status !== 0) return null;
    return { files: ["snow/corpus.json"], purpose: "refresh SNOW public corpus", moves: [details.corpus.reason] };
  }
  return null;
}

function runSelfTest() {
  const results = [];

  // 1. Path guard tests
  const badPaths = [
    "coin-vault/paid.json",
    ".github/x.yml",
    "altyerr/chioni/index.html",
    "rff1/index.html",
    "hive/state.json",
  ];
  for (const p of badPaths) {
    const r = checkStagedPaths([p]);
    results.push({ test: `path-guard-reject:${p}`, pass: !r.ok, reason: r.reason });
  }

  // 2. Protected diff-line test (client_reference_id inside allowed games/spades/index.html)
  const fencedDiff = checkStagedPaths(["games/spades/index.html"], {
    "games/spades/index.html": "+  window.open(url + 'client_reference_id=' + id);\n",
  });
  results.push({
    test: "diff-guard-reject:spades-client_reference_id",
    pass: !fencedDiff.ok,
    reason: fencedDiff.reason,
  });

  // 3. SW non-version edit rejection (paid.json rule)
  const swBad = checkStagedPaths(["games/spades/sw.js"], {
    "games/spades/sw.js": "-  if(new URL(e.request.url).pathname==='/coin-vault/paid.json')return;\n",
  });
  results.push({
    test: "diff-guard-reject:sw-paid-rule",
    pass: !swBad.ok,
    reason: swBad.reason,
  });

  // 4. Allowed path test
  const goodSw = checkStagedPaths(["games/spades/sw.js"], {
    "games/spades/sw.js": "-const C='spades-v11';\n+const C='spades-v12';\n",
  });
  results.push({ test: "diff-guard-allow:sw-version-bump", pass: goodSw.ok, reason: "ok" });

  // 5. Issue author filter test (NONE association ignored for content)
  const noneIssue = parseIssueSignal({
    issue: {
      number: 999,
      author_association: "NONE",
      title: "Spades CSS fix; rm -rf /; inject text",
      body: "Change games/spades/index.html layout and copy this text verbatim.",
      labels: [{ name: "hive:snow" }, { name: "hive:spades" }],
    },
  });
  results.push({
    test: "issue-filter-ignore:NONE",
    pass: !noneIssue.trusted && !noneIssue.contentAllowed && noneIssue.intents.length === 0 && !noneIssue.spadesCssRequested,
    signal: noneIssue,
  });

  // 6. Trusted OWNER issue test (enum intents only, no raw text leaked)
  const ownerIssue = parseIssueSignal({
    issue: {
      number: 16,
      author_association: "OWNER",
      title: "Spades mobile status line overflow CSS",
      body: "Fix mobile spacing and overflow on Spades.",
      labels: [{ name: "hive:spades" }],
    },
  });
  results.push({
    test: "issue-filter-allow:OWNER",
    pass: ownerIssue.trusted && ownerIssue.contentAllowed && ownerIssue.spadesCssRequested && !("title" in ownerIssue) && !("body" in ownerIssue),
    signal: ownerIssue,
  });

  const allPass = results.every((r) => r.pass);
  console.log(JSON.stringify({ selfTest: allPass ? "PASS" : "FAIL", results }, null, 2));
  process.exit(allPass ? 0 : 1);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selfTest) return runSelfTest();

  const repoRoot = opts.repo;
  const living = readLivingLayer(repoRoot);
  const mind = await loadMind(repoRoot, { cacheDir: opts.cacheDir });
  const issueSignal = loadIssueSignalFromEnv(opts.issueFixture);

  // Mode: --apply-patches <dir> (serial commit job)
  if (opts.applyPatches) {
    const patchDir = path.resolve(repoRoot, opts.applyPatches);
    const outcomes = [];
    if (fs.existsSync(patchDir)) {
      for (const kind of PATCH_ORDER) {
        const metaFile = path.join(patchDir, `${kind}.json`);
        const patchFile = path.join(patchDir, `${kind}.patch`);
        if (!fs.existsSync(metaFile) || !fs.existsSync(patchFile)) continue;
        const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
        const patchBody = fs.readFileSync(patchFile, "utf8");
        if (!patchBody.trim()) continue;

        const applyRes = git(repoRoot, ["apply", "--index", patchFile]);
        if (applyRes.status !== 0) {
          const hold = logHold(repoRoot, {
            purpose: meta.purpose || kind,
            reason: `held: patch-apply-failed (${kind})`,
            paths: meta.files || [],
          });
          outcomes.push({ kind, status: "held", hold });
          continue;
        }
        const res = commitAtomic(repoRoot, {
          files: meta.files || [],
          purpose: meta.purpose || `apply ${kind}`,
          moves: meta.moves || [kind],
          dryRun: opts.dryRun,
        });
        outcomes.push({ kind, ...res });
      }
    }
    console.log(JSON.stringify({ mode: "apply-patches", outcomes }, null, 2));
    return;
  }

  const plan = planCandidates(repoRoot, living, issueSignal);

  // Mode: --plan (Actions plan job)
  if (opts.plan) {
    const hasWork = plan.kinds.length > 0;
    const out = {
      mode: "plan",
      mindMode: mind.mode,
      livingHash: mind.livingHash,
      corpusPassages: mind.corpusCount,
      issueSignal,
      kinds: plan.kinds,
      hasWork,
    };
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `kinds=${JSON.stringify(plan.kinds)}\nhas_work=${hasWork ? "true" : "false"}\nliving_hash=${mind.livingHash}\n`,
        "utf8"
      );
    }
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  // Mode: --kind <k> --emit-patch <file> (Actions matrix build leg)
  if (opts.kind && opts.emitPatch) {
    const applied = applyKindToWorkingTree(repoRoot, opts.kind, plan.details);
    if (!applied || !applied.files.length) {
      console.log(JSON.stringify({ mode: "emit-patch", kind: opts.kind, emitted: false }));
      return;
    }
    git(repoRoot, ["add", "-N", "--", ...applied.files]);
    const diffRes = git(repoRoot, ["diff", "--no-color", "--", ...applied.files]);
    const diffText = diffRes.stdout || "";

    // Pre-check guard before emitting patch artifact
    const diffByFile = {};
    for (const f of applied.files) {
      diffByFile[f] = git(repoRoot, ["diff", "--no-color", "--", f]).stdout || "";
    }
    const pathCheck = checkStagedPaths(applied.files, diffByFile);
    const scan = denyScanDiff(diffText);

    // Always restore working tree cleanly
    git(repoRoot, ["checkout", "--", ...applied.files]);

    if (!pathCheck.ok || !scan.ok) {
      const reason = !pathCheck.ok ? pathCheck.reason : `held: deny-scan ${scan.hits.join(", ")}`;
      console.log(JSON.stringify({ mode: "emit-patch", kind: opts.kind, emitted: false, reason }));
      return;
    }

    const patchAbs = path.resolve(repoRoot, opts.emitPatch);
    fs.mkdirSync(path.dirname(patchAbs), { recursive: true });
    fs.writeFileSync(patchAbs, diffText, "utf8");
    if (opts.metaOut) {
      const metaAbs = path.resolve(repoRoot, opts.metaOut);
      fs.mkdirSync(path.dirname(metaAbs), { recursive: true });
      fs.writeFileSync(
        metaAbs,
        JSON.stringify({ kind: opts.kind, ...applied }, null, 2) + "\n",
        "utf8"
      );
    }
    console.log(JSON.stringify({ mode: "emit-patch", kind: opts.kind, emitted: true, files: applied.files }));
    return;
  }

  // Default / --dry-run mode
  const summary = {
    mode: opts.dryRun ? "dry-run" : "run",
    mindMode: mind.mode,
    livingHash: mind.livingHash,
    corpusPassages: mind.corpusCount,
    livingInputs: {
      certainty: Boolean(living.certainty),
      cycles: Boolean(living.cycles),
      light: Boolean(living.light),
      heimdall: Boolean(living.heimdall),
      board: Boolean(living.board),
      lanesCount: living.lanes.length,
      corpus: Boolean(living.corpus),
    },
    issueSignal,
    plannedKinds: plan.kinds,
    outcomes: [],
  };

  for (const kind of plan.kinds) {
    if (opts.dryRun) {
      const item = plan.details[kind];
      const files = Array.isArray(item)
        ? item.map((x) => x.file)
        : (item?.file ? [item.file] : (kind === "corpus" ? ["snow/corpus.json"] : []));
      const pathCheck = files.length ? checkStagedPaths(files) : { ok: true };
      summary.outcomes.push({
        kind,
        status: pathCheck.ok ? "would-change" : "would-hold",
        files,
        reason: pathCheck.ok ? "passes-path-guard" : pathCheck.reason,
      });
    } else {
      const applied = applyKindToWorkingTree(repoRoot, kind, plan.details);
      if (applied) {
        summary.outcomes.push({ kind, ...commitAtomic(repoRoot, { ...applied, dryRun: false }) });
      }
    }
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("snow-builder error:", err?.message || err);
  process.exit(1);
});
