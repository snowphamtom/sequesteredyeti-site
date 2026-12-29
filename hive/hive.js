(() => {
  "use strict";
  const LANES = ["kernel", "site", "data-intake", "visual", "distribution", "video", "drive"];
  const $ = (id) => document.getElementById(id);
  const SITE_COUNTS = [
    ["verified_kernel_lemmas", "Verified kernel lemmas"],
    ["worlds_live", "Worlds live"],
    ["spades_coin_packs", "Spades coin packs"],
    ["notebooks_absorbed", "Notebooks absorbed"]
  ];

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  }
  function link(text, href) {
    const a = el("a", text);
    a.href = href;
    return a;
  }
  function requireValue(condition) {
    if (!condition) throw new Error("Invalid board data");
  }
  function isObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function validCounts(c) {
    return isObject(c) && ["EXISTS", "ABSENT"].every((k) => Number.isSafeInteger(c[k]) && c[k] >= 0);
  }
  function parseCommit(value) {
    const m = typeof value === "string" && /^https:\/\/github\.com\/(snowphamtom\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)\/commit\/([0-9a-f]{40})$/.exec(value);
    requireValue(m);
    return { repo: m[1], sha: m[2], url: value };
  }
  function validWave(w) {
    return typeof w === "string" && /^W[1-9]\d*$/.test(w);
  }
  function validate(d) {
    requireValue(isObject(d) && Array.isArray(d.lanes) && Array.isArray(d.waves) && Array.isArray(d.commits));
    requireValue(validCounts(d.counts));
    requireValue(typeof d.updated_at === "string" && Number.isFinite(Date.parse(d.updated_at)));
    const seen = new Set();
    for (const lane of d.lanes) {
      requireValue(isObject(lane) && LANES.includes(lane.lane) && !seen.has(lane.lane));
      seen.add(lane.lane);
      if ("counts" in lane) {
        const c = lane.counts;
        requireValue(isObject(c) && Object.keys(c).length > 0 &&
          Object.entries(c).every(([k, v]) => ["EXISTS", "ABSENT"].includes(k) && Number.isSafeInteger(v) && v >= 0));
      }
      if ("waves" in lane) requireValue(Array.isArray(lane.waves) && lane.waves.every(validWave));
      if ("commits" in lane) {
        requireValue(Array.isArray(lane.commits));
        lane.commits.forEach((c) => { parseCommit(c); requireValue(d.commits.includes(c)); });
      }
    }
    for (const w of d.waves) {
      requireValue(isObject(w) && validWave(w.wave) && typeof w.wave_status === "string" && w.wave_status.trim() !== "");
    }
    d.commits.forEach(parseCommit);
    if ("site_counts" in d) {
      requireValue(isObject(d.site_counts));
      for (const [key] of SITE_COUNTS) {
        const v = d.site_counts[key];
        requireValue(v === null || (Number.isSafeInteger(v) && v >= 0));
      }
    }
    return d;
  }
  function countList(counts, cls) {
    const dl = el("dl", undefined, cls);
    for (const [key, color] of [["EXISTS", "exists"], ["ABSENT", "absent"]]) {
      const box = el("div");
      box.append(el("dt", key, color), el("dd", key in counts ? counts[key] : "Not recorded"));
      dl.append(box);
    }
    return dl;
  }
  function render(d) {
    const waves = document.createDocumentFragment();
    for (const w of d.waves) {
      const li = el("li", undefined, "card");
      const status = el("span", w.wave_status, "status");
      status.dataset.status = w.wave_status;
      li.append(el("span", w.wave, "wave-name"), status);
      waves.append(li);
    }
    if (!d.waves.length) waves.append(el("li", "No wave status recorded.", "card"));

    const lanes = document.createDocumentFragment();
    for (const lane of d.lanes) {
      const card = el("article", undefined, "lane card");
      card.append(el("h3", lane.lane));
      card.append("counts" in lane ? countList(lane.counts, "counts") : el("p", "No counts recorded.", "detail"));
      card.append(el("p", lane.waves && lane.waves.length ? "Waves: " + lane.waves.join(", ") : "No waves recorded.", "detail"));
      const n = lane.commits ? lane.commits.length : 0;
      card.append(el("p", n ? n + (n === 1 ? " public commit" : " public commits") : "No public commits listed.", "detail"));
      const issues = el("p", undefined, "issues");
      const query = 'is:issue label:"hive:' + lane.lane + '"';
      const a = link("hive:" + lane.lane + " issues →", "https://github.com/snowphamtom/sequesteredyeti-site/issues?q=" + encodeURIComponent(query));
      a.rel = "noopener noreferrer";
      issues.append(a);
      card.append(issues);
      lanes.append(card);
    }

    const commits = document.createDocumentFragment();
    for (const value of d.commits) {
      const c = parseCommit(value);
      const li = el("li");
      const a = link(c.sha.slice(0, 8), c.url);
      a.className = "mono";
      a.setAttribute("aria-label", "Commit " + c.sha.slice(0, 8) + " in " + c.repo);
      a.rel = "noopener noreferrer";
      const owners = d.lanes.filter((l) => l.commits && l.commits.includes(value)).map((l) => l.lane);
      li.append(a, el("span", c.repo, "repo"), el("span", owners.length ? owners.join(", ") : "No lane recorded", "owner-lanes"));
      commits.append(li);
    }
    if (!d.commits.length) {
      const li = el("li");
      li.append(el("span", "No public commits listed.", "repo"));
      commits.append(li);
    }

    const updated = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago", year: "numeric", month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit"
    }).format(new Date(d.updated_at));
    const time = el("time", updated + " CT");
    time.dateTime = d.updated_at;
    $("updated").replaceChildren(document.createTextNode("Last updated: "), time);
    $("waves").replaceChildren(waves);
    $("totals").replaceWith(countList(d.counts, "totals"));
    const siteList = el("dl", undefined, "counts");
    if ("site_counts" in d) {
      for (const [key, label] of SITE_COUNTS) {
        const box = el("div");
        const v = d.site_counts[key];
        box.append(el("dt", label), el("dd", v === null ? "PENDING" : v));
        siteList.append(box);
      }
    }
    $("site-counts").replaceChildren(siteList);
    $("site-counts").hidden = !("site_counts" in d);
    $("lanes").replaceChildren(lanes);
    $("commits").replaceChildren(commits);
    $("updated").hidden = false;
    $("json-link").hidden = false;
    $("board").hidden = false;
    $("message").hidden = true;
  }

  async function load() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch("board.json", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("Board data unavailable");
      render(validate(await response.json()));
    } catch (_) {
      $("board").hidden = true;
      $("updated").hidden = true;
      $("json-link").hidden = true;
      $("message").textContent = "The Hive board is unavailable. Its data could not be loaded.";
      $("message").hidden = false;
    } finally {
      clearTimeout(timer);
      $("main").setAttribute("aria-busy", "false");
    }
  }
  load();
})();
