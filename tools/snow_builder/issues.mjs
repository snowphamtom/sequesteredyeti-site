/**
 * issues.mjs — Public-issue signal parser for SNOW's builder.
 *
 * SAFETY CONTRACT:
 * - Issue title and body are NEVER copied into files or commit messages.
 * - Issue text is NEVER eval'd or passed to a shell.
 * - Content is ONLY inspected when author_association is OWNER, MEMBER, or COLLABORATOR.
 * - All other authors can ONLY bump a numeric priority counter on allowed hive:* labels.
 */
import fs from "node:fs";

export const TRUSTED_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

const ALLOWED_LABEL_BUCKETS = new Map([
  ["hive:snow", "corpus"],
  ["hive:site", "links"],
  ["hive:board", "board"],
  ["hive:spades", "spades-visual"],
  ["hive:links", "links"],
]);

/**
 * Parse an issue event object (GitHub webhook shape or fixture JSON).
 * Returns a strictly sanitized signal object containing NO raw issue text.
 */
export function parseIssueSignal(eventPayload) {
  const issue = eventPayload?.issue || eventPayload;
  if (!issue || typeof issue !== "object" || !issue.number) {
    return { present: false, trusted: false, contentAllowed: false, priorityBump: {}, intents: [] };
  }

  const assoc = String(issue.author_association || "NONE").toUpperCase();
  const trusted = TRUSTED_ASSOCIATIONS.has(assoc);
  const rawLabels = Array.isArray(issue.labels) ? issue.labels : [];
  const labels = rawLabels
    .map((l) => (typeof l === "string" ? l : String(l?.name || "")))
    .map((s) => s.toLowerCase().trim())
    .filter((s) => s.startsWith("hive:"));

  const priorityBump = {};
  for (const lbl of labels) {
    const bucket = ALLOWED_LABEL_BUCKETS.get(lbl) || "general";
    priorityBump[bucket] = (priorityBump[bucket] || 0) + 1;
  }

  if (!trusted) {
    // Untrusted author: NEVER inspect title or body. Priority counter only.
    return {
      present: true,
      issueNumber: Number(issue.number) || 0,
      authorAssociation: assoc,
      trusted: false,
      contentAllowed: false,
      labels,
      priorityBump,
      intents: [],
      spadesCssRequested: false,
    };
  }

  // Trusted author (OWNER / MEMBER / COLLABORATOR): classify into safe enum intents only.
  // Raw title/body strings are discarded immediately and never returned.
  const combined = `${String(issue.title || "")} ${String(issue.body || "")}`.toLowerCase();
  const intents = new Set();

  if (/\b(broken|dead|404)\b.*\b(link|href|url)\b|\blink\s+fix\b/.test(combined)) {
    intents.add("links");
  }
  if (/\b(board\.json|stale\s+count|hive\s+board|lane\s+count)\b/.test(combined)) {
    intents.add("board");
  }
  if (/\b(world[-\s]?card|item\s+data|card\s+data)\b/.test(combined)) {
    intents.add("worldcards");
  }
  if (/\b(corpus|rebuild\s+index|snow\s+index)\b/.test(combined)) {
    intents.add("corpus");
  }

  const spadesCssRequested =
    /\bspades\b/.test(combined) &&
    /\b(css|visual|style|layout|spacing|padding|margin|contrast|overlap|overflow|mobile)\b/.test(combined);
  if (spadesCssRequested) {
    intents.add("spades-visual");
  }

  for (const lbl of labels) {
    const b = ALLOWED_LABEL_BUCKETS.get(lbl);
    if (b && b !== "spades-visual") intents.add(b);
  }

  return {
    present: true,
    issueNumber: Number(issue.number) || 0,
    authorAssociation: assoc,
    trusted: true,
    contentAllowed: true,
    labels,
    priorityBump,
    intents: [...intents],
    spadesCssRequested,
  };
}

export function loadIssueSignalFromEnv(fixturePath = null) {
  if (fixturePath) {
    const raw = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
    return parseIssueSignal(raw);
  }
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath && fs.existsSync(eventPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(eventPath, "utf8"));
      if (raw && raw.issue) return parseIssueSignal(raw);
    } catch {
      // Ignore malformed event files
    }
  }
  if (process.env.SNOW_ISSUE_NUMBER) {
    let labels = [];
    try {
      labels = JSON.parse(process.env.SNOW_ISSUE_LABELS || "[]");
    } catch {
      labels = [];
    }
    return parseIssueSignal({
      number: Number(process.env.SNOW_ISSUE_NUMBER),
      author_association: process.env.SNOW_ISSUE_AUTHOR_ASSOC || "NONE",
      labels,
    });
  }
  return { present: false, trusted: false, contentAllowed: false, priorityBump: {}, intents: [], spadesCssRequested: false };
}
